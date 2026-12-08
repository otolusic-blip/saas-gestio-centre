"use server";

import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

async function obtenirEspaiPersonalId() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !espaiId) {
    throw new Error("No tens accés a l'espai personal.");
  }
  return espaiId;
}

export async function crearEsdevenimentPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const titol = String(formData.get("titol") || "").trim();
  const descripcio = String(formData.get("descripcio") || "").trim();
  const inici = new Date(String(formData.get("inici") || ""));
  const finalRaw = String(formData.get("final") || "");
  const final = finalRaw ? new Date(finalRaw) : null;

  if (!titol || titol.length > 120 || Number.isNaN(inici.getTime())) {
    throw new Error("El títol i la data d'inici són obligatoris.");
  }
  if (final && (Number.isNaN(final.getTime()) || final <= inici)) {
    throw new Error("La data final ha de ser posterior a la data d'inici.");
  }

  await prisma.esdevenimentPersonal.create({
    data: {
      espaiId,
      titol,
      descripcio: descripcio || null,
      inici,
      final,
    },
  });
  revalidatePath("/agenda-personal");
}

export async function crearQuadernPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 120) throw new Error("El nom del quadern és obligatori.");

  await prisma.quadernPersonal.create({ data: { espaiId, nom } });
  revalidatePath("/quaderns-personals");
}

export async function crearAlumnePersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const cognoms = String(formData.get("cognoms") || "").trim();
  if (!nom || nom.length > 120 || cognoms.length > 120) {
    throw new Error("Revisa el nom i els cognoms de l'alumne.");
  }

  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: quadernId, espaiId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al teu espai.");

  await prisma.alumnePersonal.create({
    data: { quadernId, nom, cognoms: cognoms || null },
  });
  revalidatePath("/quaderns-personals");
}

export async function crearAvaluacioPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const pes = Number(formData.get("pes") || 1);
  const puntuacioMaxima = Number(formData.get("puntuacioMaxima") || 10);
  const dataRaw = String(formData.get("data") || "");
  const data = dataRaw ? new Date(dataRaw) : null;

  if (!nom || nom.length > 120 || !Number.isFinite(pes) || pes <= 0 ||
      !Number.isFinite(puntuacioMaxima) || puntuacioMaxima <= 0 ||
      (data && Number.isNaN(data.getTime()))) {
    throw new Error("Revisa el nom, el pes, la puntuació màxima i la data.");
  }

  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: quadernId, espaiId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al teu espai.");

  await prisma.avaluacioPersonal.create({
    data: {
      quadernId,
      nom,
      data,
      pes: new Prisma.Decimal(pes),
      puntuacioMaxima: new Prisma.Decimal(puntuacioMaxima),
    },
  });
  revalidatePath("/quaderns-personals");
}

export async function desarNotaPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const avaluacioId = String(formData.get("avaluacioId") || "");
  const alumneId = String(formData.get("alumneId") || "");
  const valor = Number(formData.get("valor"));
  const comentari = String(formData.get("comentari") || "").trim();

  if (!Number.isFinite(valor) || valor < 0 || comentari.length > 500) {
    throw new Error("La nota ha de ser vàlida i no pot ser negativa.");
  }

  const [avaluacio, alumne] = await Promise.all([
    prisma.avaluacioPersonal.findFirst({
      where: { id: avaluacioId, quadern: { espaiId } },
      select: { id: true, quadernId: true, puntuacioMaxima: true },
    }),
    prisma.alumnePersonal.findFirst({
      where: { id: alumneId, quadern: { espaiId } },
      select: { id: true, quadernId: true },
    }),
  ]);
  if (!avaluacio || !alumne || avaluacio.quadernId !== alumne.quadernId) {
    throw new Error("Aquesta avaluació o aquest alumne no pertanyen al teu espai.");
  }
  if (valor > avaluacio.puntuacioMaxima.toNumber()) {
    throw new Error("La nota no pot superar la puntuació màxima de l'avaluació.");
  }

  await prisma.notaPersonal.upsert({
    where: { avaluacioId_alumneId: { avaluacioId, alumneId } },
    update: { valor: new Prisma.Decimal(valor), comentari: comentari || null },
    create: {
      avaluacioId,
      alumneId,
      valor: new Prisma.Decimal(valor),
      comentari: comentari || null,
    },
  });
  revalidatePath("/quaderns-personals");
}
