import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

class InvalidInvitationError extends Error {}
class PasswordRequiredError extends Error {}
class ExistingAccountSignInRequiredError extends Error {}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }

  const payload = body as { token?: unknown; password?: unknown };
  const token = String(payload.token || "");
  const password = String(payload.password || "");
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return NextResponse.json({ error: "L'enllaç d'activació no és vàlid." }, { status: 400 });
  }
  if (password && (password.length < 10 || Buffer.byteLength(password, "utf8") > 72)) {
    return NextResponse.json(
      { error: "La contrasenya ha de tenir entre 10 i 72 bytes." },
      { status: 400 }
    );
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const passwordHash = password ? await bcrypt.hash(password, 12) : null;
  const session = await auth();
  const sessionAccountId = String(session?.user?.id || "");

  try {
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.invitacioCompte.findFirst({
        where: {
          tokenHash,
          usatAt: null,
          expiresAt: { gt: new Date() },
        },
        include: {
          compte: { select: { password: true } },
          membresia: { select: { id: true } },
        },
      });

      if (!invitation || !invitation.membresia) throw new InvalidInvitationError();
      if (invitation.compte.password && sessionAccountId !== invitation.compteId) {
        throw new ExistingAccountSignInRequiredError();
      }
      if (invitation.compte.password && passwordHash) {
        throw new PasswordRequiredError();
      }
      if (!invitation.compte.password && !passwordHash) {
        throw new PasswordRequiredError();
      }

      if (passwordHash) {
        const account = await tx.compteUsuari.updateMany({
          where: { id: invitation.compteId, password: null },
          data: { password: passwordHash },
        });
        if (account.count !== 1) throw new InvalidInvitationError();
      }

      await tx.usuari.update({
        where: { id: invitation.membresia.id },
        data: { actiu: true },
      });

      const markedUsed = await tx.invitacioCompte.updateMany({
        where: {
          id: invitation.id,
          usatAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usatAt: new Date() },
      });
      if (markedUsed.count !== 1) throw new InvalidInvitationError();
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InvalidInvitationError) {
      return NextResponse.json(
        { error: "L'enllaç ha caducat, ja s'ha utilitzat o no és vàlid." },
        { status: 400 }
      );
    }
    if (error instanceof PasswordRequiredError) {
      return NextResponse.json(
        { error: "Si el compte ja tenia contrasenya, deixa els camps buits. Si no, defineix-ne una de nova." },
        { status: 400 }
      );
    }
    if (error instanceof ExistingAccountSignInRequiredError) {
      return NextResponse.json(
        { error: "Inicia sessió amb aquest compte i torna a obrir l'enllaç d'invitació." },
        { status: 401 }
      );
    }

    console.error("Error activant el compte:", error);
    return NextResponse.json(
      { error: "No s'ha pogut activar el compte." },
      { status: 500 }
    );
  }
}
