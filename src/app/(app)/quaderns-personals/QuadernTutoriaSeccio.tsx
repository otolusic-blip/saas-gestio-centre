import Link from "next/link";
import { actualitzarColorQuadernTutoriaAction, crearEntradaTutoriaAction, desarDadesAlumneTutoriaAction } from "../personal/actions";
import { classesColorQuadern } from "@/lib/quadern-colors";
import PestanyaLlibre from "./PestanyaLlibre";
import SelectorColorQuadern from "./SelectorColorQuadern";

export type AlumneTutoria = {
  id: string;
  nom: string;
  cognoms: string | null;
  dataNaixement: Date | null;
  tutor1Nom: string | null;
  tutor1Telefon: string | null;
  tutor1Correu: string | null;
  tutor2Nom: string | null;
  tutor2Telefon: string | null;
  tutor2Correu: string | null;
  plaIndividualitzat: boolean;
  entrades: { id: string; titol: string; data: Date; cos: string }[];
};

const CAMP = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";

// Les dates es guarden a mitjanit UTC: es formategen en UTC per no desplaçar el dia.
function dataISO(data: Date) {
  return data.toISOString().slice(0, 10);
}

function dataCurta(data: Date) {
  return data.toLocaleDateString("ca-ES", { timeZone: "UTC" });
}

