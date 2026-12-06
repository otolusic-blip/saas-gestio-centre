import { NextResponse } from "next/server";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Cal introduir el correu i la contrasenya." },
        { status: 400 }
      );
    }

    await signIn("credentials", {
      email: String(email).toLowerCase().trim(),
      password: String(password),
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