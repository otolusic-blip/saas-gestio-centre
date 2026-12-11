"use client";

import { useState, useTransition } from "react";
import { COLORS_QUADERN } from "@/lib/quadern-colors";

type ResultatAccio = { ok?: boolean; error?: string };

// Cercles de color del quadern. El color es desa en canviar-lo; la pàgina es refresca amb el nou valor.
export default function SelectorColorQuadern({
  colorActual,
  identificador,
  accio,
}: {
  colorActual: string;
  identificador: { camp: "projecteId" | "quadernId"; valor: string };
  accio: (formData: FormData) => Promise<ResultatAccio>;
}) {
  const [pending, startTransition] = useTransition();
  const [missatge, setMissatge] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  function canviarColor(colorId: string) {
    if (colorId === colorActual) return;
    const formData = new FormData();
    formData.set(identificador.camp, identificador.valor);
    formData.set("color", colorId);
    setMissatge(null);
    startTransition(async () => {
      const resultat = await accio(formData);
      setMissatge(resultat.error ? { type: "error", text: resultat.error } : { type: "ok", text: "Color del quadern desat." });
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Color del quadern">
        {COLORS_QUADERN.map((color) => {
          const seleccionat = color.id === colorActual;
          return (
            <button
              key={color.id}
              type="button"
              role="radio"
              aria-checked={seleccionat}
              aria-label={color.nom}
              title={color.nom}
              disabled={pending}
              onClick={() => canviarColor(color.id)}
              className={`h-8 w-8 rounded-full border-2 ${color.punt} ${
                seleccionat ? "border-slate-900 ring-2 ring-slate-900 ring-offset-2" : "border-white ring-1 ring-slate-300"
              } disabled:opacity-50`}
            />
          );
        })}
      </div>
      {missatge && (
        <p className={`text-sm ${missatge.type === "error" ? "text-red-600" : "text-emerald-700"}`}>{missatge.text}</p>
      )}
    </div>
  );
}
