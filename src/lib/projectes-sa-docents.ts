import { prisma } from "@/lib/prisma";

// Docents que poden corregir activitats d'un projecte: el propietari del compte i els docents del projecte.
export async function correctorsDelProjecte(projecteId: string) {
  const projecte = await prisma.projecteSA.findUnique({
    where: { id: projecteId },
    select: {
      espai: { select: { compte: { select: { id: true, email: true } } } },
      membres: { select: { compte: { select: { id: true, email: true } } } },
    },
  });
  if (!projecte) return [];

  const propietari = projecte.espai.compte;
  const membres = projecte.membres.map((item) => item.compte);
  return [propietari, ...membres].filter(
    (compte, index, llista) => llista.findIndex((item) => item.id === compte.id) === index,
  );
}

// Docents que es poden afegir a un projecte: membres de qualsevol grup de docents del propi compte.
// Retorna una llista buida si el docent no pertany a cap grup.
export async function candidatsDocentsProjecte(espaiId: string) {
  const espai = await prisma.espaiPersonal.findUnique({
    where: { id: espaiId },
    select: { compteId: true },
  });
  if (!espai) return [];

  const propis = await prisma.membreGrupDocents.findMany({
    where: { compteId: espai.compteId },
    select: { grupId: true },
  });
  if (propis.length === 0) return [];

  const membres = await prisma.membreGrupDocents.findMany({
    where: {
      grupId: { in: propis.map((item) => item.grupId) },
      compteId: { not: espai.compteId },
    },
    select: { compte: { select: { id: true, email: true } } },
  });

  const unics = new Map(membres.map((item) => [item.compte.id, item.compte]));
  return [...unics.values()];
}
