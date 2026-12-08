import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  assertCalendarTokenEncryptionConfigured,
  createCalendarAuthorizationUrl,
  createOAuthCodeVerifier,
  createOAuthNonce,
  getCalendarProvider,
  getCalendarRedirectUri,
  signCalendarOAuthState,
} from "@/lib/calendar-oauth";
import type { CalendarOAuthState } from "@/lib/calendar-oauth";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user?.id) {
    return NextResponse.json({ error: "Cal iniciar sessió per connectar el calendari." }, { status: 401 });
  }

  const { provider: providerParam } = await params;
  const provider = getCalendarProvider(providerParam);
  if (!provider) {
    return NextResponse.json({ error: "El proveïdor del calendari no és vàlid." }, { status: 400 });
  }
  const accountId = String(user.id);
  const target = new URL(request.url).searchParams.get("target");

  let centreId: string | undefined;
  if (target === "centre") {
    const activeCentreId = String(user.centreId || "");
    const membershipId = String(user.membershipId || "");
    const tipus = String(user.tipus || "");
    const nivellDocent = String(user.nivellDocent || "");
    const isSuperAdmin = tipus === "SUPERADMIN";
    const isCentreAdmin =
      user.contextType === "CENTRE" &&
      tipus === "DOCENT" &&
      nivellDocent === "ADMINISTRADOR" &&
      Boolean(
        await prisma.usuari.findFirst({
          where: {
            id: membershipId,
            centreId: activeCentreId,
            compteId: accountId,
            actiu: true,
            tipus: "DOCENT",
            nivellDocent: "ADMINISTRADOR",
          },
          select: { id: true },
        }),
      );
    if (
      user.contextType !== "CENTRE" ||
      !activeCentreId ||
      (!isSuperAdmin && !isCentreAdmin)
    ) {
      return NextResponse.json({ error: "Només l'administració del centre pot connectar-ne el calendari." }, { status: 403 });
    }

    const centre = await prisma.centre.findUnique({
      where: { id: activeCentreId },
      select: { agendaProvider: true },
    });
    if (!centre || centre.agendaProvider !== provider) {
      return NextResponse.json({ error: "Desa el proveïdor del calendari abans de connectar-lo." }, { status: 409 });
    }
    centreId = activeCentreId;
  } else if (target === "personal") {
    const tipus = String(user.tipus || "");
    const validContext =
      (user.contextType === "PERSONAL" &&
        Boolean(
          await prisma.espaiPersonal.findFirst({
            where: { compteId: accountId },
            select: { id: true },
          }),
        )) ||
      (user.contextType === "CENTRE" &&
        tipus === "DOCENT" &&
        Boolean(
          await prisma.usuari.findFirst({
            where: {
              id: String(user.membershipId || ""),
              compteId: accountId,
              centreId: String(user.centreId || ""),
              tipus: "DOCENT",
              actiu: true,
            },
            select: { id: true },
          }),
        ));
    if (tipus !== "DOCENT" || !validContext) {
      return NextResponse.json({ error: "Aquest compte no pot connectar un calendari personal." }, { status: 403 });
    }
  } else {
    return NextResponse.json({ error: "El tipus de connexió no és vàlid." }, { status: 400 });
  }

  try {
    assertCalendarTokenEncryptionConfigured();
    const redirectUri = getCalendarRedirectUri(provider);
    const codeVerifier = createOAuthCodeVerifier();
    const nonce = createOAuthNonce();
    const state: CalendarOAuthState = centreId
      ? {
          nonce,
          codeVerifier,
          compteId: accountId,
          target: "centre",
          centreId,
          issuedAt: Date.now(),
        }
      : {
          nonce,
          codeVerifier,
          compteId: accountId,
          target: "personal",
          issuedAt: Date.now(),
        };
    const signedState = signCalendarOAuthState(state);
    const authorizationUrl = createCalendarAuthorizationUrl(
      provider,
      redirectUri,
      nonce,
      codeVerifier,
    );
    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(`calendar_oauth_${provider.toLowerCase()}`, signedState, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: `/api/calendars/callback/${provider.toLowerCase()}`,
      maxAge: 600,
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No s'ha pogut iniciar la connexió del calendari.",
      },
      { status: 503 },
    );
  }
}
