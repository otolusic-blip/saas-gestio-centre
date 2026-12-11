import { prisma } from "@/lib/prisma";
import { assegurarAlumnesQuadernTutoria } from "@/lib/quadern-tutoria";
import { assegurarQuadernProjecte } from "@/lib/projectes-sa-quadern";
import { generarPlanificacio } from "@/lib/projectes-sa-planificacio";

// Aquestes funcions escriuen a la base de dades. Només es cridin des de les accions que canvien
// les dades d'origen (no des de les pàgines de lectura).

// Quadern virtual del projecte, alumnes i planificació de sessions.
export async function sincronitzarProjecte(projecteId: string) {
  await assegurarQuadernProjecte(projecteId);
  await generarPlanificacio(projecteId);
}

// Cal cridar-la quan canvien els alumnes, el nom o l'horari d'un grup.
export async function sincronitzarGrup(grupId: string) {
  const quaderns = await prisma.quadernPersonal.findMany({
    where: { tipus: "TUTORIA", grupId },
    select: { id: true },
  });
  for (const quadern of quaderns) await assegurarAlumnesQuadernTutoria(quadern.id);

  const projectes = await prisma.projecteSAGrup.findMany({
    where: { grupId },
    select: { projecteId: true },
  });
  for (const { projecteId } of projectes) await sincronitzarProjecte(projecteId);
}

// Posa al dia totes les dades derivades de tots els espais. Només per executar-la manualment una vegada.
export async function sincronitzarTotElsQuaderns() {
  const quaderns = await prisma.quadernPersonal.findMany({
    where: { tipus: "TUTORIA" },
    select: { id: true },
  });
  for (const quadern of quaderns) await assegurarAlumnesQuadernTutoria(quadern.id);

  const projectes = await prisma.projecteSA.findMany({ select: { id: true } });
  for (const projecte of projectes) await sincronitzarProjecte(projecte.id);
}
