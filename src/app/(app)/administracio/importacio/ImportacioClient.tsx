"use client";

import Link from "next/link";
import { useState } from "react";

const IMPORT_TYPES = {
  docents: {
    label: "Docents",
    headers: "email,nom,primerCognom,segonCognom,nivellDocent,codiDocent,rolNom,steamVals",
  },
  alumnes: {
    label: "Alumnes",
    headers: "codiAlumne,nom,primerCognom,segonCognom,email,grup,desdoblament,idCarpeta,eva,nomsFamiliars,correusFamiliars",
  },
  grups: { label: "Grups", headers: "nom,nivell" },
  materies: { label: "Matèries", headers: "codi,nom" },
} as const;

type ImportType = keyof typeof IMPORT_TYPES;
type ImportSource = "CSV" | "ADDITIO" | "DINANTIA";
type Preview = {
  rows: number;
  origen?: ImportSource;
  preview: { line: number; values: Record<string, string> }[];
};
type ActivationLink = { email: string; url: string };

export default function ImportacioClient() {
  const [tipus, setTipus] = useState<ImportType>("docents");
  const [origen, setOrigen] = useState<ImportSource>("CSV");
  const [fitxer, setFitxer] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [activationLinks, setActivationLinks] = useState<ActivationLink[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [missatge, setMissatge] = useState("");
  const [carregant, setCarregant] = useState(false);

  async function enviar(mode: "preview" | "import") {
    if (!fitxer) {
      setErrors(["Selecciona un fitxer CSV abans de continuar."]);
      return;
    }

    setCarregant(true);
    setErrors([]);
    setMissatge("");
    setActivationLinks([]);
    const formData = new FormData();
    formData.set("tipus", tipus);
    formData.set("origen", origen);
    formData.set("mode", mode);
    formData.set("fitxer", fitxer);

    try {
      const response = await fetch("/api/administracio/importacio", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        setErrors(Array.isArray(data.errors) ? data.errors : [data.error || "No s'ha pogut processar el fitxer."]);
        if (mode === "import") setPreview(null);
        return;
      }

      if (mode === "preview") {
        setPreview({ rows: data.rows, origen: data.origen, preview: data.preview });
      } else {
        setPreview(null);
        setActivationLinks(data.activationLinks || []);
        setMissatge(`S'han importat ${data.imported} registres correctament.`);
      }
    } catch {
      setErrors(["Error de xarxa en connectar amb el servidor."]);
    } finally {
      setCarregant(false);
    }
  }

  function descarregarPlantilla() {
    const blob = new Blob([`${IMPORT_TYPES[tipus].headers}\r\n`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `plantilla-${tipus}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/administracio" className="text-sm font-medium text-blue-700 hover:underline">
          ← Tornar a l&apos;administració
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Importació massiva CSV</h1>
        <p className="mt-1 text-sm text-slate-600">
          Importa fins a 300 registres per fitxer. Primer es valida i previsualitza; les dades s&apos;afegeixen en una sola transacció.
        </p>
      </div>

      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Tipus de dades
            <select
              value={tipus}
              onChange={(event) => {
                setTipus(event.target.value as ImportType);
                setPreview(null);
                setFitxer(null);
                setErrors([]);
                setActivationLinks([]);
                setMissatge("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              {Object.entries(IMPORT_TYPES).map(([value, item]) => (
                <option key={value} value={value}>{item.label}</option>
              ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={descarregarPlantilla}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Descarregar plantilla CSV
            </button>
          </div>
        </div>

        {tipus === "alumnes" && (
          <label className="block text-sm font-medium text-slate-700">
            Format del fitxer d&apos;alumnes
            <select
              value={origen}
              onChange={(event) => {
                setOrigen(event.target.value as ImportSource);
                setPreview(null);
                setErrors([]);
                setActivationLinks([]);
                setMissatge("");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="CSV">CSV propi / plantilla</option>
              <option value="ADDITIO">Additio</option>
              <option value="DINANTIA">Dinantia</option>
            </select>
          </label>
        )}

        <div className="rounded-lg bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-800">Columnes de la plantilla</p>
          <code className="mt-1 block break-all text-xs text-slate-600">{IMPORT_TYPES[tipus].headers}</code>
          {tipus === "alumnes" && (
            <div className="mt-2 space-y-1 text-xs text-slate-600">
              <p>
                El codi d&apos;alumne és opcional. Les famílies es poden afegir a la mateixa fila amb les columnes nomsFamiliars i correusFamiliars.
              </p>
              <p>
                Escriu les llistes separades per comes i en el mateix ordre; posa cada cel·la entre cometes al CSV. Exemple: &quot;Anna Pons, Marc Soler&quot; i &quot;anna@example.cat, marc@example.cat&quot;.
              </p>
              <p>
                En formats Additio i Dinantia s&apos;ignoren columnes addicionals; les columnes de correu familiar no es fan servir com a correu de l&apos;alumne.
              </p>
            </div>
          )}
        </div>

        <label className="block text-sm font-medium text-slate-700">
          Fitxer CSV (màxim 1 MB)
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              setFitxer(event.target.files?.[0] || null);
              setPreview(null);
              setErrors([]);
              setActivationLinks([]);
              setMissatge("");
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"
          />
        </label>

        {errors.length > 0 && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-semibold">No s&apos;ha pogut continuar:</p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              {errors.map((error, index) => <li key={`${index}-${error}`}>{error}</li>)}
            </ul>
          </div>
        )}

        {missatge && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {missatge}
          </div>
        )}

        {preview && (
          <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm font-semibold text-blue-900">
              Validació correcta: {preview.rows} registres preparats
              {preview.origen && preview.origen !== "CSV" ? ` (${preview.origen})` : ""}.
            </p>
            <p className="text-xs text-blue-800">
              Es mostren fins a 10 files. La importació s&apos;aturarà completament si alguna dada ha canviat.
            </p>
            <div className="overflow-x-auto rounded border border-blue-100 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2">Línia</th>
                    {Object.keys(preview.preview[0]?.values || {}).map((key) => (
                      <th key={key} className="px-3 py-2">{key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.map((row) => (
                    <tr key={row.line} className="border-t border-slate-100">
                      <td className="px-3 py-2">{row.line}</td>
                      {Object.keys(preview.preview[0]?.values || {}).map((key) => (
                        <td key={key} className="max-w-48 truncate px-3 py-2">{row.values[key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activationLinks.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">Enllaços d&apos;activació</p>
            <p className="mt-1">
              Copia i distribueix aquests enllaços individualment. Només es mostren ara; caduquen al cap de 7 dies.
            </p>
            <ul className="mt-3 space-y-2">
              {activationLinks.map(({ email, url }) => (
                <li key={email} className="break-all">
                  <strong>{email}</strong>
                  <br />
                  <a href={url} className="text-blue-800 underline">{url}</a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={carregant || !fitxer}
            onClick={() => enviar("preview")}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            {carregant ? "Validant..." : "Validar i previsualitzar"}
          </button>
          {preview && (
            <button
              type="button"
              disabled={carregant}
              onClick={() => enviar("import")}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {carregant ? "Important..." : `Importar ${preview.rows} registres`}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
