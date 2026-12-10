"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import type { TipusAvaluacioSA } from "@prisma/client";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { candidatsDocentsProjecte } from "@/lib/projectes-sa-docents";

const FORMAT_DATA = /^\d{4}-\d{2}-\d{2}$/;

// Retorna el projecte només si pertany a l'espai personal de la sessió.
async function projecteDelEspai(projecteId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.projecteSA.findFirst({
    where: { id: projecteId, espaiId: espai.id },
    select: { id: true, espaiId: true },
  });
}

// Comprova que totes les competències pertanyen a matèries dels grups del projecte.
async function competenciesValidesPerAlProjecte(projecteId: string, competenciaIds: string[]) {
  const grups = await prisma.projecteSAGrup.findMany({
    where: { projecteId },
    select: { grup: { select: { materies: { select: { materiaCurricularId: true } } } } },
  });
  const materies = new Set(
    grups.flatMap((item) => item.grup.materies.map((materia) => materia.materiaCurricularId)),
  );
  const competencies = await prisma.competenciaEspecifica.findMany({
    where: { id: { in: competenciaIds } },
    select: { materiaCurricularId: true },
  });
  return (
    competencies.length === competenciaIds.length &&
    competencies.every((competencia) => materies.has(competencia.materiaCurricularId))
  );
}

function dataDeFormulari(valor: string) {
  if (!FORMAT_DATA.test(valor)) return null;
  const data = new Date(`${valor}T00:00:00.000Z`);
  return Number.isNaN(data.getTime()) ? null : data;
}

export async function crearProjecteSAAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();

  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) {
    return { error: "El nom del projecte és obligatori i no pot superar els 100 caràcters." };
  }

  const dataInici = dataDeFormulari(String(formData.get("dataInici") || ""));
  const dataFi = dataDeFormulari(String(formData.get("dataFi") || ""));
  if (!dataInici || !dataFi) {
    return { error: "Cal indicar un període de treball vàlid." };
  }
  if (dataFi < dataInici) {
    return { error: "La data de fi no pot ser anterior a la data d'inici." };
  }

  const grupIds = [...new Set(formData.getAll("grupIds").map(String).filter(Boolean))];
  if (grupIds.length === 0) {
    return { error: "Cal seleccionar almenys un grup." };
  }
  const grups = await prisma.grupPersonal.findMany({
    where: { id: { in: grupIds }, espaiId: espai.id },
    select: { id: true, materies: { select: { materiaCurricularId: true } } },
  });
  if (grups.length !== grupIds.length) {
    return { error: "Algun dels grups seleccionats no és vàlid." };
  }
  const materiesDelsGrups = new Set(
    grups.flatMap((grup) => grup.materies.map((item) => item.materiaCurricularId)),
  );

  // Només es poden triar competències de les matèries dels grups seleccionats.
  const competenciaIds = [...new Set(formData.getAll("competenciaIds").map(String).filter(Boolean))];
  if (competenciaIds.length === 0) {
    return { error: "Cal seleccionar almenys una competència." };
  }
  const competencies = await prisma.competenciaEspecifica.findMany({
    where: { id: { in: competenciaIds } },
    select: { id: true, materiaCurricularId: true },
  });
  const valides = competencies.every((competencia) => materiesDelsGrups.has(competencia.materiaCurricularId));
  if (competencies.length !== competenciaIds.length || !valides) {
    return { error: "Alguna de les competències seleccionades no pertany als grups escollits." };
  }

  await prisma.projecteSA.create({
    data: {
      espaiId: espai.id,
      nom,
      dataInici,
      dataFi,
      grups: { create: grupIds.map((grupId) => ({ grupId })) },
      competencies: { create: competenciaIds.map((competenciaId) => ({ competenciaId })) },
    },
  });

  revalidatePath("/projectes", "layout");
  return { ok: true };
}

export async function afegirActivitatSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) {
    return { error: "El nom de l'activitat és obligatori i no pot superar els 100 caràcters." };
  }

  const tipus = String(formData.get("tipus") || "");
  if (tipus !== "FET_NO_FET" && tipus !== "NUMERICA") {
    return { error: "Cal escollir un tipus d'avaluació vàlid." };
  }

  await prisma.projecteSAActivitat.create({
    data: { projecteId, nom, tipus: tipus as TipusAvaluacioSA },
  });

  revalidatePath(`/projectes/gestio/${projecteId}`);
  return { ok: true };
}

export async function actualitzarCompetenciesSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const competenciaIds = [...new Set(formData.getAll("competenciaIds").map(String).filter(Boolean))];
  if (competenciaIds.length === 0) {
    return { error: "Cal seleccionar almenys una competència." };
  }
  if (!(await competenciesValidesPerAlProjecte(projecteId, competenciaIds))) {
    return { error: "Alguna de les competències seleccionades no pertany als grups del projecte." };
  }

  await prisma.$transaction([
    prisma.projecteSACompetencia.deleteMany({ where: { projecteId } }),
    prisma.projecteSACompetencia.createMany({
      data: competenciaIds.map((competenciaId) => ({ projecteId, competenciaId })),
    }),
  ]);

  revalidatePath(`/projectes/gestio/${projecteId}`);
  return { ok: true };
}

export async function actualitzarDocentsSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const espai = await obtenirEspaiPersonal();
  const candidats = await candidatsDocentsProjecte(espai.id);
  if (candidats.length === 0) {
    return { error: "Només pots afegir docents si el teu compte pertany a un grup de docents." };
  }

  const compteIds = [...new Set(formData.getAll("compteIds").map(String).filter(Boolean))];
  const permesos = new Set(candidats.map((candidat) => candidat.id));
  if (!compteIds.every((id) => permesos.has(id))) {
    return { error: "Algun dels docents seleccionats no pertany als teus grups de docents." };
  }

  await prisma.$transaction([
    prisma.projecteSAMembre.deleteMany({ where: { projecteId } }),
    prisma.projecteSAMembre.createMany({
      data: compteIds.map((compteId) => ({ projecteId, compteId })),
    }),
  ]);

  revalidatePath(`/projectes/gestio/${projecteId}`);
  return { ok: true };
}

export async function actualitzarSessioSAAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();
  const sessioId = String(formData.get("sessioId") || "");
  const sessio = await prisma.projecteSASessio.findFirst({
    where: { id: sessioId, projecte: { espaiId: espai.id } },
    select: { projecteId: true, horaInici: true },
  });
  if (!sessio) return { error: "No s'ha trobat la sessió." };

  // Els dies sense classe del grup sempre estan bloquejats i no tenen activitat.
  const diaSenseClasse = sessio.horaInici === "";
  const bloquejada = diaSenseClasse || formData.get("bloquejada") === "true";

  let activitatId: string | null = String(formData.get("activitatId") || "") || null;
  if (activitatId && bloquejada) activitatId = null;
  if (activitatId) {
    const activitat = await prisma.projecteSAActivitat.findFirst({
      where: { id: activitatId, projecteId: sessio.projecteId },
      select: { id: true },
    });
    if (!activitat) return { error: "L'activitat seleccionada no pertany a aquest projecte." };
  }

  await prisma.projecteSASessio.update({
    where: { id: sessioId },
    data: { bloquejada, activitatId },
  });

  revalidatePath(`/projectes/gestio/${sessio.projecteId}`);
  return { ok: true };
}
