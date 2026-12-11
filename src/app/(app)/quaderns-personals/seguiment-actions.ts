"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { CODIS_SEGUIMENT_QUALIFICABLE, NOTA_NUMERICA_MAXIMA, NOTA_NUMERICA_MINIMA } from "@/lib/avaluacio-codis";
import { esTipusNotaSeguiment, mitjanaNotes, valorPerAvaluacio, valorSeguimentEscala10 } from "@/lib/seguiment";

const MAX_ITEMS = 30;

// Retorna el seguiment només si pertany a l'espai personal de la sessió.
async function seguimentDelEspai(seguimentId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.seguimentIndividual.findFirst({
    where: { id: seguimentId, quadern: { espaiId: espai.id } },
    select: { id: true, quadernId: true, projecteId: true, grupId: true, tipusNota: true },
  });
}

// Retorna l'ítem només si el seu seguiment pertany a l'espai personal de la sessió.
async function itemDelEspai(itemId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.seguimentItem.findFirst({
    where: { id: itemId, seguiment: { quadern: { espaiId: espai.id } } },
    select: {
      id: true,
      seguiment: { select: { id: true, quadernId: true, projecteId: true, grupId: true, tipusNota: true } },
    },
  });
}

// Crea un seguiment com a pestanya del quadern d'avaluació del projecte (els alumnes són els del quadern).
export async function crearSeguimentAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();
  const projecteId = String(formData.get("projecteId") || "");
  const grupId = String(formData.get("grupId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const tipusNota = String(formData.get("tipusNota") || "");

  if (!nom || nom.length > 120) return { error: "El nom del seguiment és obligatori i no pot superar els 120 caràcters." };
  if (!grupId) return { error: "Cal escollir un grup." };
  if (!esTipusNotaSeguiment(tipusNota)) return { error: "El sistema de qualificació no és vàlid." };

  const vinculat = await prisma.projecteSAGrup.findFirst({
    where: { projecteId, grupId, projecte: { espaiId: espai.id }, grup: { espaiId: espai.id } },
    select: { projecteId: true },
  });
  if (!vinculat) return { error: "El grup no està vinculat al projecte." };

  const quadernProjecte = await prisma.quadernPersonal.findFirst({
    where: { projecteId, espaiId: espai.id },
    select: { id: true },
  });
  if (!quadernProjecte) return { error: "El projecte no té quadern d'avaluació." };

  const seguiment = await prisma.seguimentIndividual.create({
    data: { quadernId: quadernProjecte.id, projecteId, grupId, nom, tipusNota: tipusNota as "QUALIFICABLE" | "NUMERICA" },
    select: { id: true },
  });

  revalidatePath("/quaderns-personals");
  return { ok: true, seguimentId: seguiment.id };
}

export async function afegirItemSeguimentAction(formData: FormData) {
  const seguimentId = String(formData.get("seguimentId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const seguiment = await seguimentDelEspai(seguimentId);
  if (!seguiment) return { error: "El seguiment no existeix." };
  if (!nom || nom.length > 100) return { error: "El nom de l'ítem és obligatori i no pot superar els 100 caràcters." };

  const [total, darrer] = await Promise.all([
    prisma.seguimentItem.count({ where: { seguimentId: seguiment.id } }),
    prisma.seguimentItem.aggregate({ where: { seguimentId: seguiment.id }, _max: { ordre: true } }),
  ]);
  if (total >= MAX_ITEMS) return { error: `Un seguiment pot tenir com a màxim ${MAX_ITEMS} ítems.` };

  await prisma.seguimentItem.create({
    data: { seguimentId: seguiment.id, nom, ordre: (darrer._max.ordre ?? 0) + 1 },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function eliminarItemSeguimentAction(formData: FormData) {
  const itemId = String(formData.get("itemId") || "");
  if (!(await itemDelEspai(itemId))) return { error: "L'ítem no existeix." };

  await prisma.seguimentItem.delete({ where: { id: itemId } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// Una cadena buida esborra la nota. Les sessions bloquejades i les de l'altre grup no es poden puntuar.
export async function desarNotaSeguimentAction(formData: FormData) {
  const itemId = String(formData.get("itemId") || "");
  const sessioId = String(formData.get("sessioId") || "");
  const alumneId = String(formData.get("alumneId") || "");
  const brut = String(formData.get("valor") ?? "").trim();

  const item = await itemDelEspai(itemId);
  if (!item) return { error: "L'ítem no existeix." };
  const { seguiment } = item;

  const sessio = await prisma.projecteSASessio.findFirst({
    where: { id: sessioId, projecteId: seguiment.projecteId, grupId: seguiment.grupId, bloquejada: false },
    select: { id: true },
  });
  if (!sessio) return { error: "La sessió no existeix o està bloquejada." };

  const alumne = await prisma.alumnePersonal.findFirst({
    where: { id: alumneId, quadernId: seguiment.quadernId },
    select: { id: true },
  });
  if (!alumne) return { error: "L'alumne no pertany al seguiment." };

  const clau = { itemId, sessioId, alumneId };
  if (brut === "") {
    await prisma.seguimentNota.deleteMany({ where: clau });
    return { ok: true };
  }

  let dades: { valor: number | null; codi: string | null };
  if (seguiment.tipusNota === "QUALIFICABLE") {
    if (!CODIS_SEGUIMENT_QUALIFICABLE.some((item) => item.codi === brut)) return { error: "El codi de qualificació no és vàlid." };
    dades = { valor: null, codi: brut };
  } else {
    const valor = Number(brut.replace(",", "."));
    if (!Number.isFinite(valor) || valor < NOTA_NUMERICA_MINIMA || valor > NOTA_NUMERICA_MAXIMA) {
      return { error: `La nota ha d'estar entre ${NOTA_NUMERICA_MINIMA} i ${NOTA_NUMERICA_MAXIMA}.` };
    }
    dades = { valor: Math.round(valor * 100) / 100, codi: null };
  }

  await prisma.seguimentNota.upsert({
    where: { itemId_sessioId_alumneId: clau },
    create: { ...clau, ...dades },
    update: dades,
  });
  return { ok: true };
}

// Mitjana de totes les notes de cada alumne (escala 0–10) desada a les avaluacions escollides del quadern de projecte.
// Els alumnes del seguiment són els del quadern de projecte, així que s'associen directament per id.
export async function passarNotesSeguimentAFinalAction(formData: FormData) {
  const seguimentId = String(formData.get("seguimentId") || "");
  const avaluacioIds = [...new Set(formData.getAll("avaluacioIds").map(String).filter(Boolean))];
  const seguiment = await seguimentDelEspai(seguimentId);
  if (!seguiment) return { error: "El seguiment no existeix." };
  if (avaluacioIds.length === 0) return { error: "Cal escollir almenys una avaluació de destí." };

  const avaluacions = await prisma.avaluacioPersonal.findMany({
    where: { id: { in: avaluacioIds }, quadernId: seguiment.quadernId },
    select: {
      id: true,
      puntuacioMaxima: true,
      activitat: { select: { tipus: true } },
    },
  });
  if (avaluacions.length !== avaluacioIds.length) return { error: "Alguna avaluació no pertany al projecte." };
  if (avaluacions.some((avaluacio) => avaluacio.activitat?.tipus === "FET_NO_FET")) {
    return { error: "Les activitats fet/no fet no poden rebre la nota del seguiment." };
  }

  const alumnes = await prisma.alumnePersonal.findMany({
    where: { quadernId: seguiment.quadernId },
    select: { id: true, notesSeguiment: { where: { item: { seguimentId } }, select: { valor: true, codi: true } } },
  });

  const operacions = [];
  for (const alumne of alumnes) {
    const mitjana = mitjanaNotes(
      alumne.notesSeguiment.map((nota) => valorSeguimentEscala10({ codi: nota.codi, valor: nota.valor?.toNumber() ?? null })),
    );
    if (mitjana === null) continue;

    for (const avaluacio of avaluacions) {
      const tipus = avaluacio.activitat?.tipus;
      const dades = valorPerAvaluacio(
        mitjana,
        tipus === "QUALIFICABLE" || tipus === "NUMERICA" ? tipus : null,
        avaluacio.puntuacioMaxima.toNumber(),
      );
      operacions.push(
        prisma.notaPersonal.upsert({
          where: { avaluacioId_alumneId: { avaluacioId: avaluacio.id, alumneId: alumne.id } },
          create: { avaluacioId: avaluacio.id, alumneId: alumne.id, ...dades },
          update: dades,
        }),
      );
    }
  }

  await prisma.$transaction(operacions);
  revalidatePath("/quaderns-personals");
  return { ok: true, desades: operacions.length };
}
