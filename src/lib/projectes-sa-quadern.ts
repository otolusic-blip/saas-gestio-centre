import { prisma } from "@/lib/prisma";
import { PUNTUACIO_PER_TIPUS } from "@/lib/avaluacio-codis";

// Garanteix que el projecte té un quadern virtual amb els alumnes dels seus grups
// i una pestanya al quadern "Nom del projecte (Grup)". És idempotent: es pot cridar a cada càrrega.
export async function assegurarQuadernProjecte(projecteId: string) {
  const projecte = await prisma.projecteSA.findUnique({
    where: { id: projecteId },
    select: {
      id: true,
      nom: true,
      espaiId: true,
      quadern: { select: { id: true, nom: true } },
      grups: {
        orderBy: { grup: { nom: "asc" } },
        select: { grup: { select: { nom: true, alumnes: { select: { nom: true } } } } },
      },
      activitats: { select: { id: true, nom: true, tipus: true, avaluacioPersonalId: true } },
    },
  });
  if (!projecte) return null;

  const nomQuadern = `${projecte.nom} (${projecte.grups.map((item) => item.grup.nom).join(", ")})`;

  let quadern = projecte.quadern;
  if (!quadern) {
    quadern = await prisma.quadernPersonal.create({
      data: { espaiId: projecte.espaiId, nom: nomQuadern, projecteId: projecte.id },
      select: { id: true, nom: true },
    });
  } else if (quadern.nom !== nomQuadern) {
    await prisma.quadernPersonal.update({
      where: { id: quadern.id },
      data: { nom: nomQuadern },
    });
  }

  const alumnesQuadern = await prisma.alumnePersonal.findMany({
    where: { quadernId: quadern.id },
    select: { nom: true },
  });
  const nomsExistents = new Set(alumnesQuadern.map((alumne) => alumne.nom));
  const nomsGrups = new Set(
    projecte.grups.flatMap((item) => item.grup.alumnes.map((alumne) => alumne.nom)),
  );
  const nousAlumnes = [...nomsGrups].filter((nom) => !nomsExistents.has(nom));
  if (nousAlumnes.length > 0) {
    await prisma.alumnePersonal.createMany({
      data: nousAlumnes.map((nom) => ({ quadernId: quadern.id, nom })),
    });
  }

  for (const activitat of projecte.activitats) {
    if (activitat.avaluacioPersonalId) continue;
    const avaluacio = await prisma.avaluacioPersonal.create({
      data: {
        quadernId: quadern.id,
        nom: activitat.nom,
        puntuacioMaxima: PUNTUACIO_PER_TIPUS[activitat.tipus],
      },
      select: { id: true },
    });
    await prisma.projecteSAActivitat.update({
      where: { id: activitat.id },
      data: { avaluacioPersonalId: avaluacio.id },
    });
  }

  return quadern.id;
}
