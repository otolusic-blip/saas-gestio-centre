"use client";

import { claNota, useNotesQuadern } from "./NotesQuadernProvider";
import { colorCodi, colorNota } from "@/lib/qualificacio-final";

type Props = {
  avaluacioId: string;
  alumneId: string;
  codis: readonly { codi: string; label: string }[] | null;
  valorInicial: string;
  codiInicial: string;
  min: number;
  max: number;
};

// Les notes es desen automàticament; l'estat de desat es mostra a la part superior del quadern.
export default function NotaCelQuadern({ avaluacioId, alumneId, codis, valorInicial, codiInicial, min, max }: Props) {
  const { desarNota, valorMostrat, errorCela } = useNotesQuadern();
  const clau = claNota(avaluacioId, alumneId);
  const valorDesat = codis ? codiInicial : valorInicial;
  const valor = valorMostrat(clau, valorDesat);
  const error = errorCela(clau);

  function desar(nouValor: string) {
    if (nouValor === valor) return;
    desarNota({ avaluacioId, alumneId, esCodi: codis !== null, valor: nouValor });
  }

  const numeric = Number(valor);
  const color = codis
    ? colorCodi(valor)
    : colorNota(valor === "" || Number.isNaN(numeric) ? null : (numeric / max) * 10);
  const classeCamp = `rounded border px-2 py-1 ${error ? "border-red-400" : "border-slate-300"} ${
    color ? `${color.fons} ${color.text}` : ""
  }`;

  return (
    <div className="flex flex-col gap-1" title={error ?? undefined}>
      {codis ? (
        <select
          value={valor}
          onChange={(event) => desar(event.target.value)}
          className={`w-28 ${classeCamp}`}
          aria-label="Qualificació"
        >
          <option value="">—</option>
          {codis.map((item) => (
            <option key={item.codi} value={item.codi}>{item.label}</option>
          ))}
        </select>
      ) : (
        // El valor es desa en sortir del camp o amb Enter; la clau reinicia el camp quan arriba un valor nou.
        <input
          key={valor}
          type="number"
          min={min}
          max={max}
          step="0.01"
          defaultValue={valor}
          onBlur={(event) => desar(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className={`w-20 ${classeCamp}`}
          aria-label="Nota"
        />
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
