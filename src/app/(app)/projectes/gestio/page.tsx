import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";

function dataCurta(data: Date) {
  return data.toLocaleDateString("ca-ES", { timeZone: "UTC" });
}

export default async function GestioProjectesPage() {
  const espai = await obtenirEspaiPersonal().catch(() => null);
  if (!espai) redirect("/inici");

  const projectes = await prisma.projecteSA.findMany({
    where: { espaiId: espai.id },
    orderBy: { dataInici: "desc" },
    select: {
      id: true,
      nom: true,
      dataInici: true,
      dataFi: true,
      grups: { select: { grup: { select: { nom: true } } } },
      competencies: { select: { competencia: { select: { codi: true, descripcio: true } } } },
    },
  });

  if (projectes.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Encara no has creat cap projecte. Ves a la pestanya Creació per crear-ne un.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {projectes.map((projecte) => (
        <article key={projecte.id} className="rounded-lg border bg-white p-4 text-sm">
          <h2 className="font-semibold">
            <Link href={`/projectes/gestio/${projecte.id}`} className="hover:underline">
              {projecte.nom}
            </Link>
          </h2>
          <p className="text-slate-600">
            Del {dataCurta(projecte.dataInici)} al {dataCurta(projecte.dataFi)}
          </p>
          <p className="text-slate-600">
            Grups: {projecte.grups.map((item) => item.grup.nom).join(", ")}
          </p>
          <p className="text-slate-600">
            Competències ({projecte.competencies.length}):{" "}
            {projecte.competencies.map((item) => item.competencia.codi).join(", ")}
          </p>
        </article>
      ))}
    </div>
  );
}
