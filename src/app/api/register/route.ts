import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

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

  const payload = body as {
    email?: unknown;
    password?: unknown;
    nom?: unknown;
  };
  const email = String(payload.email || "").trim().toLowerCase();
  const password = String(payload.password || "");
  const nom = String(payload.nom || "").trim();

  if (!nom || nom.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json(
      { error: "Introdueix un nom i un correu electrònic vàlids." },
      { status: 400 }
    );
  }

  if (password.length < 10 || Buffer.byteLength(password, "utf8") > 72) {
    return NextResponse.json(
      { error: "La contrasenya ha de tenir entre 10 i 72 bytes." },
      { status: 400 }
    );
  }

  try {
    await prisma.compteUsuari.create({
      data: {
        email,
        password: await bcrypt.hash(password, 12),
        espaiPersonal: {
          create: {
            nom: `Espai personal de ${nom}`,
          },
        },
      },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Aquest correu ja té un compte. Inicia sessió o contacta amb el centre." },
        { status: 409 }
      );
    }

    console.error("Error creant el compte individual:", error);
    return NextResponse.json(
      { error: "No s'ha pogut crear el compte." },
      { status: 500 }
    );
  }
}
