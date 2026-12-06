"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tancarSessioAction } from "./logoutAction";

export interface AppUserSession {
  name?: string | null;
  email?: string | null;
  tipus: string;
  nivellDocent?: string | null;
  centreNom: string;
  cursActiu: string;
  hasGestion: boolean;
  hasHorarios: boolean;
}

interface MenuItem {
  nom: string;
  href: string;
  icona: string;
}

function getMenuItems(user: AppUserSession): MenuItem[] {
  const { tipus, nivellDocent, hasGestion, hasHorarios } = user;
  const esAdmin =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivellDocent === "ADMINISTRADOR");

  if (tipus === "DOCENT" || tipus === "SUPERADMIN") {
    const items: MenuItem[] = [{ nom: "Inici", href: "/inici", icona: "🏠" }];

    if (hasGestion) {
      items.push({ nom: "Projectes", href: "/projectes", icona: "📁" });
      items.push({ nom: "Gestió Acadèmica", href: "/academica", icona: "📖" });
    }

    if (
      nivellDocent === "TUTOR" ||
      nivellDocent === "COORDINADOR" ||
      esAdmin
    ) {
      items.push({ nom: "Tutoria / Alumnat", href: "/tutoria", icona: "👥" });
    }

    if (nivellDocent === "COORDINADOR" || esAdmin) {
      items.push({ nom: "Docents", href: "/docents", icona: "👨‍🏫" });
    }

    if (hasHorarios) {
      items.push({ nom: "Horaris", href: "/horaris", icona: "🗓️" });
    }

    if (esAdmin) {
      items.push({ nom: "Administració", href: "/administracio", icona: "⚙️" });
    }

    return items;
  }

  if (tipus === "FAMILIA") {
    return [
      { nom: "Inici", href: "/inici", icona: "🏠" },
      { nom: "Els meus fills/es", href: "/fills", icona: "👨‍👩‍👧‍👦" },
      { nom: "Comunicacions", href: "/comunicacions", icona: "✉️" },
    ];
  }

  if (tipus === "ALUMNE") {
    const items: MenuItem[] = [
      { nom: "Inici", href: "/inici", icona: "🏠" },
      { nom: "Assignatures i Notes", href: "/notes", icona: "📚" },
    ];
    if (hasHorarios) {
      items.push({ nom: "El meu Horari", href: "/horaris", icona: "🗓️" });
    }
    return items;
  }

  return [{ nom: "Inici", href: "/inici", icona: "🏠" }];
}

function getEtiquetaPerfil(tipus: string, nivellDocent?: string | null): string {
  if (tipus === "SUPERADMIN") return "Superadministrador";
  if (tipus === "FAMILIA") return "Família";
  if (tipus === "ALUMNE") return "Alumne/a";

  switch (nivellDocent) {
    case "ADMINISTRADOR":
      return "Docent · Administrador";
    case "COORDINADOR":
      return "Docent · Coordinador/a";
    case "TUTOR":
      return "Docent · Tutor/a";
    default:
      return "Docent";
  }
}

export default function AppShell({
  user,
  children,
}: {
  user: AppUserSession;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const menuItems = getMenuItems(user);
  const etiquetaPerfil = getEtiquetaPerfil(user.tipus, user.nivellDocent);

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      <aside className="w-64 bg-slate-950 text-white flex flex-col shrink-0">
        <div className="h-16 px-6 border-b border-slate-800 flex items-center gap-2.5 font-bold text-lg">
          <span>🎓</span>
          <span>Gestió Centre</span>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const actiu =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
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
          Curs {user.cursActiu} • {user.centreNom}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-slate-900 text-white px-8 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-base">{user.centreNom}</span>
            <span className="text-xs bg-slate-800 text-blue-300 px-2.5 py-1 rounded-full">
              Curs {user.cursActiu}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-medium text-white">
                {user.name || "Usuari"} ·{" "}
                <span className="text-blue-300">{etiquetaPerfil}</span>
              </div>
              <div className="text-[11px] text-slate-400">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => tancarSessioAction()}
              className="bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Tancar sessió
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}