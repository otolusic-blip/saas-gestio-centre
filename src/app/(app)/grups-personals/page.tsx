import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { CURRICULUM_CATALA } from "@/lib/personal-classes";
import type { FranjaHorari } from "@/lib/personal-schedule";
import GrupsPersonalsClient from "./GrupsPersonalsClient";

export default async function GrupsPersonalsPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !compteId || !espaiId) redirect("/inici");

  const espai = await prisma.espaiPersonal.findFirst({
    where: { id: espaiId, compteId },
    select: { marcCurricularId: true },
  });
  if (!espai) redirect("/inici");

  const [materies, grups] = await Promise.all([
    prisma.materiaCurricular.findMany({
      where: { marcCurricularId: espai.marcCurricularId || CURRICULUM_CATALA },
      orderBy: [{ etapa: "asc" }, { ordre: "asc" }, { nom: "asc" }],
      select: { id: true, nom: true, tipus: true, nivells: true },
    }),
    prisma.grupPersonal.findMany({
      where: { espaiId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nom: true,
        nivell: true,
        nomMateria: true,
        materies: { select: { materia: { select: { nom: true } } } },
        alumnes: { select: { nom: true }, orderBy: { nom: "asc" } },
        horari: true,
      },
    }),
  ]);

  return (
    <GrupsPersonalsClient
      materies={materies}
      grups={grups.map((grup) => ({
        id: grup.id,
        nom: grup.nom,
        nivell: grup.nivell,
        nomMateria: grup.nomMateria,
        materies: grup.materies.map((item) => item.materia.nom),
        alumnes: grup.alumnes.map((alumne) => alumne.nom),
        horari: (grup.horari as FranjaHorari[] | null) ?? null,
      }))}
    />
  );
}
