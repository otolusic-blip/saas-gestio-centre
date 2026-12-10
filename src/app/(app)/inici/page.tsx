import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import DashboardModuleCards from "../DashboardModuleCards";
import { teGrupsClasse } from "@/lib/personal-groups";
import { getDashboardModules, getVisibleDashboardIds } from "../dashboard-modules";
import { getGroupPricing } from "@/lib/group-pricing";

export default async function IniciPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) redirect("/login");

  const tipus = String(user.tipus || "DOCENT");
  const contextType = String(user.contextType || "CENTRE");
  const nivellDocent = user.nivellDocent ? String(user.nivellDocent) : null;
  const contextId =
    contextType === "PERSONAL"
      ? String(user.personalWorkspaceId || "")
      : contextType === "GROUP"
        ? String(user.groupMembershipId || "")
      : contextType === "PLATAFORMA"
        ? String(user.personalStaffId || "")
        : String(user.membershipId || "");
  const compte = await prisma.compteUsuari.findUnique({
    where: { id: String(user.id || "") },
    select: {
      dashboardConfig: true,
      espaiPersonal: { select: { pla: true } },
    },
  });
  const modules = getDashboardModules({
    contextType,
    tipus,
    nivellDocent,
    hasGestion: Boolean(user.hasGestion),
    hasHorarios: Boolean(user.hasHorarios),
    hasGrupsClasse: contextType === "PERSONAL" && (await teGrupsClasse(contextId, String(user.id || ""))),
  });
  const visibleIds = getVisibleDashboardIds(compte?.dashboardConfig, contextId);
  if (contextType === "GROUP") {
    const groupMembershipId = String(user.groupMembershipId || "");
    const group = await prisma.grupDocents.findFirst({
      where: {
        id: String(user.groupWorkspaceId || ""),
        membres: { some: { id: groupMembershipId, compteId: String(user.id || "") } },
      },
      select: {
        nom: true,
        membres: { select: { id: true } },
        invitacions: {
          where: { acceptadaAt: null, expiresAt: { gt: new Date() } },
          select: { id: true },
        },
      },
    });
    if (!group) redirect("/login");
    const memberCount = group.membres.length + group.invitacions.length;
    const pricing = getGroupPricing(memberCount);
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Hola, {String(user.name || "docent")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Espai compartit de «{group.nom}» · {group.membres.length} docents actius
          </p>
        </div>
        <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
        <p className="text-xs text-slate-500">
          Pla Premium de grup: {pricing.discountPercent}% de descompte per docent.
          {pricing.requiresCentrePlan ? " Cal contractar l'opció de centre." : ""}
        </p>
      </div>
    );
  }

  if (contextType === "PERSONAL") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Hola, {String(user.name || "docent")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Aquest és el teu espai personal de docent. Les dades d&apos;aquí només són visibles per a tu.
          </p>
        </div>
        <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
        <p className="text-xs text-slate-500">
          Pla actual: {compte?.espaiPersonal?.pla === "PREMIUM" ? "Premium" : "Bàsic"}
        </p>
      </div>
    );
  }

  if (contextType === "PLATAFORMA") {
    return (
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-slate-900">
          Consola interna de la plataforma
        </h1>
        <p className="text-sm text-slate-600">
          Gestiona la plataforma des d&apos;una àrea separada de les administracions dels centres.
        </p>
        <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
      </div>
    );
  }

  if (tipus === "FAMILIA") {
    const membershipId = String(user.membershipId || "");
    const familia = membershipId
      ? await prisma.usuari.findFirst({
          where: {
            id: membershipId,
            compteId: String(user.id),
            actiu: true,
            tipus: "FAMILIA",
          },
          select: {
            fills: {
              orderBy: [{ primerCognom: "asc" }, { nom: "asc" }],
              select: {
                nom: true,
                primerCognom: true,
                segonCognom: true,
                grup: { select: { nom: true } },
                centre: { select: { nom: true } },
              },
            },
          },
        })
      : null;

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Hola, {String(user.name || "família")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">Resum familiar i informació dels centres vinculats.</p>
        </div>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Els meus fills/es</h2>
          {!familia?.fills.length ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
              Encara no hi ha alumnes vinculats a aquest compte.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {familia.fills.map((fill, index) => (
                <article key={`${fill.nom}-${fill.primerCognom}-${index}`} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="font-semibold text-slate-900">
                    {fill.nom} {fill.primerCognom} {fill.segonCognom}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {fill.grup?.nom || "Sense grup"} · {fill.centre.nom}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">El teu espai</h2>
          <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
        </section>
      </div>
    );
  }

  if (tipus === "ALUMNE") {
    const membershipId = String(user.membershipId || "");
    const alumne = membershipId
      ? await prisma.alumne.findFirst({
          where: {
            usuariId: membershipId,
            usuari: { compteId: String(user.id), actiu: true },
          },
          select: {
            nom: true,
            primerCognom: true,
            segonCognom: true,
            centre: { select: { nom: true, cursActiu: true } },
            grup: {
              select: {
                nom: true,
                materies: {
                  where: { esMatriculable: false },
                  select: { nom: true, codi: true },
                },
              },
            },
            materies: {
              where: { esMatriculable: true },
              select: { nom: true, codi: true },
              orderBy: { nom: "asc" },
            },
          },
        })
      : null;
    const materiesAlumne = alumne
      ? [...new Map(
          [...alumne.materies, ...(alumne.grup?.materies || [])].map((materia) => [
            materia.codi,
            materia,
          ]),
        ).values()].sort((a, b) => a.nom.localeCompare(b.nom, "ca"))
      : [];

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Hola, {String(user.name || "alumne/a")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {alumne
              ? `${alumne.centre.nom} · Curs ${alumne.centre.cursActiu}`
              : "Aquest és el teu espai d'alumne."}
          </p>
        </div>
        {alumne ? (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">
              {alumne.nom} {alumne.primerCognom} {alumne.segonCognom}
            </h2>
            <p className="mt-1 text-sm text-slate-600">Grup: {alumne.grup?.nom || "Sense grup"}</p>
            <h3 className="mt-4 text-sm font-semibold text-slate-800">Matèries</h3>
            {materiesAlumne.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {materiesAlumne.map((materia) => (
                  <li key={materia.codi} className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-800">
                    {materia.nom}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Encara no hi ha matèries assignades.</p>
            )}
          </section>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
            Encara no s&apos;ha completat el teu perfil d&apos;alumne. Contacta amb el centre.
          </p>
        )}
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Els teus mòduls</h2>
          <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Hola, {String(user.name || "usuari/ària")}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Resum del teu espai a {String(user.centreNom || "el centre")}
        </p>
      </div>

      {(tipus === "DOCENT" || tipus === "SUPERADMIN") && (
        <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
      )}
      {!["DOCENT", "SUPERADMIN", "FAMILIA", "ALUMNE"].includes(tipus) && (
        <DashboardModuleCards modules={modules} visibleIds={visibleIds} />
      )}
    </div>
  );
}