"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { FranjaHorari } from "@/lib/personal-schedule";
import { actualitzarGrupPersonalAction } from "../actions";
import HorariEditor from "../HorariEditor";

export default function EditarGrupClient({
  grupId,
  horariInicial,
}: {
  grupId: string;
  horariInicial: FranjaHorari[] | null;
}) {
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
    <form onSubmit={desar} className="max-w-2xl space-y-6 rounded-lg border bg-white p-6">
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
