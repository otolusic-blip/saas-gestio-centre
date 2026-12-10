import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import CreacioProjecteClient from "./CreacioProjecteClient";

export default async function CreacioProjectePage() {
  const espai = await obtenirEspaiPersonal().catch(() => null);
  if (!espai) redirect("/inici");

  const grups = await prisma.grupPersonal.findMany({
    where: { espaiId: espai.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nom: true,
      materies: { select: { materiaCurricularId: true } },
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

  return (
    <CreacioProjecteClient
      grups={grups.map((grup) => ({
        id: grup.id,
        nom: grup.nom,
        materiaIds: grup.materies.map((item) => item.materiaCurricularId),
      }))}
      competencies={competencies.map((competencia) => ({
        id: competencia.id,
        codi: competencia.codi,
        descripcio: competencia.descripcio,
        materiaId: competencia.materiaCurricularId,
        materiaNom: competencia.materiaCurricular.nom,
      }))}
    />
  );
}
