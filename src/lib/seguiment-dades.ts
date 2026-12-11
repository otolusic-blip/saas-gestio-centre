import { prisma } from "@/lib/prisma";
import type { TipusNotaSeguiment } from "@/lib/seguiment";

export type DadesSeguiment = NonNullable<Awaited<ReturnType<typeof carregarDadesSeguiment>>>;

// Dades d'un seguiment individual: sessions no bloquejades amb grup (columnes), ítems, alumnes i notes.
// Els alumnes i les avaluacions de destí són els del quadern d'avaluació del projecte, agrupades per matèria.
export async function carregarDadesSeguiment(seguimentId: string, espaiId: string) {
  const seguiment = await prisma.seguimentIndividual.findFirst({
    where: { id: seguimentId, quadern: { espaiId } },
    select: {
      id: true,
      nom: true,
      quadernId: true,
      tipusNota: true,
      projecte: { select: { id: true, nom: true } },
      grup: { select: { id: true, nom: true } },
      items: { orderBy: { ordre: "asc" }, select: { id: true, nom: true, ordre: true } },
      quadern: {
        select: {
          alumnes: {
            orderBy: [{ cognoms: "asc" }, { nom: "asc" }],
            select: {
              id: true,
              nom: true,
              cognoms: true,
              notesSeguiment: {
                where: { item: { seguimentId } },
                select: { itemId: true, sessioId: true, valor: true, codi: true },
              },
            },
          },
          avaluacions: {
            orderBy: { data: "asc" },
            select: {
              id: true,
              nom: true,
              puntuacioMaxima: true,
              activitat: {
                select: {
                  tipus: true,
                  materiaCurricularId: true,
                  materia: { select: { nom: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!seguiment) return null;

  const sessions = await prisma.projecteSASessio.findMany({
    where: {
      projecteId: seguiment.projecte.id,
      grupId: seguiment.grup.id,
      bloquejada: false,
      NOT: { horaInici: "" },
    },
    orderBy: [{ data: "asc" }, { horaInici: "asc" }],
    select: { id: true, data: true, horaInici: true, horaFi: true },
  });

  const destinacions = new Map<string, { materiaId: string | null; materiaNom: string; avaluacions: { id: string; nom: string; tipus: "QUALIFICABLE" | "NUMERICA" | "FET_NO_FET" | null; puntuacioMaxima: number }[] }>();
  for (const avaluacio of seguiment.quadern.avaluacions) {
    const tipus = avaluacio.activitat?.tipus ?? null;
    if (tipus === "FET_NO_FET") continue;
    const materiaId = avaluacio.activitat?.materiaCurricularId ?? null;
    const clau = materiaId ?? "";
    const grup = destinacions.get(clau) ?? {
      materiaId,
      materiaNom: avaluacio.activitat?.materia?.nom ?? "Sense matèria",
      avaluacions: [],
    };
    grup.avaluacions.push({ id: avaluacio.id, nom: avaluacio.nom, tipus, puntuacioMaxima: avaluacio.puntuacioMaxima.toNumber() });
    destinacions.set(clau, grup);
  }

  return {
    seguimentId: seguiment.id,
    quadernId: seguiment.quadernId,
    nom: seguiment.nom,
    projecte: seguiment.projecte,
    grup: seguiment.grup,
    tipusNota: seguiment.tipusNota as TipusNotaSeguiment,
    items: seguiment.items,
    sessions: sessions.map((sessio) => ({
      id: sessio.id,
      data: sessio.data.toISOString().slice(0, 10),
      horaInici: sessio.horaInici,
      horaFi: sessio.horaFi,
    })),
    alumnes: seguiment.quadern.alumnes.map((alumne) => ({
      id: alumne.id,
      nom: alumne.nom,
      cognoms: alumne.cognoms ?? "",
    })),
    // Clau: `${itemId}|${sessioId}|${alumneId}`.
    notes: Object.fromEntries(
      seguiment.quadern.alumnes.flatMap((alumne) =>
        alumne.notesSeguiment.map((nota) => [
          `${nota.itemId}|${nota.sessioId}|${alumne.id}`,
          { valor: nota.valor?.toNumber() ?? null, codi: nota.codi },
        ]),
      ),
    ),
    destinacions: [...destinacions.values()],
  };
}
