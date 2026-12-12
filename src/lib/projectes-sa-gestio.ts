import { prisma } from "@/lib/prisma";
import { candidatsDocentsProjecte, correctorsDelProjecte } from "@/lib/projectes-sa-docents";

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
              id: true,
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

  const materiesGrups = new Map<string, string>();
  for (const item of projecte.grups) {
    for (const materia of item.grup.materies) materiesGrups.set(materia.materiaCurricularId, materia.materia.nom);
  }
  const materiaIds = [...materiesGrups.keys()];

  // Consultes independents: s'executen en paral·lel per reduir el temps de càrrega.
  const [sessions, competencies, correctors, candidats, rubriquesDb, quadernProjecte] = await Promise.all([
    prisma.projecteSASessio.findMany({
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
    }),
    prisma.competenciaEspecifica.findMany({
      where: { materiaCurricularId: { in: materiaIds } },
      orderBy: [{ materiaCurricular: { ordre: "asc" } }, { ordre: "asc" }],
      select: {
        id: true,
        codi: true,
        descripcio: true,
        materiaCurricular: { select: { nom: true } },
      },
    }),
    correctorsDelProjecte(projecte.id),
    candidatsDocentsProjecte(espaiId),
    prisma.rubrica.findMany({
      where: { projecteId: projecte.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        nom: true,
        mode: true,
        activitats: { select: { activitatId: true } },
        items: {
          orderBy: { ordre: "asc" },
          select: {
            id: true,
            nom: true,
            competenciaId: true,
            excelent: true,
            notable: true,
            suficient: true,
            insuficient: true,
            pes: true,
            notes: {
              orderBy: { alumneId: "asc" },
              select: { alumneId: true, nivell: true },
            },
          },
        },
      },
    }),
    prisma.quadernPersonal.findFirst({
      where: { projecteId: projecte.id },
      select: {
        id: true,
        alumnes: { orderBy: [{ cognoms: "asc" }, { nom: "asc" }], select: { id: true, nom: true, cognoms: true } },
        seguiments: {
          orderBy: { createdAt: "asc" },
          select: { id: true, nom: true, grupId: true, tipusNota: true, grup: { select: { nom: true } } },
        },
      },
    }),
  ]);

  return {
    projecte: {
      id: projecte.id,
      nom: projecte.nom,
      dataInici: projecte.dataInici.toISOString().slice(0, 10),
      dataFi: projecte.dataFi.toISOString().slice(0, 10),
      grupsNoms: projecte.grups.map((item) => item.grup.nom),
      competenciaIds: projecte.competencies.map((item) => item.competenciaId),
    },
    grups: projecte.grups.map((item) => ({ id: item.grup.id, nom: item.grup.nom })),
    seguiments: (quadernProjecte?.seguiments ?? []).map((seguiment) => ({
      id: seguiment.id,
      nom: seguiment.nom,
      grupNom: seguiment.grup.nom,
      tipusNota: seguiment.tipusNota,
    })),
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
    rubriques: rubriquesDb.map((rubrica) => ({
      id: rubrica.id,
      nom: rubrica.nom,
      mode: rubrica.mode as "SEPARADA" | "COMBINADA",
      activitatIds: rubrica.activitats.map((item) => item.activitatId),
      items: rubrica.items.map((item) => ({
        id: item.id,
        nom: item.nom,
        competenciaId: item.competenciaId,
        excelent: item.excelent,
        notable: item.notable,
        suficient: item.suficient,
        insuficient: item.insuficient,
        pes: Number(item.pes),
        nivells: Object.fromEntries(item.notes.map((nota) => [nota.alumneId, Number(nota.nivell)])),
      })),
    })),
    alumnes: quadernProjecte?.alumnes ?? [],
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
