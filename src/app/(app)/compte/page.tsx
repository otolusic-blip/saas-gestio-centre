import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { teGrupsClasse } from "@/lib/personal-groups";
import { getDashboardModules, getVisibleDashboardIds } from "../dashboard-modules";
import DashboardSettingsForm from "./DashboardSettingsForm";
import PersonalBrandingForm from "./PersonalBrandingForm";
import CurriculumPersonalForm from "./CurriculumPersonalForm";
import CalendarAccountSettings from "./CalendarAccountSettings";

const AVAILABLE_MODULES = [
  { key: "hasGestio", name: "Gestió acadèmica", description: "Avaluació, llistes i gestions del centre." },
  { key: "hasHoraris", name: "Horaris", description: "Agenda, horaris i guàrdies." },
  { key: "hasDrive", name: "Integració amb Drive", description: "Carpetes, plantilles i sincronització." },
] as const;

export default async function ComptePage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user) redirect("/login");

  const compteId = String(user.id || "");
  const tipus = String(user.tipus || "DOCENT");
  const contextType = String(user.contextType || "CENTRE");
  const nivellDocent = user.nivellDocent ? String(user.nivellDocent) : null;
  const contextId =
    contextType === "PERSONAL"
      ? String(user.personalWorkspaceId || "")
      : contextType === "PLATAFORMA"
        ? String(user.personalStaffId || "")
        : contextType === "GROUP"
          ? String(user.groupMembershipId || "")
          : String(user.membershipId || "");
  const modules = getDashboardModules({
    contextType,
    tipus,
    nivellDocent,
    hasGestion: Boolean(user.hasGestion),
    hasHorarios: Boolean(user.hasHorarios),
    hasGrupsClasse: contextType === "PERSONAL" && (await teGrupsClasse(contextId, String(user.id || ""))),
  });

  const [compte, espai, centre, calendarConnection] = await Promise.all([
    prisma.compteUsuari.findUnique({
      where: { id: compteId },
      select: { dashboardConfig: true },
    }),
    contextType === "PERSONAL" && contextId
      ? prisma.espaiPersonal.findFirst({
          where: { id: contextId, compteId },
          select: {
            pla: true,
            marcCurricularId: true,
            logoUrl: true,
            sidebarColor: true,
            backgroundColor: true,
            accentColor: true,
          },
        })
      : null,
    contextType === "CENTRE" && user.centreId
      ? prisma.centre.findUnique({
          where: { id: String(user.centreId) },
          select: { hasGestio: true, hasHoraris: true, hasDrive: true },
        })
      : null,
    tipus === "DOCENT" && ["PERSONAL", "CENTRE"].includes(contextType)
      ? prisma.connexioCalendari.findUnique({
          where: { compteId },
          select: { proveidor: true, compteEmail: true },
        })
      : null,
  ]);
  if (contextType === "PERSONAL" && !espai) redirect("/inici");

  const visibleIds = getVisibleDashboardIds(compte?.dashboardConfig, contextId);
  const esAdminCentre =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivellDocent === "ADMINISTRADOR");
  const branding = espai
    ? {
        logoUrl: espai.logoUrl,
        sidebarColor: espai.sidebarColor,
        backgroundColor: espai.backgroundColor,
        accentColor: espai.accentColor,
      }
    : null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">El meu compte</h1>
        <p className="mt-1 text-sm text-slate-500">
          Gestiona el teu pla i personalitza l&apos;experiència de l&apos;espai.
        </p>
      </header>

      <section id="dashboard-inicial" className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Dashboard inicial</h2>
        <p className="mb-4 mt-1 text-sm text-slate-500">
          Tria quines seccions vols veure a la pàgina d&apos;inici. La preferència es desa al teu compte.
        </p>
        <DashboardSettingsForm modules={modules} visibleIds={visibleIds} />
      </section>

      {tipus === "DOCENT" && contextType !== "PLATAFORMA" && (
        <CalendarAccountSettings connection={calendarConnection} />
      )}

      {contextType === "PERSONAL" && espai && (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-slate-900">Pla de docent individual</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pla actual: <strong>{espai.pla === "PREMIUM" ? "Premium" : "Bàsic"}</strong>
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {espai.pla === "PREMIUM" ? "Premium" : "Bàsic"}
              </span>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <PlanCard
                title="Bàsic"
                description="Agenda personal i quaderns de notes."
                current={espai.pla !== "PREMIUM"}
              />
              <PlanCard
                title="Premium"
                description="Inclou personalització del menú, el fons, els botons i el logotip."
                current={espai.pla === "PREMIUM"}
              />
            </div>
            {espai.pla !== "PREMIUM" && (
              <p className="mt-4 text-sm text-slate-600">
                El pagament en línia encara no està disponible. L&apos;opció Premium es podrà contractar des d&apos;aquí quan s&apos;integri el pagament.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Premium per a grups de docents</h2>
            <p className="mt-1 text-sm text-slate-600">
              Comparteix agenda, quaderns i avaluacions en codocència. Els grups de 2–5 docents tenen un 10% de descompte per docent; de 6–15, un 20%.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Per a més de 15 docents cal l&apos;opció de centre. La contractació i el cobrament en línia encara no estan disponibles.
            </p>
            <Link
              href="/grups-docents"
              className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Gestionar grups i invitacions
            </Link>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="font-semibold text-slate-900">Currículum</h2>
              <p className="mt-1 text-sm text-slate-500">
                Escull el currículum amb què treballaràs els teus grups i matèries.
              </p>
            </div>
            <CurriculumPersonalForm currentId={espai.marcCurricularId} />
          </section>

          {espai.pla === "PREMIUM" ? (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="font-semibold text-slate-900">Personalització visual</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Ajusta la marca del teu espai individual.
                </p>
              </div>
              {branding && <PersonalBrandingForm branding={branding} />}
            </section>
          ) : (
            <section className="rounded-xl border border-dashed border-slate-300 bg-white p-5">
              <h2 className="font-semibold text-slate-900">Personalització visual amb Premium</h2>
              <p className="mt-1 text-sm text-slate-500">
                El logotip i els colors només es poden modificar amb el pla Premium.
              </p>
            </section>
          )}
        </>
      )}

      {contextType === "CENTRE" && centre && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Mòduls del centre</h2>
              <p className="mt-1 text-sm text-slate-500">
                Consulta els mòduls disponibles per contractar i l&apos;estat actual.
              </p>
            </div>
            {esAdminCentre && (
              <Link
                href="/administracio"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Gestionar el centre
              </Link>
            )}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {AVAILABLE_MODULES.map((module) => {
              const active = centre[module.key];
              return (
                <article key={module.key} className="rounded-lg border border-slate-200 p-4">
                  <h3 className="font-medium text-slate-900">{module.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{module.description}</p>
                  <p className="mt-3 text-xs font-semibold text-slate-600">
                    {active ? "Contractat i actiu" : "Disponible per contractar"}
                  </p>
                  {!active && (
                    <button
                      type="button"
                      disabled
                      className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-500"
                    >
                      Pagament properament
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-slate-600">
            El pagament en línia encara no està disponible. Els administradors poden gestionar els mòduls actius des de l&apos;administració del centre.
          </p>
        </section>
      )}
    </div>
  );
}

function PlanCard({
  title,
  description,
  current,
}: {
  title: string;
  description: string;
  current: boolean;
}) {
  return (
    <article className="rounded-lg border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium text-slate-900">{title}</h3>
        {current && (
          <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
            Pla actual
          </span>
        )}
      </div>
      <p className="mt-2 text-sm text-slate-500">{description}</p>
      {!current && (
        <button
          type="button"
          disabled
          className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-500"
        >
          Pagament properament
        </button>
      )}
    </article>
  );
}