export default function QuadernTutoriaSeccio({
  quadernId,
  color,
  alumneParam,
  nomGrup,
  alumnes,
}: {
  quadernId: string;
  color: string;
  alumneParam?: string;
  nomGrup: string | null;
  alumnes: AlumneTutoria[];
}) {
  const avui = dataISO(new Date());
  const alumneSeleccionat = alumnes.find((alumne) => alumne.id === alumneParam);

  return (
    <div className="rounded-b-xl rounded-tr-xl border-2 border-slate-300 bg-slate-200 px-3 pb-3 shadow-sm">
      <nav className="flex flex-wrap items-end gap-1 pt-2" aria-label="Pestanyes del quadern">
        <PestanyaLlibre petita href={`/quaderns-personals?tipus=TUTORIA&quadern=${quadernId}`} activa={!alumneSeleccionat} color={color}>
          Portada
        </PestanyaLlibre>
        {alumnes.map((alumne) => (
          <PestanyaLlibre
            key={alumne.id}
            petita
            href={`/quaderns-personals?tipus=TUTORIA&quadern=${quadernId}&alumne=${alumne.id}`}
            activa={alumne.id === alumneSeleccionat?.id}
            color={color}
          >
            {alumne.nom} {alumne.cognoms}
          </PestanyaLlibre>
        ))}
      </nav>

      <div className={`relative space-y-4 rounded-b-xl border-2 bg-white p-5 ${classesColorQuadern(color).borde}`}>
      <p className="text-sm text-slate-500">
        Grup: {nomGrup ?? "—"} · {alumnes.length} alumnes. Les dades i entrades es poden consultar i afegir, però no modificar.
      </p>
      {!alumneSeleccionat ? (
        <div className="space-y-3">
          <section className="space-y-2 rounded-lg border border-slate-200 p-4">
            <h2 className="text-sm font-semibold text-slate-700">Color del quadern</h2>
            <SelectorColorQuadern
              colorActual={color}
              identificador={{ camp: "quadernId", valor: quadernId }}
              accio={actualitzarColorQuadernTutoriaAction}
            />
          </section>
          {alumnes.length === 0 ? (
            <p className="text-sm text-slate-500">El grup no té alumnes.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {alumnes.map((alumne) => (
                <li key={alumne.id}>
                  <Link
                    href={`/quaderns-personals?tipus=TUTORIA&quadern=${quadernId}&alumne=${alumne.id}`}
                    className="inline-block rounded-full bg-blue-500/15 px-4 py-1.5 text-sm font-medium text-blue-900 hover:bg-blue-500/30"
                  >
                    {alumne.nom} {alumne.cognoms}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Link href={`/quaderns-personals?tipus=TUTORIA&quadern=${quadernId}`} className="inline-block text-sm font-medium text-blue-700 hover:underline">
            ← Tornar a la portada
          </Link>
          {[alumneSeleccionat].map((alumne) => (
          <article key={alumne.id} className="space-y-4 rounded-lg border border-slate-200 p-4">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900">
                {alumne.nom} {alumne.cognoms}
              </h3>
              {alumne.plaIndividualitzat && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                  Pla individualitzat
                </span>
              )}
            </header>

            <form action={desarDadesAlumneTutoriaAction} className="grid gap-3 md:grid-cols-3">
              <input type="hidden" name="alumneId" value={alumne.id} />
              <label className="text-sm font-medium text-slate-700">
                Data de naixement
                <input type="date" name="dataNaixement" defaultValue={alumne.dataNaixement ? dataISO(alumne.dataNaixement) : ""} className={`mt-1 ${CAMP}`} />
              </label>
              <label className="flex items-center gap-2 self-end text-sm font-medium text-slate-700">
                <input type="checkbox" name="plaIndividualitzat" defaultChecked={alumne.plaIndividualitzat} className="h-4 w-4" />
                Té pla individualitzat
              </label>
              <div />
              <fieldset className="space-y-2 rounded-lg bg-slate-50 p-3">
                <legend className="px-1 text-sm font-semibold text-slate-700">Tutor legal 1</legend>
                <input name="tutor1Nom" defaultValue={alumne.tutor1Nom ?? ""} placeholder="Nom" maxLength={160} className={CAMP} />
                <input name="tutor1Telefon" defaultValue={alumne.tutor1Telefon ?? ""} placeholder="Telèfon" maxLength={40} className={CAMP} />
                <input type="email" name="tutor1Correu" defaultValue={alumne.tutor1Correu ?? ""} placeholder="Correu" maxLength={160} className={CAMP} />
              </fieldset>
              <fieldset className="space-y-2 rounded-lg bg-slate-50 p-3">
                <legend className="px-1 text-sm font-semibold text-slate-700">Tutor legal 2</legend>
                <input name="tutor2Nom" defaultValue={alumne.tutor2Nom ?? ""} placeholder="Nom" maxLength={160} className={CAMP} />
                <input name="tutor2Telefon" defaultValue={alumne.tutor2Telefon ?? ""} placeholder="Telèfon" maxLength={40} className={CAMP} />
                <input type="email" name="tutor2Correu" defaultValue={alumne.tutor2Correu ?? ""} placeholder="Correu" maxLength={160} className={CAMP} />
              </fieldset>
              <div className="flex items-end md:col-span-1">
                <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                  Desar dades
                </button>
              </div>
            </form>

            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-700">Entrades ({alumne.entrades.length})</h4>
              {alumne.entrades.length === 0 ? (
                <p className="text-sm text-slate-500">Encara no hi ha entrades.</p>
              ) : (
                <ul className="space-y-2">
                  {alumne.entrades.map((entrada) => (
                    <li key={entrada.id}>
                      <details className="rounded-lg border border-slate-200 bg-white p-3">
                        <summary className="cursor-pointer text-sm font-medium text-slate-800">
                          {entrada.titol} <span className="font-normal text-slate-500">· {dataCurta(entrada.data)}</span>
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{entrada.cos}</p>
                      </details>
                    </li>
                  ))}
                </ul>
              )}

              <details className="rounded-lg bg-slate-50 p-3">
                <summary className="cursor-pointer text-sm font-semibold text-slate-700">Afegir entrada</summary>
                <form action={crearEntradaTutoriaAction} className="mt-3 grid gap-3 md:grid-cols-3">
                  <input type="hidden" name="alumneId" value={alumne.id} />
                  <input name="titol" required maxLength={160} placeholder="Títol (p. ex. Reunió amb família)" className={`md:col-span-2 ${CAMP}`} />
                  <input type="date" name="data" required defaultValue={avui} className={CAMP} />
                  <textarea name="cos" required rows={3} placeholder="Observacions o acords" className={`md:col-span-3 ${CAMP}`} />
                  <div>
                    <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                      Afegir entrada
                    </button>
                  </div>
                </form>
              </details>
            </div>
          </article>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
