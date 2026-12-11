"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NIVELLS_EDUCATIUS } from "@/lib/education-configuration";
import { esMatriaAvaluable } from "@/lib/personal-classes";
import { formatarHorari, type FranjaHorari } from "@/lib/personal-schedule";
import { crearGrupPersonalAction } from "./actions";
import HorariEditor from "./HorariEditor";

interface MateriaOption {
  id: string;
  nom: string;
  tipus: string;
  nivells: string[];
}

// Normalitza el text per cercar sense distingir majúscules ni accents.
function normalitzarText(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

interface GrupPersonalResum {
  id: string;
  nom: string;
  nivell: string;
  nomMateria: string;
  materies: string[];
  alumnes: string[];
  horari: FranjaHorari[] | null;
}

export default function GrupsPersonalsClient({
  materies,
  grups,
}: {
  materies: MateriaOption[];
  grups: GrupPersonalResum[];
}) {
  const router = useRouter();
  const [nivell, setNivell] = useState("");
  const [materiaIds, setMateriaIds] = useState<string[]>([]);
  const [cercaMateria, setCercaMateria] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Només es mostren les matèries avaluables del nivell escollit.
  const materiesDisponibles = useMemo(
    () =>
      nivell
        ? materies.filter((materia) => esMatriaAvaluable(materia.tipus) && materia.nivells.includes(nivell))
        : [],
    [materies, nivell],
  );

  const materiesFiltrades = useMemo(() => {
    const text = normalitzarText(cercaMateria);
    return text ? materiesDisponibles.filter((materia) => normalitzarText(materia.nom).includes(text)) : materiesDisponibles;
  }, [materiesDisponibles, cercaMateria]);

  // A primària les àrees es treballen com a àmbits, no com a matèries.
  const esPrimaria = nivell.endsWith("Primària");
  const etiqueta = (textPrimaria: string, textAltres: string) => (esPrimaria ? textPrimaria : textAltres);

  function canviarNivell(valor: string) {
    setNivell(valor);
    setMateriaIds([]);
    setCercaMateria("");
  }

  function alternarMateria(id: string) {
    setMateriaIds((actual) =>
      actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id],
    );
  }

  async function crearGrup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const form = event.currentTarget;
    try {
      const formData = new FormData(form);
      materiaIds.forEach((id) => formData.append("materiaIds", id));
      const result = await crearGrupPersonalAction(formData);
      if ("error" in result) {
        setError(result.error || "No s'ha pogut crear el grup.");
        return;
      }
      form.reset();
      setNivell("");
      setMateriaIds([]);
      setSuccess("Grup creat correctament.");
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'ha pogut crear el grup.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Crear/modificar grups</h1>
        <p className="text-sm text-slate-600">
          Crea els grups que necessitis. Només cal el nom dels alumnes perquè apareguin a les llistes.
        </p>
      </header>

      <form onSubmit={crearGrup} className="space-y-4 rounded-lg border bg-white p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="font-medium">Nom del grup</span>
            <input name="nom" required maxLength={100} className="mt-1 w-full rounded border px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="font-medium">Nivell educatiu</span>
            <select
              name="nivell"
              required
              value={nivell}
              onChange={(event) => canviarNivell(event.target.value)}
              className="mt-1 w-full rounded border px-3 py-2"
            >
              <option value="">Escull un nivell</option>
              {NIVELLS_EDUCATIUS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="font-medium">{etiqueta("Nom de l'àmbit", "Nom de la matèria")}</span>
            <input name="nomMateria" required maxLength={100} className="mt-1 w-full rounded border px-3 py-2" />
          </label>
        </div>

        <fieldset className="text-sm">
          <legend className="font-medium">{etiqueta("Àmbits avaluables", "Matèries avaluables")}</legend>
          {!nivell ? (
            <p className="mt-1 text-slate-500">Escull primer un nivell per veure les {etiqueta("àmbits", "matèries")}.</p>
          ) : materiesDisponibles.length === 0 ? (
            <p className="mt-1 text-slate-500">No hi ha {etiqueta("àmbits", "matèries")} avaluables per a aquest nivell.</p>
          ) : (
            <div className="mt-2 space-y-2">
              <input
                type="search"
                value={cercaMateria}
                onChange={(event) => setCercaMateria(event.target.value)}
                placeholder={`Cerca ${etiqueta("àmbits", "matèries")}...`}
                className="w-full rounded border px-3 py-2"
              />
              {materiesFiltrades.length === 0 ? (
                <p className="text-slate-500">No hi ha cap resultat per a la cerca.</p>
              ) : (
                <div className="grid gap-2 md:grid-cols-2">
                  {materiesFiltrades.map((materia) => (
                    <label key={materia.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={materiaIds.includes(materia.id)}
                        onChange={() => alternarMateria(materia.id)}
                      />
                      {materia.nom}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </fieldset>

        <HorariEditor inicial={null} />

        <label className="block text-sm">
          <span className="font-medium">Alumnes</span>
          <span className="block text-slate-500">Un nom per línia.</span>
          <textarea name="alumnes" required rows={8} className="mt-1 w-full rounded border px-3 py-2" />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {success && <p className="text-sm text-green-700">{success}</p>}

        <button
          type="submit"
          disabled={saving}
          className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {saving ? "Creant..." : "Crear grup"}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Els meus grups</h2>
        {grups.length === 0 ? (
          <p className="text-sm text-slate-500">Encara no has creat cap grup.</p>
        ) : (
          grups.map((grup) => (
            <article key={grup.id} className="rounded-lg border bg-white p-4 text-sm">
              <h3 className="font-semibold">{grup.nom}</h3>
              <p className="text-slate-600">
                {grup.nivell} · {grup.nomMateria}
              </p>
              <p className="text-slate-600">Matèries: {grup.materies.join(", ")}</p>
              <p className="text-slate-600">Alumnes ({grup.alumnes.length}): {grup.alumnes.join(", ")}</p>
              <p className="text-slate-600">
                Horari: {formatarHorari(grup.horari) ?? "Sense horari definit"}
              </p>
              <Link href={`/grups-personals/${grup.id}`} className="mt-2 inline-block text-slate-900 underline">
                Editar grup
              </Link>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
