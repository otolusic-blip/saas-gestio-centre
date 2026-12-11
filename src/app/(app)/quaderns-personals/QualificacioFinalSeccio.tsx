"use client";

import { useState, useTransition } from "react";
import { CODIS_QUALIFICABLE } from "@/lib/avaluacio-codis";
import { classesColorQuadern } from "@/lib/quadern-colors";
import {
  assolimentAutomatic,
  colorCodi,
  colorNota,
  mitjanaEnEscala,
  mitjanaPonderada,
  notaEnEscala4,
} from "@/lib/qualificacio-final";
import {
  assignarAssolimentsAutomaticsAction,
  canviarComentarisActiusQualificacioAction,
  desarComentariGeneralQualificacioAction,
  desarPercentatgeActivitatQualificacioAction,
  desarQualificacioAlumneAction,
  eliminarActivitatQualificacioAction,
} from "../personal/actions";

export type AvaluacioQualificable = {
  id: string;
  nom: string;
  materiaId: string | null;
  puntuacioMaxima: number;
  tipus: string | null;
};

export type NotaQualificable = { valor: number | null; codi: string | null };

export type AlumneQualificable = {
  id: string;
  nom: string;
  cognoms: string;
  notes: Record<string, NotaQualificable>;
};

export type QualificacioMateriaDades = {
  id: string;
  materiaId: string | null;
  materiaNom: string | null;
  escala: 4 | 10;
  comentariGeneral: string | null;
  comentarisActius: boolean;
  activitats: { avaluacioId: string; percentatge: number }[];
  alumnes: { alumneId: string; assolimentCodi: string | null; assolimentValor: number | null; comentari: string | null }[];
};

type Assoliment = { codi: string | null; valor: number | null };

type Props = {
  qualificacions: QualificacioMateriaDades[];
  avaluacions: AvaluacioQualificable[];
  alumnes: AlumneQualificable[];
  color: string;
};

// Retorna el missatge d'error d'un resultat d'acció, o null si ha anat bé.
function errorDe(resultat: object): string | null {
  return "error" in resultat ? String(resultat.error ?? "No s'ha pogut desar.") : null;
}

