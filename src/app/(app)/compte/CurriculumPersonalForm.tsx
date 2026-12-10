"use client";

import { useState, useTransition } from "react";
import { desarCurriculumPersonalAction } from "../grups-personals/actions";
import { CURRICULUM_CATALA } from "@/lib/personal-classes";

// Només el currículum català està disponible de moment.
const CURRICULUMS = [{ id: CURRICULUM_CATALA, nom: "Català (LOMLOE, vigent)" }];

export default function CurriculumPersonalForm({ currentId }: { currentId: string }) {
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const result = await desarCurriculumPersonalAction(formData);
      if ("error" in result) {
        setFeedback({ error: true, text: result.error || "No s'ha pogut desar el currículum." });
      } else {
        setFeedback({ error: false, text: "Currículum desat." });
      }
    });
  }

  return (
    <form action={handleSubmit} className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-medium text-slate-700">
        Currículum
        <select
          name="marcCurricularId"
          defaultValue={currentId}
          className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {CURRICULUMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nom}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {isPending ? "Desant..." : "Desar currículum"}
      </button>
      {feedback && (
        <p className={`w-full text-sm ${feedback.error ? "text-red-600" : "text-green-700"}`}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}
