"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { NivellDocent, TipusUsuari } from "@prisma/client";

async function validarAdmin() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user) throw new Error("No autenticat");

  const tipus = String(user.tipus || "");
  const nivell = String(user.nivellDocent || "");
  const esAdmin =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivell === "ADMINISTRADOR");

  if (!esAdmin) throw new Error("Permisos insuficients");

  return {
    centreId: String(user.centreId),
    userId: String(user.id),
  };
}

export async function crearUsuariAdminAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();

    const tipus = String(formData.get("tipus") || "DOCENT") as TipusUsuari;
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const nom = String(formData.get("nom") || "").trim();
    const primerCognom = String(formData.get("primerCognom") || "").trim();
    const segonCognom = String(formData.get("segonCognom") || "").trim();
    const passwordRaw = String(formData.get("password") || "").trim();
    const sace = String(formData.get("sace") || "").trim();

    if (!email || !nom || !primerCognom) {
      return { success: false, error: "Nom, primer cognom i correu són obligatoris." };
    }

    const existent = await prisma.usuari.findUnique({ where: { email } });
    if (existent) {
      return { success: false, error: "Ja existeix un usuari amb aquest correu." };
    }

    const cognomsComplets = [primerCognom, segonCognom].filter(Boolean).join(" ");
    const nomComplet = `${nom} ${cognomsComplets}`.trim();
    const hashedPassword = passwordRaw ? await bcrypt.hash(passwordRaw, 10) : null;

    await prisma.$transaction(async (tx) => {
      // 1. Taula mare Usuari
      const nouUsuari = await tx.usuari.create({
        data: {
          email,
          nom: nomComplet,
          password: hashedPassword,
          actiu: true,
          tipus,
          nivellDocent:
            tipus === "DOCENT"
              ? (String(formData.get("nivellDocent") || "DOCENT") as NivellDocent)
              : null,
          centreId,
        },
      });

      // 2. Extensió DOCENT
      if (tipus === "DOCENT") {
        const codiDocent = String(formData.get("codiDocent") || "").trim() || null;
        const rolNom = String(formData.get("rolNom") || "").trim() || null;
        const steamVals = String(formData.get("steamVals") || "Cap").trim();
        const infoInici = String(formData.get("infoInici") || "").trim() || null;

        const docent = await tx.docent.create({
          data: {
            usuariId: nouUsuari.id,
            centreId,
            codiDocent,
            nom,
            cognoms: cognomsComplets,
            rolNom,
            steamVals,
            infoInici,
          },
        });

        if (sace) {
          await tx.equipInformatic.upsert({
            where: { centreId_numeroSace: { centreId, numeroSace: sace } },
            update: { docentId: docent.id, alumneId: null, estat: "ASSIGNAT" },
            create: { centreId, numeroSace: sace, docentId: docent.id, estat: "ASSIGNAT" },
          });
        }
      }

      // 3. Extensió ALUMNE
      if (tipus === "ALUMNE") {
        const codiAlumne = String(formData.get("codiAlumne") || "").trim() || null;
        const grupId = String(formData.get("grupId") || "").trim() || null;
        const desdoblament = String(formData.get("desdoblament") || "").trim() || null;
        const idCarpeta = String(formData.get("idCarpeta") || "").trim() || null;
        const eva = String(formData.get("eva") || "").trim() || null;
        const nomLlista = `${cognomsComplets}, ${nom}`;

        const alumne = await tx.alumne.create({
          data: {
            usuariId: nouUsuari.id,
            centreId,
            codiAlumne,
            nom,
            primerCognom,
            segonCognom: segonCognom || null,
            nomLlista,
            grupId,
            desdoblament,
            idCarpeta,
            eva,
          },
        });

        if (sace) {
          await tx.equipInformatic.upsert({
            where: { centreId_numeroSace: { centreId, numeroSace: sace } },
            update: { alumneId: alumne.id, docentId: null, estat: "ASSIGNAT" },
            create: { centreId, numeroSace: sace, alumneId: alumne.id, estat: "ASSIGNAT" },
          });
        }
      }

      // 4. Vinculació amb fills si és FAMILIA
      if (tipus === "FAMILIA") {
        const fillsIds = formData.getAll("fillsIds").map(String).filter(Boolean);
        if (fillsIds.length > 0) {
          await tx.usuari.update({
            where: { id: nouUsuari.id },
            data: {
              fills: { connect: fillsIds.map((id) => ({ id })) },
            },
          });
        }
      }
    });

    revalidatePath("/administracio");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error desconegut creant l'usuari";
    return { success: false, error: msg };
  }
}

export async function actualitzarUsuariAdminAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();

    const id = String(formData.get("id") || "");
    const nomComplet = String(formData.get("nom") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const actiu = formData.get("actiu") === "true";
    const passwordRaw = String(formData.get("password") || "").trim();
    const sace = String(formData.get("sace") || "").trim();

    const usuariActual = await prisma.usuari.findFirst({
      where: { id, centreId },
      include: { fitxaDocent: true, fitxaAlumne: true },
    });

    if (!usuariActual) {
      return { success: false, error: "Usuari no trobat al centre." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.usuari.update({
        where: { id },
        data: {
          nom: nomComplet,
          email,
          actiu,
          ...(passwordRaw ? { password: await bcrypt.hash(passwordRaw, 10) } : {}),
          ...(usuariActual.tipus === "DOCENT"
            ? {
                nivellDocent: String(
                  formData.get("nivellDocent") || "DOCENT"
                ) as NivellDocent,
              }
            : {}),
        },
      });

      if (usuariActual.tipus === "DOCENT" && usuariActual.fitxaDocent) {
        const docent = await tx.docent.update({
          where: { id: usuariActual.fitxaDocent.id },
          data: {
            codiDocent: String(formData.get("codiDocent") || "").trim() || null,
            rolNom: String(formData.get("rolNom") || "").trim() || null,
            steamVals: String(formData.get("steamVals") || "Cap").trim(),
          },
        });

        await tx.equipInformatic.updateMany({
          where: { docentId: docent.id },
          data: { docentId: null, estat: "DISPONIBLE" },
        });

        if (sace) {
          await tx.equipInformatic.upsert({
            where: { centreId_numeroSace: { centreId, numeroSace: sace } },
            update: { docentId: docent.id, alumneId: null, estat: "ASSIGNAT" },
            create: { centreId, numeroSace: sace, docentId: docent.id, estat: "ASSIGNAT" },
          });
        }
      }

      if (usuariActual.tipus === "ALUMNE" && usuariActual.fitxaAlumne) {
        const alumne = await tx.alumne.update({
          where: { id: usuariActual.fitxaAlumne.id },
          data: {
            codiAlumne: String(formData.get("codiAlumne") || "").trim() || null,
            grupId: String(formData.get("grupId") || "").trim() || null,
            desdoblament: String(formData.get("desdoblament") || "").trim() || null,
            idCarpeta: String(formData.get("idCarpeta") || "").trim() || null,
            eva: String(formData.get("eva") || "").trim() || null,
          },
        });

        await tx.equipInformatic.updateMany({
          where: { alumneId: alumne.id },
          data: { alumneId: null, estat: "DISPONIBLE" },
        });

        if (sace) {
          await tx.equipInformatic.upsert({
            where: { centreId_numeroSace: { centreId, numeroSace: sace } },
            update: { alumneId: alumne.id, docentId: null, estat: "ASSIGNAT" },
            create: { centreId, numeroSace: sace, alumneId: alumne.id, estat: "ASSIGNAT" },
          });
        }
      }

      if (usuariActual.tipus === "FAMILIA") {
        const fillsIds = formData.getAll("fillsIds").map(String).filter(Boolean);
        await tx.usuari.update({
          where: { id },
          data: {
            fills: { set: fillsIds.map((fid) => ({ id: fid })) },
          },
        });
      }
    });

    revalidatePath("/administracio");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error actualitzant l'usuari";
    return { success: false, error: msg };
  }
}

export async function desarConfigCentreAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();
    const nom = String(formData.get("nomCentre") || "").trim();
    const cursActiu = String(formData.get("cursActiu") || "").trim();
    const hasGestion = formData.get("hasGestion") === "on";
    const hasHorarios = formData.get("hasHorarios") === "on";

    await prisma.centre.update({
      where: { id: centreId },
      data: {
        ...(nom ? { nom } : {}),
        ...(cursActiu ? { cursActiu } : {}),
        hasGestion,
        hasHorarios,
      },
    });

    revalidatePath("/administracio");
    revalidatePath("/inici");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error desant configuració";
    return { success: false, error: msg };
  }
}
export interface OpcionsGestio {
  llistes: boolean;
  assistencia: boolean;
  avaluacio: boolean;
}

export async function desarConfigModulsAction(data: {
  hasGestio: boolean;
  hasDrive: boolean;
  hasHoraris: boolean;
  opcionsGestio: OpcionsGestio;
}) {
  const session = await auth();
  if (!session?.user?.centreId) {
    return { error: "Sessió no vàlida." };
  }

  // Només perfils d'administració o direcció poden modificar l'estructura del centre
  if (session.user.rol !== "ADMIN" && session.user.rol !== "DIRECCIO") {
    return { error: "No tens permisos per modificar els mòduls del centre." };
  }

  try {
    await prisma.centre.update({
      where: { id: session.user.centreId },
      data: {
        hasGestio: data.hasGestio,
        hasDrive: data.hasDrive,
        hasHoraris: data.hasHoraris,
        opcionsGestio: data.opcionsGestio as any,
      },
    });

    // Força la recàrrega de AppShell i de totes les vistes del centre
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    console.error("Error desant configuració de mòduls:", error);
    return { error: "No s'ha pogut desar la configuració a la base de dades." };
  }
}