"use client";

import { useState, useTransition } from "react";
import CrearRubricaModal from "./CrearRubricaModal";
import CrearSeguimentModal from "./CrearSeguimentModal";
import {
  afegirActivitatSAAction,
  actualitzarActivitatSAAction,
  afegirMateriaProjecteSAAction,
  eliminarMateriaProjecteSAAction,
  actualitzarCompetenciesSAAction,
  actualitzarDocentsSAAction,
  actualitzarSessioSAAction,
  actualitzarColorQuadernAction,
} from "../projectes/actions";
import { classesColorQuadern } from "@/lib/quadern-colors";
import SelectorColorQuadern from "./SelectorColorQuadern";

type Competencia = { id: string; codi: string; descripcio: string; materiaNom: string };
type Materia = { id: string; nom: string };
type Activitat = {
  id: string;
  nom: string;
  tipus: "FET_NO_FET" | "QUALIFICABLE" | "NUMERICA";
  materiaCurricularId: string | null;
  competenciaIds: string[];
  correctorCompteId: string | null;
  correctorEmail: string | null;
};
type Candidat = { id: string; email: string };
type Sessio = {
  id: string;
  data: string;
  grupNom: string;
  horaInici: string;
  horaFi: string;
  bloquejada: boolean;
  activitatId: string | null;
  contingut: string;
};

type Props = {
  seccio: "avaluacio" | "planificacio" | "configuracio";
  projecte: {
    id: string;
    nom: string;
    dataInici: string;
    dataFi: string;
    grupsNoms: string[];
    competenciaIds: string[];
  };
  materiesDisponibles: Materia[];
  materiesProjecte: Materia[];
  competencies: Competencia[];
  activitats: Activitat[];
  membreIds: string[];
  candidats: Candidat[];
  correctors: Candidat[];
  sessions: Sessio[];
  grups: { id: string; nom: string }[];
  colorQuadern: string;
};

const DIES_SETMANA = ["Dilluns", "Dimarts", "Dimecres", "Dijous", "Divendres"];
const DIA_MS = 86400000;

