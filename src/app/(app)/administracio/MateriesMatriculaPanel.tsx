"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  afegirMateriesMultiplesAction,
  desarMateriaAction,
  eliminarMateriaAction,
} from "./actions";
import {
  COMPETENCIES_TRANSVERSALS,
  inferirNivellGrup,
} from "@/lib/education-configuration";

export interface MateriaAdminItem {
  id: string;
  codi: string;
  nom: string;
  nivell: string | null;
  ambit: string | null;
  materiesAvaluables: string | null;
  interdisciplinari: boolean;
  esMatriculable: boolean;
  perDesdoblaments: boolean;
  grups: { id: string; nom: string; nivell: string | null }[];
}

type Props = {
  materies: MateriaAdminItem[];
  nivells: string[];
  grups: { id: string; nom: string; nivell: string | null }[];
};

type ActionResult = { success: boolean; error?: string; message?: string };

const CATALOGS_PER_NIVELL: Record<string, string[]> = {
  ESO: [
    "Matemàtiques", "Llengua Catalana i Literatura", "Lengua Castellana y Literatura",
    "Llengua Estrangera (Anglès)", "Geografia i Història", "Biologia i Geologia",
    "Física i Química", "Tecnologia i Digitalització", "Educació Física",
    "Educació Plàstica, Visual i Audiovisual", "Música", "Cultura i Valors Ètics",
  ],
  "4t ESO": [
    "Matemàtiques", "Llengua Catalana i Literatura", "Lengua Castellana y Literatura",
    "Llengua Estrangera (Anglès)", "Geografia i Història", "Educació Física",
    "Biologia i Geologia", "Física i Química", "Llatí", "Economia Bàsica",
    "Emprenedoria", "Formació i Orientació Personal i Professional", "Digitalització",
    "Tecnologia", "Música", "Expressió Artística", "Segona Llengua Estrangera (Francès)",
    "Arts Escèniques i Dansa", "Cultura clàssica", "Filosofia",
  ],
  BATX: [
    "Llengua Catalana I", "Llengua Catalana II", "Lengua Castellana I", "Lengua Castellana II",
    "Llengua Estrangera I (Anglès)", "Llengua Estrangera II (Anglès)", "Filosofia",
    "Història de la Filosofia", "Història d'Espanya", "Educació Física",
    "Matemàtiques I", "Matemàtiques II", "Física II", "Física i Química",
    "Biologia, Geologia i Ciències Ambientals", "Química II", "Biologia II",
    "Dibuix Tècnic I", "Dibuix Tècnic II", "Tecnologia i Enginyeria I",
    "Tecnologia i Enginyeria II", "Geologia i Ciències Ambientals", "Llatí I", "Llatí II",
    "Grec I", "Grec II", "Història del Món Contemporani", "Economia",
    "Empresa i Disseny de Models de Negoci", "Funcionament de l'Empresa",
    "Matemàtiques Aplicades a les Ciències Socials I",
    "Matemàtiques Aplicades a les Ciències Socials II", "Matemàtiques Generals",
    "Ciències Generals", "Dibuix Artístic I", "Anàlisi Musical I", "Cultura Audiovisual",
    "Literatura Universal", "Geografia", "Història de l'Art", "Literatura Catalana",
    "Literatura Castellana", "Biomedicina",
    "Formació i Orientació Personal i Professional", "Món Clàssic", "Programació",
    "Psicologia", "Segona Llengua Estrangera I", "Ampliació de Biologia",
    "Ampliació de Física", "Ampliació de Geologia i Ciències Ambientals", "Ampliació de Química",
    "Ciutadania, Política i Dret", "Comunicació Audiovisual", "Creació Literària",
    "Matemàtica Aplicada", "Problemàtiques Socials",
    "Reptes Científics Actuals (Biologia i Geologia)",
    "Reptes Científics Actuals (Física i Química)", "Robòtica", "Taller de Creació Escènica",
  ],
};

function catalegPerNivell(nivell: string): string[] {
  const upper = nivell.toUpperCase();
  if (upper.includes("BATX") || upper.includes("BAT")) return CATALOGS_PER_NIVELL.BATX;
  if (upper.includes("4T ESO") || upper.includes("4ESO")) return CATALOGS_PER_NIVELL["4t ESO"];
  if (upper.includes("ESO")) return CATALOGS_PER_NIVELL.ESO;
  return [];
}

