"use server";

import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { readBranding } from "@/lib/branding";
import { revalidatePath } from "next/cache";
import { teGrupsClasse } from "@/lib/personal-groups";
import { getDashboardModules } from "../dashboard-modules";

function getUser(rawUser: unknown): Record<string, unknown> {
  if (!rawUser || typeof rawUser !== "object") {
    throw new Error("No autenticat.");
  }
  return rawUser as Record<string, unknown>;
}

function getContextId(user: Record<string, unknown>) {
  if (user.contextType === "PERSONAL") return String(user.personalWorkspaceId || "");
  if (user.contextType === "PLATAFORMA") return String(user.personalStaffId || "");
  if (user.contextType === "GROUP") return String(user.groupMembershipId || "");
  return String(user.membershipId || "");
}

export async function desarDashboardAction(formData: FormData) {
  const session = await auth();
  const user = getUser(session?.user);
  const contextId = getContextId(user);
  if (!contextId) throw new Error("No s'ha pogut identificar l'espai actual.");

  const tipus = String(user.tipus || "");
  const contextType = String(user.contextType || "CENTRE");
  const allowedModules = getDashboardModules({
    contextType,
    tipus,
    nivellDocent: user.nivellDocent ? String(user.nivellDocent) : null,
    hasGestion: Boolean(user.hasGestion),
    hasHorarios: Boolean(user.hasHorarios),
    hasGrupsClasse: contextType === "PERSONAL" && (await teGrupsClasse(contextId, String(user.id || ""))),
  });
  const allowedIds = new Set(allowedModules.map((module) => module.id));
  const selectedIds = [
    ...new Set(
      formData
        .getAll("modules")
        .map(String)
        .filter((id) => allowedIds.has(id)),
    ),
  ];

  const compteId = String(user.id || "");
  const compte = await prisma.compteUsuari.findUnique({
    where: { id: compteId },
    select: { dashboardConfig: true },
  });
  if (!compte) throw new Error("No s'ha trobat el compte.");

  const currentConfig = compte.dashboardConfig;
  const dashboardConfig: Prisma.InputJsonObject =
    currentConfig && typeof currentConfig === "object" && !Array.isArray(currentConfig)
      ? { ...(currentConfig as Prisma.JsonObject), [contextId]: selectedIds }
      : { [contextId]: selectedIds };

  await prisma.compteUsuari.update({
    where: { id: compteId },
    data: { dashboardConfig },
  });
  revalidatePath("/inici");
  revalidatePath("/compte");
  return { ok: true };
}

export async function desarMarcaPersonalAction(formData: FormData) {
  const session = await auth();
  const user = getUser(session?.user);
  const espaiId = String(user.personalWorkspaceId || "");
  if (user.contextType !== "PERSONAL" || !espaiId) {
    throw new Error("Aquesta opció només està disponible a l'espai personal.");
  }

  const espai = await prisma.espaiPersonal.findFirst({
    where: { id: espaiId, compteId: String(user.id || "") },
    select: { id: true, pla: true },
  });
  if (!espai) throw new Error("No s'ha trobat l'espai personal.");
  if (espai.pla !== "PREMIUM") {
    return { error: "La personalització visual està disponible només amb Premium." };
  }

  const branding = readBranding(formData);
  if (!branding) {
    return { error: "Revisa el logotip i els colors introduïts." };
  }
  await prisma.espaiPersonal.update({
    where: { id: espai.id },
    data: branding,
  });
  revalidatePath("/", "layout");
  revalidatePath("/compte");
  return { ok: true };
}

export async function desconnectarCalendariPersonalAction(): Promise<void> {
  const session = await auth();
  const user = getUser(session?.user);
  const compteId = String(user.id || "");
  const tipus = String(user.tipus || "");
  if (!compteId || tipus !== "DOCENT") {
    throw new Error("No tens permisos per desconnectar aquest calendari.");
  }

  const validPersonalContext =
    (user.contextType === "PERSONAL" &&
      Boolean(
        await prisma.espaiPersonal.findFirst({
          where: { compteId },
          select: { id: true },
        }),
      )) ||
    (user.contextType === "CENTRE" &&
      Boolean(
        await prisma.usuari.findFirst({
          where: {
            id: String(user.membershipId || ""),
            compteId,
            centreId: String(user.centreId || ""),
            tipus: "DOCENT",
            actiu: true,
          },
          select: { id: true },
        }),
      ));
  if (!validPersonalContext) {
    throw new Error("No tens permisos per desconnectar aquest calendari.");
  }

  await prisma.connexioCalendari.deleteMany({ where: { compteId } });
  revalidatePath("/compte");
  revalidatePath("/agenda-personal");
  revalidatePath("/agenda-horaris");
}
