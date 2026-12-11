"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { activarQualificacioFinalAction } from "../personal/actions";
import { classesColorQuadern } from "@/lib/quadern-colors";

type AvaluacioModal = { id: string; nom: string; tipus: string | null; materiaNom: string | null };

type Props = {
  quadernId: string;
  avaluacions: AvaluacioModal[];
  escalaInicial: 4 | 10;
  seleccionadesInicials: string[];
  teQualificacio: boolean;
  color: string;
};

export default function ActivarQualificacioFinalModal({
  quadernId,
  avaluacions,
  escalaInicial,
  seleccionadesInicials,
  teQualificacio,
  color,
}: Props) {
  const boto = classesColorQuadern(color).boto;
  const router = useRouter();
  const [obert, setObert] = useState(false);
  const [escala, setEscala] = useState<4 | 10>(escalaInicial);
  const [seleccionades, setSeleccionades] = useState<string[]>(seleccionadesInicials);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function obrir() {
    setEscala(escalaInicial);
    setSeleccionades(seleccionadesInicials);
    setError(null);
    setObert(true);
  }

  function alternar(id: string) {
    setSeleccionades((actuals) => (actuals.includes(id) ? actuals.filter((item) => item !== id) : [...actuals, id]));
  }

  function activar() {
    setError(null);
    startTransition(async () => {
      const resultat = await activarQualificacioFinalAction({ quadernId, escala, avaluacioIds: seleccionades });
      if ("error" in resultat) {
        setError(resultat.error ?? null);
        return;
      }
      setObert(false);
      router.push(`/quaderns-personals?quadern=${quadernId}&sub=final`);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={obrir}
        className={`rounded-lg px-4 py-2 text-sm font-semibold ${boto}`}
      >
        {teQualificacio ? "Editar qualificació final" : "Activar qualificació final"}
      </button>

      {obert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="titol-qualificacio-final">
          <div className="w-full max-w-lg space-y-4 rounded-xl bg-white p-5 shadow-xl">
            <h2 id="titol-qualificacio-final" className="text-lg font-bold text-slate-900">Qualificació final</h2>
            <p className="text-sm text-slate-500">
              Selecciona les activitats que formen la qualificació final. Cada matèria tindrà la seva qualificació.
              En activar-la, els percentatges es repartiran a parts iguals.
            </p>

            <fieldset className="flex gap-4">
              <legend className="mb-1 text-sm font-medium text-slate-700">Escala</legend>
              {([10, 4] as const).map((valor) => (
                <label key={valor} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="radio" name="escala-qualificacio" checked={escala === valor} onChange={() => setEscala(valor)} />
                  Sobre {valor}
                </label>
              ))}
            </fieldset>

            <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {avaluacions.map((avaluacio) => (
                <label key={avaluacio.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50">
                  <input type="checkbox" checked={seleccionades.includes(avaluacio.id)} onChange={() => alternar(avaluacio.id)} />
                  <span className="flex-1 text-slate-800">{avaluacio.nom}</span>
                  <span className="text-xs text-slate-500">{avaluacio.materiaNom ?? "Sense matèria"}</span>
                </label>
              ))}
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setObert(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Cancel·lar
              </button>
              <button
                type="button"
                onClick={activar}
                disabled={pending || seleccionades.length === 0}
                className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${boto}`}
              >
                {pending ? "Desant…" : "Desar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
