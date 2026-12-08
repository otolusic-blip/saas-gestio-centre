"use client";

import { useState, useTransition } from "react";
import type { AppBranding } from "../AppShell";
import { desarMarcaPersonalAction } from "./actions";

export default function PersonalBrandingForm({
  branding,
}: {
  branding: AppBranding;
}) {
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const result = await desarMarcaPersonalAction(formData);
      if (result.error) {
        setFeedback({ error: true, text: result.error });
      } else {
        setFeedback({ error: false, text: "Personalització desada." });
      }
    });
  }

  return (
    <form action={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-700 sm:col-span-2">
        URL del logotip (opcional)
        <input
          type="text"
          name="logoUrl"
          defaultValue={branding.logoUrl || ""}
          placeholder="https://... o /logo.png"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
        />
      </label>
      <ColorField label="Color del menú" name="sidebarColor" value={branding.sidebarColor} />
      <ColorField label="Fons principal" name="backgroundColor" value={branding.backgroundColor} />
      <ColorField label="Accent dels botons" name="accentColor" value={branding.accentColor} />
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`text-sm sm:col-span-2 ${feedback.error ? "text-red-700" : "text-emerald-700"}`}
        >
          {feedback.text}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="w-fit rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"
      >
        {isPending ? "Desant..." : "Desar personalització"}
      </button>
    </form>
  );
}

function ColorField({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: string;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
      {label}
      <input type="color" name={name} defaultValue={value} className="h-9 w-12 cursor-pointer" />
    </label>
  );
}
