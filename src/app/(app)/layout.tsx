import { Suspense } from "react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AppShell, { AppBranding, AppUserSession } from "./AppShell";
import { teGrupsClasse } from "@/lib/personal-groups";

async function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;

  if (!rawUser) {
    redirect("/login");
  }

  const user: AppUserSession = {
    id: String(rawUser.id),
    name: rawUser.name ? String(rawUser.name) : null,
    email: rawUser.email ? String(rawUser.email) : null,
    contextType: String(rawUser.contextType || "CENTRE"),
    membershipId: rawUser.membershipId ? String(rawUser.membershipId) : null,
    centreId: rawUser.centreId ? String(rawUser.centreId) : null,
    personalWorkspaceId: rawUser.personalWorkspaceId
      ? String(rawUser.personalWorkspaceId)
      : null,
    personalStaffId: rawUser.personalStaffId ? String(rawUser.personalStaffId) : null,
    groupMembershipId: rawUser.groupMembershipId ? String(rawUser.groupMembershipId) : null,
    groupWorkspaceId: rawUser.groupWorkspaceId ? String(rawUser.groupWorkspaceId) : null,
    tipus: String(rawUser.tipus || "DOCENT"),
    nivellDocent: rawUser.nivellDocent ? String(rawUser.nivellDocent) : null,
    centreNom: String(rawUser.centreNom || "Espai personal"),
    cursActiu: String(rawUser.cursActiu || "26/27"),
    hasGestion: Boolean(rawUser.hasGestion ?? true),
    hasHorarios: Boolean(rawUser.hasHorarios ?? false),
    hasGrupsClasse: false,
  };

  if (user.contextType === "PERSONAL" && user.personalWorkspaceId) {
    user.hasGrupsClasse = await teGrupsClasse(user.personalWorkspaceId, user.id);
  }

  let branding: AppBranding | null = null;
  let pendingNotifications = 0;
  if (user.contextType === "CENTRE" && user.centreId) {
    const [centreBranding, unreadCount] = await Promise.all([
      prisma.centre.findUnique({
        where: { id: user.centreId },
        select: {
          logoUrl: true,
          sidebarColor: true,
          backgroundColor: true,
          accentColor: true,
        },
      }),
      user.membershipId && (user.tipus === "DOCENT" || user.tipus === "SUPERADMIN")
        ? prisma.assignacioEsdeveniment.count({
            where: {
              destinatariId: user.membershipId,
              llegidaAt: null,
              resoltaAt: null,
            },
          })
        : Promise.resolve(0),
    ]);
    branding = centreBranding;
    pendingNotifications = unreadCount;
  } else if (
    user.contextType === "PERSONAL" &&
    user.personalWorkspaceId
  ) {
    const personalWorkspace = await prisma.espaiPersonal.findFirst({
      where: { id: user.personalWorkspaceId, compteId: user.id },
      select: {
        pla: true,
        logoUrl: true,
        sidebarColor: true,
        backgroundColor: true,
        accentColor: true,
      },
    });
    if (personalWorkspace?.pla === "PREMIUM") {
      branding = {
        logoUrl: personalWorkspace.logoUrl,
        sidebarColor: personalWorkspace.sidebarColor,
        backgroundColor: personalWorkspace.backgroundColor,
        accentColor: personalWorkspace.accentColor,
      };
    }
  }

  return (
    <AppShell
      user={user}
      branding={branding}
      pendingNotifications={pendingNotifications}
    >
      {children}
    </AppShell>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Carregant espai del centre...
        </div>
      }
    >
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Suspense>
  );
}