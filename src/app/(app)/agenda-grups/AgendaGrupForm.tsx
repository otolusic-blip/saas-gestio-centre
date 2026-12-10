"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { crearEsdevenimentGrupAction } from "../grups-docents/actions";

export default function AgendaGrupForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    const start = String(formData.get("inici") || "");
    const end = String(formData.get("final") || "");
    const startDate = new Date(start);
    const endDate = end ? new Date(end) : null;
    if (Number.isNaN(startDate.getTime()) || (endDate && Number.isNaN(endDate.getTime()))) {
      setError("Revisa les dates de l'esdeveniment.");
      return;
    }
    formData.set("inici", startDate.toISOString());
    if (endDate) formData.set("final", endDate.toISOString());
    setSaving(true);
    try {
      await crearEsdevenimentGrupAction(formData);
      form.reset();
      router.refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "No s'ha pogut desar l'esdeveniment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 md:col-span-2">{error}</p>}
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Títol
        <input name="titol" required maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="text-sm font-medium text-slate-700 md:col-span-2">
        Descripció
        <textarea name="descripcio" maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Inici
        <input name="inici" type="datetime-local" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Final (opcional)
        <input name="final" type="datetime-local" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2">
        <input type="checkbox" name="totElDia" className="h-4 w-4 accent-blue-600" />
        Esdeveniment de tot el dia
      </label>
      <button type="submit" disabled={saving} className="w-fit rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 md:col-span-2">
        {saving ? "Desant..." : "Afegir a l'agenda del grup"}
      </button>
    </form>
  );
}
