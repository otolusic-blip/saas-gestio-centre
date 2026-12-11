"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { DadesSeguiment } from "@/lib/seguiment-dades";
import { mitjanaNotes, valorSeguimentPerTipus, type TipusNotaSeguiment } from "@/lib/seguiment";
import { CODIS_SEGUIMENT_QUALIFICABLE, NOTA_NUMERICA_MAXIMA, NOTA_NUMERICA_MINIMA } from "@/lib/avaluacio-codis";
import { colorCodi, colorNota } from "@/lib/qualificacio-final";
import { classesColorQuadern } from "@/lib/quadern-colors";
import {
  afegirItemSeguimentAction,
  desarNotaSeguimentAction,
  eliminarItemSeguimentAction,
} from "./seguiment-actions";
import PassarNotesFinalsModal from "./PassarNotesFinalsModal";

// Nombre de sessions que es mostren al final en obrir la taula (la taula sempre té totes les sessions).
const SESSIONS_VISIBLES = 4;

type Nota = { valor: number | null; codi: string | null };

function clau(itemId: string, sessioId: string, alumneId: string) {
  return `${itemId}|${sessioId}|${alumneId}`;
}

function formatData(data: string) {
  const [any, mes, dia] = data.split("-");
  return `${dia}/${mes}/${any}`;
}

// La mitjana es mostra sobre l'escala del tipus (0–4 o 1–10); el color es calcula sobre 10.
function MitjanaCel({ valor, tipus }: { valor: number | null; tipus: TipusNotaSeguiment }) {
  const color = colorNota(valor === null ? null : tipus === "QUALIFICABLE" ? valor * 2.5 : valor);
  return (
    <span className={`inline-block min-w-[3.5rem] rounded px-2 py-1 text-center text-sm font-semibold ${color ? `${color.fons} ${color.text}` : "text-slate-400"}`}>
      {valor === null ? "—" : valor.toFixed(2)}
    </span>
  );
}

type Props = {
  dades: DadesSeguiment;
  color: string;
};