export default function MateriesMatriculaPanel({ materies, nivells, grups }: Props) {
  const router = useRouter();
  const [nivellsSeleccionats, setNivellsSeleccionats] = useState<string[]>([]);
  const [agrupacio, setAgrupacio] = useState("__individuals__");
  const [agrupacioNova, setAgrupacioNova] = useState("");
  const [materiesText, setMateriesText] = useState("");
  const [catalogSelections, setCatalogSelections] = useState<string[]>([]);
  const [modeEntrada, setModeEntrada] = useState<"catalog" | "manual">("catalog");
  const [esMatriculable, setEsMatriculable] = useState(true);
  const [perDesdoblaments, setPerDesdoblaments] = useState(false);
  const [abastMatricula, setAbastMatricula] = useState<"nivell" | "grups">("nivell");
  const [grupsMatriculaSeleccionats, setGrupsMatriculaSeleccionats] = useState<Record<string, string[]>>({});
  const [competenciesSeleccionades, setCompetenciesSeleccionades] = useState<string[]>([]);
  const [filtreNivell, setFiltreNivell] = useState("Tots");
  const [materiaEditant, setMateriaEditant] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const agrupacionsExistents = useMemo(
    () => [...new Set(materies.map((materia) => materia.ambit).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "ca")),
    [materies],
  );
  const agrupacioFinal = agrupacio === "__nova__"
    ? agrupacioNova.trim()
    : agrupacio === "__individuals__"
      ? ""
      : agrupacio;
  const materiesCatalog = useMemo(
    () => nivellsSeleccionats.flatMap((nivell) =>
      catalegPerNivell(nivell).map((nom) => ({ clau: `${nivell}::${nom}`, nivell, nom })),
    ),
    [nivellsSeleccionats],
  );
  const grupsPerNivell = useMemo(
    () => new Map(nivells.map((nivell) => [
      nivell,
      grups.filter((grup) => inferirNivellGrup(grup.nom, grup.nivell) === nivell),
    ])),
    [grups, nivells],
  );

  const materiesFiltrades = materies.filter(
    (materia) =>
      filtreNivell === "Tots" ||
      (filtreNivell === "__sense_curs__" ? !materia.nivell : materia.nivell === filtreNivell),
  );

  async function executar(
    action: () => Promise<ActionResult>,
    successText: string,
  ): Promise<boolean> {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await action();
      if (!result.success) {
        setFeedback({ ok: false, text: result.error || "No s'han pogut desar els canvis." });
        return false;
      }
      setFeedback({ ok: true, text: result.message || successText });
      router.refresh();
      return true;
    } catch {
      setFeedback({ ok: false, text: "No s'ha pogut completar l'operació." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function seleccionarNivells(opcio: "tots" | "cap" | "eso" | "batx") {
    if (opcio === "tots") setNivellsSeleccionats(nivells);
    else if (opcio === "cap") setNivellsSeleccionats([]);
    else {
      const needle = opcio === "eso" ? "ESO" : "BATX";
      setNivellsSeleccionats(nivells.filter((nivell) => nivell.toUpperCase().includes(needle)));
    }
    setCatalogSelections([]);
  }

  function toggleNivell(nivell: string) {
    setNivellsSeleccionats((selected) => {
      const next = selected.includes(nivell)
        ? selected.filter((item) => item !== nivell)
        : [...selected, nivell];
      return next;
    });
    setCatalogSelections([]);
  }

  return (
    <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <header>
        <h2 className="text-lg font-bold text-slate-900">Catàleg de matèries</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tria les matèries que ofereix el centre, organitza-les en agrupacions pròpies o deixa-les individuals i indica si són matriculables.
        </p>
        <p className="mt-1 text-sm text-slate-500">
          La matrícula la farà cada alumne. La revisió i validació de matrícules correspondrà als coordinadors.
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

      <section className="space-y-5 rounded-lg border border-slate-200 bg-slate-50 p-5">
        <div>
          <h3 className="font-semibold text-slate-900">1. Selecciona els cursos</h3>
          <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3">
            {nivells.map((nivell) => (
              <label key={nivell} className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={nivellsSeleccionats.includes(nivell)}
                  onChange={() => toggleNivell(nivell)}
                />
                {nivell}
              </label>
            ))}
            {!nivells.length && (
              <p className="text-sm text-slate-500">
                No s&apos;han trobat cursos. Revisa els nivells dels grups del centre.
              </p>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {([
              ["tots", "Seleccionar tots"],
              ["cap", "Desseleccionar tots"],
              ["eso", "Només ESO"],
              ["batx", "Només Batxillerat"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => seleccionarNivells(id)}
                className="rounded bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900">2. Tria com organitzar-les i selecciona les matèries</h3>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Agrupació per als cursos seleccionats
              <select
                value={agrupacio}
                onChange={(event) => {
                  setAgrupacio(event.target.value);
                  if (event.target.value === "__nova__") setAgrupacioNova("");
                }}
                disabled={!nivellsSeleccionats.length}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="__individuals__">Matèries individuals (sense agrupació)</option>
                {agrupacionsExistents.map((option) => <option key={option} value={option}>{option}</option>)}
                <option value="__nova__">Crear una agrupació nova…</option>
              </select>
            </label>
            {agrupacio === "__nova__" && (
              <label className="block text-sm font-medium text-slate-700">
                Nom de la nova agrupació *
                <input
                  value={agrupacioNova}
                  onChange={(event) => setAgrupacioNova(event.target.value)}
                  maxLength={80}
                  placeholder="Ex: STEAM, VALS, Projecte..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
              </label>
            )}
            <div className="flex items-center gap-2 md:col-span-2">
              <button
                type="button"
                onClick={() => { setModeEntrada("catalog"); setMateriesText(""); }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${modeEntrada === "catalog" ? "bg-blue-600 text-white" : "border border-slate-300 bg-white text-slate-700"}`}
              >
                Seleccionar del catàleg oficial
              </button>
              <button
                type="button"
                onClick={() => { setModeEntrada("manual"); setCatalogSelections([]); }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${modeEntrada === "manual" ? "bg-blue-600 text-white" : "border border-slate-300 bg-white text-slate-700"}`}
              >
                Afegir matèries pròpies
              </button>
            </div>
            {modeEntrada === "catalog" ? (
              <div className="space-y-4 md:col-span-2">
                {!nivellsSeleccionats.length ? (
                  <p className="text-sm text-slate-500">Selecciona primer un curs per veure les seves matèries.</p>
                ) : (
                  <>
                    <p className="text-sm text-slate-600">
                      Marca les matèries que ofereix el centre. El catàleg és una base comuna; només s&apos;afegiran les que seleccionis.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCatalogSelections(materiesCatalog.map((item) => item.clau))}
                        className="rounded bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Seleccionar totes les visibles
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalogSelections([])}
                        className="rounded bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Netejar selecció
                      </button>
                    </div>
                    {nivellsSeleccionats.map((nivell) => {
                      const llista = catalegPerNivell(nivell);
                      return (
                        <fieldset key={nivell} className="space-y-2 rounded-lg border border-blue-200 bg-white p-3">
                          <legend className="px-1 text-sm font-semibold text-slate-800">{nivell}</legend>
                          {llista.length ? (
                            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {llista.map((nom) => {
                                const clau = `${nivell}::${nom}`;
                                return (
                                  <label key={clau} className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 bg-slate-50 p-2 text-sm">
                                    <input
                                      type="checkbox"
                                      checked={catalogSelections.includes(clau)}
                                      onChange={(event) => setCatalogSelections((selected) => event.target.checked
                                        ? [...selected, clau]
                                        : selected.filter((value) => value !== clau))}
                                    />
                                    {nom}
                                  </label>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-sm text-slate-500">Aquest curs no té un catàleg oficial carregat; afegeix les matèries pròpies.</p>
                          )}
                        </fieldset>
                      );
                    })}
                  </>
                )}
              </div>
            ) : (
              <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                Noms de matèries o subblocs (separats per comes o punts i coma) *
                <textarea
                  rows={3}
                  value={materiesText}
                  onChange={(event) => setMateriesText(event.target.value)}
                  placeholder="Ex: Laboratori matemàtic, Speaking; Projecte de recerca"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  S&apos;afegiran als cursos seleccionats amb l&apos;agrupació indicada.
                </span>
              </label>
            )}
            <label className="flex items-start gap-2 text-sm text-slate-700 md:col-span-2">
              <input
                type="checkbox"
                checked={esMatriculable}
                onChange={(event) => setEsMatriculable(event.target.checked)}
                className="mt-1"
              />
              <span>
                <strong>Matèria matriculable</strong>
                <span className="block text-xs text-slate-500">
                  Si no es marca, s&apos;assignarà a tots els grups dels nivells seleccionats. Si es marca, podràs limitar la matrícula a grups concrets.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-700 md:col-span-2">
              <input
                type="checkbox"
                checked={perDesdoblaments}
                onChange={(event) => setPerDesdoblaments(event.target.checked)}
                className="mt-1"
              />
              <span>
                <strong>Impartida per desdoblaments</strong>
                <span className="block text-xs text-slate-500">
                  Si no es marca, la matèria funciona amb el grup classe sencer.
                </span>
              </span>
            </label>
            {esMatriculable && (
              <fieldset className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 md:col-span-2">
                <legend className="px-1 text-sm font-semibold text-slate-800">Disponibilitat per a matrícula</legend>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="abastMatriculaNova"
                    checked={abastMatricula === "nivell"}
                    onChange={() => setAbastMatricula("nivell")}
                  />
                  Disponible a tot el nivell
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="radio"
                    name="abastMatriculaNova"
                    checked={abastMatricula === "grups"}
                    onChange={() => setAbastMatricula("grups")}
                  />
                  Només per als grups seleccionats
                </label>
                {abastMatricula === "grups" && (
                  <div className="space-y-3">
                    {nivellsSeleccionats.map((nivell) => {
                      const grupsDelNivell = grupsPerNivell.get(nivell) || [];
                      const seleccionats = grupsMatriculaSeleccionats[nivell] || [];
                      return (
                        <fieldset key={nivell} className="rounded-lg border border-slate-200 p-3">
                          <legend className="px-1 text-xs font-semibold text-slate-700">{nivell}</legend>
                          {grupsDelNivell.length ? (
                            <div className="flex flex-wrap gap-2">
                              {grupsDelNivell.map((grup) => (
                                <label key={grup.id} className="flex items-center gap-2 rounded border border-slate-200 px-2 py-1.5 text-xs">
                                  <input
                                    type="checkbox"
                                    checked={seleccionats.includes(grup.id)}
                                    onChange={(event) => setGrupsMatriculaSeleccionats((current) => ({
                                      ...current,
                                      [nivell]: event.target.checked
                                        ? [...(current[nivell] || []), grup.id]
                                        : (current[nivell] || []).filter((id) => id !== grup.id),
                                    }))}
                                  />
                                  {grup.nom}
                                </label>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-amber-800">
                              Encara no hi ha grups per a aquest nivell. Crea&apos;ls a Gestió de Centre → Crear grups.
                            </p>
                          )}
                        </fieldset>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            )}
            <fieldset className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 md:col-span-2">
              <legend className="px-1 text-sm font-semibold text-slate-800">Competències transversals avaluables</legend>
              <p className="text-xs text-slate-500">
                No formen part del catàleg de matèries. Selecciona les que vols vincular a totes les matèries d&apos;aquesta operació.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {COMPETENCIES_TRANSVERSALS.map((competencia) => (
                  <label key={competencia} className="flex items-start gap-2 rounded border border-slate-200 p-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={competenciesSeleccionades.includes(competencia)}
                      onChange={(event) => setCompetenciesSeleccionades((current) => event.target.checked
                        ? [...current, competencia]
                        : current.filter((value) => value !== competencia))}
                    />
                    {competencia}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <button
            type="button"
            disabled={busy || !nivellsSeleccionats.length || !agrupacioFinal && agrupacio === "__nova__"}
            onClick={async () => {
              const nomsManuals = materiesText.split(/[,;]+/).map((value) => value.trim()).filter(Boolean);
              const seleccioCatalog = materiesCatalog
                .filter((item) => catalogSelections.includes(item.clau))
                .map(({ nivell, nom }) => ({ nivell, nom }));
              if (modeEntrada === "catalog" ? !seleccioCatalog.length : !nomsManuals.length) {
                setFeedback({
                  ok: false,
                  text: modeEntrada === "catalog"
                    ? "Selecciona almenys una matèria del catàleg oficial."
                    : "Escriu almenys el nom d'una matèria o subbloc.",
                });
                return;
              }
              const nivellsAmbMateries = modeEntrada === "catalog"
                ? [...new Set(seleccioCatalog.map((item) => item.nivell))]
                : nivellsSeleccionats;
              if (esMatriculable && abastMatricula === "grups") {
                const nivellsSenseGrupSeleccionat = nivellsAmbMateries.filter(
                  (nivell) =>
                    !(grupsPerNivell.get(nivell) || []).length ||
                    !(grupsMatriculaSeleccionats[nivell] || []).length,
                );
                if (nivellsSenseGrupSeleccionat.length) {
                  setFeedback({
                    ok: false,
                    text: `Selecciona com a mínim un grup per a cada nivell: ${nivellsSenseGrupSeleccionat.join(", ")}.`,
                  });
                  return;
                }
              }
              const formData = new FormData();
              nivellsSeleccionats.forEach((nivell) => formData.append("nivells", nivell));
              if (modeEntrada === "catalog") {
                formData.set("materiesPerNivell", JSON.stringify(seleccioCatalog));
              } else {
                nomsManuals.forEach((item) => formData.append("materies", item));
              }
              formData.set("ambit", agrupacioFinal);
              formData.set("esMatriculable", esMatriculable ? "true" : "false");
              formData.set("perDesdoblaments", perDesdoblaments ? "true" : "false");
              formData.set("abastMatricula", abastMatricula);
              if (esMatriculable && abastMatricula === "grups") {
                nivellsAmbMateries.forEach((nivell) =>
                  (grupsMatriculaSeleccionats[nivell] || []).forEach((id) =>
                    formData.append("grupIdsMatricula", id),
                  ),
                );
              }
              competenciesSeleccionades.forEach((competencia) =>
                formData.append("competenciesTransversals", competencia),
              );
              formData.set("interdisciplinari", agrupacio !== "__individuals__" ? "true" : "false");
              formData.set("isCataleg", modeEntrada === "catalog" ? "true" : "false");
              const saved = await executar(
                () => afegirMateriesMultiplesAction(formData),
                "Matèries afegides al catàleg del centre.",
              );
              if (saved) {
                setMateriesText("");
                setCatalogSelections([]);
              }
            }}
            className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Desant..." : "Afegir matèries seleccionades"}
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-slate-900">Consulta de subblocs i vinculació curricular</h3>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            Filtrar per curs:
            <select
              value={filtreNivell}
              onChange={(event) => setFiltreNivell(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="Tots">Tots</option>
              <option value="__sense_curs__">Sense curs</option>
              {nivells.map((nivell) => <option key={nivell} value={nivell}>{nivell}</option>)}
            </select>
          </label>
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3">Nivell</th>
                <th className="px-3 py-3">Agrupació</th>
                <th className="px-3 py-3">Matèria</th>
                <th className="px-3 py-3">Matèries avaluables</th>
                <th className="px-3 py-3">Tipus d&apos;oferta</th>
                <th className="px-3 py-3 text-right">Accions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {materiesFiltrades.map((materia) => {
                const avaluablesGuardades = materia.materiesAvaluables
                  ?.split(";")
                  .map((item) => item.trim())
                  .filter(Boolean) || [];
                const competenciesGuardades = new Set(
                  avaluablesGuardades.map((item) => item.toLocaleLowerCase("ca")),
                );
                const altresAvaluables = avaluablesGuardades.filter(
                  (item) => !COMPETENCIES_TRANSVERSALS.some(
                    (competencia) => competencia.toLocaleLowerCase("ca") === item.toLocaleLowerCase("ca"),
                  ),
                );
                const grupsDelNivell = materia.nivell
                  ? grups.filter((grup) => inferirNivellGrup(grup.nom, grup.nivell) === materia.nivell)
                  : [];
                return (
                <tr key={materia.id} className="align-top">
                  <td className="px-3 py-3 font-medium">{materia.nivell || "—"}</td>
                  <td className="px-3 py-3 font-semibold text-blue-700">{materia.ambit || "Individual"}</td>
                  <td className="px-3 py-3 font-semibold text-slate-900">{materia.nom}</td>
                  <td className="max-w-sm px-3 py-3 text-xs text-slate-600">
                    {materia.materiesAvaluables?.split(";").map((item) => item.trim()).filter(Boolean).join(", ")
                      || <span className="italic text-slate-400">Sense matèries avaluables assignades</span>}
                  </td>
                  <td className="px-3 py-3 text-xs">
                    {materia.esMatriculable
                      ? `Matriculable · ${materia.perDesdoblaments ? "per desdoblaments" : "grup sencer"}${materia.grups.length ? ` · ${materia.grups.map((grup) => grup.nom).join(", ")}` : " · tot el nivell"}`
                      : `${materia.perDesdoblaments ? "Per desdoblaments" : "Grup complet"}${materia.grups.length ? ` · ${materia.grups.map((grup) => grup.nom).join(", ")}` : ""}`}
                  </td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setMateriaEditant((current) => current === materia.id ? null : materia.id)}
                      className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        if (!window.confirm(`Segur que vols eliminar «${materia.nom}»?`)) return;
                        const saved = await executar(
                          () => eliminarMateriaAction(materia.id),
                          "Matèria eliminada.",
                        );
                        if (saved && materiaEditant === materia.id) setMateriaEditant(null);
                      }}
                      className="text-xs font-semibold text-red-700 disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                    {materiaEditant === materia.id && (
                      <form
                        action={async (formData) => {
                          const saved = await executar(
                            () => desarMateriaAction(formData),
                            "Matèria actualitzada.",
                          );
                          if (saved) setMateriaEditant(null);
                        }}
                        className="absolute right-8 z-10 mt-2 w-80 space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-left shadow-lg"
                      >
                        <input type="hidden" name="materiaId" value={materia.id} />
                        <label className="block text-sm font-medium text-slate-700">
                          Altres matèries avaluables (separades per punt i coma)
                          <textarea
                            name="materiesAvaluables"
                            rows={4}
                            defaultValue={altresAvaluables.join("; ")}
                            className="mt-1 w-full rounded border border-slate-300 p-2 text-xs"
                          />
                        </label>
                        <fieldset className="space-y-2">
                          <legend className="text-sm font-medium text-slate-700">Competències transversals</legend>
                          {COMPETENCIES_TRANSVERSALS.map((competencia) => (
                            <label key={competencia} className="flex items-start gap-2 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                name="competenciesTransversals"
                                value={competencia}
                                defaultChecked={competenciesGuardades.has(competencia.toLocaleLowerCase("ca"))}
                              />
                              {competencia}
                            </label>
                          ))}
                        </fieldset>
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            name="esMatriculable"
                            value="true"
                            defaultChecked={materia.esMatriculable}
                          />
                          Matèria matriculable
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            name="perDesdoblaments"
                            value="true"
                            defaultChecked={materia.perDesdoblaments}
                          />
                          Impartida per desdoblaments
                        </label>
                        <fieldset className="space-y-2">
                          <legend className="text-sm font-medium text-slate-700">Disponibilitat per a matrícula</legend>
                          <label className="flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="radio"
                              name="abastMatricula"
                              value="nivell"
                              defaultChecked={!materia.esMatriculable || materia.grups.length === 0}
                            />
                            Tot el nivell
                          </label>
                          <label className="flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="radio"
                              name="abastMatricula"
                              value="grups"
                              defaultChecked={materia.esMatriculable && materia.grups.length > 0}
                            />
                            Grups específics
                          </label>
                          {grupsDelNivell.length ? (
                            <div className="max-h-32 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
                              {grupsDelNivell.map((grup) => (
                                <label key={grup.id} className="flex items-center gap-2 text-xs text-slate-700">
                                  <input
                                    type="checkbox"
                                    name="grupIdsMatricula"
                                    value={grup.id}
                                    defaultChecked={materia.grups.some((item) => item.id === grup.id)}
                                  />
                                  {grup.nom}
                                </label>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">No hi ha grups creats per a aquest nivell.</p>
                          )}
                        </fieldset>
                        <div className="flex gap-2">
                          <button type="submit" disabled={busy} className="rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                            Desar
                          </button>
                          <button type="button" onClick={() => setMateriaEditant(null)} className="rounded border px-3 py-1.5 text-xs">
                            Tancar
                          </button>
                        </div>
                      </form>
                    )}
                  </td>
                </tr>
                );
              })}
              {materiesFiltrades.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-sm text-slate-500">
                    No hi ha subblocs registrats per a aquest curs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

    </section>
  );
}
