import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function teGrupsClasse(espaiId: string, compteId: string) {
  if (!espaiId || !compteId) return false;
  const total = await prisma.grupPersonal.count({
    where: { espaiId, espai: { compteId } },
  });
  return total > 0;
}

// Retorna l'espai personal de la sessió actual; llança error si no és un espai personal.
export async function obtenirEspaiPersonal() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !compteId || !espaiId) {
    throw new Error("Només es poden gestionar grups des de l'espai personal.");
  }
  const espai = await prisma.espaiPersonal.findFirst({
    where: { id: espaiId, compteId },
    select: { id: true, marcCurricularId: true },
  });
  if (!espai) throw new Error("No s'ha trobat l'espai personal.");
  return espai;
}
