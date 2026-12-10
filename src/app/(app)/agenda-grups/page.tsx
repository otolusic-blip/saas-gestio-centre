import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AgendaGrupForm from "./AgendaGrupForm";

export default async function AgendaGrupsPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const membreId = String(user?.groupMembershipId || "");
  const grupId = String(user?.groupWorkspaceId || "");
  if (!user || user.contextType !== "GROUP" || !compteId || !membreId || !grupId) redirect("/inici");

  const group = await prisma.grupDocents.findFirst({
    where: { id: grupId, membres: { some: { id: membreId, compteId } } },
    select: { id: true, nom: true },
  });
  if (!group) redirect("/login");

  const events = await prisma.esdevenimentGrupDocents.findMany({
    where: { grupId },
    orderBy: { inici: "asc" },
    take: 500,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Agenda compartida</h1>
        <p className="mt-1 text-sm text-slate-500">
          Reunions, planificació i esdeveniments de «{group.nom}», visibles per a tots els membres.
        </p>
      </header>

      <AgendaGrupForm />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Esdeveniments</h2>
        {events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">Encara no hi ha esdeveniments compartits.</p>
        ) : (
          events.map((event) => (
            <article key={event.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{event.titol}</h3>
                <time className="text-xs text-slate-500" dateTime={event.inici.toISOString()}>
                  {event.inici.toLocaleString("ca-ES", { dateStyle: "medium", timeStyle: event.totElDia ? undefined : "short" })}
                  {event.final && ` – ${event.final.toLocaleString("ca-ES", { dateStyle: "medium", timeStyle: "short" })}`}
                </time>
              </div>
              {event.descripcio && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{event.descripcio}</p>}
              {event.totElDia && <p className="mt-1 text-xs font-medium text-slate-500">Tot el dia</p>}
            </article>
          ))
        )}
      </section>
    </div>
  );
}
