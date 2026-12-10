import { NextResponse } from "next/server";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dades d'inici de sessió no vàlides." },
        { status: 400 }
      );
    }
    const payload = body as {
      email?: unknown;
      password?: unknown;
      membershipId?: unknown;
      contextId?: unknown;
    };
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const contextId = String(payload.contextId || payload.membershipId || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Cal introduir el correu i la contrasenya." },
        { status: 400 }
      );
    }

    const compte = await prisma.compteUsuari.findUnique({
      where: { email },
      include: {
        membresies: {
          where: { actiu: true },
          include: { centre: { select: { id: true, nom: true } } },
        },
        espaiPersonal: { select: { id: true, nom: true } },
        personalAplicacio: { select: { id: true, actiu: true } },
        membresGrupsDocents: {
          include: { grup: { select: { nom: true } } },
        },
      },
    });

    if (
      !compte?.password ||
      !(await bcrypt.compare(password, compte.password))
    ) {
      return NextResponse.json(
        { error: "Correu o contrasenya incorrectes." },
        { status: 401 }
      );
    }

    const contextes = [
      ...compte.membresies.map((membership) => ({
        id: membership.id,
        nom: membership.centre.nom,
        tipus: membership.tipus,
        contextType: "CENTRE",
      })),
      ...(compte.espaiPersonal
        ? [
            {
              id: `personal:${compte.espaiPersonal.id}`,
              nom: compte.espaiPersonal.nom,
              tipus: "DOCENT",
              contextType: "PERSONAL",
            },
          ]
        : []),
      ...compte.membresGrupsDocents.map((membership) => ({
        id: `grup:${membership.id}`,
        nom: membership.grup.nom,
        tipus: "DOCENT",
        contextType: "GROUP",
      })),
      ...(compte.personalAplicacio?.actiu
        ? [
            {
              id: `plataforma:${compte.personalAplicacio.id}`,
              nom: "Administració de l'aplicació",
              tipus: "PERSONAL_APP",
              contextType: "PLATAFORMA",
            },
          ]
        : []),
    ];

    if (contextes.length === 0) {
      return NextResponse.json(
        { error: "Correu o contrasenya incorrectes." },
        { status: 401 }
      );
    }

    if (!contextId && contextes.length > 1) {
      return NextResponse.json({
        requiresContextSelection: true,
        contexts: contextes,
      });
    }

    const context = contextId ? contextes.find((item) => item.id === contextId) : contextes[0];

    if (!context) {
      return NextResponse.json(
        { error: "No tens accés actiu a aquest espai." },
        { status: 403 }
      );
    }

    await signIn("credentials", {
      email,
      password,
      contextId: context.id,
      redirect: false,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: "Correu o contrasenya incorrectes." },
        { status: 401 }
      );
    }
    return NextResponse.json(
      { error: "Error intern iniciant sessió." },
      { status: 500 }
    );
  }
}