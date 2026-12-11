"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { crearProjecteSAAction } from "../projectes/actions";

interface GrupOption {
  id: string;
  nom: string;
  materies: { id: string; nom: string }[];
}

interface CompetenciaOption {
  id: string;
  codi: string;
  descripcio: string;
  materiaId: string;
  materiaNom: string;
}

export default function CreacioProjecteClient({
  grups,
  competencies,
}: {
  grups: GrupOption[];
  competencies: CompetenciaOption[];
}) {
  const router = useRouter();
  const [grupIds, setGrupIds] = useState<string[]>([]);
  const [materiaIds, setMateriaIds] = useState<string[]>([]);
  const [competenciaIds, setCompetenciaIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Matèries que es poden triar: les dels grups seleccionats.
  const materiesDisponibles = useMemo(() => {
    const mapa = new Map<string, string>();
    grups
      .filter((grup) => grupIds.includes(grup.id))
      .forEach((grup) => grup.materies.forEach((materia) => mapa.set(materia.id, materia.nom)));
    return [...mapa.entries()].map(([id, nom]) => ({ id, nom }));
  }, [grups, grupIds]);

  // Només es mostren les competències de les matèries triades.
  const competenciesPerMateria = useMemo(() => {
    const agrupades = new Map<string, { nom: string; items: CompetenciaOption[] }>();
    competencies
      .filter((competencia) => materiaIds.includes(competencia.materiaId))
      .forEach((competencia) => {
        const entrada = agrupades.get(competencia.materiaId) ?? { nom: competencia.materiaNom, items: [] };
        entrada.items.push(competencia);
        agrupades.set(competencia.materiaId, entrada);
      });
    return [...agrupades.entries()];
  }, [competencies, materiaIds]);

  function alternarGrup(id: string) {
    const nous = grupIds.includes(id) ? grupIds.filter((item) => item !== id) : [...grupIds, id];
    setGrupIds(nous);
    // Es treuen les matèries i competències que ja no corresponen als grups escollits.
    const disponibles = new Set<string>();
    grups.filter((grup) => nous.includes(grup.id)).forEach((grup) => grup.materies.forEach((m) => disponibles.add(m.id)));
    const materiesNoves = materiaIds.filter((mid) => disponibles.has(mid));
    setMateriaIds(materiesNoves);
    setCompetenciaIds((actual) =>
      actual.filter((cid) => competencies.some((c) => c.id === cid && materiesNoves.includes(c.materiaId))),
    );
  }

  function alternarMateria(id: string) {
    const noves = materiaIds.includes(id) ? materiaIds.filter((item) => item !== id) : [...materiaIds, id];
    setMateriaIds(noves);
    // Es treuen les competències de les matèries que ja no es treballen.
    setCompetenciaIds((actual) =>
      actual.filter((cid) => competencies.some((c) => c.id === cid && noves.includes(c.materiaId))),
    );
  }

  function alternarCompetencia(id: string) {
    setCompetenciaIds((actual) =>
      actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id],
    );
  }

  async function crearProjecte(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const form = event.currentTarget;
    try {
      const formData = new FormData(form);
      grupIds.forEach((id) => formData.append("grupIds", id));
      materiaIds.forEach((id) => formData.append("materiaIds", id));
      competenciaIds.forEach((id) => formData.append("competenciaIds", id));
      const result = await crearProjecteSAAction(formData);
      if ("error" in result) {
        setError(result.error || "No s'ha pogut crear el projecte.");
        return;
      }
      form.reset();
      setGrupIds([]);
      setMateriaIds([]);
      setCompetenciaIds([]);
      setSuccess("Projecte creat correctament. El pots veure al quadern virtual corresponent.");
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'ha pogut crear el projecte.");
    } finally {
      setSaving(false);
    }
  }

  if (grups.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Per crear un projecte primer cal que tinguis almenys un grup. Ves a Grups per crear-ne un.
      </p>
    );
  }

  return (
    <form onSubmit={crearProjecte} className="max-w-3xl space-y-6 rounded-lg border bg-white p-6">
      <div className="space-y-1">
        <label htmlFor="nom" className="block text-sm font-medium">Nom del projecte</label>
        <input id="nom" name="nom" required maxLength={100} className="w-full rounded border px-3 py-2 text-sm" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="dataInici" className="block text-sm font-medium">Data d&apos;inici</label>
          <input id="dataInici" name="dataInici" type="date" required className="w-full rounded border px-3 py-2 text-sm" />
        </div>
        <div className="space-y-1">
          <label htmlFor="dataFi" className="block text-sm font-medium">Data de fi</label>
          <input id="dataFi" name="dataFi" type="date" required className="w-full rounded border px-3 py-2 text-sm" />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Grups</legend>
        {grups.map((grup) => (
          <label key={grup.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={grupIds.includes(grup.id)} onChange={() => alternarGrup(grup.id)} />
            {grup.nom}
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Matèries que es treballaran</legend>
        {grupIds.length === 0 && (
          <p className="text-sm text-slate-500">Selecciona primer un grup per veure les seves matèries.</p>
        )}
        {materiesDisponibles.map((materia) => (
          <label key={materia.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={materiaIds.includes(materia.id)}
              onChange={() => alternarMateria(materia.id)}
            />
            {materia.nom}
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Competències (opcional)</legend>
        <p className="text-sm text-slate-500">Les pots deixar buides i afegir-les més endavant a Configuració general.</p>
        {materiaIds.length === 0 && (
          <p className="text-sm text-slate-500">Selecciona primer una matèria per veure les competències disponibles.</p>
        )}
        {competenciesPerMateria.map(([materiaId, materia]) => (
          <div key={materiaId} className="space-y-1">
            <p className="text-sm font-semibold">{materia.nom}</p>
            {materia.items.map((competencia) => (
              <label key={competencia.id} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={competenciaIds.includes(competencia.id)}
                  onChange={() => alternarCompetencia(competencia.id)}
                />
                <span>
                  <span className="font-medium">{competencia.codi}</span> {competencia.descripcio}
                </span>
              </label>
            ))}
          </div>
        ))}
      </fieldset>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-green-700">{success}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {saving ? "Creant..." : "Crear projecte"}
      </button>
    </form>
  );
}
