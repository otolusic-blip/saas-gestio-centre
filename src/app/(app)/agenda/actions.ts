"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface CrearEsdevenimentData {
  titol: string;
  descripcio: string;
  inici: string;
  final: string;
  totElDia: boolean;
  tipus: string;
  docentIds?: string[];
  visibleAlumnat?: boolean;
}

type EsdevenimentValidat =
  | { error: string }
  | { titol: string; descripcio: string; inici: Date; final: Date; tipus: string };

function validarEsdeveniment(data: CrearEsdevenimentData): EsdevenimentValidat {
  if (
    !data ||
    typeof data.titol !== "string" ||
    typeof data.descripcio !== "string" ||
    typeof data.inici !== "string" ||
    typeof data.final !== "string" ||
    typeof data.tipus !== "string" ||
    typeof data.totElDia !== "boolean"
  ) {
    return { error: "Les dades de l'esdeveniment no són vàlides." };
  }
  const titol = data.titol.trim();
  const descripcio = data.descripcio.trim();
  const inici = new Date(data.inici);
  const final = new Date(data.final);
  const tipus = data.tipus;

  if (!titol || titol.length > 120 || descripcio.length > 2000) {
    return { error: "El títol és obligatori i la descripció no pot superar els 2.000 caràcters." };
  }
  if (Number.isNaN(inici.getTime()) || Number.isNaN(final.getTime()) || final <= inici) {
    return { error: "Revisa les dates: la data final ha de ser posterior a la inicial." };
  }
  if (!["TASCA", "REUNIO", "CLASSE", "ESDEVENIMENT_CENTRE", "PERSONAL"].includes(tipus)) {
    return { error: "El tipus d'esdeveniment no és vàlid." };
  }
  return { titol, descripcio, inici, final, tipus };
}

async function obtenirUsuariActual() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user) throw new Error("No autenticat.");
  return user;
}

export async function crearEsdevenimentPersonalAction(data: CrearEsdevenimentData) {
  const user = await obtenirUsuariActual();
  const espaiId = String(user.personalWorkspaceId || "");
  if (user.contextType !== "PERSONAL" || !espaiId) {
    return { error: "No tens accés a l'agenda personal." };
  }
  const parsed = validarEsdeveniment(data);
  if ("error" in parsed) return parsed;

  const espai = await prisma.espaiPersonal.findFirst({
    where: { id: espaiId, compteId: String(user.id || "") },
    select: { id: true },
  });
  if (!espai) return { error: "No s'ha trobat l'espai personal." };

  await prisma.esdevenimentPersonal.create({
    data: {
      espaiId,
      titol: parsed.titol,
      descripcio: parsed.descripcio || null,
      inici: parsed.inici,
      final: parsed.final,
      tipus: parsed.tipus,
      totElDia: data.totElDia,
    },
  });
  revalidatePath("/agenda-personal");
  return { ok: true };
}

export async function crearEsdevenimentCentreAction(data: CrearEsdevenimentData) {
  const user = await obtenirUsuariActual();
  const centreId = String(user.centreId || "");
  const creadorId = String(user.membershipId || "");
  if (
    user.contextType !== "CENTRE" ||
    !centreId ||
    !creadorId ||
    !["DOCENT", "SUPERADMIN"].includes(String(user.tipus))
  ) {
    return { error: "Només el professorat del centre pot crear esdeveniments." };
  }
  const parsed = validarEsdeveniment(data);
  if ("error" in parsed) return parsed;
  if (parsed.tipus === "PERSONAL") {
    return { error: "Aquest tipus d'esdeveniment només es pot crear a l'agenda personal." };
  }

  if (data.docentIds !== undefined && !Array.isArray(data.docentIds)) {
    return { error: "La llista de docents seleccionats no és vàlida." };
  }
  const docentIds = [
    ...new Set((data.docentIds || []).filter((id): id is string => typeof id === "string" && Boolean(id))),
  ];
  if (docentIds.length > 50) return { error: "No es poden assignar més de 50 docents alhora." };
  if (docentIds.includes(creadorId)) {
    return { error: "Les tasques només es poden assignar a altres docents." };
  }

  const [creator, recipients] = await Promise.all([
    prisma.usuari.findFirst({
      where: {
        id: creadorId,
        compteId: String(user.id || ""),
        centreId,
        actiu: true,
        tipus: { in: ["DOCENT", "SUPERADMIN"] },
      },
      select: { id: true },
    }),
    docentIds.length
      ? prisma.usuari.findMany({
        where: {
          id: { in: docentIds },
          centreId,
          actiu: true,
          tipus: "DOCENT",
        },
        select: { id: true },
      })
      : Promise.resolve([] as { id: string }[]),
  ]);
  if (!creator) return { error: "El teu perfil docent ja no és actiu en aquest centre." };
  if (recipients.length !== docentIds.length) {
    return { error: "Un o més docents seleccionats no pertanyen al centre." };
  }

  await prisma.esdevenimentCentre.create({
    data: {
      centreId,
      creadorId,
      titol: parsed.titol,
      descripcio: parsed.descripcio || null,
      inici: parsed.inici,
      final: parsed.final,
      tipus: parsed.tipus,
      totElDia: data.totElDia,
      visibleAlumnat:
        parsed.tipus === "ESDEVENIMENT_CENTRE" && data.visibleAlumnat === true,
      assignacions: {
        create: recipients.map(({ id }) => ({ destinatariId: id })),
      },
    },
  });
  revalidatePath("/agenda-horaris");
  revalidatePath("/inici");
  revalidatePath("/", "layout");
  return { ok: true };
}

async function obtenirMembresiaCentre() {
  const user = await obtenirUsuariActual();
  const membershipId = String(user.membershipId || "");
  if (
    user.contextType !== "CENTRE" ||
    !membershipId ||
    !["DOCENT", "SUPERADMIN"].includes(String(user.tipus))
  ) {
    throw new Error("No tens accés a les tasques del centre.");
  }
  return membershipId;
}

export async function marcarAssignacioLlegidaAction(assignacioId: string) {
  if (typeof assignacioId !== "string" || !assignacioId) {
    return { error: "La tasca seleccionada no és vàlida." };
  }
  const membershipId = await obtenirMembresiaCentre();
  await prisma.assignacioEsdeveniment.updateMany({
    where: { id: assignacioId, destinatariId: membershipId, llegidaAt: null },
    data: { llegidaAt: new Date() },
  });
  revalidatePath("/agenda-horaris");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resoldreAssignacioAction(assignacioId: string) {
  if (typeof assignacioId !== "string" || !assignacioId) {
    return { error: "La tasca seleccionada no és vàlida." };
  }
  const membershipId = await obtenirMembresiaCentre();
  await prisma.assignacioEsdeveniment.updateMany({
    where: { id: assignacioId, destinatariId: membershipId, resoltaAt: null },
    data: { llegidaAt: new Date(), resoltaAt: new Date() },
  });
  revalidatePath("/agenda-horaris");
  revalidatePath("/", "layout");
  return { ok: true };
}
