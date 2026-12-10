"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { getDashboardModules } from "./dashboard-modules";
import { tancarSessioAction } from "./logoutAction";

export interface AppUserSession {
  id: string;
  name?: string | null;
  email?: string | null;
  contextType: string;
  personalWorkspaceId?: string | null;
  personalStaffId?: string | null;
  groupMembershipId?: string | null;
  groupWorkspaceId?: string | null;
  membershipId?: string | null;
  tipus: string;
  nivellDocent?: string | null;
  centreId?: string | null;
  centreNom: string;
  cursActiu: string;
  hasGestion: boolean;
  hasHorarios: boolean;
  hasGrupsClasse: boolean;
}

export interface AppBranding {
  logoUrl: string | null;
  sidebarColor: string;
  backgroundColor: string;
  accentColor: string;
}

function foregroundFor(color: string) {
  const channels = color.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16)) ?? [15, 23, 42];
  const [red, green, blue] = channels.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.45 ? "#0f172a" : "#ffffff";
}

export default function AppShell({
  user,
  branding,
  pendingNotifications,
  children,
}: {
  user: AppUserSession;
  branding?: AppBranding | null;
  pendingNotifications: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const modules = getDashboardModules(user);
  const contextLabel =
    user.contextType === "PERSONAL"
      ? user.centreNom
      : user.contextType === "PLATAFORMA"
        ? "Plataforma"
        : user.centreNom;
  const roleLabel = getEtiquetaPerfil(user.tipus, user.nivellDocent);
  const userInitial = (user.name?.trim() || user.email?.trim() || "U")
    .slice(0, 1)
    .toLocaleUpperCase("ca");
  const selectedBranding = branding ?? {
    logoUrl: null,
    sidebarColor: "#0f172a",
    backgroundColor: "#f8fafc",
    accentColor: "#2563eb",
  };
  const themeStyle: CSSProperties & Record<
    "--app-background" | "--app-accent" | "--app-accent-hover" | "--app-accent-foreground" | "--app-sidebar" | "--app-sidebar-foreground",
    string
  > = {
    "--app-background": selectedBranding.backgroundColor,
    "--app-accent": selectedBranding.accentColor,
    "--app-accent-hover": selectedBranding.accentColor,
    "--app-accent-foreground": foregroundFor(selectedBranding.accentColor),
    "--app-sidebar": selectedBranding.sidebarColor,
    "--app-sidebar-foreground": foregroundFor(selectedBranding.sidebarColor),
  };

  const menuItems = [
    { nom: "Inici", href: "/inici", icona: "🏠", seccio: "General" },
    ...modules.map((module) => ({
      nom: module.nom,
      href: module.href,
      icona: module.icona,
      seccio: module.seccio,
    })),
  ];

  useEffect(() => {
    if (!profileMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !profileMenuRef.current?.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileMenuOpen]);

  return (
    <div
      className="app-shell flex h-screen overflow-hidden text-slate-900"
      style={themeStyle}
    >
      <aside
        className="flex w-56 shrink-0 flex-col text-[var(--app-sidebar-foreground)] lg:w-64"
        style={{ backgroundColor: "var(--app-sidebar)" }}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5 font-bold text-lg">
          {selectedBranding.logoUrl ? (
            // Centre logos may be hosted on customer-selected domains.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedBranding.logoUrl}
              alt={`Logotip de ${contextLabel}`}
              className="h-9 w-9 rounded object-contain"
            />
          ) : (
            <span aria-hidden="true">🎓</span>
          )}
          <span className="truncate">{contextLabel || "Gestió Centre"}</span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menú principal">
          {menuItems.map((item, index) => {
            const anterior = menuItems[index - 1];
            const mostrarSeccio = item.seccio !== "General" && item.seccio !== anterior?.seccio;
            const actiu =
              pathname === item.href ||
              (item.href !== "/inici" &&
                !item.href.includes("#") &&
                pathname.startsWith(`${item.href}/`));
            return (
              <div key={`${item.href}-${item.nom}`}>
                {mostrarSeccio && (
                  <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider opacity-60">
                    {item.seccio}
                  </p>
                )}
                <Link
                  href={item.href}
                  aria-current={actiu ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    actiu
                      ? "bg-blue-600 text-[var(--app-accent-foreground)]"
                      : "opacity-80 hover:bg-white/10 hover:opacity-100"
                  }`}
                >
                  <span aria-hidden="true">{item.icona}</span>
                  <span>{item.nom}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 text-xs opacity-70">
          {user.contextType === "CENTRE" && `Curs ${user.cursActiu} · `}
          {roleLabel}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="flex h-16 shrink-0 items-center justify-between px-4 text-[var(--app-sidebar-foreground)] sm:px-8"
          style={{ backgroundColor: "var(--app-sidebar)" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="truncate font-semibold">{contextLabel}</span>
            {user.contextType === "CENTRE" && (
              <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-xs sm:inline">
                Curs {user.cursActiu}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            {user.contextType === "CENTRE" &&
              (user.tipus === "DOCENT" || user.tipus === "SUPERADMIN") && (
                <Link
                  href="/agenda-horaris?tab=pendents"
                  aria-label={
                    pendingNotifications
                      ? `${pendingNotifications} notificacions de tasques pendents`
                      : "Obrir l'agenda"
                  }
                  className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-lg transition-colors hover:bg-white/20"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                  >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                  </svg>
                  {pendingNotifications > 0 && (
                    <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-5 text-white">
                      {pendingNotifications > 99 ? "99+" : pendingNotifications}
                    </span>
                  )}
                </Link>
              )}
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium">
                {user.name || "Usuari"} ·{" "}
                <span className="opacity-80">{roleLabel}</span>
              </div>
              <div className="text-[11px] opacity-60">{user.email}</div>
            </div>
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                aria-label={`Obrir opcions del compte de ${user.name || "l'usuari"}`}
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                aria-controls="profile-menu"
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/10 text-sm font-bold transition-colors hover:bg-white/20"
              >
                {userInitial}
              </button>
              {profileMenuOpen && (
                <div
                  id="profile-menu"
                  className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-slate-800 shadow-lg"
                >
                  <div className="border-b border-slate-100 px-4 py-3">
                    <p className="truncate text-sm font-semibold">{user.name || "Usuari"}</p>
                    <p className="truncate text-xs text-slate-500">{roleLabel}</p>
                  </div>
                  <Link
                    href="/compte#dashboard-inicial"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm hover:bg-slate-50"
                  >
                    Modificar pàgina inicial
                  </Link>
                  <Link
                    href="/compte"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-4 py-2.5 text-sm hover:bg-slate-50"
                  >
                    El meu compte
                  </Link>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => tancarSessioAction()}
              className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/20"
            >
              Tancar sessió
            </button>
          </div>
        </header>

        <main
          className="flex-1 overflow-y-auto p-4 sm:p-8"
          style={{ backgroundColor: "var(--app-background)" }}
        >
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

function getEtiquetaPerfil(tipus: string, nivellDocent?: string | null): string {
  if (tipus === "SUPERADMIN") return "Superadministrador";
  if (tipus === "PERSONAL_APP") return "Personal de l'aplicació";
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
