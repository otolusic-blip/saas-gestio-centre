"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { passarNotesSeguimentAFinalAction } from "./seguiment-actions";
import { classesColorQuadern } from "@/lib/quadern-colors";

type AvaluacioDestinacio = { id: string; nom: string; tipus: string | null; puntuacioMaxima: number };
type Destinacio = { materiaId: string | null; materiaNom: string; avaluacions: AvaluacioDestinacio[] };

type Props = {
  seguimentId: string;
  destinacions: Destinacio[];
  color: string;
};

export default function PassarNotesFinalsModal({ seguimentId, destinacions, color }: Props) {
  const boto = classesColorQuadern(color).boto;
  const router = useRouter();
  const [obert, setObert] = useState(false);
  const [seleccionades, setSeleccionades] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [missatge, setMissatge] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function obrir() {
    setSeleccionades([]);
    setError(null);
    setMissatge(null);
    setObert(true);
  }

  function alternar(id: string) {
    setSeleccionades((actuals) => (actuals.includes(id) ? actuals.filter((item) => item !== id) : [...actuals, id]));
  }

  function passar() {
    setError(null);
    setMissatge(null);
    const dades = new FormData();
    dades.set("seguimentId", seguimentId);
    seleccionades.forEach((id) => dades.append("avaluacioIds", id));
    startTransition(async () => {
      const resultat = await passarNotesSeguimentAFinalAction(dades);
      if ("error" in resultat) {
        setError(resultat.error ?? null);
        return;
      }
      setMissatge(`S'han desat ${resultat.desades} notes a les avaluacions escollides.`);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={obrir} className={`rounded-lg px-4 py-2 text-sm font-semibold ${boto}`}>
        Passar notes a avaluació final
      </button>

      {obert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="titol-passar-notes">
          <div className="w-full max-w-lg space-y-4 rounded-xl bg-white p-5 shadow-xl">
            <h2 id="titol-passar-notes" className="text-lg font-bold text-slate-900">Passar notes a avaluació final</h2>
            <p className="text-sm text-slate-500">
              Cada alumne rebrà la mitjana de totes les notes del seguiment a les avaluacions escollides, adaptada al tipus de cada una.
              Les activitats fet/no fet no es poden escollir.
            </p>

            <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg border border-slate-200 p-3">
              {destinacions.length === 0 && (
                <p className="text-sm text-slate-500">El projecte no té avaluacions disponibles.</p>
              )}
              {destinacions.map((destinacio) => (
                <fieldset key={destinacio.materiaId ?? "sense-materia"} className="space-y-1">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">{destinacio.materiaNom}</legend>
                  {destinacio.avaluacions.map((avaluacio) => (
                    <label key={avaluacio.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                      <input type="checkbox" checked={seleccionades.includes(avaluacio.id)} onChange={() => alternar(avaluacio.id)} />
                      <span className="flex-1 text-slate-800">{avaluacio.nom}</span>
                      <span className="text-xs text-slate-500">
                        {avaluacio.tipus === "QUALIFICABLE" ? "Qualificable" : avaluacio.tipus === "NUMERICA" ? `Numèrica /${avaluacio.puntuacioMaxima}` : `Lliure /${avaluacio.puntuacioMaxima}`}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}
            {missatge && <p className="text-sm text-emerald-700">{missatge}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setObert(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Tancar
              </button>
              <button
                type="button"
                onClick={passar}
                disabled={pending || seleccionades.length === 0}
                className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${boto}`}
              >
                {pending ? "Passant…" : "Passar notes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