export default function SeguimentSeccio({ dades, color }: Props) {
  const router = useRouter();
  const classes = classesColorQuadern(color);
  const [notes, setNotes] = useState<Record<string, Nota>>(dades.notes);
  const [items, setItems] = useState(dades.items);
  const sessions = dades.sessions;
  const [inici, setInici] = useState(() => Math.max(0, sessions.length - SESSIONS_VISIBLES));
  const [expandides, setExpandides] = useState<Set<string>>(() => new Set());
  const [dataCerca, setDataCerca] = useState("");
  const [nouItem, setNouItem] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const maximInici = Math.max(0, sessions.length - 1);
  const taulaRef = useRef<HTMLDivElement>(null);
  // Totes les sessions són a la taula; els botons i la cerca per data desplacen la vista fins a la sessió indicada.
  useEffect(() => {
    const contenidor = taulaRef.current;
    const capcalera = contenidor?.querySelector<HTMLElement>(`th[data-sessio-index="${inici}"]`);
    const columnaAlumne = contenidor?.querySelector<HTMLElement>("th");
    if (!contenidor || !capcalera) return;
    const desplacament = capcalera.getBoundingClientRect().left - contenidor.getBoundingClientRect().left + contenidor.scrollLeft - (columnaAlumne?.offsetWidth ?? 0);
    contenidor.scrollTo({ left: desplacament, behavior: "smooth" });
  }, [inici]);
  // Les columnes del resum estan fixades a la dreta com en un full de càlcul; cada una té un ample fix de 4rem
  // i el seu desplaçament és l'ample de les columnes de resum que queden a la dreta.
  function estilResum(index: number): CSSProperties {
    const dretaDeLaColumna = items.length - 1 - index;
    return { right: `${dretaDeLaColumna * 4}rem`, width: "4rem", minWidth: "4rem", maxWidth: "4rem" };
  }
  // Columnes de la taula: alumne, totes les sessions (plegades o desplegades) i resum (un per ítem).
  const totalColumnes = 1 + sessions.reduce((n, sessio) => n + (expandides.has(sessio.id) ? Math.max(1, items.length) : 1), 0) + items.length;

  // Mitjana d'un ítem per a un alumne en totes les sessions, sobre l'escala del tipus de nota.
  function notaItem(alumneId: string, itemId: string) {
    return mitjanaNotes(sessions.map((sessio) => valorSeguimentPerTipus(notes[clau(itemId, sessio.id, alumneId)], dades.tipusNota)));
  }

  function alternarSessio(sessioId: string) {
    setExpandides((actuals) => {
      const nou = new Set(actuals);
      if (nou.has(sessioId)) nou.delete(sessioId);
      else nou.add(sessioId);
      return nou;
    });
  }

  function cercarData(valor: string) {
    setDataCerca(valor);
    if (!valor) return;
    const index = sessions.findIndex((sessio) => sessio.data >= valor);
    const destinacio = index === -1 ? sessions.length - 1 : index;
    setInici(Math.min(maximInici, Math.max(0, destinacio)));
  }

  function desar(itemId: string, sessioId: string, alumneId: string, brut: string) {
    const clauNota = clau(itemId, sessioId, alumneId);
    const anterior = notes[clauNota];
    setError(null);
    const dadesForm = new FormData();
    dadesForm.set("itemId", itemId);
    dadesForm.set("sessioId", sessioId);
    dadesForm.set("alumneId", alumneId);
    dadesForm.set("valor", brut);
    startTransition(async () => {
      const resultat = await desarNotaSeguimentAction(dadesForm);
      if ("error" in resultat) {
        setError(resultat.error ?? null);
        setNotes((actuals) => ({ ...actuals, [clauNota]: anterior }));
        return;
      }
      setNotes((actuals) => {
        const copia = { ...actuals };
        if (brut === "") delete copia[clauNota];
        else copia[clauNota] = dades.tipusNota === "QUALIFICABLE" ? { valor: null, codi: brut } : { valor: Number(brut.replace(",", ".")), codi: null };
        return copia;
      });
    });
  }

  function afegirItem() {
    const nom = nouItem.trim();
    if (!nom) return;
    const dadesForm = new FormData();
    dadesForm.set("seguimentId", dades.seguimentId);
    dadesForm.set("nom", nom);
    startTransition(async () => {
      const resultat = await afegirItemSeguimentAction(dadesForm);
      if ("error" in resultat) {
        setError(resultat.error ?? null);
        return;
      }
      setNouItem("");
      router.refresh();
    });
  }

  function eliminarItem(itemId: string) {
    const dadesForm = new FormData();
    dadesForm.set("itemId", itemId);
    startTransition(async () => {
      const resultat = await eliminarItemSeguimentAction(dadesForm);
      if ("error" in resultat) {
        setError(resultat.error ?? null);
        return;
      }
      setItems((actuals) => actuals.filter((item) => item.id !== itemId));
      router.refresh();
    });
  }

  function celaNota(itemId: string, sessioId: string, alumneId: string) {
    const nota = notes[clau(itemId, sessioId, alumneId)];
    const colorCela = dades.tipusNota === "QUALIFICABLE" ? colorCodi(nota?.codi) : colorNota(nota?.valor ?? null);
    const fonsCela = colorCela ? `${colorCela.fons} ${colorCela.text}` : "bg-white";
    if (dades.tipusNota === "QUALIFICABLE") {
      return (
        <select
          aria-label="Qualificació"
          value={nota?.codi ?? ""}
          disabled={pending}
          onChange={(event) => desar(itemId, sessioId, alumneId, event.target.value)}
          className={`w-full rounded border border-slate-300 px-1 py-1 text-sm ${fonsCela}`}
        >
          <option value="">—</option>
          {CODIS_SEGUIMENT_QUALIFICABLE.map((opcio) => (
            <option key={opcio.codi} value={opcio.codi}>{opcio.label}</option>
          ))}
        </select>
      );
    }
    return (
      <input
        type="number"
        aria-label="Nota numèrica"
        min={NOTA_NUMERICA_MINIMA}
        max={NOTA_NUMERICA_MAXIMA}
        step="0.1"
        defaultValue={nota?.valor ?? ""}
        key={`${clau(itemId, sessioId, alumneId)}:${nota?.valor ?? ""}`}
        disabled={pending}
        onBlur={(event) => {
          if (event.target.value !== String(nota?.valor ?? "")) desar(itemId, sessioId, alumneId, event.target.value);
        }}
        className={`w-full rounded border border-slate-300 px-1 py-1 text-center text-sm ${fonsCela}`}
      />
    );
  }

  // Una sessió es marca com a avaluada quan l'alumne té alguna nota en algun ítem.
  function sessioAvaluada(sessioId: string, alumneId: string) {
    return items.some((item) => {
      const nota = notes[clau(item.id, sessioId, alumneId)];
      return nota?.codi != null || nota?.valor != null;
    });
  }

  const destinacionsAmbAvaluacions = dades.destinacions.filter((destinacio) => destinacio.avaluacions.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{dades.nom}</h2>
          <p className="text-xs text-slate-500">
            {dades.projecte.nom} · {dades.grup.nom} · {dades.tipusNota === "QUALIFICABLE" ? "Qualificació (NP–AE)" : "Nota numèrica (1–10)"}
          </p>
        </div>
        <PassarNotesFinalsModal seguimentId={dades.seguimentId} destinacions={destinacionsAmbAvaluacions} color={color} />
      </div>

      {sessions.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">
          Aquest projecte no té sessions amb classe per a aquest grup. Afegeix-les a la planificació.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={() => setInici((actual) => Math.max(0, actual - 1))} disabled={inici === 0} className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
              ‹ Anterior
            </button>
            <button type="button" onClick={() => setInici((actual) => Math.min(maximInici, actual + 1))} disabled={inici >= maximInici} className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
              Següent ›
            </button>
            <label className="flex items-center gap-2 text-slate-600">
              Anar a la data
              <input type="date" value={dataCerca} onChange={(event) => cercarData(event.target.value)} className="rounded-lg border border-slate-300 px-2 py-1" />
            </label>
            <span className="text-xs text-slate-500">
              Sessió {inici + 1} de {sessions.length}
            </span>
          </div>

          <div ref={taulaRef} className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th rowSpan={2} className="sticky left-0 z-10 min-w-[12rem] border-b border-r border-slate-200 bg-white px-3 py-2 text-left font-semibold text-slate-700">
                    Alumne
                  </th>
                  {sessions.map((sessio, index) => {
                    const expandida = expandides.has(sessio.id);
                    const colSpan = expandida ? Math.max(1, items.length) : 1;
                    return (
                      <th
                        key={sessio.id}
                        data-sessio-index={index}
                        colSpan={colSpan}
                        rowSpan={expandida ? 1 : 2}
                        className={`border-b border-r border-slate-200 px-2 py-1 align-top ${classes.capcalera}`}
                      >
                        <button
                          type="button"
                          onClick={() => alternarSessio(sessio.id)}
                          aria-expanded={expandida}
                          title={expandida ? "Plega la sessió" : "Qualifica la sessió"}
                          className={`w-full whitespace-nowrap text-center text-xs font-semibold ${expandida ? classes.textActiu : "text-slate-700"}`}
                        >
                          <span className="block">{formatData(sessio.data)}</span>
                          <span className="block font-normal text-slate-500">
                            {sessio.horaInici} {expandida ? "▾" : "▸"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  {items.map((item, index) => (
                    <th key={`resum-titol-${item.id}`} style={estilResum(index)} className={`sticky z-10 border-b border-l border-slate-200 px-1 py-1 text-center text-xs font-semibold ${classes.capcalera}`}>
                      {index === 0 ? "Resum" : ""}
                    </th>
                  ))}
                </tr>
                <tr>
                  {sessions.flatMap((sessio) =>
                    expandides.has(sessio.id)
                      ? (items.length > 0 ? items : [{ id: "_buit", nom: "Sense ítems", ordre: 0 }]).map((item) => (
                          <th key={`${sessio.id}-${item.id}`} title={item.nom} className={`w-16 min-w-[4rem] border-b border-r border-slate-200 px-2 py-1 text-center text-xs font-medium ${classes.capcalera}`}>
                            {item.nom.charAt(0).toUpperCase()}
                          </th>
                        ))
                      : [],
                  )}
                  {items.map((item, index) => (
                    <th key={`resum-${item.id}`} title={item.nom} style={estilResum(index)} className={`sticky z-10 border-b border-l border-slate-200 px-2 py-1 text-center text-xs font-medium ${classes.capcalera}`}>
                      {item.nom.charAt(0).toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dades.alumnes.map((alumne) => (
                  <tr key={alumne.id}>
                    <td className="sticky left-0 z-10 border-b border-r border-slate-200 bg-white px-3 py-2 font-medium text-slate-800">
                      {alumne.nom} {alumne.cognoms}
                    </td>
                    {sessions.flatMap((sessio) =>
                      expandides.has(sessio.id)
                        ? items.length > 0
                          ? items.map((item) => (
                              <td key={`${sessio.id}-${item.id}-${alumne.id}`} className="w-16 min-w-[4rem] border-b border-r border-slate-200 px-1 py-1">
                                {celaNota(item.id, sessio.id, alumne.id)}
                              </td>
                            ))
                          : [<td key={`${sessio.id}-${alumne.id}-buit`} className="border-b border-r border-slate-200 px-2 py-1 text-slate-400">—</td>]
                        : [
                            <td key={`${sessio.id}-${alumne.id}`} className="border-b border-r border-slate-200 px-2 py-1 text-center">
                              {sessioAvaluada(sessio.id, alumne.id) && (
                                <span title="Avaluada" aria-label="Avaluada" className={`font-bold ${classes.textActiu}`}>
                                  ✓
                                </span>
                              )}
                            </td>,
                          ],

                    )}
                    {items.map((item, index) => (
                      <td key={`resum-${item.id}-${alumne.id}`} style={estilResum(index)} className={`sticky z-10 border-b border-l border-slate-200 px-1 py-1 text-center ${classes.fons}`}>
                        <MitjanaCel valor={notaItem(alumne.id, item.id)} tipus={dades.tipusNota} />
                      </td>
                    ))}
                  </tr>
                ))}
                {dades.alumnes.length === 0 && (
                  <tr>
                    <td colSpan={totalColumnes} className="px-3 py-4 text-sm text-slate-500">
                      El grup no té alumnes.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-semibold text-slate-800">Ítems a avaluar ({items.length}/30)</h3>
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm text-slate-700 shadow-sm">
              {item.nom}
              <button type="button" onClick={() => eliminarItem(item.id)} disabled={pending} aria-label={`Eliminar ${item.nom}`} className="text-slate-400 hover:text-red-600">
                ×
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="text-sm text-slate-500">Encara no hi ha ítems.</li>}
        </ul>
        <div className="flex gap-2">
          <input
            value={nouItem}
            onChange={(event) => setNouItem(event.target.value)}
            maxLength={100}
            placeholder="Nou ítem (p. ex. Participació)"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="button" onClick={afegirItem} disabled={pending || !nouItem.trim() || items.length >= 30} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${classes.boto}`}>
            Afegir ítem
          </button>
        </div>
      </div>
    </div>
  );
}
