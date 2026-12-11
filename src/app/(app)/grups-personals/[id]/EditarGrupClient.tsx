"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { FranjaHorari } from "@/lib/personal-schedule";
import { actualitzarGrupPersonalAction, actualitzarMateriesGrupPersonalAction } from "../actions";
import HorariEditor from "../HorariEditor";

interface MateriaDisponible {
  id: string;
  nom: string;
}

export default function EditarGrupClient({
  grupId,
  horariInicial,
  materiesDisponibles,
  materiesSeleccionades,
}: {
  grupId: string;
  horariInicial: FranjaHorari[] | null;
  materiesDisponibles: MateriaDisponible[];
  materiesSeleccionades: string[];
}) {
  return (
    <div className="max-w-2xl space-y-8">
      <MateriesGrupForm
        grupId={grupId}
        materiesDisponibles={materiesDisponibles}
        materiesSeleccionades={materiesSeleccionades}
      />
      <DadesGrupForm grupId={grupId} horariInicial={horariInicial} />
    </div>
  );
}

function MateriesGrupForm({
  grupId,
  materiesDisponibles,
  materiesSeleccionades,
}: {
  grupId: string;
  materiesDisponibles: MateriaDisponible[];
  materiesSeleccionades: string[];
}) {
  const router = useRouter();
  const [seleccionades, setSeleccionades] = useState<string[]>(materiesSeleccionades);
  const [cerca, setCerca] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const text = cerca.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const materiesFiltrades = text
    ? materiesDisponibles.filter((materia) =>
        materia.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(text),
      )
    : materiesDisponibles;

  function alternar(id: string) {
    setSeleccionades((actual) => (actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]));
  }

  async function desar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("grupId", grupId);
      seleccionades.forEach((id) => formData.append("materiaIds", id));
      const result = await actualitzarMateriesGrupPersonalAction(formData);
      if ("error" in result) {
        setError(result.error || "No s'han pogut desar les matèries.");
        return;
      }
      setSuccess("Matèries desades correctament.");
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'han pogut desar les matèries.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={desar} className="space-y-4 rounded-lg border bg-white p-6">
      <div>
        <h2 className="font-medium">Matèries avaluables</h2>
        <p className="text-sm text-slate-500">
          Són les matèries que podran tenir activitats als projectes d&apos;aquest grup. No es pot treure una
          matèria que ja usin projectes.
        </p>
      </div>

      {materiesDisponibles.length === 0 ? (
        <p className="text-sm text-slate-500">No hi ha matèries avaluables disponibles per a aquest nivell.</p>
      ) : (
        <div className="space-y-2">
          <input
            type="search"
            value={cerca}
            onChange={(event) => setCerca(event.target.value)}
            placeholder="Cerca matèries..."
            className="w-full rounded border px-3 py-2 text-sm"
          />
          {materiesFiltrades.length === 0 ? (
            <p className="text-sm text-slate-500">No hi ha cap resultat per a la cerca.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {materiesFiltrades.map((materia) => (
                <label key={materia.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={seleccionades.includes(materia.id)}
                    onChange={() => alternar(materia.id)}
                  />
                  {materia.nom}
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-green-700">{success}</p>}

      <button
        type="submit"
        disabled={saving || seleccionades.length === 0}
        className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {saving ? "Desant..." : "Desar matèries"}
      </button>
    </form>
  );
}

function DadesGrupForm({ grupId, horariInicial }: { grupId: string; horariInicial: FranjaHorari[] | null }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function desar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const form = event.currentTarget;
    try {
      const formData = new FormData(form);
      formData.set("grupId", grupId);
      const result = await actualitzarGrupPersonalAction(formData);
      if ("error" in result) {
        setError(result.error || "No s'han pogut desar els canvis.");
        return;
      }
      const alumnesInput = form.elements.namedItem("alumnes") as HTMLTextAreaElement;
      alumnesInput.value = "";
      setSuccess("Canvis desats correctament.");
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'han pogut desar els canvis.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={desar} className="space-y-6 rounded-lg border bg-white p-6">
      <HorariEditor inicial={horariInicial} />

      <label className="block text-sm">
        <span className="font-medium">Afegir alumnes</span>
        <span className="block text-slate-500">Un nom per línia. Els alumnes existents es mantenen.</span>
        <textarea name="alumnes" rows={6} className="mt-1 w-full rounded border px-3 py-2" />
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-green-700">{success}</p>}

      <button
        type="submit"
        disabled={saving}
        className="rounded bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {saving ? "Desant..." : "Desar canvis"}
      </button>
    </form>
  );
}
