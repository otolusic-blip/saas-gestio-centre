import { Suspense } from "react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import AppShell, { AppUserSession } from "./AppShell";

async function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;

  if (!rawUser) {
    redirect("/login");
  }

  const user: AppUserSession = {
    name: rawUser.name ? String(rawUser.name) : null,
    email: rawUser.email ? String(rawUser.email) : null,
    tipus: String(rawUser.tipus || "DOCENT"),
    nivellDocent: rawUser.nivellDocent ? String(rawUser.nivellDocent) : null,
    centreNom: String(rawUser.centreNom || "Centre Educatiu"),
    cursActiu: String(rawUser.cursActiu || "26/27"),
    hasGestion: Boolean(rawUser.hasGestion ?? true),
    hasHorarios: Boolean(rawUser.hasHorarios ?? false),
  };

  return <AppShell user={user}>{children}</AppShell>;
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