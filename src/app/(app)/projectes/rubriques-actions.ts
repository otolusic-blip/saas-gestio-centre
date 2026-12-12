"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { nivellRubricaValid } from "@/lib/rubriques";
import type { ModeRubrica } from "@/lib/rubriques";

const MAX_ITEMS = 30;

// Retorna la rúbrica només si pertany a un projecte de l'espai personal de la sessió.
async function rubricaDelEspai(rubricaId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.rubrica.findFirst({
    where: { id: rubricaId, projecte: { espaiId: espai.id } },
    select: { id: true, projecteId: true },
  });
}

// Retorna l'ítem només si la seva rúbrica pertany a l'espai personal de la sessió.
async function itemDelEspai(itemId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.rubricaItem.findFirst({
    where: { id: itemId, rubrica: { projecte: { espaiId: espai.id } } },
    select: { id: true, rubricaId: true, rubrica: { select: { projecteId: true } } },
  });
}

// Pesos iguals que sumen 100, amb els decimals ajustats al darrer ítem.
function pesosIguals(quantitat: number) {
  const base = Math.floor(10000 / quantitat) / 100;
  const pesos = Array.from({ length: quantitat }, () => base);
  pesos[quantitat - 1] = Math.round((100 - base * (quantitat - 1)) * 100) / 100;
  return pesos;
}

export async function crearRubricaAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();
  const projecteId = String(formData.get("projecteId") || "");
  const mode = String(formData.get("mode") || "SEPARADA") as ModeRubrica;
  const activitatIds = [...new Set(formData.getAll("activitatIds").map(String).filter(Boolean))];
  const quantitat = Number(formData.get("quantitatItems"));

  if (mode !== "SEPARADA" && mode !== "COMBINADA") return { error: "Mode de rúbrica no vàlid." };
  if (activitatIds.length === 0) return { error: "Cal escollir almenys una activitat." };
  if (mode === "COMBINADA" && activitatIds.length < 2) {
    return { error: "La rúbrica multiactivitat necessita almenys dues activitats." };
  }
  if (!Number.isInteger(quantitat) || quantitat < 1 || quantitat > MAX_ITEMS) {
    return { error: `El nombre d'ítems ha de ser un enter entre 1 i ${MAX_ITEMS}.` };
  }

  const projecte = await prisma.projecteSA.findFirst({
    where: { id: projecteId, espaiId: espai.id },
    select: { id: true },
  });
  if (!projecte) return { error: "El projecte no existeix." };

  const activitats = await prisma.projecteSAActivitat.findMany({
    where: { id: { in: activitatIds }, projecteId },
    select: { id: true, nom: true, tipus: true },
  });
  if (activitats.length !== activitatIds.length) return { error: "Alguna activitat no pertany al projecte." };
  if (activitats.some((activitat) => activitat.tipus === "FET_NO_FET")) {
    return { error: "Les activitats fet/no fet no poden tenir rúbrica." };
  }

  // Separada: una rúbrica per activitat. Combinada: una sola rúbrica amb totes les activitats.
  const grups = mode === "SEPARADA"
    ? activitats.map((activitat) => ({ nom: `Rúbrica ${activitat.nom}`, activitatIds: [activitat.id] }))
    : [{ nom: "Rúbrica multiactivitat", activitatIds }];
  const pesos = pesosIguals(quantitat);

  const creades = [];
  for (const grup of grups) {
    const rubrica = await prisma.rubrica.create({
      data: {
        projecteId,
        nom: grup.nom.slice(0, 100),
        mode,
        activitats: { create: grup.activitatIds.map((activitatId) => ({ activitatId })) },
        items: {
          create: pesos.map((pes, index) => ({
            ordre: index + 1,
            nom: `Ítem ${index + 1}`,
            pes,
          })),
        },
      },
      select: { id: true },
    });
    creades.push(rubrica.id);
  }

  revalidatePath("/quaderns-personals");
  return { ok: true, rubricaId: creades[0] };
}

