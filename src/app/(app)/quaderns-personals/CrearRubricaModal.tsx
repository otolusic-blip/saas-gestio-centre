"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { crearRubricaAction } from "../projectes/rubriques-actions";

type Activitat = { id: string; nom: string; tipus: "FET_NO_FET" | "QUALIFICABLE" | "NUMERICA" };

type Props = {
  projecteId: string;
  activitats: Activitat[];
  onClose: () => void;
};

export default function CrearRubricaModal({ projecteId, activitats, onClose }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [seleccionades, setSeleccionades] = useState<string[]>([]);
  const [mode, setMode] = useState<"SEPARADA" | "COMBINADA">("SEPARADA");

  // Les activitats FET/NO FET no admeten rúbrica.
  const disponibles = activitats.filter((activitat) => activitat.tipus !== "FET_NO_FET");
  const multiple = seleccionades.length > 1;

  function alternar(id: string) {
    setSeleccionades((actuals) => (actuals.includes(id) ? actuals.filter((item) => item !== id) : [...actuals, id]));
  }

  function enviar(formData: FormData) {
    setError(null);
    formData.set("projecteId", projecteId);
    formData.set("mode", multiple ? mode : "SEPARADA");
    seleccionades.forEach((id) => formData.append("activitatIds", id));
    startTransition(async () => {
      const result = await crearRubricaAction(formData);
      if (result.error || !result.rubricaId) {
        setError(result.error ?? "No s'ha pogut crear la rúbrica.");
        return;
      }
      const params = new URLSearchParams(searchParams.toString());
      params.set("sub", `rubrica:${result.rubricaId}`);
      router.push(`/quaderns-personals?${params.toString()}`);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="crear-rubrica-titol">
      <form action={enviar} className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <h3 id="crear-rubrica-titol" className="text-lg font-semibold">Crear rúbrica</h3>

        {disponibles.length === 0 ? (
          <p className="text-sm text-slate-600">
            No hi ha activitats avaluables amb rúbrica. Afegeix una activitat qualificable o numèrica primer.
          </p>
        ) : (
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Activitats</legend>
            {disponibles.map((activitat) => (
              <label key={activitat.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={seleccionades.includes(activitat.id)}
                  onChange={() => alternar(activitat.id)}
                />
                {activitat.nom}
              </label>
            ))}
          </fieldset>
        )}

        {multiple && (
          <fieldset className="space-y-2 rounded border p-3">
            <legend className="px-1 text-sm font-medium">Rúbrica per a diverses activitats</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="modeVisual" checked={mode === "SEPARADA"} onChange={() => setMode("SEPARADA")} />
              Una rúbrica per cada activitat
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="modeVisual" checked={mode === "COMBINADA"} onChange={() => setMode("COMBINADA")} />
              Una rúbrica combinada
            </label>
          </fieldset>
        )}

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Nombre d&apos;ítems</span>
          <input name="quantitatItems" type="number" min={1} max={30} defaultValue={4} required className="w-full rounded border px-3 py-2" />
        </label>

        <p className="text-xs text-slate-500">
          Si no hi ha l&apos;activitat que necessites, crea-la a la secció «Afegir activitat» abans.
        </p>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">
            Cancel·lar
          </button>
          <button
            type="submit"
            disabled={pending || seleccionades.length === 0}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {pending ? "Creant…" : "Crear"}
          </button>
        </div>
      </form>
    </div>
  );
}
