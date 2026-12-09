"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ETAPES_EDUCATIVES,
  distribuirDesdoblaments,
  etiquetesDesdoblaments,
  inferirNivellGrup,
  MAX_DESDOBLAMENTS_PER_GRUP,
  MAX_GRUPS_PER_NIVELL,
  NIVELLS_EDUCATIUS,
  type GrupNivellConfig,
} from "@/lib/education-configuration";
import { desarGrupsCentreAction } from "./actions";

type GrupItem = {
  id: string;
  nom: string;
  nivell: string | null;
  desdoblaments: string[];
  subconjunts: string[];
};

type ConfigNivell = Omit<GrupNivellConfig, "nivell">;

function nomsAutomatics(nivell: string, nombre: number) {
  return Array.from({ length: nombre }, (_, index) => `${nivell} ${String.fromCharCode(65 + index)}`);
}

function inicialitzarConfiguracio(grups: GrupItem[]) {
  return Object.fromEntries(
    NIVELLS_EDUCATIUS.map((nivell) => {
      const existents = grups
        .filter((grup) => inferirNivellGrup(grup.nom, grup.nivell) === nivell)
        .sort((a, b) => a.nom.localeCompare(b.nom, "ca"));
      const automatic = existents.length > 0 && existents.every(
        (grup, index) => grup.nom === `${nivell} ${String.fromCharCode(65 + index)}`,
      );
      const grupAmbConfiguracio = existents.find(
        (grup) => grup.desdoblaments.length || grup.subconjunts.length,
      );
      return [
        nivell,
        {
          actiu: existents.length > 0,
          nombreLinies: existents.length || 2,
          tipusNoms: automatic ? "automatic" : "personalitzat",
          nomsPersonalitzats: existents.map((grup) => grup.nom),
          nombreDesdoblaments: grupAmbConfiguracio?.desdoblaments.length || 0,
          subconjunts: grupAmbConfiguracio?.subconjunts.map((subconjunt) =>
            subconjunt.split(",").filter(Boolean),
          ) || [],
        } satisfies ConfigNivell,
      ];
    }),
  );
}

