"use client";

import { useState } from "react";
import { DIES_HORARI, type FranjaHorari } from "@/lib/personal-schedule";

// Editor de franges setmanals. Envia les franges com a JSON al camp "horari" del formulari pare.
export default function HorariEditor({ inicial }: { inicial: FranjaHorari[] | null }) {
  const [franjes, setFranjes] = useState<FranjaHorari[]>(inicial ?? []);

  function afegirFranja() {
    setFranjes((actual) => [...actual, { dia: 1, inici: "09:00", fi: "10:00" }]);
  }

  function actualitzarFranja(index: number, canvis: Partial<FranjaHorari>) {
    setFranjes((actual) => actual.map((franja, i) => (i === index ? { ...franja, ...canvis } : franja)));
  }

  function eliminarFranja(index: number) {
    setFranjes((actual) => actual.filter((_, i) => i !== index));
  }

  return (
    <fieldset className="space-y-3 text-sm">
      <legend className="font-medium">Horari setmanal</legend>
      <p className="text-slate-500">Opcional. Si no n&apos;afegeixes cap franja, el grup quedarà sense horari definit.</p>

      {franjes.map((franja, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Dia de la setmana"
            value={franja.dia}
            onChange={(event) => actualitzarFranja(index, { dia: Number(event.target.value) })}
            className="rounded border px-2 py-1"
          >
            {DIES_HORARI.map((dia) => (
              <option key={dia.valor} value={dia.valor}>
                {dia.nom}
              </option>
            ))}
          </select>
          <input
            type="time"
            aria-label="Hora d'inici"
            value={franja.inici}
            onChange={(event) => actualitzarFranja(index, { inici: event.target.value })}
            className="rounded border px-2 py-1"
          />
          <span>a</span>
          <input
            type="time"
            aria-label="Hora de fi"
            value={franja.fi}
            onChange={(event) => actualitzarFranja(index, { fi: event.target.value })}
            className="rounded border px-2 py-1"
          />
          <button type="button" onClick={() => eliminarFranja(index)} className="text-red-600 hover:underline">
            Eliminar
          </button>
        </div>
      ))}

      <button type="button" onClick={afegirFranja} className="rounded border px-3 py-1 hover:bg-slate-50">
        Afegir franja
      </button>

      <input type="hidden" name="horari" value={JSON.stringify(franjes)} />
    </fieldset>
  );
}