export async function renomearRubricaAction(formData: FormData) {
  const rubricaId = String(formData.get("rubricaId") || "");
  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) return { error: "El nom de la rúbrica és obligatori i no pot superar els 100 caràcters." };
  if (!(await rubricaDelEspai(rubricaId))) return { error: "La rúbrica no existeix." };

  await prisma.rubrica.update({ where: { id: rubricaId }, data: { nom } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function eliminarRubricaAction(formData: FormData) {
  const rubricaId = String(formData.get("rubricaId") || "");
  if (!(await rubricaDelEspai(rubricaId))) return { error: "La rúbrica no existeix." };

  await prisma.rubrica.delete({ where: { id: rubricaId } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// Desa els textos, la competència i el pes d'un ítem. El pes es mostra com a percentatge (0–100).
export async function desarItemRubricaAction(formData: FormData) {
  const itemId = String(formData.get("itemId") || "");
  const item = await itemDelEspai(itemId);
  if (!item) return { error: "L'ítem no existeix." };

  const pes = Number(formData.get("pes"));
  if (!Number.isFinite(pes) || pes < 0 || pes > 100) return { error: "El pes ha de ser un percentatge entre 0 i 100." };

  const competenciaId = String(formData.get("competenciaId") || "") || null;
  if (competenciaId) {
    const valida = await prisma.projecteSA.findFirst({
      where: { id: item.rubrica.projecteId, competencies: { some: { competenciaId } } },
      select: { id: true },
    });
    if (!valida) return { error: "La competència no pertany al projecte." };
  }

  const text = (camp: string) => String(formData.get(camp) || "").trim().slice(0, 500);
  await prisma.rubricaItem.update({
    where: { id: itemId },
    data: {
      nom: text("nom").slice(0, 100),
      competenciaId,
      excelent: text("excelent"),
      notable: text("notable"),
      suficient: text("suficient"),
      insuficient: text("insuficient"),
      pes,
    },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function afegirItemRubricaAction(formData: FormData) {
  const rubricaId = String(formData.get("rubricaId") || "");
  const rubrica = await rubricaDelEspai(rubricaId);
  if (!rubrica) return { error: "La rúbrica no existeix." };

  const darrer = await prisma.rubricaItem.findFirst({
    where: { rubricaId },
    orderBy: { ordre: "desc" },
    select: { ordre: true },
  });
  const ordre = (darrer?.ordre ?? 0) + 1;
  await prisma.rubricaItem.create({ data: { rubricaId, ordre, nom: `Ítem ${ordre}`, pes: 0 } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function eliminarItemRubricaAction(formData: FormData) {
  const itemId = String(formData.get("itemId") || "");
  if (!(await itemDelEspai(itemId))) return { error: "L'ítem no existeix." };

  await prisma.rubricaItem.delete({ where: { id: itemId } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// Fixa el nivell assolit per un alumne en un ítem. Un nivell buit esborra la valoració.
export async function desarNivellRubricaAction(formData: FormData) {
  const itemId = String(formData.get("itemId") || "");
  const alumneId = String(formData.get("alumneId") || "");
  const nivellValue = formData.get("nivell");
  if (typeof nivellValue !== "string") return { error: "Cal indicar la puntuació." };
  const nivellText = nivellValue.trim();
  const item = await itemDelEspai(itemId);
  if (!item) return { error: "L'ítem no existeix." };

  const alumne = await prisma.alumnePersonal.findFirst({
    where: { id: alumneId, quadern: { projecteId: item.rubrica.projecteId } },
    select: { id: true },
  });
  if (!alumne) return { error: "L'alumne no pertany al quadern del projecte." };

  if (!nivellText) {
    await prisma.rubricaNota.deleteMany({ where: { itemId, alumneId } });
  } else {
    if (!nivellRubricaValid(nivellText)) return { error: "La puntuació ha d'estar entre 0 i 4 i tenir com a màxim dos decimals." };
    const nivell = Number(nivellText);
    await prisma.rubricaNota.upsert({
      where: { itemId_alumneId: { itemId, alumneId } },
      create: { itemId, alumneId, nivell },
      update: { nivell },
      select: { itemId: true },
    });
  }
  revalidatePath("/quaderns-personals");
  return { ok: true };
}
