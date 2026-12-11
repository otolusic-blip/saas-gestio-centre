"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import type { TipusAvaluacioSA } from "@prisma/client";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { candidatsDocentsProjecte, correctorsDelProjecte } from "@/lib/projectes-sa-docents";
import { sincronitzarProjecte } from "@/lib/sincronitzacio-quaderns";
import { PUNTUACIO_PER_TIPUS } from "@/lib/avaluacio-codis";
import { esColorQuadern } from "@/lib/quadern-colors";

const FORMAT_DATA = /^\d{4}-\d{2}-\d{2}$/;

// Retorna el projecte només si pertany a l'espai personal de la sessió.
async function projecteDelEspai(projecteId: string) {
  const espai = await obtenirEspaiPersonal();
  return prisma.projecteSA.findFirst({
    where: { id: projecteId, espaiId: espai.id },
    select: { id: true, espaiId: true },
  });
}

// Retorna les matèries que es poden escollir com a avaluables: les dels grups del projecte.
async function materiesDisponiblesProjecte(projecteId: string) {
  const grups = await prisma.projecteSAGrup.findMany({
    where: { projecteId },
    select: { grup: { select: { materies: { select: { materiaCurricularId: true } } } } },
  });
  return new Set(grups.flatMap((item) => item.grup.materies.map((materia) => materia.materiaCurricularId)));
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

  // El projecte només treballa matèries que tinguin els grups escollits.
  const materiaIds = [...new Set(formData.getAll("materiaIds").map(String).filter(Boolean))];
  if (materiaIds.length === 0) {
    return { error: "Cal seleccionar almenys una matèria del grup." };
  }
  if (!materiaIds.every((id) => materiesDelsGrups.has(id))) {
    return { error: "Alguna de les matèries seleccionades no pertany als grups escollits." };
  }

  // Les competències són opcionals i només poden ser de les matèries triades.
  const competenciaIds = [...new Set(formData.getAll("competenciaIds").map(String).filter(Boolean))];
  if (competenciaIds.length > 0) {
    const competencies = await prisma.competenciaEspecifica.findMany({
      where: { id: { in: competenciaIds } },
      select: { id: true, materiaCurricularId: true },
    });
    const valides = competencies.every((competencia) => materiaIds.includes(competencia.materiaCurricularId));
    if (competencies.length !== competenciaIds.length || !valides) {
      return { error: "Alguna de les competències seleccionades no pertany a les matèries escollides." };
    }
  }

  const projecte = await prisma.projecteSA.create({
    data: {
      espaiId: espai.id,
      nom,
      dataInici,
      dataFi,
      grups: { create: grupIds.map((grupId) => ({ grupId })) },
      materies: { create: materiaIds.map((materiaCurricularId) => ({ materiaCurricularId })) },
      competencies: { create: competenciaIds.map((competenciaId) => ({ competenciaId })) },
    },
    select: { id: true },
  });
  await sincronitzarProjecte(projecte.id);

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

type DadesActivitat = {
  nom: string;
  tipus: TipusAvaluacioSA;
  competenciaIds: string[];
  materiaCurricularId: string;
  correctorCompteId: string;
};

// Valida el formulari d'una activitat (creació o edició) i en retorna les dades netes.
async function dadesActivitatValides(
  projecteId: string,
  formData: FormData,
): Promise<{ error: string } | { dades: DadesActivitat }> {
  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) {
    return { error: "El nom de l'activitat és obligatori i no pot superar els 100 caràcters." };
  }

  const tipus = String(formData.get("tipus") || "");
  if (tipus !== "FET_NO_FET" && tipus !== "QUALIFICABLE" && tipus !== "NUMERICA") {
    return { error: "Cal escollir un tipus d'avaluació vàlid." };
  }

  const competenciaIds = [...new Set(formData.getAll("competenciaIds").map(String).filter(Boolean))];
  if (competenciaIds.length === 0) {
    return { error: "Cal seleccionar almenys una competència treballada." };
  }
  if (!(await competenciesValidesPerAlProjecte(projecteId, competenciaIds))) {
    return { error: "Alguna de les competències seleccionades no pertany al projecte." };
  }

  // La matèria ha de ser una de les matèries avaluables del projecte. Si només n'hi ha una, s'assigna automàticament.
  const materiesProjecte = await prisma.projecteSAMateria.findMany({
    where: { projecteId },
    select: { materiaCurricularId: true },
  });
  if (materiesProjecte.length === 0) {
    return { error: "Primer cal afegir una matèria avaluable a la configuració general del projecte." };
  }
  const materiaSolicitada = String(formData.get("materiaCurricularId") || "");
  const materiaCurricularId =
    materiesProjecte.length === 1 ? materiesProjecte[0].materiaCurricularId : materiaSolicitada;
  if (!materiesProjecte.some((item) => item.materiaCurricularId === materiaCurricularId)) {
    return { error: "Cal escollir una matèria avaluable del projecte." };
  }

  const correctorCompteId = String(formData.get("correctorCompteId") || "");
  const correctorsPermesos = await correctorsDelProjecte(projecteId);
  if (!correctorsPermesos.some((corrector) => corrector.id === correctorCompteId)) {
    return { error: "Cal escollir un docent corrector del projecte." };
  }

  return {
    dades: {
      nom,
      tipus: tipus as TipusAvaluacioSA,
      competenciaIds,
      materiaCurricularId,
      correctorCompteId,
    },
  };
}

