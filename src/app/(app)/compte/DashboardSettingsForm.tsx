"use client";

import { useState, useTransition } from "react";
import type { DashboardModule } from "../dashboard-modules";
import { desarDashboardAction } from "./actions";

export default function DashboardSettingsForm({
  modules,
  visibleIds,
}: {
  modules: DashboardModule[];
  visibleIds: string[] | null;
}) {
  const [selected, setSelected] = useState(
    new Set(visibleIds ?? modules.map((module) => module.id)),
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      await desarDashboardAction(formData);
      setFeedback("Preferències del dashboard desades.");
    });
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Mòduls visibles al dashboard</legend>
        {modules.map((module) => (
          <label
            key={module.id}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3"
          >
            <input
              type="checkbox"
              name="modules"
              value={module.id}
              checked={selected.has(module.id)}
              onChange={() => {
                setSelected((previous) => {
                  const next = new Set(previous);
                  if (next.has(module.id)) next.delete(module.id);
                  else next.add(module.id);
                  return next;
                });
              }}
              className="mt-1 h-4 w-4 accent-blue-600"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800">
                {module.icona} {module.nom}
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                {module.descripcio}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {feedback && <p role="status" className="text-sm text-emerald-700">{feedback}</p>}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {isPending ? "Desant..." : "Desar dashboard"}
      </button>
    </form>
  );
}
