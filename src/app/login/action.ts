"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export async function loginAction(formData: FormData) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/inici",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Correu o contrasenya incorrectes." };
    }
    throw error;
  }
}