export default function GrupsCentrePanel({ grups }: { grups: GrupItem[] }) {
  const router = useRouter();
  const [configuracio, setConfiguracio] = useState(() => inicialitzarConfiguracio(grups));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const grupsPerNivell = useMemo(() => {
    const result = new Map<string, GrupItem[]>();
    for (const nivell of NIVELLS_EDUCATIUS) {
      result.set(
        nivell,
        grups
          .filter((grup) => inferirNivellGrup(grup.nom, grup.nivell) === nivell)
          .sort((a, b) => a.nom.localeCompare(b.nom, "ca")),
      );
    }
    return result;
  }, [grups]);

  function actualitzarNivell(nivell: string, update: Partial<ConfigNivell>) {
    setConfiguracio((current) => ({
      ...current,
      [nivell]: { ...current[nivell], ...update },
    }));
  }

  function actualitzarNombre(nivell: string, nombreLinies: number) {
    const nombreSegur = Math.max(1, Math.min(MAX_GRUPS_PER_NIVELL, nombreLinies || 1));
    const actual = configuracio[nivell];
    const etiquetesAntigues = etiquetesDesdoblaments(
      actual.nombreLinies,
      actual.nombreDesdoblaments,
    );
    const etiquetesNoves = etiquetesDesdoblaments(
      nombreSegur,
      actual.nombreDesdoblaments,
    );
    const indexEtiquetes = new Map(etiquetesAntigues.map((etiqueta, index) => [etiqueta, index]));
    actualitzarNivell(nivell, {
      nombreLinies: nombreSegur,
      nomsPersonalitzats: Array.from(
        { length: nombreSegur },
        (_, index) => actual.nomsPersonalitzats[index] || "",
      ),
      subconjunts: actual.subconjunts.map((subconjunt) =>
        subconjunt.flatMap((etiqueta) => {
          const index = indexEtiquetes.get(etiqueta);
          return index === undefined || !etiquetesNoves[index] ? [] : [etiquetesNoves[index]];
        }),
      ),
    });
  }

  function actualitzarDesdoblaments(nivell: string, nombreDesdoblaments: number) {
    const actual = configuracio[nivell];
    const nombreSegur = Math.max(
      0,
      Math.min(MAX_DESDOBLAMENTS_PER_GRUP, nombreDesdoblaments || 0),
    );
    const etiquetes = etiquetesDesdoblaments(actual.nombreLinies, nombreSegur);
    const nombreSubconjunts = Math.min(actual.subconjunts.length, nombreSegur);
    actualitzarNivell(nivell, {
      nombreDesdoblaments: nombreSegur,
      subconjunts: distribuirDesdoblaments(etiquetes, nombreSubconjunts),
    });
  }

  function actualitzarSubconjunts(nivell: string, nombreSubconjunts: number) {
    const actual = configuracio[nivell];
    const etiquetes = etiquetesDesdoblaments(
      actual.nombreLinies,
      actual.nombreDesdoblaments,
    );
    const nombreSegur = Math.max(0, Math.min(etiquetes.length, nombreSubconjunts || 0));
    actualitzarNivell(nivell, {
      subconjunts: distribuirDesdoblaments(etiquetes, nombreSegur),
    });
  }

  function alternarDesdoblamentSubconjunt(
    nivell: string,
    indexSubconjunt: number,
    etiqueta: string,
    seleccionat: boolean,
  ) {
    const subconjunts = configuracio[nivell].subconjunts.map((subconjunt) => [...subconjunt]);
    const subconjunt = subconjunts[indexSubconjunt] || [];
    subconjunts[indexSubconjunt] = seleccionat
      ? [...subconjunt, etiqueta]
      : subconjunt.filter((item) => item !== etiqueta);
    actualitzarNivell(nivell, { subconjunts });
  }

  async function desar() {
    const configs: GrupNivellConfig[] = NIVELLS_EDUCATIUS.map((nivell) => ({
      nivell,
      ...configuracio[nivell],
    }));
    const nomesDesitjats = new Map(
      configs.map((config) => [
        config.nivell,
        config.actiu
          ? config.tipusNoms === "automatic"
            ? nomsAutomatics(config.nivell, config.nombreLinies)
            : config.nomsPersonalitzats.slice(0, config.nombreLinies).map((nom) => nom.trim())
          : [],
      ]),
    );
    const hiHaGrupsPerTreure = configs.some((config) => {
      const desitjats = new Set(nomesDesitjats.get(config.nivell));
      return (grupsPerNivell.get(config.nivell) || []).some((grup) => !desitjats.has(grup.nom));
    });
    if (
      hiHaGrupsPerTreure &&
      !window.confirm(
        "Els grups que ja no estiguin seleccionats només s'eliminaran si no tenen alumnes, matèries assignades ni tutor/a. Vols continuar?",
      )
    ) {
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const result = await desarGrupsCentreAction(configs);
      if (!result.success) {
        setFeedback({ ok: false, text: result.error || "No s'han pogut desar els grups." });
        return;
      }
      setFeedback({ ok: true, text: result.message || "Grups desats correctament." });
      router.refresh();
    } catch {
      setFeedback({ ok: false, text: "No s'ha pogut completar l'operació." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <header>
        <h2 className="text-lg font-bold text-slate-900">Crear grups</h2>
        <p className="mt-1 text-sm text-slate-600">
          Selecciona els nivells del centre, defineix quantes línies té cadascun i tria noms automàtics o personalitzats.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          En reduir línies, només s&apos;esborraran grups buits. Els grups amb alumnes, tutor/a o matèries assignades no s&apos;eliminaran.
        </p>
      </header>

      {feedback && (
        <p
          role={feedback.ok ? "status" : "alert"}
          className={`rounded-lg border p-3 text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {ETAPES_EDUCATIVES.map((etapa) => (
          <section key={etapa.nom} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-900">{etapa.nom}</h3>
            {etapa.nivells.map((nivell) => {
              const config = configuracio[nivell];
              const existents = grupsPerNivell.get(nivell) || [];
              return (
                <div key={nivell} className="rounded-lg bg-slate-50 p-3">
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={config.actiu}
                      onChange={(event) => actualitzarNivell(nivell, { actiu: event.target.checked })}
                    />
                    {nivell}
                    <span className="ml-auto text-xs font-normal text-slate-500">
                      {existents.length} grups existents
                    </span>
                  </label>

                  {config.actiu && (
                    <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
                      <label className="block text-xs font-semibold text-slate-700">
                        Nombre de grups
                        <input
                          type="number"
                          min={1}
                          max={MAX_GRUPS_PER_NIVELL}
                          value={config.nombreLinies}
                          onChange={(event) => actualitzarNombre(nivell, Number(event.target.value))}
                          className="mt-1 w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-slate-700">
                          Nombre de desdoblaments per grup
                          <input
                            type="number"
                            min={0}
                            max={MAX_DESDOBLAMENTS_PER_GRUP}
                            value={config.nombreDesdoblaments}
                            onChange={(event) => actualitzarDesdoblaments(nivell, Number(event.target.value))}
                            className="mt-1 w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                          Nombre de subconjunts
                          <input
                            type="number"
                            min={0}
                            max={config.nombreDesdoblaments}
                            value={config.subconjunts.length}
                            onChange={(event) => actualitzarSubconjunts(nivell, Number(event.target.value))}
                            className="mt-1 w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </label>
                      </div>
                      {config.subconjunts.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-700">Agrupaments de desdoblaments</p>
                          {config.subconjunts.map((subconjunt, indexSubconjunt) => (
                            <fieldset key={indexSubconjunt} className="rounded border border-slate-200 bg-white p-2">
                              <legend className="px-1 text-xs font-medium text-slate-600">
                                Subconjunt {indexSubconjunt + 1}
                              </legend>
                              <div className="flex flex-wrap gap-3">
                                {etiquetesDesdoblaments(config.nombreLinies, config.nombreDesdoblaments).map((etiqueta) => (
                                  <label key={etiqueta} className="flex items-center gap-1 text-xs text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={subconjunt.includes(etiqueta)}
                                      onChange={(event) => alternarDesdoblamentSubconjunt(
                                        nivell,
                                        indexSubconjunt,
                                        etiqueta,
                                        event.target.checked,
                                      )}
                                    />
                                    {etiqueta}
                                  </label>
                                ))}
                              </div>
                              <p className="mt-1 text-[11px] text-slate-500">
                                {config.nombreLinies > 1
                                  ? Array.from({ length: config.nombreLinies }, (_, indexGrup) => {
                                      const nomGrup = config.tipusNoms === "automatic"
                                        ? nomsAutomatics(nivell, config.nombreLinies)[indexGrup]
                                        : config.nomsPersonalitzats[indexGrup];
                                      return `${nomGrup?.split(" ").at(-1) || String.fromCharCode(65 + indexGrup)}.${subconjunt.join(", ") || "—"}`;
                                    }).join(" · ")
                                  : subconjunt.join(", ") || "—"}
                              </p>
                            </fieldset>
                          ))}
                        </div>
                      )}
                      <fieldset className="space-y-2">
                        <legend className="text-xs font-semibold text-slate-700">Noms dels grups</legend>
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="radio"
                            name={`tipusNoms-${nivell}`}
                            checked={config.tipusNoms === "automatic"}
                            onChange={() => actualitzarNivell(nivell, { tipusNoms: "automatic" })}
                          />
                          Automàtics ({nomsAutomatics(nivell, Math.min(config.nombreLinies, 3)).map((nom) => nom.split(" ").at(-1)).join(", ")}…)
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="radio"
                            name={`tipusNoms-${nivell}`}
                            checked={config.tipusNoms === "personalitzat"}
                            onChange={() => actualitzarNivell(nivell, { tipusNoms: "personalitzat" })}
                          />
                          Personalitzats
                        </label>
                        {config.tipusNoms === "personalitzat" && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {Array.from({ length: config.nombreLinies }, (_, index) => (
                              <label key={index} className="text-xs font-medium text-slate-600">
                                Grup {index + 1}
                                <input
                                  type="text"
                                  maxLength={80}
                                  value={config.nomsPersonalitzats[index] || ""}
                                  onChange={(event) => {
                                    const nomsPersonalitzats = [...config.nomsPersonalitzats];
                                    nomsPersonalitzats[index] = event.target.value;
                                    actualitzarNivell(nivell, { nomsPersonalitzats });
                                  }}
                                  placeholder={`${nivell} ${String.fromCharCode(65 + index)}`}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                />
                              </label>
                            ))}
                          </div>
                        )}
                      </fieldset>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>

      <button
        type="button"
        onClick={desar}
        disabled={busy}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {busy ? "Desant..." : "Desar grups"}
      </button>
    </section>
  );
}
