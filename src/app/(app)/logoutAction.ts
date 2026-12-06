"use server";

import { signOut } from "@/auth";

export async function tancarSessioAction() {
  await signOut({ redirectTo: "/login" });
}