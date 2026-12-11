"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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

// Barreja el color amb blanc: quantitat 0 és el mateix color i 1 és blanc.
function aclarirColor(color: string, quantitat: number) {
  const canals = color.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16)) ?? [15, 23, 42];
  return `#${canals
    .map((canal) => Math.round(canal + (255 - canal) * quantitat).toString(16).padStart(2, "0"))
    .join("")}`;
}

// Barreja el color amb negre: quantitat 0 és el mateix color i 1 és negre.
function fosquejarColor(color: string, quantitat: number) {
  const canals = color.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16)) ?? [15, 23, 42];
  return `#${canals
    .map((canal) => Math.round(canal * (1 - quantitat)).toString(16).padStart(2, "0"))
    .join("")}`;
}

// Barreja dos colors: t 0 és el primer i t 1 és el segon.
function mesclarColors(primer: string, segon: string, t: number) {
  const a = primer.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16)) ?? [15, 23, 42];
  const b = segon.match(/[a-f\d]{2}/gi)?.map((value) => parseInt(value, 16)) ?? [15, 23, 42];
  return `#${a
    .map((canal, index) => Math.round(canal + (b[index] - canal) * t).toString(16).padStart(2, "0"))
    .join("")}`;
}

type ModeTema = "fosc" | "clar";
const CLAU_MODE_TEMA = "gestio-mode-tema";
const subscriptorsMode = new Set<() => void>();

function llegirModeTema(): ModeTema {
  return window.localStorage.getItem(CLAU_MODE_TEMA) === "clar" ? "clar" : "fosc";
}

