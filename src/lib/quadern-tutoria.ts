import { prisma } from "@/lib/prisma";

// Garanteix que un quadern de seguiment tutorial té els alumnes del seu grup.
// Només afegeix els que falten (per nom), així que es pot cridar a cada càrrega.
export async function assegurarAlumnesQuadernTutoria(quadernId: string) {
  const quadern = await prisma.quadernPersonal.findUnique({
    where: { id: quadernId },
    select: {
      tipus: true,
      grupId: true,
      alumnes: { select: { nom: true } },
    },
  });
  if (!quadern || quadern.tipus !== "TUTORIA" || !quadern.grupId) return;

  const alumnesGrup = await prisma.alumneGrupPersonal.findMany({
    where: { grupId: quadern.grupId },
    select: { nom: true },
  });
  const nomsExistents = new Set(quadern.alumnes.map((alumne) => alumne.nom));
  const nousAlumnes = alumnesGrup.filter((alumne) => !nomsExistents.has(alumne.nom));
  if (nousAlumnes.length > 0) {
    await prisma.alumnePersonal.createMany({
      data: nousAlumnes.map((alumne) => ({ quadernId, nom: alumne.nom })),
    });
  }
}
