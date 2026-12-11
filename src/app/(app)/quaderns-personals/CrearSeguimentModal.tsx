"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { crearSeguimentAction } from "./seguiment-actions";

type Grup = { id: string; nom: string };

type Props = {
  projecteId: string;
  grups: Grup[];
  onClose: () => void;
};

export default function CrearSeguimentModal({ projecteId, grups, onClose }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function enviar(formData: FormData) {
    setError(null);
    formData.set("projecteId", projecteId);
    startTransition(async () => {
      const result = await crearSeguimentAction(formData);
      if ("error" in result || !result.seguimentId) {
        setError(("error" in result && result.error) || "No s'ha pogut crear el seguiment.");
        return;
      }
      const params = new URLSearchParams(searchParams.toString());
      params.set("sub", `seguiment:${result.seguimentId}`);
      router.push(`/quaderns-personals?${params.toString()}`);
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="crear-seguiment-titol">
      <form action={enviar} className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-xl">
        <h3 id="crear-seguiment-titol" className="text-lg font-semibold">Crear seguiment individual</h3>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Nom del seguiment</span>
          <input name="nom" required maxLength={120} placeholder="Seguiment de participació" className="w-full rounded border px-3 py-2" />
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Grup</span>
          <select name="grupId" required defaultValue="" className="w-full rounded border px-3 py-2">
            <option value="" disabled>Selecciona un grup</option>
            {grups.map((grup) => (
              <option key={grup.id} value={grup.id}>{grup.nom}</option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-medium">Tipus de nota</span>
          <select name="tipusNota" required defaultValue="QUALIFICABLE" className="w-full rounded border px-3 py-2">
            <option value="QUALIFICABLE">Qualificació (NP, NA, AS, AN, AE)</option>
            <option value="NUMERICA">Nota numèrica (1–10)</option>
          </select>
        </label>

        {grups.length === 0 && <p className="text-xs text-slate-500">Primer cal vincular un grup al projecte.</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">
            Cancel·lar
          </button>
          <button
            type="submit"
            disabled={pending || grups.length === 0}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {pending ? "Creant…" : "Crear"}
          </button>
        </div>
      </form>
    </div>
  );
}
