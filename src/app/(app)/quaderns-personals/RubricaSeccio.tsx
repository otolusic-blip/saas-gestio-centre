"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { classesColorQuadern } from "@/lib/quadern-colors";
import {
  afegirItemRubricaAction,
  desarItemRubricaAction,
  desarNivellRubricaAction,
  eliminarItemRubricaAction,
  eliminarRubricaAction,
  renomearRubricaAction,
} from "../projectes/rubriques-actions";
import { NIVELLS_RUBRICA, mitjanaRubrica, notaRubricaSobre10, pesosSumen100 } from "@/lib/rubriques";

type Competencia = { id: string; codi: string; descripcio: string; materiaNom: string };
type Item = {
  id: string;
  nom: string;
  competenciaId: string | null;
  excelent: string;
  notable: string;
  suficient: string;
  insuficient: string;
  pes: number;
  nivells: Record<string, number>;
};
type Rubrica = {
  id: string;
  nom: string;
  mode: "SEPARADA" | "COMBINADA";
  activitatIds: string[];
  items: Item[];
};
type Activitat = { id: string; nom: string; tipus: "FET_NO_FET" | "QUALIFICABLE" | "NUMERICA" };
type Alumne = { id: string; nom: string; cognoms: string | null };

type Props = {
  rubrica: Rubrica;
  competencies: Competencia[];
  projecteCompetenciaIds: string[];
  activitats: Activitat[];
  alumnes: Alumne[];
  color: string;
};