function subscriureModeTema(callback: () => void) {
  subscriptorsMode.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    subscriptorsMode.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function guardarModeTema(nouMode: ModeTema) {
  window.localStorage.setItem(CLAU_MODE_TEMA, nouMode);
  subscriptorsMode.forEach((callback) => callback());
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
  const [menuObert, setMenuObert] = useState(true);
  const mode = useSyncExternalStore(subscriureModeTema, llegirModeTema, (): ModeTema => "fosc");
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
  // Mode fosc: menú i banner amb el color de la marca i zona de treball fosca més clara que el menú.
  // Mode clar: menú i banner en gris clar i zona de treball amb el color de la marca.
  const colorMenu = mode === "fosc" ? selectedBranding.sidebarColor : "#e2e8f0";
  const colorTreball =
    mode === "fosc" ? aclarirColor(selectedBranding.sidebarColor, 0.12) : selectedBranding.backgroundColor;
  // El text es tria segons la luminositat real de la zona de treball, perquè sempre hi hagi contrast
  // (si el color de marca és clar, la zona de treball en mode fosc també ho és).
  const colorText = foregroundFor(colorTreball);
  // Mode fosc: tercer to (targetes) més fosc que la zona de treball, amb text clar.
  const colorTargeta = fosquejarColor(selectedBranding.sidebarColor, 0.35);
  // Mode fosc: accent (botons) del mateix to que la selecció del menú (blanc al 15 %).
  const colorAccent = mode === "fosc" ? aclarirColor(selectedBranding.sidebarColor, 0.15) : selectedBranding.accentColor;
  const colorAccentHover = mode === "fosc" ? aclarirColor(selectedBranding.sidebarColor, 0.25) : selectedBranding.accentColor;
  const themeStyle: CSSProperties & Record<
    | "--app-background"
    | "--app-text"
    | "--app-text-muted"
    | "--app-card"
    | "--app-card-text"
    | "--app-border"
    | "--app-accent"
    | "--app-accent-hover"
    | "--app-accent-foreground"
    | "--app-sidebar"
    | "--app-sidebar-foreground",
    string
  > = {
    "--app-background": colorTreball,
    "--app-text": colorText,
    "--app-text-muted": mode === "fosc" ? mesclarColors(colorText, colorTreball, 0.2) : colorText,
    "--app-card": mode === "fosc" ? colorTargeta : "#ffffff",
    "--app-card-text": mode === "fosc" ? "#f8fafc" : "#0f172a",
    "--app-border": mode === "fosc" ? mesclarColors(colorTreball, colorTargeta, 0.5) : "#cbd5e1",
    "--app-accent": colorAccent,
    "--app-accent-hover": colorAccentHover,
    "--app-accent-foreground": foregroundFor(colorAccent),
    "--app-sidebar": colorMenu,
    "--app-sidebar-foreground": foregroundFor(colorMenu),
  };

  function canviarMode(nouMode: ModeTema) {
    guardarModeTema(nouMode);
  }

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

  const botoClasse = "border-white/20 bg-white/10 hover:bg-white/20";
  const botoMenuClasse = menuObert
    ? "border-white/20 bg-white/10 hover:bg-white/20"
    : "border-slate-300 bg-white text-slate-900 hover:bg-slate-100";

  return (
    <div
      data-mode={mode}
      className="app-shell flex h-screen flex-col overflow-hidden text-slate-900"
      style={themeStyle}
    >
      <header
        className="flex h-16 shrink-0 items-center justify-between px-4 text-[var(--app-sidebar-foreground)] sm:px-8"
        style={{ backgroundColor: "var(--app-sidebar)" }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuObert((obert) => !obert)}
            aria-label={menuObert ? "Amagar el menú" : "Mostrar el menú"}
            aria-expanded={menuObert}
            aria-controls="menu-principal"
            title={menuObert ? "Amagar el menú" : "Mostrar el menú"}
            className={`flex h-10 w-10 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border transition-colors ${botoMenuClasse}`}
          >
            <span aria-hidden="true" className="block h-0.5 w-5 rounded-full bg-current" />
            <span aria-hidden="true" className="block h-0.5 w-5 rounded-full bg-current" />
            <span aria-hidden="true" className="block h-0.5 w-5 rounded-full bg-current" />
          </button>
          {selectedBranding.logoUrl ? (
            // Centre logos may be hosted on customer-selected domains.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedBranding.logoUrl}
              alt={`Logotip de ${contextLabel}`}
              className="h-8 w-8 rounded object-contain"
            />
          ) : (
            <span aria-hidden="true">🎓</span>
          )}
          <span className="truncate font-semibold">{contextLabel || "Gestió Centre"}</span>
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
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border text-lg transition-colors ${botoClasse}`}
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
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border text-sm font-bold transition-colors ${botoClasse}`}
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
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${botoClasse}`}
          >
            Tancar sessió
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
      <aside
        id="menu-principal"
        className={`flex shrink-0 flex-col text-[var(--app-sidebar-foreground)] transition-[width] ${
          menuObert ? "w-56 lg:w-64" : "w-14"
        }`}
        style={{ backgroundColor: "var(--app-sidebar)" }}
      >
        <nav
          className={`flex-1 space-y-1 overflow-y-auto ${menuObert ? "p-3" : "p-2"}`}
          aria-label="Menú principal"
        >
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
                {mostrarSeccio && menuObert && (
                  <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider opacity-60">
                    {item.seccio}
                  </p>
                )}
                <Link
                  href={item.href}
                  aria-current={actiu ? "page" : undefined}
                  aria-label={menuObert ? undefined : item.nom}
                  title={menuObert ? undefined : item.nom}
                  className={`flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors ${
                    menuObert ? "px-3" : "justify-center px-0"
                  } ${
                    actiu
                      ? "bg-white/15 font-semibold text-[var(--app-sidebar-foreground)]"
                      : "opacity-80 hover:bg-white/10 hover:opacity-100"
                  }`}
                >
                  <span aria-hidden="true">{item.icona}</span>
                  <span className={menuObert ? undefined : "sr-only"}>{item.nom}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        {menuObert && (
          <div className="border-t border-white/10 p-4 text-xs opacity-70">
            <div
              role="group"
              aria-label="Mode de visualització"
              className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-current/30 p-1"
            >
              {(
                [
                  { valor: "fosc", etiqueta: "🌙 Mode fosc" },
                  { valor: "clar", etiqueta: "☀️ Mode clar" },
                ] as const
              ).map((opcio) => (
                <button
                  key={opcio.valor}
                  type="button"
                  aria-pressed={mode === opcio.valor}
                  onClick={() => canviarMode(opcio.valor)}
                  className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    mode === opcio.valor ? "bg-current/15 opacity-100" : "opacity-70 hover:bg-current/10"
                  }`}
                >
                  {opcio.etiqueta}
                </button>
              ))}
            </div>
            {user.contextType === "CENTRE" && `Curs ${user.cursActiu} · `}
            {roleLabel}
          </div>
        )}
      </aside>

        <main
          className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-8"
          style={{ backgroundColor: "var(--app-background)", color: "var(--app-text)" }}
        >
          <div className={`mx-auto ${menuObert ? "max-w-6xl" : "max-w-none"}`}>{children}</div>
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
