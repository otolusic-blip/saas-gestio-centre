import Link from "next/link";
import type { DashboardModule } from "./dashboard-modules";

export default function DashboardModuleCards({
  modules,
  visibleIds,
}: {
  modules: DashboardModule[];
  visibleIds: string[] | null;
}) {
  const visibleModules =
    visibleIds === null
      ? modules
      : modules.filter((module) => visibleIds.includes(module.id));

  if (!visibleModules.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
        No tens cap mòdul visible al dashboard. Pots triar-ne a{" "}
        <Link href="/compte" className="font-semibold text-blue-700 hover:underline">
          El meu compte
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visibleModules.map((module) => (
        <Link
          key={module.id}
          id={module.id}
          href={module.href}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold text-slate-900">
              <span aria-hidden="true">{module.icona}</span> {module.nom}
            </h2>
            <span
              className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${
                module.implementat
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {module.implementat ? "Disponible" : "Properament"}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-500">{module.descripcio}</p>
        </Link>
      ))}
    </div>
  );
}
