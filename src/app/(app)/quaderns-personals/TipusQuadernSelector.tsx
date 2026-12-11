"use client";

import { useRouter } from "next/navigation";

export default function TipusQuadernSelector({ tipus }: { tipus: "AVALUACIO" | "TUTORIA" }) {
  const router = useRouter();

  return (
    <label className="flex flex-wrap items-center gap-3 pb-4 text-sm font-medium text-slate-700">
      Tipus de quadern
      <select
        value={tipus}
        onChange={(event) => router.push(`/quaderns-personals?tipus=${event.target.value}`)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      >
        <option value="AVALUACIO">Quadern d&apos;avaluació</option>
        <option value="TUTORIA">Quadern de tutoria</option>
      </select>
    </label>
  );
}