export default function QualificacioFinalSeccio({ qualificacions, avaluacions, alumnes, color }: Props) {
  const [materiaActivaId, setMateriaActivaId] = useState(qualificacions[0]?.id ?? "");
  const materia = qualificacions.find((item) => item.id === materiaActivaId) ?? qualificacions[0];
  if (!materia) return <p className="text-sm text-slate-500">No hi ha cap qualificació final activada.</p>;

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-1 border-b border-slate-200" aria-label="Matèries de la qualificació final">
        {qualificacions.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMateriaActivaId(item.id)}
            className={`-mb-px rounded-t-lg border px-3 py-1.5 text-sm font-medium ${
              item.id === materia.id
                ? `border-slate-200 border-b-white bg-white ${classesColorQuadern(color).textActiu}`
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {item.materiaNom ?? "Sense matèria"}
          </button>
        ))}
      </nav>
      <QualificacioMateria key={materia.id} qualificacio={materia} avaluacions={avaluacions} alumnes={alumnes} color={color} />
    </div>
  );
}

function QualificacioMateria({
  qualificacio,
  avaluacions,
  alumnes,
  color,
}: {
  qualificacio: QualificacioMateriaDades;
  avaluacions: AvaluacioQualificable[];
  alumnes: AlumneQualificable[];
  color: string;
}) {
  const capcalera = classesColorQuadern(color).capcalera;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mostrarActivitats, setMostrarActivitats] = useState(true);
  const [activitatsIds, setActivitatsIds] = useState(qualificacio.activitats.map((item) => item.avaluacioId));
  const [percentatges, setPercentatges] = useState<Record<string, string>>(
    Object.fromEntries(qualificacio.activitats.map((item) => [item.avaluacioId, String(item.percentatge)]))
  );
  const [candidataId, setCandidataId] = useState("");
  const [assoliments, setAssoliments] = useState<Record<string, Assoliment>>(
    Object.fromEntries(qualificacio.alumnes.map((item) => [item.alumneId, { codi: item.assolimentCodi, valor: item.assolimentValor }]))
  );
  const [comentaris, setComentaris] = useState<Record<string, string>>(
    Object.fromEntries(qualificacio.alumnes.map((item) => [item.alumneId, item.comentari ?? ""]))
  );
  const [comentarisActius, setComentarisActius] = useState(qualificacio.comentarisActius);
  const [comentariGeneral, setComentariGeneral] = useState(qualificacio.comentariGeneral ?? "");

  const avaluacioPerId = new Map(avaluacions.map((item) => [item.id, item]));
  const activitats = activitatsIds
    .map((id) => avaluacioPerId.get(id))
    .filter((item): item is AvaluacioQualificable => Boolean(item));
  const candidates = avaluacions.filter(
    (item) => item.materiaId === qualificacio.materiaId && !activitatsIds.includes(item.id)
  );
  const percentatgeDe = (avaluacioId: string) => Number(percentatges[avaluacioId]) || 0;
  const totalPercentatge = activitats.reduce((suma, item) => suma + percentatgeDe(item.id), 0);

  function notaEscala4(alumne: AlumneQualificable, avaluacio: AvaluacioQualificable) {
    const nota = alumne.notes[avaluacio.id];
    if (!nota) return null;
    return notaEnEscala4({ codi: nota.codi, valor: nota.valor, puntuacioMaxima: avaluacio.puntuacioMaxima });
  }

  function mitjanaAlumne(alumne: AlumneQualificable) {
    return mitjanaPonderada(
      activitats.map((item) => ({ percentatge: percentatgeDe(item.id), notaEscala4: notaEscala4(alumne, item) }))
    );
  }

  function textNota(alumne: AlumneQualificable, avaluacio: AvaluacioQualificable) {
    const nota = alumne.notes[avaluacio.id];
    if (!nota) return "—";
    return nota.codi ?? nota.valor ?? "—";
  }

  function desarPercentatge(avaluacioId: string) {
    startTransition(async () => {
      const resultat = await desarPercentatgeActivitatQualificacioAction({
        qualificacioId: qualificacio.id,
        avaluacioId,
        percentatge: percentatgeDe(avaluacioId),
      });
      setError(errorDe(resultat));
    });
  }

  function afegirActivitat() {
    if (!candidataId) return;
    startTransition(async () => {
      const resultat = await desarPercentatgeActivitatQualificacioAction({
        qualificacioId: qualificacio.id,
        avaluacioId: candidataId,
        percentatge: 0,
      });
      const missatge = errorDe(resultat);
      setError(missatge);
      if (missatge) return;
      setActivitatsIds((actuals) => [...actuals, candidataId]);
      setPercentatges((actuals) => ({ ...actuals, [candidataId]: "0" }));
      setCandidataId("");
    });
  }

  function treureActivitat(avaluacioId: string) {
    startTransition(async () => {
      const resultat = await eliminarActivitatQualificacioAction({ qualificacioId: qualificacio.id, avaluacioId });
      const missatge = errorDe(resultat);
      setError(missatge);
      if (!missatge) setActivitatsIds((actuals) => actuals.filter((id) => id !== avaluacioId));
    });
  }

  function desarAlumne(
    alumneId: string,
    dades: { assolimentCodi?: string | null; assolimentValor?: number | null; comentari?: string | null }
  ) {
    startTransition(async () => {
      const resultat = await desarQualificacioAlumneAction({ qualificacioId: qualificacio.id, alumneId, ...dades });
      setError(errorDe(resultat));
    });
  }

  function canviarComentarisActius() {
    const activa = !comentarisActius;
    startTransition(async () => {
      const resultat = await canviarComentarisActiusQualificacioAction({ qualificacioId: qualificacio.id, activa });
      const missatge = errorDe(resultat);
      setError(missatge);
      if (!missatge) setComentarisActius(activa);
    });
  }

  function desarComentariGeneral() {
    startTransition(async () => {
      const resultat = await desarComentariGeneralQualificacioAction({
        qualificacioId: qualificacio.id,
        comentari: comentariGeneral.trim(),
      });
      setError(errorDe(resultat));
    });
  }

  function assignarAutomatics() {
    startTransition(async () => {
      const resultat = await assignarAssolimentsAutomaticsAction({ qualificacioId: qualificacio.id });
      const missatge = errorDe(resultat);
      setError(missatge);
      if (missatge) return;
      setAssoliments((actuals) => {
        const nous = { ...actuals };
        for (const alumne of alumnes) {
          const automatic = assolimentAutomatic(mitjanaAlumne(alumne), qualificacio.escala);
          if (automatic) nous[alumne.id] = { codi: automatic.codi, valor: automatic.valor };
        }
        return nous;
      });
    });
  }

  function canviarAssolimentCodi(alumneId: string, codi: string | null) {
    const valor = codi ? CODIS_QUALIFICABLE.findIndex((item) => item.codi === codi) : null;
    setAssoliments((actuals) => ({ ...actuals, [alumneId]: { codi, valor } }));
    desarAlumne(alumneId, { assolimentCodi: codi });
  }

  function canviarAssolimentValor(alumneId: string, valor: number | null) {
    setAssoliments((actuals) => ({ ...actuals, [alumneId]: { codi: null, valor } }));
  }

  function desarAssolimentValor(alumneId: string) {
    const valor = assoliments[alumneId]?.valor ?? null;
    if (valor !== null && (!Number.isInteger(valor) || valor < 0 || valor > 10)) {
      setError("L'assoliment sobre 10 ha de ser un enter entre 0 i 10.");
      return;
    }
    desarAlumne(alumneId, { assolimentValor: valor });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {comentarisActius && (
          <label className="min-w-64 flex-1 text-sm font-medium text-slate-700">
            Comentari general del projecte
            <textarea
              value={comentariGeneral}
              onChange={(event) => setComentariGeneral(event.target.value)}
              onBlur={desarComentariGeneral}
              rows={2}
              maxLength={2000}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
            />
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={canviarComentarisActius}
            disabled={pending}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {comentarisActius ? "Amagar comentaris" : "Afegir comentari"}
          </button>
          <button
            type="button"
            onClick={assignarAutomatics}
            disabled={pending || alumnes.length === 0}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Assignar assoliments automàticament
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800">Activitats i percentatges</h3>
          <div className="flex items-center gap-3">
            <span className={`text-xs ${totalPercentatge === 100 ? "text-slate-500" : "text-orange-700"}`}>
              Total: {totalPercentatge}%
            </span>
            <button
              type="button"
              onClick={() => setMostrarActivitats((actual) => !actual)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {mostrarActivitats ? "Amagar activitats" : "Mostrar activitats"}
            </button>
          </div>
        </div>

        {activitats.length === 0 ? (
          <p className="text-sm text-slate-500">Encara no hi ha activitats en aquesta qualificació.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {activitats.map((item) => (
              <div key={item.id} className="w-48 space-y-1 rounded-lg border border-slate-200 bg-white p-2">
                <p className="truncate text-sm font-medium text-slate-800" title={item.nom}>{item.nom}</p>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.01}
                    value={percentatges[item.id] ?? "0"}
                    disabled={pending}
                    onChange={(event) => setPercentatges((actuals) => ({ ...actuals, [item.id]: event.target.value }))}
                    onBlur={() => desarPercentatge(item.id)}
                    aria-label={`Percentatge de ${item.nom}`}
                    className="w-20 rounded border border-slate-300 px-2 py-1 text-sm"
                  />
                  <span className="text-sm text-slate-500">%</span>
                  <button
                    type="button"
                    onClick={() => treureActivitat(item.id)}
                    disabled={pending}
                    className="ml-auto text-xs text-red-600 hover:underline disabled:opacity-50"
                  >
                    Treure
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {candidates.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={candidataId}
              onChange={(event) => setCandidataId(event.target.value)}
              aria-label="Activitat a afegir"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">Afegeix una activitat…</option>
              {candidates.map((item) => (
                <option key={item.id} value={item.id}>{item.nom}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={afegirActivitat}
              disabled={pending || !candidataId}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${classesColorQuadern(color).boto}`}
            >
              Afegir activitat
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {alumnes.length === 0 ? (
        <p className="text-sm text-slate-500">Afegeix alumnes al quadern per veure la qualificació.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className={`${capcalera} text-xs uppercase`}>
              <tr>
                <th className="px-3 py-3">Alumne</th>
                {mostrarActivitats && activitats.map((item) => (
                  <th key={item.id} className="px-3 py-3 text-center">{item.nom}</th>
                ))}
                <th className="px-3 py-3 text-center">Mitjana / {qualificacio.escala}</th>
                <th className="px-3 py-3">Assoliment</th>
                {comentarisActius && <th className="px-3 py-3">Comentari</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alumnes.map((alumne) => {
                const mitjana4 = mitjanaAlumne(alumne);
                const colorMitjana = mitjana4 === null ? null : colorNota(mitjana4 * 2.5);
                const assolimentActual = assoliments[alumne.id];
                const colorAssolimentCodi = colorCodi(assolimentActual?.codi);
                const colorAssoliment = colorNota(assolimentActual?.valor ?? null);

                return (
                  <tr key={alumne.id} className="align-top">
                    <td className="px-3 py-3 font-medium text-slate-900">{alumne.nom} {alumne.cognoms}</td>
                    {mostrarActivitats && activitats.map((item) => {
                      const n4 = notaEscala4(alumne, item);
                      const color = n4 === null ? null : colorNota(n4 * 2.5);
                      return (
                        <td key={item.id} className={`px-3 py-3 text-center ${color ? `${color.fons} ${color.text}` : "text-slate-600"}`}>
                          {textNota(alumne, item)}
                        </td>
                      );
                    })}
                    <td className={`px-3 py-3 text-center font-semibold ${colorMitjana ? `${colorMitjana.fons} ${colorMitjana.text}` : "text-slate-800"}`}>
                      {mitjana4 === null ? "—" : mitjanaEnEscala(mitjana4, qualificacio.escala).toFixed(2)}
                    </td>
                    <td className="px-3 py-3">
                      {qualificacio.escala === 4 ? (
                        <select
                          value={assolimentActual?.codi ?? ""}
                          disabled={pending}
                          onChange={(event) => canviarAssolimentCodi(alumne.id, event.target.value || null)}
                          aria-label={`Assoliment de ${alumne.nom}`}
                          className={`w-24 rounded border border-slate-300 px-2 py-1 ${
                            colorAssolimentCodi ? `${colorAssolimentCodi.fons} ${colorAssolimentCodi.text}` : ""
                          }`}
                        >
                          <option value="">—</option>
                          {CODIS_QUALIFICABLE.map((item) => (
                            <option key={item.codi} value={item.codi}>{item.codi}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={1}
                          value={assolimentActual?.valor ?? ""}
                          disabled={pending}
                          onChange={(event) =>
                            canviarAssolimentValor(alumne.id, event.target.value === "" ? null : Number(event.target.value))
                          }
                          onBlur={() => desarAssolimentValor(alumne.id)}
                          aria-label={`Assoliment de ${alumne.nom}`}
                          className={`w-20 rounded border border-slate-300 px-2 py-1 ${
                            colorAssoliment ? `${colorAssoliment.fons} ${colorAssoliment.text}` : ""
                          }`}
                        />
                      )}
                    </td>
                    {comentarisActius && (
                      <td className="px-3 py-3">
                        <textarea
                          value={comentaris[alumne.id] ?? ""}
                          onChange={(event) =>
                            setComentaris((actuals) => ({ ...actuals, [alumne.id]: event.target.value }))
                          }
                          onBlur={() => desarAlumne(alumne.id, { comentari: (comentaris[alumne.id] ?? "").trim() || null })}
                          rows={2}
                          maxLength={1000}
                          aria-label={`Comentari de ${alumne.nom}`}
                          placeholder="Comentari de l'alumne"
                          className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
