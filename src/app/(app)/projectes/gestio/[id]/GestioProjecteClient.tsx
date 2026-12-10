"use client";

import { useState, useTransition } from "react";
import {
  afegirActivitatSAAction,
  actualitzarCompetenciesSAAction,
  actualitzarDocentsSAAction,
  actualitzarSessioSAAction,
} from "../../actions";

type Competencia = { id: string; codi: string; descripcio: string; materiaNom: string };
type Activitat = { id: string; nom: string; tipus: "FET_NO_FET" | "NUMERICA" };
type Candidat = { id: string; email: string };
type Sessio = {
  id: string;
  data: string;
  grupNom: string;
  horaInici: string;
  horaFi: string;
  bloquejada: boolean;
  activitatId: string | null;
};

type Props = {
  projecte: {
    id: string;
    nom: string;
    dataInici: string;
    dataFi: string;
    grupsNoms: string[];
    competenciaIds: string[];
  };
  competencies: Competencia[];
  activitats: Activitat[];
  membreIds: string[];
  candidats: Candidat[];
  sessions: Sessio[];
};

const TIPUS_LABEL: Record<Activitat["tipus"], string> = {
  FET_NO_FET: "Fet / no fet",
  NUMERICA: "Qualificació numèrica",
};

function formatData(data: string) {
  return new Date(`${data}T00:00:00.000Z`).toLocaleDateString("ca-ES", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export default function GestioProjecteClient({
  projecte,
  competencies,
  activitats,
  membreIds,
  candidats,
  sessions,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [competenciaIds, setCompetenciaIds] = useState<string[]>(projecte.competenciaIds);
  const [compteIds, setCompteIds] = useState<string[]>(membreIds);

  // Agrupa les competències per matèria per mostrar-les amb el mateix format que la creació.
  const perMateria = competencies.reduce<Record<string, Competencia[]>>((acc, competencia) => {
    (acc[competencia.materiaNom] ??= []).push(competencia);
    return acc;
  }, {});

  function executar(
    action: (formData: FormData) => Promise<{ ok?: boolean; error?: string }>,
    formData: FormData,
    okText: string,
  ) {
    setMessage(null);
    startTransition(async () => {
      const result = await action(formData);
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        setMessage({ type: "ok", text: okText });
      }
    });
  }


  function afegirActivitat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projecteId", projecte.id);
    executar(afegirActivitatSAAction, formData, "Activitat afegida.");
    form.reset();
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

  function desarSessio(sessio: Sessio, patch: { bloquejada?: boolean; activitatId?: string | null }) {
    const formData = new FormData();
    formData.set("sessioId", sessio.id);
    formData.set("bloquejada", String(patch.bloquejada ?? sessio.bloquejada));
    formData.set("activitatId", patch.activitatId ?? sessio.activitatId ?? "");
    executar(actualitzarSessioSAAction, formData, "Planificació desada.");
  }

  function toggle(list: string[], id: string, setList: (value: string[]) => void) {
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{projecte.nom}</h1>
        <p className="text-sm text-slate-500">
          Del {formatData(projecte.dataInici)} al {formatData(projecte.dataFi)} · Grups: {projecte.grupsNoms.join(", ")}
        </p>
      </header>

      {message && (
        <p className={`text-sm ${message.type === "ok" ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
      )}

      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Activitats</h2>
        {activitats.length === 0 ? (
          <p className="text-sm text-slate-500">Encara no hi ha activitats.</p>
        ) : (
          <ul className="list-inside list-disc text-sm">
            {activitats.map((activitat) => (
              <li key={activitat.id}>
                {activitat.nom} <span className="text-slate-500">({TIPUS_LABEL[activitat.tipus]})</span>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={afegirActivitat} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <div className="space-y-1">
            <label htmlFor="nomActivitat" className="block text-sm font-medium">Nom de l&apos;activitat</label>
            <input id="nomActivitat" name="nom" required maxLength={100} className="w-full rounded border px-3 py-2 text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="tipusActivitat" className="block text-sm font-medium">Tipus d&apos;avaluació</label>
            <select id="tipusActivitat" name="tipus" required defaultValue="FET_NO_FET" className="w-full rounded border px-3 py-2 text-sm">
              <option value="FET_NO_FET">Fet / no fet</option>
              <option value="NUMERICA">Qualificació numèrica</option>
            </select>
          </div>
          <button type="submit" disabled={pending} className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50">
            Afegir activitat
          </button>
        </form>
      </section>

      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Competències</h2>
        <div className="space-y-3">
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
          className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          Desar competències
        </button>
      </section>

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
          <button type="button" onClick={desarDocents} disabled={pending} className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50">
            Desar docents
          </button>
        </section>
      )}

      <section className="space-y-3 rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Planificació</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hi ha franges. Defineix l&apos;horari dels grups de classe per generar la planificació.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Grup</th>
                  <th className="py-2 pr-3 font-medium">Franja</th>
                  <th className="py-2 pr-3 font-medium">Activitat</th>
                  <th className="py-2 pr-3 font-medium">Bloquejada</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((sessio) => {
                  const senseClasse = sessio.horaInici === "";
                  return (
                    <tr key={sessio.id} className={`border-b ${sessio.bloquejada ? "bg-slate-50 text-slate-500" : ""}`}>
                      <td className="py-2 pr-3 capitalize">{formatData(sessio.data)}</td>
                      <td className="py-2 pr-3">{sessio.grupNom}</td>
                      <td className="py-2 pr-3">
                        {senseClasse ? "Sense classe" : `${sessio.horaInici} – ${sessio.horaFi}`}
                      </td>
                      <td className="py-2 pr-3">
                        <select
                          aria-label="Activitat"
                          value={sessio.activitatId ?? ""}
                          disabled={pending || sessio.bloquejada || activitats.length === 0}
                          onChange={(event) => desarSessio(sessio, { activitatId: event.target.value || null })}
                          className="rounded border px-2 py-1 text-sm disabled:opacity-50"
                        >
                          <option value="">—</option>
                          {activitats.map((activitat) => (
                            <option key={activitat.id} value={activitat.id}>
                              {activitat.nom}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="checkbox"
                          aria-label="Bloquejada"
                          checked={sessio.bloquejada}
                          disabled={pending || senseClasse}
                          onChange={(event) => desarSessio(sessio, { bloquejada: event.target.checked })}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