// Agrupa les sessions per setmana (clau = dilluns ISO). Cada setmana té 5 columnes, una per dia laborable,
// i cada columna conté les sessions d'aquell dia en ordre d'hora.
function agruparPlanificacio(sessions: Sessio[]) {
  const setmanes = new Map<string, Sessio[][]>();
  for (const sessio of sessions) {
    const data = new Date(`${sessio.data}T00:00:00.000Z`);
    const diaSetmana = (data.getUTCDay() + 6) % 7; // 0 = dilluns
    if (diaSetmana > 4) continue;
    const dilluns = new Date(data.getTime() - diaSetmana * DIA_MS).toISOString().slice(0, 10);
    if (!setmanes.has(dilluns)) setmanes.set(dilluns, [[], [], [], [], []]);
    setmanes.get(dilluns)![diaSetmana].push(sessio);
  }
  return [...setmanes.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function formatData(data: string) {
  return new Date(`${data}T00:00:00.000Z`).toLocaleDateString("ca-ES", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export default function ProjecteSeccionsClient({
  seccio,
  projecte,
  materiesDisponibles,
  materiesProjecte,
  competencies,
  activitats,
  membreIds,
  candidats,
  correctors,
  sessions,
  grups,
  colorQuadern,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [competenciaIds, setCompetenciaIds] = useState<string[]>(projecte.competenciaIds);
  const [compteIds, setCompteIds] = useState<string[]>(membreIds);
  // Activitat que s'està editant; null vol dir que el formulari crea una activitat nova.
  const [activitatEditantId, setActivitatEditantId] = useState<string | null>(null);
  const activitatEditant = activitats.find((activitat) => activitat.id === activitatEditantId) ?? null;
  // El formulari d'afegir activitat està plegat quan ja n'hi ha alguna.
  const [formObert, setFormObert] = useState(activitats.length === 0);
  const [rubricaObert, setRubricaObert] = useState(false);
  const [seguimentObert, setSeguimentObert] = useState(false);

  // Agrupa les competències per matèria per mostrar-les amb el mateix format que la creació.
  const perMateria = competencies.reduce<Record<string, Competencia[]>>((acc, competencia) => {
    (acc[competencia.materiaNom] ??= []).push(competencia);
    return acc;
  }, {});

  function executar(
    action: (formData: FormData) => Promise<{ ok?: boolean; error?: string }>,
    formData: FormData,
    okText: string,
    onOk?: () => void,
  ) {
    setMessage(null);
    startTransition(async () => {
      const result = await action(formData);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        setMessage({ type: "ok", text: okText });
        onOk?.();
      }
    });
  }

  function desarActivitat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projecteId", projecte.id);
    if (activitatEditant) {
      formData.set("activitatId", activitatEditant.id);
      executar(actualitzarActivitatSAAction, formData, "Activitat actualitzada.", () => setActivitatEditantId(null));
    } else {
      executar(afegirActivitatSAAction, formData, "Activitat afegida.", () => form.reset());
    }
  }

  function canviarMateria(materiaId: string, afegir: boolean) {
    const formData = new FormData();
    formData.set("projecteId", projecte.id);
    formData.set("materiaCurricularId", materiaId);
    if (afegir) {
      executar(afegirMateriaProjecteSAAction, formData, "Matèria avaluable afegida.");
    } else {
      executar(eliminarMateriaProjecteSAAction, formData, "Matèria avaluable eliminada.");
    }
  }

  function desarCompetencies() {
    const formData = new FormData();
    formData.set("projecteId", projecte.id);
    competenciaIds.forEach((id) => formData.append("competenciaIds", id));
    executar(actualitzarCompetenciesSAAction, formData, "Competències actualitzades.");
  }

  function desarDocents() {
    const formData = new FormData();
    formData.set("projecteId", projecte.id);
    compteIds.forEach((id) => formData.append("compteIds", id));
    executar(actualitzarDocentsSAAction, formData, "Docents actualitzats.");
  }

  function desarSessio(sessio: Sessio, patch: { bloquejada?: boolean; activitatId?: string | null; contingut?: string }) {
    const formData = new FormData();
    formData.set("sessioId", sessio.id);
    formData.set("bloquejada", String(patch.bloquejada ?? sessio.bloquejada));
    formData.set("activitatId", patch.activitatId ?? sessio.activitatId ?? "");
    if (patch.contingut !== undefined) formData.set("contingut", patch.contingut);
    executar(actualitzarSessioSAAction, formData, "Planificació desada.");
  }

  function toggle(list: string[], id: string, setList: (value: string[]) => void) {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <div className="space-y-8">
      <p className="text-sm text-slate-500">
        Del {formatData(projecte.dataInici)} al {formatData(projecte.dataFi)} · Grups: {projecte.grupsNoms.join(", ")}
      </p>

      {message && (
        <p className={`text-sm ${message.type === "ok" ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
      )}

      {seccio === "avaluacio" && (
      <section className="space-y-3 rounded-lg border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Activitats avaluables</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRubricaObert(true)}
              className="rounded border px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
            >
              Crear rúbrica
            </button>
            <button
              type="button"
              onClick={() => setSeguimentObert(true)}
              className="rounded border px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
            >
              Crear seguiment individual
            </button>
          </div>
        </div>
        <details
          open={formObert}
          onToggle={(event) => setFormObert(event.currentTarget.open)}
          className="rounded-lg border p-4"
        >
          <summary className="cursor-pointer text-sm font-semibold">Afegir activitat</summary>
          <div className="mt-3 space-y-3">
        {activitats.length > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor="editarActivitat" className="font-medium">Editar una activitat</label>
            <select
              id="editarActivitat"
              value={activitatEditantId ?? ""}
              disabled={pending}
              onChange={(event) => setActivitatEditantId(event.target.value || null)}
              className="rounded border px-3 py-1.5"
            >
              <option value="">Nova activitat</option>
              {activitats.map((activitat) => (
                <option key={activitat.id} value={activitat.id}>{activitat.nom}</option>
              ))}
            </select>
          </div>
        )}
        {materiesProjecte.length === 0 ? (
          <p className="text-sm text-amber-700">Primer afegeix almenys una matèria avaluable a Configuració general.</p>
        ) : (
        <form key={activitatEditant?.id ?? "nova"} onSubmit={desarActivitat} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_200px_200px] sm:items-end">
            <div className="space-y-1">
              <label htmlFor="nomActivitat" className="block text-sm font-medium">Nom de l&apos;activitat</label>
              <input id="nomActivitat" name="nom" required maxLength={100} defaultValue={activitatEditant?.nom ?? ""} className="w-full rounded border px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="materiaActivitat" className="block text-sm font-medium">Matèria avaluable</label>
              {materiesProjecte.length === 1 ? (
                <>
                  <input type="hidden" name="materiaCurricularId" value={materiesProjecte[0].id} />
                  <p className="rounded border bg-slate-50 px-3 py-2 text-sm">{materiesProjecte[0].nom}</p>
                </>
              ) : (
                <select id="materiaActivitat" name="materiaCurricularId" required defaultValue={activitatEditant?.materiaCurricularId ?? ""} className="w-full rounded border px-3 py-2 text-sm">
                  <option value="" disabled>Escull una matèria</option>
                  {materiesProjecte.map((materia) => (
                    <option key={materia.id} value={materia.id}>{materia.nom}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="space-y-1">
              <label htmlFor="tipusActivitat" className="block text-sm font-medium">Tipus d&apos;avaluació</label>
              <select id="tipusActivitat" name="tipus" required defaultValue={activitatEditant?.tipus ?? "FET_NO_FET"} className="w-full rounded border px-3 py-2 text-sm">
                <option value="FET_NO_FET">Fet / no fet</option>
                <option value="QUALIFICABLE">Qualificable</option>
                <option value="NUMERICA">Qualificació numèrica</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="correctorActivitat" className="block text-sm font-medium">Qui la corregeix</label>
              <select id="correctorActivitat" name="correctorCompteId" required defaultValue={activitatEditant?.correctorCompteId ?? correctors[0]?.id ?? ""} className="w-full rounded border px-3 py-2 text-sm">
                {correctors.map((corrector) => (
                  <option key={corrector.id} value={corrector.id}>{corrector.email}</option>
                ))}
              </select>
            </div>
          </div>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Competències que es treballen</legend>
            {competenciaIds.length === 0 && (
              <p className="text-xs text-slate-500">Primer selecciona competències a la configuració general del projecte.</p>
            )}
            <div className="grid gap-1 sm:grid-cols-2">
              {competencies
                .filter((competencia) => competenciaIds.includes(competencia.id))
                .map((competencia) => (
                  <label key={competencia.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="competenciaIds"
                      value={competencia.id}
                      defaultChecked={activitatEditant?.competenciaIds.includes(competencia.id) ?? false}
                    />
                    <span className="font-medium">{competencia.codi}</span>
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="submit" disabled={pending || correctors.length === 0} className={`rounded px-4 py-2 text-sm disabled:opacity-50 ${classesColorQuadern(colorQuadern).boto}`}>
              {activitatEditant ? "Desar canvis" : "Afegir activitat"}
            </button>
            {activitatEditant && (
              <button type="button" onClick={() => setActivitatEditantId(null)} className="rounded border px-4 py-2 text-sm">
                Cancel·lar
              </button>
            )}
          </div>
        </form>
        )}
          </div>
        </details>
      </section>
      )}

      {seccio === "configuracio" && (<>
      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Color del quadern</h2>
        <p className="text-sm text-slate-500">Serveix per identificar el quadern a la pestanya activa, la vora de la targeta i les capçaleres de les taules.</p>
        <SelectorColorQuadern
          colorActual={colorQuadern}
          identificador={{ camp: "projecteId", valor: projecte.id }}
          accio={actualitzarColorQuadernAction}
        />
      </section>
      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Matèries avaluables</h2>
        <p className="text-sm text-slate-500">Escull les matèries dels grups del projecte que es poden avaluar.</p>
        {materiesDisponibles.length === 0 ? (
          <p className="text-sm text-slate-500">Els grups del projecte no tenen matèries assignades.</p>
        ) : (
          <div className="space-y-1">
            {materiesDisponibles.map((materia) => {
              const seleccionada = materiesProjecte.some((item) => item.id === materia.id);
              const enUs = activitats.some((activitat) => activitat.materiaCurricularId === materia.id);
              return (
                <label key={materia.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={seleccionada}
                    disabled={pending || (seleccionada && enUs)}
                    title={seleccionada && enUs ? "Té activitats assignades" : undefined}
                    onChange={(event) => canviarMateria(materia.id, event.target.checked)}
                  />
                  {materia.nom}
                </label>
              );
            })}
          </div>
        )}
      </section>

      <details className="rounded-lg border bg-white p-6">
        <summary className="cursor-pointer text-lg font-semibold">Competències</summary>
        <div className="mt-3 space-y-3">
          {Object.entries(perMateria).map(([materia, items]) => (
            <div key={materia} className="space-y-1">
              <p className="text-sm font-semibold">{materia}</p>
              {items.map((competencia) => (
                <label key={competencia.id} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={competenciaIds.includes(competencia.id)}
                    onChange={() => toggle(competenciaIds, competencia.id, setCompetenciaIds)}
                  />
                  <span>
                    <span className="font-medium">{competencia.codi}</span> {competencia.descripcio}
                  </span>
                </label>
              ))}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={desarCompetencies}
          disabled={pending || competenciaIds.length === 0}
          className={`mt-3 rounded px-4 py-2 text-sm disabled:opacity-50 ${classesColorQuadern(colorQuadern).boto}`}
        >
          Desar competències
        </button>
      </details>

      {candidats.length > 0 && (
        <section className="space-y-3 rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">Docents del projecte</h2>
          <div className="space-y-1">
            {candidats.map((candidat) => (
              <label key={candidat.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={compteIds.includes(candidat.id)}
                  onChange={() => toggle(compteIds, candidat.id, setCompteIds)}
                />
                {candidat.email}
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={desarDocents}
            disabled={pending}
            className={`mt-3 rounded px-4 py-2 text-sm disabled:opacity-50 ${classesColorQuadern(colorQuadern).boto}`}
          >
            Desar docents
          </button>
        </section>
      )}
      </>)}

      {seccio === "planificacio" && (
      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Planificació</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hi ha franges. Defineix l&apos;horari dels grups de classe per generar la planificació.
          </p>
        ) : (
          agruparPlanificacio(sessions).map(([dilluns, columnes]) => {
            const files = Math.max(1, ...columnes.map((franges) => franges.length));
            const dataDilluns = new Date(`${dilluns}T00:00:00.000Z`);
            return (
              <div key={dilluns} className="overflow-x-auto">
                <table className="w-full table-fixed border-collapse text-sm">
                  <thead className={classesColorQuadern(colorQuadern).capcalera}>
                    <tr>
                      {DIES_SETMANA.map((dia, index) => {
                        const data = new Date(dataDilluns.getTime() + index * DIA_MS);
                        return (
                          <th key={dia} className="border p-2 text-left font-medium">
                            {dia} {data.getUTCDate()}/{data.getUTCMonth() + 1}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: files }, (_, fila) => (
                      <tr key={fila}>
                        {columnes.map((franges, dia) => {
                          const sessio = franges[fila];
                          if (!sessio) {
                            return <td key={dia} className="h-28 border bg-slate-50" />;
                          }
                          const senseClasse = sessio.horaInici === "";
                          return (
                            <td
                              key={dia}
                              className={`h-28 border p-2 align-top ${sessio.bloquejada ? "bg-slate-200 text-slate-500" : "bg-white"}`}
                            >
                              {senseClasse ? (
                                <p className="font-medium">Sense classe</p>
                              ) : (
                                <>
                                  <p className="font-medium">{sessio.grupNom}</p>
                                  <p className="text-xs">{sessio.horaInici} – {sessio.horaFi}</p>
                                </>
                              )}
                              <textarea
                                aria-label="Contingut teòric"
                                key={`${sessio.id}-${sessio.contingut}`}
                                defaultValue={sessio.contingut}
                                placeholder="Contingut teòric…"
                                rows={2}
                                disabled={pending || sessio.bloquejada}
                                onBlur={(event) => {
                                  if (event.target.value !== sessio.contingut) {
                                    desarSessio(sessio, { contingut: event.target.value });
                                  }
                                }}
                                className="mt-2 w-full resize-none rounded border px-1 py-1 text-xs disabled:opacity-50"
                              />
                              <select
                                aria-label="Activitat"
                                value={sessio.activitatId ?? ""}
                                disabled={pending || sessio.bloquejada || activitats.length === 0}
                                onChange={(event) => desarSessio(sessio, { activitatId: event.target.value || null })}
                                className="mt-2 w-full rounded border px-1 py-1 text-xs disabled:opacity-50"
                              >
                                <option value="">—</option>
                                {activitats.map((activitat) => (
                                  <option key={activitat.id} value={activitat.id}>
                                    {activitat.nom}
                                  </option>
                                ))}
                              </select>
                              <label className="mt-2 flex items-center gap-1 text-xs">
                                <input
                                  type="checkbox"
                                  checked={sessio.bloquejada}
                                  disabled={pending || senseClasse}
                                  onChange={(event) => desarSessio(sessio, { bloquejada: event.target.checked })}
                                />
                                Bloquejada
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })
        )}
      </section>
      )}
      {rubricaObert && (
        <CrearRubricaModal
          projecteId={projecte.id}
          activitats={activitats}
          onClose={() => setRubricaObert(false)}
        />
      )}
      {seguimentObert && (
        <CrearSeguimentModal
          projecteId={projecte.id}
          grups={grups}
          onClose={() => setSeguimentObert(false)}
        />
      )}
    </div>
  );
}
