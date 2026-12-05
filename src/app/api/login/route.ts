import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    const usuari = await prisma.usuari.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: { centre: true },
    });

    if (!usuari) {
      return NextResponse.json(
        { error: "Aquest correu no està registrat a cap centre." },
        { status: 401 }
      );
    }

    const contrasenyaCorrecta = await bcrypt.compare(password, usuari.password);
    if (!contrasenyaCorrecta) {
      return NextResponse.json(
        { error: "Contrasenya incorrecta." },
        { status: 401 }
      );
    }

    const sessio = {
      userId: usuari.id,
      nom: usuari.nom,
      email: usuari.email,
      rol: usuari.rol,
      centreId: usuari.centre.id,
      centreNom: usuari.centre.nom,
      cursActiu: usuari.centre.cursActiu,
      hasGestion: usuari.centre.hasGestion,
      hasHorarios: usuari.centre.hasHorarios,
    };

    const resposta = NextResponse.json({ ok: true, sessio });
    resposta.cookies.set("sessio_centre", JSON.stringify(sessio), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 dies
    });

    return resposta;
  } catch (err) {
    console.error("Error a /api/login:", err);
    return NextResponse.json(
      { error: "Error de connexió amb la base de dades." },
      { status: 500 }
    );
  }
}