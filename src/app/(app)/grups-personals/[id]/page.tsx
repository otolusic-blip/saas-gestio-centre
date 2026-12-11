import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatarHorari, type FranjaHorari } from "@/lib/personal-schedule";
import { CURRICULUM_CATALA, esMatriaAvaluable } from "@/lib/personal-classes";
import EditarGrupClient from "./EditarGrupClient";

export default async function EditarGrupPersonalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !compteId || !espaiId) redirect("/inici");

  const grup = await prisma.grupPersonal.findFirst({
    where: { id, espaiId, espai: { compteId } },
    select: {
      id: true,
      nom: true,
      nivell: true,
      nomMateria: true,
      horari: true,
      alumnes: { select: { nom: true }, orderBy: { nom: "asc" } },
      materies: { select: { materiaCurricularId: true } },
      espai: { select: { marcCurricularId: true } },
    },
  });
  if (!grup) redirect("/grups-personals");

  const materiesCurricular = await prisma.materiaCurricular.findMany({
    where: {
      marcCurricularId: grup.espai.marcCurricularId || CURRICULUM_CATALA,
      nivells: { has: grup.nivell },
    },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
    select: { id: true, nom: true, tipus: true, nivells: true },
  });
  const materiesAvaluables = materiesCurricular.filter((materia) => esMatriaAvaluable(materia.tipus));

  const horari = (grup.horari as FranjaHorari[] | null) ?? null;

  return (
    <div className="space-y-8">
      <header>
        <Link href="/grups-personals" className="text-sm text-slate-600 underline">
          ← Tornar als grups
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{grup.nom}</h1>
        <p className="text-sm text-slate-600">
          {grup.nivell} · {grup.nomMateria}
        </p>
        <p className="text-sm text-slate-600">Horari: {formatarHorari(horari) ?? "Sense horari definit"}</p>
        <p className="text-sm text-slate-600">
          Alumnes ({grup.alumnes.length}): {grup.alumnes.map((alumne) => alumne.nom).join(", ")}
        </p>
      </header>

      <EditarGrupClient
        grupId={grup.id}
        horariInicial={horari}
        materiesDisponibles={materiesAvaluables.map((materia) => ({ id: materia.id, nom: materia.nom }))}
        materiesSeleccionades={grup.materies.map((item) => item.materiaCurricularId)}
      />
    </div>
  );
}
