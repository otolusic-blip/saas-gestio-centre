import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import {
  crearAlumneGrupAction,
  crearAvaluacioGrupAction,
  crearQuadernGrupAction,
  desarNotaGrupAction,
} from "../grups-docents/actions";

export default async function AvaluacionsGrupPage() {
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

  const quaderns = await prisma.quadernGrupDocents.findMany({
    where: { grupId },
    orderBy: { createdAt: "desc" },
    include: {
      alumnes: {
        orderBy: [{ cognoms: "asc" }, { nom: "asc" }],
        include: { notes: { include: { avaluacio: true } } },
      },
      avaluacions: { orderBy: { data: "asc" } },
    },
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Avaluacions en codocència</h1>
        <p className="mt-1 text-sm text-slate-500">
          Els quaderns, alumnes, avaluacions i notes de «{group.nom}» són compartits amb tots els docents del grup.
        </p>
      </header>

      <form action={crearQuadernGrupAction} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <label className="min-w-60 flex-1 text-sm font-medium text-slate-700">
          Nom del quadern
          <input name="nom" required maxLength={120} placeholder="Matemàtiques 2n ESO" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Crear quadern compartit</button>
      </form>

      {quaderns.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">Encara no hi ha quaderns compartits.</p>
      ) : (
        <div className="space-y-5">
          {quaderns.map((quadern) => (
            <section key={quadern.id} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{quadern.nom}</h2>
                <p className="text-xs text-slate-500">
                  {quadern.alumnes.length} alumnes · {quadern.avaluacions.length} avaluacions compartides
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <form action={crearAlumneGrupAction} className="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3">
                  <input type="hidden" name="quadernId" value={quadern.id} />
                  <label className="min-w-32 flex-1 text-xs font-medium text-slate-700">
                    Nom
                    <input name="nom" required maxLength={120} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <label className="min-w-32 flex-1 text-xs font-medium text-slate-700">
                    Cognoms
                    <input name="cognoms" maxLength={120} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <button type="submit" className="rounded bg-slate-800 px-3 py-2 text-xs font-semibold text-white">Afegir alumne</button>
                </form>

                <form action={crearAvaluacioGrupAction} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-2">
                  <input type="hidden" name="quadernId" value={quadern.id} />
                  <label className="text-xs font-medium text-slate-700">
                    Avaluació
                    <input name="nom" required maxLength={120} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Data
                    <input name="data" type="date" className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Pes
                    <input name="pes" type="number" min="0.01" step="0.01" defaultValue="1" required className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <label className="text-xs font-medium text-slate-700">
                    Puntuació màxima
                    <input name="puntuacioMaxima" type="number" min="0.01" step="0.01" defaultValue="10" required className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5" />
                  </label>
                  <button type="submit" className="w-fit rounded bg-slate-800 px-3 py-2 text-xs font-semibold text-white sm:col-span-2">Afegir avaluació</button>
                </form>
              </div>

              {!quadern.alumnes.length || !quadern.avaluacions.length ? (
                <p className="text-sm text-slate-500">Afegeix alumnes i avaluacions per introduir notes compartides.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-3">Alumne</th>
                        {quadern.avaluacions.map((avaluacio) => (
                          <th key={avaluacio.id} className="px-3 py-3">
                            {avaluacio.nom} / {avaluacio.puntuacioMaxima.toString()}
                          </th>
                        ))}
                        <th className="px-3 py-3">Mitjana / 10</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {quadern.alumnes.map((alumne) => {
                        const notes = alumne.notes.filter((nota) => nota.valor !== null);
                        const pesTotal = notes.reduce((sum, nota) => sum + nota.avaluacio.pes.toNumber(), 0);
                        const mitjana = pesTotal
                          ? notes.reduce(
                              (sum, nota) =>
                                sum +
                                (nota.valor!.toNumber() / nota.avaluacio.puntuacioMaxima.toNumber()) *
                                  10 *
                                  nota.avaluacio.pes.toNumber(),
                              0,
                            ) / pesTotal
                          : null;

                        return (
                          <tr key={alumne.id} className="align-top">
                            <td className="px-3 py-3 font-medium text-slate-900">{alumne.nom} {alumne.cognoms}</td>
                            {quadern.avaluacions.map((avaluacio) => {
                              const nota = alumne.notes.find((item) => item.avaluacioId === avaluacio.id);
                              return (
                                <td key={avaluacio.id} className="px-3 py-3">
                                  <form action={desarNotaGrupAction} className="flex flex-col gap-1">
                                    <input type="hidden" name="avaluacioId" value={avaluacio.id} />
                                    <input type="hidden" name="alumneId" value={alumne.id} />
                                    <input
                                      name="valor"
                                      type="number"
                                      min="0"
                                      max={avaluacio.puntuacioMaxima.toString()}
                                      step="0.01"
                                      required
                                      defaultValue={nota?.valor?.toString() || ""}
                                      aria-label={`Nota de ${alumne.nom} a ${avaluacio.nom}`}
                                      className="w-24 rounded border border-slate-300 px-2 py-1"
                                    />
                                    <input
                                      name="comentari"
                                      maxLength={500}
                                      defaultValue={nota?.comentari || ""}
                                      aria-label={`Comentari de ${alumne.nom} a ${avaluacio.nom}`}
                                      placeholder="Comentari compartit"
                                      className="w-40 rounded border border-slate-300 px-2 py-1 text-xs"
                                    />
                                    <button type="submit" className="w-fit rounded bg-blue-600 px-2 py-1 text-xs font-semibold text-white">Desar</button>
                                  </form>
                                </td>
                              );
                            })}
                            <td className="px-3 py-3 font-semibold text-slate-800">{mitjana === null ? "—" : mitjana.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
