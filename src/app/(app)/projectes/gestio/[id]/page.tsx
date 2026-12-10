import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { generarPlanificacio } from "@/lib/projectes-sa-planificacio";
import { candidatsDocentsProjecte } from "@/lib/projectes-sa-docents";
import GestioProjecteClient from "./GestioProjecteClient";

type Props = { params: Promise<{ id: string }> };

export default async function GestioProjectePage({ params }: Props) {
  const { id } = await params;
  const espai = await obtenirEspaiPersonal().catch(() => null);
  if (!espai) redirect("/inici");

  const projecte = await prisma.projecteSA.findFirst({
    where: { id, espaiId: espai.id },
    select: {
      id: true,
      nom: true,
      dataInici: true,
      dataFi: true,
      grups: { select: { grup: { select: { nom: true, materies: { select: { materiaCurricularId: true } } } } } },
      competencies: { select: { competenciaId: true } },
      activitats: { orderBy: { createdAt: "asc" }, select: { id: true, nom: true, tipus: true } },
      membres: { select: { compteId: true } },
    },
  });
  if (!projecte) notFound();

  // Crea les files de planificació que encara no existeixen segons els horaris dels grups.
  await generarPlanificacio(projecte.id);

  const sessions = await prisma.projecteSASessio.findMany({
    where: { projecteId: projecte.id },
    orderBy: [{ data: "asc" }, { horaInici: "asc" }],
    select: {
      id: true,
      data: true,
      horaInici: true,
      horaFi: true,
      bloquejada: true,
      activitatId: true,
      grup: { select: { nom: true } },
    },
  });

  const materiaIds = [
    ...new Set(projecte.grups.flatMap((item) => item.grup.materies.map((materia) => materia.materiaCurricularId))),
  ];
  const competencies = await prisma.competenciaEspecifica.findMany({
    where: { materiaCurricularId: { in: materiaIds } },
    orderBy: [{ materiaCurricular: { ordre: "asc" } }, { ordre: "asc" }],
    select: {
      id: true,
      codi: true,
      descripcio: true,
      materiaCurricular: { select: { nom: true } },
    },
  });

  const candidats = await candidatsDocentsProjecte(espai.id);

  return (
    <GestioProjecteClient
      projecte={{
        id: projecte.id,
        nom: projecte.nom,
        dataInici: projecte.dataInici.toISOString().slice(0, 10),
        dataFi: projecte.dataFi.toISOString().slice(0, 10),
        grupsNoms: projecte.grups.map((item) => item.grup.nom),
        competenciaIds: projecte.competencies.map((item) => item.competenciaId),
      }}
      competencies={competencies.map((competencia) => ({
        id: competencia.id,
        codi: competencia.codi,
        descripcio: competencia.descripcio,
        materiaNom: competencia.materiaCurricular.nom,
      }))}
      activitats={projecte.activitats}
      membreIds={projecte.membres.map((item) => item.compteId)}
      candidats={candidats}
      sessions={sessions.map((sessio) => ({
        id: sessio.id,
        data: sessio.data.toISOString().slice(0, 10),
        grupNom: sessio.grup.nom,
        horaInici: sessio.horaInici,
        horaFi: sessio.horaFi,
        bloquejada: sessio.bloquejada,
        activitatId: sessio.activitatId,
      }))}
    />
  );
}