export default function RubricaSeccio({ rubrica, competencies, projecteCompetenciaIds, activitats, alumnes, color }: Props) {
  const capcalera = classesColorQuadern(color).capcalera;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [vista, setVista] = useState<"rubrica" | "qualificacio">("rubrica");

  const competenciesProjecte = competencies.filter((competencia) => projecteCompetenciaIds.includes(competencia.id));
  const pesOk = pesosSumen100(rubrica.items);
  const totalPes = rubrica.items.reduce((suma, item) => suma + item.pes, 0);
  const nomsActivitats = activitats.map((activitat) => activitat.nom);
  const totesNumeriques = activitats.length > 0 && activitats.every((activitat) => activitat.tipus === "NUMERICA");

  function executar(
    action: (formData: FormData) => Promise<{ ok?: boolean; error?: string }>,
    formData: FormData,
    okText?: string,
  ) {
    setMessage(null);
    startTransition(async () => {
      const result = await action(formData);
      if (result.error) setMessage({ type: "error", text: result.error });
      else if (okText) setMessage({ type: "ok", text: okText });
    });
  }

  function desarItem(item: Item, row: HTMLTableRowElement) {
    const formData = new FormData();
    row.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[name]").forEach((control) => {
      formData.set(control.name, control.value);
    });
    formData.set("itemId", item.id);
    executar(desarItemRubricaAction, formData);
  }

  function renomear(form: HTMLFormElement) {
    const formData = new FormData(form);
    formData.set("rubricaId", rubrica.id);
    executar(renomearRubricaAction, formData);
  }

  function eliminarRubrica() {
    if (!window.confirm("Vols eliminar aquesta rúbrica i tots els seus nivells?")) return;
    const formData = new FormData();
    formData.set("rubricaId", rubrica.id);
    setMessage(null);
    startTransition(async () => {
      const result = await eliminarRubricaAction(formData);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      const params = new URLSearchParams(searchParams.toString());
      params.set("sub", "avaluacio");
      params.delete("alumne");
      router.push(`/quaderns-personals?${params.toString()}`);
    });
  }

  function afegirItem() {
    const formData = new FormData();
    formData.set("rubricaId", rubrica.id);
    executar(afegirItemRubricaAction, formData);
  }

  function eliminarItem(itemId: string) {
    const formData = new FormData();
    formData.set("itemId", itemId);
    executar(eliminarItemRubricaAction, formData);
  }

  function canviarNivell(item: Item, alumneId: string, valor: string) {
    const formData = new FormData();
    formData.set("itemId", item.id);
    formData.set("alumneId", alumneId);
    formData.set("nivell", valor);
    executar(desarNivellRubricaAction, formData);
  }

  return (
    <section className="space-y-4 rounded-lg border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          key={rubrica.nom}
          onSubmit={(event) => {
            event.preventDefault();
            renomear(event.currentTarget);
          }}
          className="flex items-center gap-2"
        >
          <input
            name="nom"
            required
            maxLength={100}
            defaultValue={rubrica.nom}
            aria-label="Nom de la rúbrica"
            className="rounded border px-3 py-1.5 text-lg font-semibold"
          />
          <button type="submit" disabled={pending} className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">
            Desar nom
          </button>
        </form>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">
            {rubrica.mode === "COMBINADA" ? "Multiactivitat" : "Separada"}: {nomsActivitats.join(", ")}
          </span>
          <button type="button" onClick={eliminarRubrica} disabled={pending} className="rounded border border-red-200 px-3 py-1.5 text-red-700 hover:bg-red-50">
            Eliminar rúbrica
          </button>
        </div>
      </div>

      {message && (
        <p className={`text-sm ${message.type === "ok" ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
      )}

      <div className="flex gap-2 rounded-lg bg-slate-100 p-1 text-sm" role="tablist">
        {(["rubrica", "qualificacio"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={vista === item}
            onClick={() => setVista(item)}
            className={`rounded-md px-3 py-1.5 font-medium ${vista === item ? `bg-white shadow-sm ${classesColorQuadern(color).textActiu}` : "text-slate-500"}`}
          >
            {item === "rubrica" ? "Rúbrica" : "Qualificació"}
          </button>
        ))}
      </div>

      {vista === "rubrica" && (
        <div className="space-y-3">
          <p className={`text-sm ${pesOk ? "text-slate-500" : "text-amber-700"}`}>
            Suma de pesos: {totalPes.toFixed(2)}%{pesOk ? "" : " (ha de sumar 100% per calcular la mitjana)"}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-sm">
              <thead>
                <tr className={`${capcalera} text-left`}>
                  <th className="border p-2">Ítem</th>
                  <th className="w-16 border p-2">Comp.</th>
                  {NIVELLS_RUBRICA.map((nivell) => (
                    <th key={nivell.nivell} className="border p-2">{nivell.nom}</th>
                  ))}
                  <th className="w-20 border p-2">Pes (%)</th>
                  <th className="w-8 border p-2" />

                </tr>
              </thead>
              <tbody>
                {rubrica.items.map((item) => (
                  <tr
                    key={item.id}
                    className="align-top"
                    onBlur={(event) => {
                      // Desa només quan el foco surt de la fila, no quan es mou entre camps de la mateixa fila.
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        desarItem(item, event.currentTarget);
                      }
                    }}
                  >
                    <td className="border p-1">
                      <input name="nom" defaultValue={item.nom} maxLength={100} aria-label="Nom de l'ítem" className="w-full rounded border px-2 py-1" />
                    </td>
                    <td className="w-16 border p-1">
                      <select name="competenciaId" defaultValue={item.competenciaId ?? ""} aria-label="Competència" title="Competència" className="w-full rounded border px-0.5 py-1">

                        <option value="">---</option>
                        {competenciesProjecte.map((competencia) => (
                          <option key={competencia.id} value={competencia.id}>{competencia.codi}</option>
                        ))}
                      </select>
                    </td>
                    {NIVELLS_RUBRICA.map((nivell) => (
                      <td key={nivell.camp} className="border p-1">
                        <textarea
                          name={nivell.camp}
                          defaultValue={item[nivell.camp]}
                          maxLength={500}
                          rows={3}
                          aria-label={`Descriptor ${nivell.nom}`}
                          className="w-full rounded border px-2 py-1"
                        />
                      </td>
                    ))}
                    <td className="w-20 border p-1">
                      <input
                        name="pes"
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        defaultValue={item.pes}
                        aria-label="Pes"
                        className="w-full rounded border px-1 py-1"
                      />
                    </td>
                    <td className="w-8 border p-1 text-center">
                      <button
                        type="button"
                        onClick={() => eliminarItem(item.id)}
                        disabled={pending || rubrica.items.length <= 1}
                        aria-label="Eliminar ítem"
                        title="Eliminar ítem"
                        className="rounded px-1.5 text-base font-bold leading-none text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={afegirItem} disabled={pending || rubrica.items.length >= 30} className="rounded border px-3 py-1.5 text-sm hover:bg-slate-50">
            Afegir ítem
          </button>
          <p className="text-xs text-slate-500">Els canvis es desen en sortir de la fila.</p>
        </div>
      )}

      {vista === "qualificacio" && (
        <div className="space-y-3">
          {alumnes.length === 0 ? (
            <p className="text-sm text-slate-500">Encara no hi ha alumnes al quadern del projecte.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-sm">
                <thead>
                <tr className={`${capcalera} text-left`}>
                    <th className="border p-2">Alumne</th>
                    {rubrica.items.map((item) => (
                      <th key={item.id} className="border p-2">{item.nom} ({item.pes}%)</th>
                    ))}
                    <th className="border p-2">Mitjana /4</th>
                    {totesNumeriques && <th className="border p-2">Nota /10</th>}
                  </tr>
                </thead>
                <tbody>
                  {alumnes.map((alumne) => {
                    const mitjana = mitjanaRubrica(
                      rubrica.items.map((item) => ({ pes: item.pes, nivell: item.nivells[alumne.id] ?? null })),
                    );
                    return (
                      <tr key={alumne.id}>
                        <td className="border p-2">{[alumne.nom, alumne.cognoms].filter(Boolean).join(" ")}</td>
                        {rubrica.items.map((item) => (
                          <td key={item.id} className="border p-1">
                            <input
                              type="number"
                              min={0}
                              max={4}
                              step="0.01"
                              defaultValue={item.nivells[alumne.id] ?? ""}
                              disabled={pending}
                              aria-label={`${item.nom} de ${[alumne.nom, alumne.cognoms].filter(Boolean).join(" ")}`}
                              onBlur={(event) => {
                                const control = event.currentTarget;
                                if (!control.validity.valid) {
                                  setMessage({ type: "error", text: "La puntuació ha d'estar entre 0 i 4 i tenir com a màxim dos decimals." });
                                  return;
                                }
                                if (control.value !== String(item.nivells[alumne.id] ?? "")) {
                                  canviarNivell(item, alumne.id, control.value);
                                } else {
                                  setMessage(null);
                                }
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") event.currentTarget.blur();
                              }}
                              className="w-full rounded border px-2 py-1"
                            />
                          </td>
                        ))}
                        <td className="border p-2 text-center">{mitjana === null ? "—" : mitjana.toFixed(2)}</td>
                        {totesNumeriques && (
                          <td className="border p-2 text-center">{mitjana === null ? "—" : notaRubricaSobre10(mitjana).toFixed(2)}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-slate-500">
            Introdueix una puntuació de 0 a 4, amb un màxim de dos decimals. Els canvis es desen en sortir del camp; deixa&apos;l buit per esborrar-la.{" "}
            La mitjana només es calcula quan tots els ítems tenen puntuació i els pesos sumen 100%.
          </p>
        </div>
      )}
    </section>
  );
}
