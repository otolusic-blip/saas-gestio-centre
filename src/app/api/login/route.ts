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
    };
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const membershipId = String(payload.membershipId || "");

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
      },
    });

    if (
      !compte?.password ||
      !(await bcrypt.compare(password, compte.password)) ||
      compte.membresies.length === 0
    ) {
      return NextResponse.json(
        { error: "Correu o contrasenya incorrectes." },
        { status: 401 }
      );
    }

    if (!membershipId && compte.membresies.length > 1) {
      return NextResponse.json({
        requiresCentreSelection: true,
        centres: compte.membresies.map((membership) => ({
          id: membership.id,
          nom: membership.centre.nom,
          tipus: membership.tipus,
        })),
      });
    }

    const membership = membershipId
      ? compte.membresies.find((item) => item.id === membershipId)
      : compte.membresies[0];

    if (!membership) {
      return NextResponse.json(
        { error: "No tens accés actiu a aquest centre." },
        { status: 403 }
      );
    }

    await signIn("credentials", {
      email,
      password,
      membershipId: membership.id,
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