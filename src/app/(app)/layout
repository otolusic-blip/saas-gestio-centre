"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU_ITEMS = [
  { nom: "Inici", href: "/inici", icona: "🏠" },
  { nom: "Projectes", href: "/projectes", icona: "📁" },
  { nom: "Gestió Acadèmica", href: "/academica", icona: "📖" },
  { nom: "Docents", href: "/docents", icona: "👨‍🏫" },
  { nom: "Horaris", href: "/horaris", icona: "🗓️" },
  { nom: "Administració", href: "/administracio", icona: "⚙️" },
];

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      {/* 1. MENÚ ESQUERRE */}
      <aside className="w-64 bg-slate-950 text-white flex flex-col shrink-0">
        <div className="h-16 px-6 border-b border-slate-800 flex items-center gap-2.5 font-bold text-lg">
          <span>🎓</span>
          <span>Gestió Centre</span>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {MENU_ITEMS.map((item) => {
            const actiu = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  actiu
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <span>{item.icona}</span>
                <span>{item.nom}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
          Curs 26/27 • Institut Demo
        </div>
      </aside>

      {/* COLUMNA DRETA (Banner + Espai Central) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 2. BANNER SUPERIOR */}
        <header className="h-16 bg-slate-900 text-white px-8 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-base">Institut Demo</span>
            <span className="text-xs bg-slate-800 text-blue-300 px-2.5 py-1 rounded-full">
              Curs 26/27
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-medium text-white">Cap d&apos;Estudis</div>
              <div className="text-[11px] text-slate-400">admin@demo.cat</div>
            </div>
            <Link
              href="/login"
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            >
              Tancar sessió
            </Link>
          </div>
        </header>

        {/* 3. ESPAI CENTRAL PEL CONTINGUT */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}