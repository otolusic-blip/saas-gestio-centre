import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MAX_TEACHERS_PER_GROUP } from "@/lib/group-pricing";

class InvalidInvitationError extends Error {}
class EmailMismatchError extends Error {}
class ExistingAccountError extends Error {}
class GroupIsFullError extends Error {}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origen de la petició no vàlid." }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }

  const payload = body as { token?: unknown; nom?: unknown; password?: unknown };
  const token = String(payload.token || "");
  const nom = String(payload.nom || "").trim();
  const password = String(payload.password || "");
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return NextResponse.json({ error: "L'enllaç d'invitació no és vàlid." }, { status: 400 });
  }

  const session = await auth();
  const compteId = String(session?.user?.id || "");
  const emailSessio = String(session?.user?.email || "").trim().toLowerCase();
  if (!compteId && (!nom || nom.length > 120 || password.length < 10 || Buffer.byteLength(password, "utf8") > 72)) {
    return NextResponse.json(
      { error: "Introdueix el teu nom i una contrasenya de 10 a 72 bytes." },
      { status: 400 },
    );
  }
  const passwordHash = !compteId ? await bcrypt.hash(password, 12) : null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const now = new Date();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const invitation = await tx.invitacioGrupDocents.findFirst({
        where: { tokenHash, acceptadaAt: null, expiresAt: { gt: now } },
        select: {
          id: true,
          email: true,
          grupId: true,
          grup: { select: { nom: true } },
        },
      });
      if (!invitation) throw new InvalidInvitationError();

      let acceptedCompteId = compteId;
      if (compteId) {
        if (emailSessio !== invitation.email.toLowerCase()) throw new EmailMismatchError();
      } else {
        const existingAccount = await tx.compteUsuari.findUnique({
          where: { email: invitation.email },
          select: { id: true },
        });
        if (existingAccount) throw new ExistingAccountError();
        const account = await tx.compteUsuari.create({
          data: {
            email: invitation.email,
            password: passwordHash,
            espaiPersonal: { create: { nom: `Espai personal de ${nom}` } },
          },
          select: { id: true },
        });
        acceptedCompteId = account.id;
      }

      const existingMembership = await tx.membreGrupDocents.findUnique({
        where: { grupId_compteId: { grupId: invitation.grupId, compteId: acceptedCompteId } },
        select: { id: true },
      });
      if (!existingMembership) {
        const memberCount = await tx.membreGrupDocents.count({
          where: { grupId: invitation.grupId },
        });
        if (memberCount >= MAX_TEACHERS_PER_GROUP) throw new GroupIsFullError();
        await tx.membreGrupDocents.create({
          data: { grupId: invitation.grupId, compteId: acceptedCompteId },
        });
      }

      const updated = await tx.invitacioGrupDocents.updateMany({
        where: { id: invitation.id, acceptadaAt: null, expiresAt: { gt: now } },
        data: { acceptadaAt: now },
      });
      if (updated.count !== 1) throw new InvalidInvitationError();
      return { groupName: invitation.grup.nom };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof InvalidInvitationError) {
      return NextResponse.json(
        { error: "L'enllaç ha caducat, ja s'ha utilitzat o no és vàlid." },
        { status: 400 },
      );
    }
    if (error instanceof EmailMismatchError) {
      return NextResponse.json(
        { error: "Inicia sessió amb el correu al qual s'ha enviat la invitació." },
        { status: 403 },
      );
    }
    if (error instanceof ExistingAccountError) {
      return NextResponse.json(
        { error: "Aquest correu ja té un compte. Inicia sessió amb aquest correu i torna a obrir l'enllaç." },
        { status: 409 },
      );
    }
    if (error instanceof GroupIsFullError) {
      return NextResponse.json(
        { error: "El grup ja ha arribat als 15 docents i no pot acceptar més membres." },
        { status: 409 },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "El compte ja existeix o ja forma part del grup. Inicia sessió amb el correu convidat i torna a obrir l'enllaç." },
        { status: 409 },
      );
    }
    console.error("Error acceptant la invitació del grup de docents:", error);
    return NextResponse.json({ error: "No s'ha pogut acceptar la invitació." }, { status: 500 });
  }
}
