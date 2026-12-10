import { prisma } from "@/lib/prisma";
import type { FranjaHorari } from "@/lib/personal-schedule";

const MILLISEGONS_DIA = 24 * 60 * 60 * 1000;

// Genera les files de planificació del projecte a partir dels horaris dels grups.
// Cada franja és una fila; un dia laborable sense franja del grup és una fila bloquejada (horaInici buit).
// És idempotent: les files existents es mantenen amb skipDuplicates.
export async function generarPlanificacio(projecteId: string) {
  const projecte = await prisma.projecteSA.findUnique({
    where: { id: projecteId },
    select: {
      dataInici: true,
      dataFi: true,
      grups: { select: { grupId: true, grup: { select: { horari: true } } } },
    },
  });
  if (!projecte) return;

  const inici = projecte.dataInici.getTime();
  const fi = projecte.dataFi.getTime();
  const files: {
    projecteId: string;
    grupId: string;
    data: Date;
    horaInici: string;
    horaFi: string;
    bloquejada: boolean;
  }[] = [];

  for (const { grupId, grup } of projecte.grups) {
    const horari = Array.isArray(grup.horari) ? (grup.horari as unknown as FranjaHorari[]) : [];
    if (horari.length === 0) continue;

    for (let dataMs = inici; dataMs <= fi; dataMs += MILLISEGONS_DIA) {
      const data = new Date(dataMs);
      // getUTCDay: 0 = diumenge; el horari fa servir 1 = dilluns ... 5 = divendres.
      const dia = data.getUTCDay();
      if (dia === 0 || dia === 6) continue;

      const franges = horari.filter((franja) => franja.dia === dia);
      if (franges.length === 0) {
        files.push({ projecteId, grupId, data, horaInici: "", horaFi: "", bloquejada: true });
        continue;
      }
      for (const franja of franges) {
        files.push({
          projecteId,
          grupId,
          data,
          horaInici: franja.inici,
          horaFi: franja.fi,
          bloquejada: false,
        });
      }
    }
  }

  if (files.length > 0) {
    await prisma.projecteSASessio.createMany({ data: files, skipDuplicates: true });
  }
}
