"use client";

import { useState, useTransition } from "react";
import { desarNotaPersonalAction } from "../personal/actions";

type Props = {
  avaluacioId: string;
  alumneId: string;
  codis: readonly { codi: string; label: string }[] | null;
  valorInicial: string;
  codiInicial: string;
  min: number;
  max: number;
};

// Cada cel·la desa automàticament en canviar la nota (selector) o en sortir/confirmar el camp numèric.
export default function NotaCelQuadern({ avaluacioId, alumneId, codis, valorInicial, codiInicial, min, max }: Props) {
  const valorDesat = codis ? codiInicial : valorInicial;
  const [valor, setValor] = useState(valorDesat);
  const [desat, setDesat] = useState(valorDesat);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function desar(nouValor: string) {
    if (nouValor === desat) return;
    // Un camp numèric buit no es desa: evitem guardar un 0 per error.
    if (!codis && nouValor === "") return;

    const formData = new FormData();
    formData.set("avaluacioId", avaluacioId);
    formData.set("alumneId", alumneId);
    formData.set(codis ? "codi" : "valor", nouValor);

    startTransition(async () => {
      const resultat = await desarNotaPersonalAction(formData);
      if (resultat && "error" in resultat) {
        setError(resultat.error ?? "No s'ha pogut desar la nota.");
        setValor(desat);
        return;
      }
      setError(null);
      setDesat(nouValor);
    });
  }

  const classeCamp = `rounded border px-2 py-1 disabled:opacity-50 ${error ? "border-red-400" : "border-slate-300"}`;

  return (
    <div className="flex flex-col gap-1" title={error ?? undefined}>
      {codis ? (
        <select
          value={valor}
          disabled={pending}
          onChange={(event) => {
            setValor(event.target.value);
            desar(event.target.value);
          }}
          className={`w-28 ${classeCamp}`}
          aria-label="Qualificació"
        >
          <option value="">—</option>
          {codis.map((item) => (
            <option key={item.codi} value={item.codi}>{item.label}</option>
          ))}
        </select>
      ) : (
        <input
          type="number"
          min={min}
          max={max}
          step="0.01"
          value={valor}
          disabled={pending}
          onChange={(event) => setValor(event.target.value)}
          onBlur={(event) => desar(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") desar(event.currentTarget.value);
          }}
          className={`w-20 ${classeCamp}`}
          aria-label="Nota"
        />
      )}
      {pending && <span className="text-xs text-slate-400">Desant…</span>}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
