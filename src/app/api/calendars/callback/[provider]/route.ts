import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  encryptCalendarToken,
  exchangeCalendarAuthorizationCode,
  getCalendarAccountEmail,
  getCalendarProvider,
  getCalendarRedirectUri,
  verifyCalendarOAuthState,
} from "@/lib/calendar-oauth";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: providerParam } = await params;
  const provider = getCalendarProvider(providerParam);
  if (!provider) {
    return NextResponse.json({ error: "El proveïdor del calendari no és vàlid." }, { status: 400 });
  }

  const url = new URL(request.url);
  const providerError = url.searchParams.get("error");
  if (providerError) {
    return NextResponse.json(
      { error: "S'ha cancel·lat o no s'ha pogut autoritzar el calendari." },
      { status: 400 },
    );
  }
  const code = url.searchParams.get("code");
  const nonce = url.searchParams.get("state");
  const cookieName = `calendar_oauth_${provider.toLowerCase()}`;
  const signedState = request.cookies.get(cookieName)?.value;
  if (!code || !nonce || !signedState) {
    return NextResponse.json({ error: "La resposta OAuth és incompleta o ha caducat." }, { status: 400 });
  }

  const state = verifyCalendarOAuthState(signedState, nonce);
  if (!state) {
    return NextResponse.json({ error: "La validació de seguretat OAuth ha fallat." }, { status: 400 });
  }

  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user?.id || String(user.id) !== state.compteId) {
    return NextResponse.json({ error: "La sessió ha canviat durant la connexió del calendari." }, { status: 401 });
  }

  let calendarId = "primary";
  let expectedAccountEmail: string | null = null;
  if (state.target === "centre") {
    const activeCentreId = String(user.centreId || "");
    const membershipId = String(user.membershipId || "");
    const tipus = String(user.tipus || "");
    const isSuperAdmin = tipus === "SUPERADMIN";
    const isCentreAdmin =
      user.contextType === "CENTRE" &&
      tipus === "DOCENT" &&
      String(user.nivellDocent || "") === "ADMINISTRADOR" &&
      Boolean(
        await prisma.usuari.findFirst({
          where: {
            id: membershipId,
            centreId: state.centreId,
            compteId: state.compteId,
            actiu: true,
            tipus: "DOCENT",
            nivellDocent: "ADMINISTRADOR",
          },
          select: { id: true },
        }),
      );
    if (
      user.contextType !== "CENTRE" ||
      activeCentreId !== state.centreId ||
      (!isSuperAdmin && !isCentreAdmin)
    ) {
      return NextResponse.json({ error: "No tens permisos per connectar el calendari d'aquest centre." }, { status: 403 });
    }

    const centre = await prisma.centre.findUnique({
      where: { id: state.centreId },
      select: {
        agendaProvider: true,
        agendaCalendarId: true,
        agendaCalendarAccount: true,
      },
    });
    if (!centre || centre.agendaProvider !== provider) {
      return NextResponse.json({ error: "La configuració del calendari del centre ha canviat." }, { status: 409 });
    }
    calendarId = centre.agendaCalendarId || "primary";
    expectedAccountEmail = centre.agendaCalendarAccount?.trim().toLowerCase() || null;
  } else {
    const tipus = String(user.tipus || "");
    const validPersonalContext =
      (user.contextType === "PERSONAL" &&
        Boolean(
          await prisma.espaiPersonal.findFirst({
            where: { compteId: state.compteId },
            select: { id: true },
          }),
        )) ||
      (user.contextType === "CENTRE" &&
        tipus === "DOCENT" &&
        Boolean(
          await prisma.usuari.findFirst({
            where: {
              id: String(user.membershipId || ""),
              compteId: state.compteId,
              centreId: String(user.centreId || ""),
              tipus: "DOCENT",
              actiu: true,
            },
            select: { id: true },
          }),
        ));
    if (tipus !== "DOCENT" || !validPersonalContext) {
      return NextResponse.json({ error: "No tens permisos per connectar un calendari personal." }, { status: 403 });
    }
  }

  const redirectUri = getCalendarRedirectUri(provider);
  const tokens = await exchangeCalendarAuthorizationCode(
    provider,
    code,
    redirectUri,
    state.codeVerifier,
  );
  const accountEmail = await getCalendarAccountEmail(provider, tokens.accessToken);
  if (
    expectedAccountEmail &&
    accountEmail?.toLowerCase() !== expectedAccountEmail
  ) {
    return NextResponse.json(
      { error: "El compte autoritzat no coincideix amb el compte configurat pel centre." },
      { status: 403 },
    );
  }

  const owner = state.target === "centre"
    ? { centreId: state.centreId }
    : { compteId: state.compteId };
  const existing = state.target === "centre"
    ? await prisma.connexioCalendari.findUnique({
        where: { centreId: state.centreId },
      })
    : await prisma.connexioCalendari.findUnique({
        where: { compteId: state.compteId },
      });
  const preservedRefreshToken =
    existing?.proveidor === provider ? existing.refreshTokenEncrypted : null;
  if (!tokens.refreshToken && !preservedRefreshToken) {
    return NextResponse.json(
      { error: "El proveïdor no ha retornat permís de renovació. Torna a autoritzar el calendari." },
      { status: 400 },
    );
  }

  const tokenData = {
    proveidor: provider,
    calendarId,
    compteEmail: accountEmail,
    accessTokenEncrypted: encryptCalendarToken(tokens.accessToken),
    refreshTokenEncrypted: tokens.refreshToken
      ? encryptCalendarToken(tokens.refreshToken)
      : preservedRefreshToken,
    tokenExpiresAt: tokens.expiresAt,
  };
  if (state.target === "centre") {
    await prisma.connexioCalendari.upsert({
      where: { centreId: state.centreId },
      create: { ...owner, ...tokenData },
      update: tokenData,
    });
  } else {
    await prisma.connexioCalendari.upsert({
      where: { compteId: state.compteId },
      create: { ...owner, ...tokenData },
      update: tokenData,
    });
  }

  const pagePath = state.target === "centre" ? "/administracio" : "/compte";
  const redirectUrl = new URL(pagePath, redirectUri);
  redirectUrl.searchParams.set("calendar", "connected");
  const response = NextResponse.redirect(redirectUrl);
  response.cookies.set(cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/api/calendars/callback/${provider.toLowerCase()}`,
    maxAge: 0,
  });
  return response;
}
