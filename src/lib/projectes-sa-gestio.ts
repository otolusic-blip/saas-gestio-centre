import { prisma } from "@/lib/prisma";
import { generarPlanificacio } from "@/lib/projectes-sa-planificacio";
import { candidatsDocentsProjecte, correctorsDelProjecte } from "@/lib/projectes-sa-docents";
import { assegurarQuadernProjecte } from "@/lib/projectes-sa-quadern";

// Carrega les dades de gestió d'un projecte de l'espai personal (activitats, competències, docents i planificació).
export async function carregarDadesProjecte(projecteId: string, espaiId: string) {
  const projecte = await prisma.projecteSA.findFirst({
    where: { id: projecteId, espaiId },
    select: {
      id: true,
      nom: true,
      dataInici: true,
      dataFi: true,
      grups: {
        select: {
          grup: {
            select: {
              nom: true,
              materies: { select: { materiaCurricularId: true, materia: { select: { nom: true } } } },
            },
          },
        },
      },
      materies: { select: { materiaCurricularId: true, materia: { select: { nom: true } } } },
      competencies: { select: { competenciaId: true } },
      activitats: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          nom: true,
          tipus: true,
          correctorCompteId: true,
          materiaCurricularId: true,
          corrector: { select: { email: true } },
          competencies: { select: { competenciaId: true } },
        },
      },
      membres: { select: { compteId: true } },
    },
  });
  if (!projecte) return null;

  // Crea les files de planificació que encara no existeixen segons els horaris dels grups.
  await generarPlanificacio(projecte.id);
  // Crea el quadern virtual del projecte i les columnes de les activitats que encara no en tenen.
  await assegurarQuadernProjecte(projecte.id);

  const sessions = await prisma.projecteSASessio.findMany({
    where: { projecteId: projecte.id },
    orderBy: [{ data: "asc" }, { horaInici: "asc" }],
    select: {
      id: true,
      data: true,
      horaInici: true,
      horaFi: true,
      bloquejada: true,
      activitatId: true,
      contingut: true,
      grup: { select: { nom: true } },
    },
  });

  const materiesGrups = new Map<string, string>();
  for (const item of projecte.grups) {
    for (const materia of item.grup.materies) materiesGrups.set(materia.materiaCurricularId, materia.materia.nom);
  }
  const materiaIds = [...materiesGrups.keys()];
  const competencies = await prisma.competenciaEspecifica.findMany({
    where: { materiaCurricularId: { in: materiaIds } },
    orderBy: [{ materiaCurricular: { ordre: "asc" } }, { ordre: "asc" }],
    select: {
      id: true,
      codi: true,
      descripcio: true,
      materiaCurricular: { select: { nom: true } },
    },
  });

  const correctors = await correctorsDelProjecte(projecte.id);
  const candidats = await candidatsDocentsProjecte(espaiId);

  return {
    projecte: {
      id: projecte.id,
      nom: projecte.nom,
      dataInici: projecte.dataInici.toISOString().slice(0, 10),
      dataFi: projecte.dataFi.toISOString().slice(0, 10),
      grupsNoms: projecte.grups.map((item) => item.grup.nom),
      competenciaIds: projecte.competencies.map((item) => item.competenciaId),
    },
    materiesDisponibles: [...materiesGrups.entries()].map(([id, nom]) => ({ id, nom })),
    materiesProjecte: projecte.materies.map((item) => ({ id: item.materiaCurricularId, nom: item.materia.nom })),
    competencies: competencies.map((competencia) => ({
      id: competencia.id,
      codi: competencia.codi,
      descripcio: competencia.descripcio,
      materiaNom: competencia.materiaCurricular.nom,
    })),
    activitats: projecte.activitats.map((activitat) => ({
      id: activitat.id,
      nom: activitat.nom,
      tipus: activitat.tipus,
      materiaCurricularId: activitat.materiaCurricularId,
      competenciaIds: activitat.competencies.map((item) => item.competenciaId),
      correctorCompteId: activitat.correctorCompteId,
      correctorEmail: activitat.corrector?.email ?? null,
    })),
    correctors,
    membreIds: projecte.membres.map((item) => item.compteId),
    candidats,
    sessions: sessions.map((sessio) => ({
      id: sessio.id,
      data: sessio.data.toISOString().slice(0, 10),
      grupNom: sessio.grup.nom,
      horaInici: sessio.horaInici,
      horaFi: sessio.horaFi,
      bloquejada: sessio.bloquejada,
      activitatId: sessio.activitatId,
      contingut: sessio.contingut ?? "",
    })),
  };
}

// Carrega els grups i les competències necessàries per crear un projecte o situació d'aprenentatge.
export async function carregarDadesCreacio(espaiId: string) {
  const grups = await prisma.grupPersonal.findMany({
    where: { espaiId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nom: true,
      materies: { select: { materiaCurricularId: true, materia: { select: { nom: true } } } },
    },
  });

  const materiaIds = [...new Set(grups.flatMap((grup) => grup.materies.map((item) => item.materiaCurricularId)))];
  const competencies = await prisma.competenciaEspecifica.findMany({
    where: { materiaCurricularId: { in: materiaIds } },
    orderBy: [{ materiaCurricular: { ordre: "asc" } }, { ordre: "asc" }],
    select: {
      id: true,
      codi: true,
      descripcio: true,
      materiaCurricularId: true,
      materiaCurricular: { select: { nom: true } },
    },
  });

  return {
    grups: grups.map((grup) => ({
      id: grup.id,
      nom: grup.nom,
      materies: grup.materies.map((item) => ({ id: item.materiaCurricularId, nom: item.materia.nom })),
    })),
    competencies: competencies.map((competencia) => ({
      id: competencia.id,
      codi: competencia.codi,
      descripcio: competencia.descripcio,
      materiaId: competencia.materiaCurricularId,
      materiaNom: competencia.materiaCurricular.nom,
    })),
  };
}