export async function afegirActivitatSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const validacio = await dadesActivitatValides(projecteId, formData);
  if ("error" in validacio) return validacio;
  const { nom, tipus, competenciaIds, materiaCurricularId, correctorCompteId } = validacio.dades;

  await prisma.projecteSAActivitat.create({
    data: {
      projecteId,
      nom,
      tipus,
      correctorCompteId,
      materiaCurricularId,
      competencies: { create: competenciaIds.map((competenciaId) => ({ competenciaId })) },
    },
  });
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function actualitzarActivitatSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const activitatId = String(formData.get("activitatId") || "");
  const activitat = await prisma.projecteSAActivitat.findFirst({
    where: { id: activitatId, projecteId },
    select: { id: true, tipus: true, avaluacioPersonalId: true },
  });
  if (!activitat) return { error: "No s'ha trobat l'activitat." };

  const validacio = await dadesActivitatValides(projecteId, formData);
  if ("error" in validacio) return validacio;
  const { nom, tipus, competenciaIds, materiaCurricularId, correctorCompteId } = validacio.dades;

  // El tipus determina el format de les notes (codis o valor numèric): només es pot canviar si no n'hi ha.
  if (tipus !== activitat.tipus && activitat.avaluacioPersonalId) {
    const notes = await prisma.notaPersonal.count({
      where: {
        avaluacioId: activitat.avaluacioPersonalId,
        OR: [{ valor: { not: null } }, { codi: { not: null } }],
      },
    });
    if (notes > 0) {
      return { error: "No es pot canviar el tipus d'una activitat que ja té notes." };
    }
  }

  await prisma.projecteSAActivitat.update({
    where: { id: activitatId },
    data: {
      nom,
      tipus,
      correctorCompteId,
      materiaCurricularId,
      competencies: {
        deleteMany: {},
        create: competenciaIds.map((competenciaId) => ({ competenciaId })),
      },
    },
  });
  // La columna del quadern segueix el nom i la puntuació màxima de l'activitat.
  if (activitat.avaluacioPersonalId) {
    await prisma.avaluacioPersonal.update({
      where: { id: activitat.avaluacioPersonalId },
      data: { nom, puntuacioMaxima: PUNTUACIO_PER_TIPUS[tipus] },
    });
  }
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function afegirMateriaProjecteSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const materiaCurricularId = String(formData.get("materiaCurricularId") || "");
  const disponibles = await materiesDisponiblesProjecte(projecteId);
  if (!disponibles.has(materiaCurricularId)) {
    return { error: "La matèria no pertany a cap dels grups del projecte." };
  }

  await prisma.projecteSAMateria.upsert({
    where: { projecteId_materiaCurricularId: { projecteId, materiaCurricularId } },
    create: { projecteId, materiaCurricularId },
    update: {},
  });
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function eliminarMateriaProjecteSAAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const projecte = await projecteDelEspai(projecteId);
  if (!projecte) return { error: "No s'ha trobat el projecte." };

  const materiaCurricularId = String(formData.get("materiaCurricularId") || "");
  const activitatsAmbMateria = await prisma.projecteSAActivitat.count({
    where: { projecteId, materiaCurricularId },
  });
  if (activitatsAmbMateria > 0) {
    return { error: "No pots eliminar una matèria que té activitats assignades." };
  }

  await prisma.projecteSAMateria.deleteMany({ where: { projecteId, materiaCurricularId } });
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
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
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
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
  await sincronitzarProjecte(projecteId);

  revalidatePath("/quaderns-personals");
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

  // El text només es modifica quan el formulari l'envia explícitament.
  const contingutRaw = formData.get("contingut");
  const contingut = contingutRaw === null ? undefined : String(contingutRaw).trim().slice(0, 500) || null;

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
    data: { bloquejada, activitatId, ...(contingut !== undefined && { contingut }) },
  });

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function actualitzarColorQuadernAction(formData: FormData) {
  const projecteId = String(formData.get("projecteId") || "");
  const color = String(formData.get("color") || "");
  if (!esColorQuadern(color)) return { error: "El color seleccionat no és vàlid." };
  if (!(await projecteDelEspai(projecteId))) return { error: "No s'ha trobat el projecte." };

  await prisma.quadernPersonal.update({ where: { projecteId }, data: { color } });

  revalidatePath("/quaderns-personals");
  return { ok: true };
}
