"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { NivellDocent, Prisma, TipusUsuari } from "@prisma/client";
import { readBranding } from "@/lib/branding";
import {
  COMPETENCIES_TRANSVERSALS,
  etiquetesDesdoblaments,
  inferirNivellGrup,
  MAX_DESDOBLAMENTS_PER_GRUP,
  MAX_GRUPS_PER_NIVELL,
  NIVELLS_EDUCATIUS,
  type GrupNivellConfig,
} from "@/lib/education-configuration";

type CompetenciaTransversal = (typeof COMPETENCIES_TRANSVERSALS)[number];

function getCompetenciesTransversals(formData: FormData): CompetenciaTransversal[] | null {
  const submitted = formData.getAll("competenciesTransversals").map(String);
  if (submitted.some((value) => !(COMPETENCIES_TRANSVERSALS as readonly string[]).includes(value))) {
    return null;
  }
  return [...new Set(submitted as CompetenciaTransversal[])];
}

function unirAvaluables(values: string[]) {
  const seen = new Set<string>();
  return values
    .map((value) => value.trim())
    .filter((value) => {
      if (!value) return false;
      const key = value.toLocaleLowerCase("ca");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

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

interface FamilyAccessInput {
  nom: string;
  email: string;
}

function parseFamilyAccessInputs(formData: FormData): FamilyAccessInput[] {
  const names = formData.getAll("familiaNom").map((value) => String(value).trim());
  const emails = formData.getAll("familiaEmail").map((value) => String(value).trim().toLowerCase());
  if (names.length !== emails.length || names.length > 20) {
    throw new Error("Revisa les dades dels familiars; el màxim és de 20.");
  }

  const seenEmails = new Set<string>();
  const families: FamilyAccessInput[] = [];
  for (let index = 0; index < names.length; index += 1) {
    const nom = names[index];
    const email = emails[index];
    if (!nom && !email) continue;
    if (!nom || !email || nom.length > 200 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error(`Revisa el nom i el correu del familiar ${index + 1}.`);
    }
    if (seenEmails.has(email)) {
      throw new Error(`El correu ${email} està repetit a la llista de familiars.`);
    }
    seenEmails.add(email);
    families.push({ nom, email });
  }
  return families;
}

async function addFamilyAccessToStudent(
  tx: Prisma.TransactionClient,
  centreId: string,
  alumneId: string,
  family: FamilyAccessInput,
  activationLinks: { email: string; url: string }[],
  invitedMembershipIds: Set<string>,
) {
  let account = await tx.compteUsuari.findUnique({
    where: { email: family.email },
    select: { id: true },
  });
  if (!account) {
    account = await tx.compteUsuari.create({
      data: { email: family.email, password: null },
      select: { id: true },
    });
  }

  let membership = await tx.usuari.findUnique({
    where: {
      centreId_compteId_tipus: {
        centreId,
        compteId: account.id,
        tipus: TipusUsuari.FAMILIA,
      },
    },
  });
  if (!membership) {
    membership = await tx.usuari.create({
      data: {
        compteId: account.id,
        centreId,
        tipus: TipusUsuari.FAMILIA,
        nom: family.nom,
        actiu: false,
      },
    });
  }

  await tx.usuari.update({
    where: { id: membership.id },
    data: { fills: { connect: { id: alumneId } } },
  });

  if (!membership.actiu && !invitedMembershipIds.has(membership.id)) {
    const token = randomBytes(32).toString("hex");
    await tx.invitacioCompte.create({
      data: {
        compteId: account.id,
        membresiaId: membership.id,
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    activationLinks.push({
      email: family.email,
      url: `/activar?token=${token}`,
    });
    invitedMembershipIds.add(membership.id);
  }
}

export async function crearUsuariAdminAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();

    const tipusValue = String(formData.get("tipus") || "DOCENT");
    if (!["DOCENT", "ALUMNE"].includes(tipusValue)) {
      return { success: false, error: "Tipus d'usuari no vàlid." };
    }
    const tipus = tipusValue as TipusUsuari;
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const nom = String(formData.get("nom") || "").trim();
    const primerCognom = String(formData.get("primerCognom") || "").trim();
    const segonCognom = String(formData.get("segonCognom") || "").trim();
    const passwordRaw = String(formData.get("password") || "");
    const sace = String(formData.get("sace") || "").trim();

    if (!email || !nom || !primerCognom) {
      return { success: false, error: "Nom, primer cognom i correu són obligatoris." };
    }

    const familyInputs = tipus === "ALUMNE" ? parseFamilyAccessInputs(formData) : [];
    const activationLinks: { email: string; url: string }[] = [];
    const invitedMembershipIds = new Set<string>();
    const cognomsComplets = [primerCognom, segonCognom].filter(Boolean).join(" ");
    const nomComplet = `${nom} ${cognomsComplets}`.trim();

    await prisma.$transaction(async (tx) => {
      let compte = await tx.compteUsuari.findUnique({
        where: { email },
      });

      if (!compte) {
        if (!passwordRaw) {
          throw new Error("La contrasenya és obligatòria per crear un compte nou.");
        }
        compte = await tx.compteUsuari.create({
          data: {
            email,
            password: await bcrypt.hash(passwordRaw, 10),
          },
        });
      } else if (passwordRaw && !compte.password) {
        compte = await tx.compteUsuari.update({
          where: { id: compte.id },
          data: { password: await bcrypt.hash(passwordRaw, 10) },
        });
      } else if (passwordRaw) {
        throw new Error(
          "Aquest correu ja té un compte global. Deixa la contrasenya buida per afegir-lo a aquest centre."
        );
      }

      const membershipKey = {
        centreId_compteId_tipus: {
          centreId,
          compteId: compte.id,
          tipus,
        },
      };
      if (await tx.usuari.findUnique({ where: membershipKey })) {
        throw new Error("Aquest usuari ja té aquest perfil al centre.");
      }

      if (tipus === "DOCENT" || tipus === "ALUMNE") {
        const existingMembership = await tx.usuari.findFirst({
          where: {
            compteId: compte.id,
            tipus,
            centreId: { not: centreId },
          },
          select: { id: true },
        });
        if (existingMembership) {
          throw new Error("Els docents i alumnes només poden pertànyer a un centre.");
        }
      }

      const nouUsuari = await tx.usuari.create({
        data: {
          compteId: compte.id,
          nom: nomComplet,
          actiu: true,
          tipus,
          nivellDocent:
            tipus === "DOCENT"
              ? (String(formData.get("nivellDocent") || "DOCENT") as NivellDocent)
              : null,
          centreId,
        },
      });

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

      if (tipus === "ALUMNE") {
        const codiAlumne = String(formData.get("codiAlumne") || "").trim() || null;
        const grupId = String(formData.get("grupId") || "").trim() || null;
        const desdoblament = String(formData.get("desdoblament") || "").trim() || null;
        const idCarpeta = String(formData.get("idCarpeta") || "").trim() || null;
        const eva = String(formData.get("eva") || "").trim() || null;
        const nomLlista = `${cognomsComplets}, ${nom}`;
        const grup = grupId
          ? await tx.grup.findFirst({
              where: { id: grupId, centreId },
              select: { desdoblaments: true },
            })
          : null;
        if (grupId && !grup) {
          throw new Error("El grup seleccionat no pertany al centre.");
        }
        if (desdoblament && !grup?.desdoblaments.includes(desdoblament)) {
          throw new Error("Selecciona un desdoblament configurat per al grup de l'alumne.");
        }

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

        for (const family of familyInputs) {
          await addFamilyAccessToStudent(
            tx,
            centreId,
            alumne.id,
            family,
            activationLinks,
            invitedMembershipIds,
          );
        }
      }

    });

    return { success: true, activationLinks };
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
    const passwordRaw = String(formData.get("password") || "");
    const sace = String(formData.get("sace") || "").trim();

    const usuariActual = await prisma.usuari.findFirst({
      where: { id, centreId },
      include: {
        compte: true,
        fitxaDocent: true,
        fitxaAlumne: true,
      },
    });

    if (!usuariActual) {
      return { success: false, error: "Usuari no trobat al centre." };
    }

    const familyInputs =
      usuariActual.tipus === "ALUMNE" ? parseFamilyAccessInputs(formData) : [];
    const activationLinks: { email: string; url: string }[] = [];
    const invitedMembershipIds = new Set<string>();
    await prisma.$transaction(async (tx) => {
      await tx.usuari.update({
        where: { id },
        data: {
          nom: nomComplet,
          actiu,
          ...(usuariActual.tipus === "DOCENT"
            ? {
                nivellDocent: String(
                  formData.get("nivellDocent") || "DOCENT"
                ) as NivellDocent,
              }
            : {}),
        },
      });

      await tx.compteUsuari.update({
        where: { id: usuariActual.compteId },
        data: {
          email,
          ...(passwordRaw ? { password: await bcrypt.hash(passwordRaw, 10) } : {}),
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
        const grupId = String(formData.get("grupId") || "").trim() || null;
        const desdoblament = String(formData.get("desdoblament") || "").trim() || null;
        const grup = grupId
          ? await tx.grup.findFirst({
              where: { id: grupId, centreId },
              select: { desdoblaments: true },
            })
          : null;
        if (grupId && !grup) {
          throw new Error("El grup seleccionat no pertany al centre.");
        }
        const assignacioLegacySenseCanvis =
          usuariActual.fitxaAlumne.grupId === grupId &&
          usuariActual.fitxaAlumne.desdoblament === desdoblament;
        if (desdoblament && !grup?.desdoblaments.includes(desdoblament) && !assignacioLegacySenseCanvis) {
          throw new Error("Selecciona un desdoblament configurat per al grup de l'alumne.");
        }
        const alumne = await tx.alumne.update({
          where: { id: usuariActual.fitxaAlumne.id },
          data: {
            codiAlumne: String(formData.get("codiAlumne") || "").trim() || null,
            grupId,
            desdoblament,
            idCarpeta: String(formData.get("idCarpeta") || "").trim() || null,
            eva: String(formData.get("eva") || "").trim() || null,
          },
        });

        for (const family of familyInputs) {
          await addFamilyAccessToStudent(
            tx,
            centreId,
            alumne.id,
            family,
            activationLinks,
            invitedMembershipIds,
          );
        }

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
        const fillsIds = [...new Set(formData.getAll("fillsIds").map(String).filter(Boolean))];
        if (fillsIds.length > 0) {
          const fillsValids = await tx.alumne.count({
            where: { id: { in: fillsIds }, centreId },
          });
          if (fillsValids !== fillsIds.length) {
            throw new Error("No s'han pogut validar tots els alumnes seleccionats.");
          }
        }
        await tx.usuari.update({
          where: { id },
          data: {
            fills: { set: fillsIds.map((fid) => ({ id: fid })) },
          },
        });
      }
    });

    revalidatePath("/administracio");
    return { success: true, activationLinks };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error actualitzant l'usuari";
    return { success: false, error: msg };
  }
}

export async function desarMateriaAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();
    const id = String(formData.get("materiaId") || "").trim();
    const esMatriculable = formData.get("esMatriculable") === "true";
    const perDesdoblaments = formData.get("perDesdoblaments") === "true";
    const abastMatricula = String(formData.get("abastMatricula") || "nivell");
    const grupIdsMatricula = [...new Set(formData.getAll("grupIdsMatricula").map(String).filter(Boolean))];
    const competencies = getCompetenciesTransversals(formData);
    const valorsAvaluables = String(formData.get("materiesAvaluables") || "")
      .split(";")
      .map((value) => value.trim())
      .filter(Boolean);
    if (!id) return { success: false, error: "No s'ha indicat la matèria." };
    if (!competencies) {
      return { success: false, error: "La selecció de competències transversals no és vàlida." };
    }
    if (!["nivell", "grups"].includes(abastMatricula)) {
      return { success: false, error: "L'abast de matrícula no és vàlid." };
    }
    if (grupIdsMatricula.length > 1_000) {
      return { success: false, error: "La selecció de grups supera el límit permès." };
    }
    const materiesAvaluables = unirAvaluables([
      ...valorsAvaluables,
      ...competencies,
    ]).join("; ");
    if (materiesAvaluables.length > 4_000) {
      return { success: false, error: "La llista de matèries avaluables és massa llarga." };
    }

    const materia = await prisma.materia.findFirst({
      where: { id, centreId },
      select: { id: true, nivell: true },
    });
    if (!materia) return { success: false, error: "No s'ha trobat la matèria." };

    let grupIds: string[] = [];
    if (esMatriculable && abastMatricula === "grups") {
      if (!materia.nivell || !grupIdsMatricula.length) {
        return { success: false, error: "Selecciona almenys un grup del nivell de la matèria." };
      }
      const grupsSeleccionats = await prisma.grup.findMany({
        where: {
          id: { in: grupIdsMatricula },
          centreId,
          OR: [
            { nivell: materia.nivell },
            { nivell: null, nom: materia.nivell },
            { nivell: null, nom: { startsWith: `${materia.nivell} ` } },
          ],
        },
        select: { id: true },
      });
      if (grupsSeleccionats.length !== grupIdsMatricula.length) {
        return { success: false, error: "Un o més grups no pertanyen al nivell d'aquesta matèria." };
      }
      grupIds = grupsSeleccionats.map((grup) => grup.id);
    } else if (!esMatriculable && materia.nivell) {
      const grupsDelNivell = await prisma.grup.findMany({
        where: {
          centreId,
          OR: [
            { nivell: materia.nivell },
            { nivell: null, nom: materia.nivell },
            { nivell: null, nom: { startsWith: `${materia.nivell} ` } },
          ],
        },
        select: { id: true },
      });
      grupIds = grupsDelNivell.map((grup) => grup.id);
    }
    await prisma.materia.update({
      where: { id },
      data: {
        materiesAvaluables: materiesAvaluables || null,
        esMatriculable,
        perDesdoblaments,
        grups: {
          set: grupIds.map((grupId) => ({ id: grupId })),
        },
        ...(!esMatriculable ? { alumnes: { set: [] } } : {}),
      },
    });

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desant la matèria.";
    return { success: false, error: message };
  }
}

export async function afegirMateriesMultiplesAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();
    const nivells = [...new Set(formData.getAll("nivells").map(String).map((value) => value.trim()).filter(Boolean))];
    const ambit = String(formData.get("ambit") || "").trim();
    const esMatriculable = formData.get("esMatriculable") === "true";
    const perDesdoblaments = formData.get("perDesdoblaments") === "true";
    const abastMatricula = String(formData.get("abastMatricula") || "nivell");
    const grupIdsMatricula = [...new Set(formData.getAll("grupIdsMatricula").map(String).filter(Boolean))];
    const competencies = getCompetenciesTransversals(formData);
    const interdisciplinari = formData.get("interdisciplinari") === "true";
    const isCataleg = formData.get("isCataleg") === "true";
    const items = [...new Set(formData.getAll("materies").map(String).map((value) => value.trim()).filter(Boolean))];
    const rawPerNivell = String(formData.get("materiesPerNivell") || "");
    let materiesPerNivell: {
      nivell: string;
      nom: string;
      materiaCurricularId?: string;
    }[] = [];
    if (rawPerNivell) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawPerNivell);
      } catch {
        return { success: false, error: "La selecció del catàleg no és vàlida." };
      }
      if (!Array.isArray(parsed)) {
        return { success: false, error: "La selecció del catàleg no és vàlida." };
      }
      const parsedItems = parsed.flatMap((item: unknown) => {
        if (
          typeof item === "object" &&
          item !== null &&
          "nivell" in item &&
          "nom" in item &&
          typeof item.nivell === "string" &&
          typeof item.nom === "string"
        ) {
          const materiaCurricularId =
            "materiaCurricularId" in item &&
            typeof item.materiaCurricularId === "string"
              ? item.materiaCurricularId.trim()
              : undefined;
          return [{ nivell: item.nivell.trim(), nom: item.nom.trim(), materiaCurricularId }];
        }
        return [];
      });
      if (parsedItems.length !== parsed.length) {
        return { success: false, error: "Una o més matèries seleccionades no són vàlides." };
      }
      materiesPerNivell = parsedItems.filter((item) => item.nivell && item.nom);
    } else {
      materiesPerNivell = nivells.flatMap((nivell) =>
        items.map((nom) => ({ nivell, nom })),
      );
    }

    if (isCataleg) {
      if (
        materiesPerNivell.some(
          (item) => !item.materiaCurricularId || item.materiaCurricularId.length > 100,
        )
      ) {
        return { success: false, error: "La selecció del catàleg no inclou identificadors vàlids." };
      }
      const centre = await prisma.centre.findUnique({
        where: { id: centreId },
        select: { marcCurricularId: true },
      });
      if (!centre) {
        return { success: false, error: "No s'ha trobat el centre." };
      }
      const curriculumIds = [...new Set(materiesPerNivell.map((item) => item.materiaCurricularId!))];
      const curriculumMaterials = await prisma.materiaCurricular.findMany({
        where: {
          id: { in: curriculumIds },
          marcCurricularId: centre.marcCurricularId,
        },
        select: { id: true, nom: true, nivells: true },
      });
      if (curriculumMaterials.length !== curriculumIds.length) {
        return { success: false, error: "El catàleg seleccionat no correspon al marc curricular del centre." };
      }
      const materialsById = new Map(curriculumMaterials.map((item) => [item.id, item]));
      const normalizedMaterials: {
        nivell: string;
        nom: string;
        materiaCurricularId: string;
      }[] = [];
      for (const item of materiesPerNivell) {
        const material = materialsById.get(item.materiaCurricularId!);
        if (!material || !material.nivells.includes(item.nivell)) {
          return { success: false, error: "Una matèria no correspon al curs seleccionat." };
        }
        normalizedMaterials.push({
          nivell: item.nivell,
          nom: material.nom,
          materiaCurricularId: material.id,
        });
      }
      materiesPerNivell = normalizedMaterials;
    }

    materiesPerNivell = [
      ...new Map(materiesPerNivell.map((item) => [
        item.materiaCurricularId
          ? `${item.materiaCurricularId}\u0000${item.nivell}`
          : `${item.nivell}\u0000${item.nom}`,
        item,
      ])).values(),
    ];

    if (!competencies) {
      return { success: false, error: "La selecció de competències transversals no és vàlida." };
    }
    if (!["nivell", "grups"].includes(abastMatricula)) {
      return { success: false, error: "L'abast de matrícula no és vàlid." };
    }
    if (!nivells.length || !materiesPerNivell.length) {
      return { success: false, error: "Dades de la petició incompletes." };
    }
    if (nivells.some((nivell) => nivell.length > 80) || ambit.length > 80) {
      return { success: false, error: "El curs o l'àmbit és massa llarg." };
    }
    if (materiesPerNivell.some((item) => item.nivell.length > 80 || item.nom.length > 120)) {
      return { success: false, error: "El curs o el nom d'una matèria supera la longitud permesa." };
    }
    if (
      nivells.length > 30 ||
      materiesPerNivell.length > 1_000 ||
      materiesPerNivell.some((item) => !nivells.includes(item.nivell))
    ) {
      return { success: false, error: "La selecció supera el límit permès." };
    }

    let grupsMatricula: { id: string; nivell: string | null }[] = [];
    if (esMatriculable && abastMatricula === "grups") {
      if (!grupIdsMatricula.length || grupIdsMatricula.length > 1_000) {
        return { success: false, error: "Selecciona els grups on es podrà matricular la matèria." };
      }
      const grupsConsultats = await prisma.grup.findMany({
        where: { id: { in: grupIdsMatricula }, centreId },
        select: { id: true, nom: true, nivell: true },
      });
      if (grupsConsultats.length !== grupIdsMatricula.length) {
        return { success: false, error: "Un o més grups seleccionats no pertanyen al centre." };
      }
      grupsMatricula = grupsConsultats.map((grup) => ({
        id: grup.id,
        nivell: inferirNivellGrup(grup.nom, grup.nivell),
      }));
      const nivellsAmbMateries = [...new Set(materiesPerNivell.map((item) => item.nivell))];
      const nivellsSenseGrups = nivellsAmbMateries.filter(
        (nivell) => !grupsMatricula.some((grup) => grup.nivell === nivell),
      );
      if (nivellsSenseGrups.length) {
        return {
          success: false,
          error: `Selecciona com a mínim un grup per a cada nivell: ${nivellsSenseGrups.join(", ")}.`,
        };
      }
    }

    let nousRegistres = 0;
    await prisma.$transaction(async (tx) => {
      for (const nivell of nivells) {
        const grups = !esMatriculable
          ? await tx.grup.findMany({
              where: {
                centreId,
                OR: [
                  { nivell },
                  { nivell: null, nom: nivell },
                  { nivell: null, nom: { startsWith: `${nivell} ` } },
                ],
              },
              select: { id: true },
            })
          : abastMatricula === "grups"
            ? grupsMatricula.filter((grup) => grup.nivell === nivell).map(({ id }) => ({ id }))
            : [];

        for (const { nom, materiaCurricularId } of materiesPerNivell.filter((item) => item.nivell === nivell)) {
          const nivellUpper = nivell.toUpperCase();
          const avaluablesBase = isCataleg &&
            (nivellUpper.includes("ESO") || nivellUpper.includes("BATX") || nivellUpper.includes("BAT"))
            ? [nom]
            : [];
          const existing = await tx.materia.findFirst({
            where: { centreId, nivell, ambit: ambit || null, nom },
            select: { id: true, materiesAvaluables: true },
          });
          const avaluablesPreexistents = existing?.materiesAvaluables?.split(";") || [];
          const avaluables = unirAvaluables([
            ...avaluablesPreexistents,
            ...avaluablesBase,
            ...competencies,
          ]);
          const fields = {
            nivell,
            ambit: ambit || null,
            nom,
            interdisciplinari,
            esMatriculable,
            perDesdoblaments,
            ...(materiaCurricularId ? { materiaCurricularId } : {}),
            ...(isCataleg || competencies.length
              ? { materiesAvaluables: avaluables.length ? avaluables.join("; ") : null }
              : {}),
          };
          if (existing) {
            await tx.materia.update({
              where: { id: existing.id },
              data: {
                ...fields,
                grups: { set: grups.map((grup) => ({ id: grup.id })) },
                ...(!esMatriculable ? { alumnes: { set: [] } } : {}),
              },
            });
          } else {
            await tx.materia.create({
              data: {
                codi: `LEG-${randomUUID()}`,
                centreId,
                ...fields,
                grups: { connect: grups.map((grup) => ({ id: grup.id })) },
              },
            });
            nousRegistres += 1;
          }
        }
      }
    }, { timeout: 60_000 });

    return {
      success: true,
      message: `Processat correctament. S'han afegit ${nousRegistres} registres als cursos seleccionats.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error afegint els subblocs.";
    return { success: false, error: message };
  }
}

export async function eliminarMateriaAction(id: string) {
  try {
    const { centreId } = await validarAdmin();
    const deleted = await prisma.materia.deleteMany({ where: { id, centreId } });
    return deleted.count
      ? { success: true }
      : { success: false, error: "No s'ha trobat la matèria." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error eliminant la matèria.";
    return { success: false, error: message };
  }
}

export async function desarGrupsCentreAction(configuracions: GrupNivellConfig[]) {
  try {
    const { centreId } = await validarAdmin();
    const nivellsValids = new Set<string>(NIVELLS_EDUCATIUS);
    if (
      !Array.isArray(configuracions) ||
      configuracions.length !== NIVELLS_EDUCATIUS.length ||
      new Set(configuracions.map((config) => config?.nivell)).size !== NIVELLS_EDUCATIUS.length ||
      configuracions.some((config) => !nivellsValids.has(config?.nivell))
    ) {
      return { success: false, error: "La configuració dels nivells no és vàlida." };
    }

    const configs = configuracions.map((config) => {
      if (
        typeof config.actiu !== "boolean" ||
        !Number.isInteger(config.nombreLinies) ||
        config.nombreLinies < 1 ||
        config.nombreLinies > MAX_GRUPS_PER_NIVELL ||
        !Number.isInteger(config.nombreDesdoblaments) ||
        config.nombreDesdoblaments < 0 ||
        config.nombreDesdoblaments > MAX_DESDOBLAMENTS_PER_GRUP ||
        !["automatic", "personalitzat"].includes(config.tipusNoms) ||
        !Array.isArray(config.nomsPersonalitzats) ||
        config.nomsPersonalitzats.some((nom) => typeof nom !== "string") ||
        !Array.isArray(config.subconjunts) ||
        config.subconjunts.some(
          (subconjunt) =>
            !Array.isArray(subconjunt) ||
            subconjunt.some((etiqueta) => typeof etiqueta !== "string"),
        )
      ) {
        throw new Error(`La configuració del nivell ${config.nivell} no és vàlida.`);
      }

      const nombreDesdoblaments = config.actiu ? config.nombreDesdoblaments : 0;
      const etiquetes = etiquetesDesdoblaments(config.nombreLinies, nombreDesdoblaments);
      const subconjunts = config.actiu ? config.subconjunts : [];
      if (subconjunts.length > nombreDesdoblaments) {
        throw new Error(`Hi ha més subconjunts que desdoblaments a ${config.nivell}.`);
      }
      if (
        subconjunts.some(
          (subconjunt) =>
            subconjunt.length === 0 ||
            new Set(subconjunt).size !== subconjunt.length ||
            subconjunt.some((etiqueta) => !etiquetes.includes(etiqueta)),
        )
      ) {
        throw new Error(`Revisa els desdoblaments seleccionats als subconjunts de ${config.nivell}.`);
      }

      const noms = !config.actiu
        ? []
        : config.tipusNoms === "automatic"
          ? Array.from(
              { length: config.nombreLinies },
              (_, index) => `${config.nivell} ${String.fromCharCode(65 + index)}`,
            )
          : config.nomsPersonalitzats
              .slice(0, config.nombreLinies)
              .map((nom) => String(nom).trim());
      if (config.actiu && noms.length !== config.nombreLinies) {
        throw new Error(`Indica el nom de totes les línies de ${config.nivell}.`);
      }
      if (noms.some((nom) => !nom || nom.length > 80)) {
        throw new Error(`Els noms dels grups de ${config.nivell} han de tenir entre 1 i 80 caràcters.`);
      }
      if (new Set(noms.map((nom) => nom.toLocaleLowerCase("ca"))).size !== noms.length) {
        throw new Error(`Hi ha noms de grup repetits a ${config.nivell}.`);
      }
      return {
        nivell: config.nivell,
        noms,
        desdoblaments: etiquetes,
        subconjunts: subconjunts.map((subconjunt) => subconjunt.join(",")),
      };
    });

    const totsElsNoms = configs.flatMap(({ noms }) => noms);
    if (new Set(totsElsNoms.map((nom) => nom.toLocaleLowerCase("ca"))).size !== totsElsNoms.length) {
      return { success: false, error: "Els noms dels grups han de ser únics entre tots els nivells." };
    }

    let grupsCreats = 0;
    let grupsEliminats = 0;
    await prisma.$transaction(async (tx) => {
      const nivells = configs.map(({ nivell }) => nivell);
      const grupsExistents = await tx.grup.findMany({
        where: {
          centreId,
          OR: [
            { nivell: { in: nivells } },
            ...nivells.map((nivell) => ({
              nivell: null,
              OR: [
                { nom: nivell },
                { nom: { startsWith: `${nivell} ` } },
              ],
            })),
          ],
        },
        select: {
          id: true,
          nom: true,
          nivell: true,
          desdoblaments: true,
          tutorId: true,
          _count: { select: { alumnes: true, materies: true } },
        },
      });
      const desitjatsPerNivell = new Map(configs.map(({ nivell, noms }) => [nivell, new Set(noms)]));
      const configuracioPerNivell = new Map(configs.map((config) => [config.nivell, config]));
      const sobrants = grupsExistents.filter(
        (grup) => {
          const nivell = inferirNivellGrup(grup.nom, grup.nivell);
          return !nivell || !desitjatsPerNivell.get(nivell)?.has(grup.nom);
        },
      );
      const bloquejats = sobrants.filter(
        (grup) => grup._count.alumnes > 0 || grup._count.materies > 0 || grup.tutorId,
      );
      if (bloquejats.length) {
        throw new Error(
          `No es poden eliminar aquests grups perquè tenen alumnes, matèries assignades o tutor/a: ${bloquejats.map((grup) => grup.nom).join(", ")}.`,
        );
      }

      const grupsPerValidar = grupsExistents.filter(
        (grup) => !sobrants.some((sobrant) => sobrant.id === grup.id) && grup.desdoblaments.length,
      );
      if (grupsPerValidar.length) {
        const alumnesAmbDesdoblament = await tx.alumne.findMany({
          where: {
            centreId,
            grupId: { in: grupsPerValidar.map(({ id }) => id) },
            desdoblament: { not: null },
          },
          select: { grupId: true, desdoblament: true },
        });
        const grupPerId = new Map(grupsPerValidar.map((grup) => [grup.id, grup]));
        const assignacionsEliminades = alumnesAmbDesdoblament.filter((alumne) => {
          const grup = alumne.grupId ? grupPerId.get(alumne.grupId) : undefined;
          const nivell = grup && inferirNivellGrup(grup.nom, grup.nivell);
          const nouDesdoblament = nivell ? configuracioPerNivell.get(nivell)?.desdoblaments : undefined;
          return Boolean(alumne.desdoblament && !nouDesdoblament?.includes(alumne.desdoblament));
        });
        if (assignacionsEliminades.length) {
          throw new Error(
            "No es poden eliminar desdoblaments assignats a alumnes. Reassigna primer aquests alumnes.",
          );
        }
      }

      if (sobrants.length) {
        await tx.grup.deleteMany({ where: { id: { in: sobrants.map(({ id }) => id) }, centreId } });
        grupsEliminats = sobrants.length;
      }

      const grupsLegacy = grupsExistents.filter((grup) => {
        const nivell = inferirNivellGrup(grup.nom, grup.nivell);
        return (
          !grup.nivell &&
          nivell &&
          desitjatsPerNivell.get(nivell)?.has(grup.nom)
        );
      });
      for (const grup of grupsLegacy) {
        await tx.grup.update({
          where: { id: grup.id },
          data: { nivell: inferirNivellGrup(grup.nom, grup.nivell) },
        });
      }

      for (const grup of grupsExistents) {
        if (sobrants.some((sobrant) => sobrant.id === grup.id)) continue;
        const nivell = inferirNivellGrup(grup.nom, grup.nivell);
        const config = nivell ? configuracioPerNivell.get(nivell) : undefined;
        if (!config) continue;
        await tx.grup.update({
          where: { id: grup.id },
          data: {
            desdoblaments: config.desdoblaments,
            subconjunts: config.subconjunts,
          },
        });
      }

      const nomsDesitjats = configs.flatMap(({ nivell, noms }) => noms.map((nom) => ({ nivell, nom })));
      const conflictes = await tx.grup.findMany({
        where: { centreId, nom: { in: nomsDesitjats.map(({ nom }) => nom) } },
        select: { nom: true, nivell: true },
      });
      const conflicte = conflictes.find(({ nom, nivell }) =>
        nomsDesitjats.some((desitjat) => desitjat.nom === nom && desitjat.nivell !== nivell),
      );
      if (conflicte) {
        throw new Error(`Ja existeix un grup anomenat «${conflicte.nom}» en un altre nivell.`);
      }

      for (const { nivell, noms } of configs) {
        const existents = new Set(
          grupsExistents
            .filter((grup) =>
              inferirNivellGrup(grup.nom, grup.nivell) === nivell &&
              !sobrants.some((sobrant) => sobrant.id === grup.id)
            )
            .map(({ nom }) => nom),
        );
        const nous = noms.filter((nom) => !existents.has(nom));
        if (nous.length) {
          await tx.grup.createMany({
            data: nous.map((nom) => ({
              centreId,
              nivell,
              nom,
              desdoblaments: configs.find((config) => config.nivell === nivell)?.desdoblaments || [],
              subconjunts: configs.find((config) => config.nivell === nivell)?.subconjunts || [],
            })),
          });
          grupsCreats += nous.length;
        }
      }
    });

    revalidatePath("/administracio");
    revalidatePath("/inici");
    return {
      success: true,
      message: `S'han creat ${grupsCreats} grups i eliminat ${grupsEliminats} grups buits.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error desant els grups del centre.";
    return { success: false, error: message };
  }
}

export async function desarConfigCentreAction(formData: FormData) {
  try {
    const { centreId } = await validarAdmin();
    const nom = String(formData.get("nomCentre") || "").trim();
    const cursActiu = String(formData.get("cursActiu") || "").trim();
    const marcCurricularId = String(formData.get("marcCurricularId") || "").trim();
    const normativaCurricularPersonalitzada = String(
      formData.get("normativaCurricularPersonalitzada") || "",
    ).trim();
    const branding = readBranding(formData);
    if (!branding) {
      return { success: false, error: "Revisa el logotip i els colors introduïts." };
    }
    const marcCurricular = await prisma.marcCurricular.findUnique({
      where: { id: marcCurricularId },
      select: { id: true },
    });
    if (!marcCurricular) {
      return { success: false, error: "El marc curricular seleccionat no és vàlid." };
    }
    if (
      marcCurricularId === "ALTRE" &&
      (!normativaCurricularPersonalitzada || normativaCurricularPersonalitzada.length > 500)
    ) {
      return { success: false, error: "Indica una normativa personalitzada de fins a 500 caràcters." };
    }
    const agendaProvider = String(formData.get("agendaProvider") || "APP");
    const agendaCalendarId = String(formData.get("agendaCalendarId") || "").trim();
    const agendaCalendarAccount = String(formData.get("agendaCalendarAccount") || "").trim();
    if (!["APP", "GOOGLE", "MICROSOFT"].includes(agendaProvider)) {
      return { success: false, error: "El proveïdor del calendari no és vàlid." };
    }
    if (agendaCalendarId.length > 255 || agendaCalendarAccount.length > 254) {
      return { success: false, error: "Les dades del calendari són massa llargues." };
    }

    const currentCentre = await prisma.centre.findUnique({
      where: { id: centreId },
      select: {
        agendaProvider: true,
        connexioCalendari: { select: { compteEmail: true } },
      },
    });
    if (!currentCentre) {
      return { success: false, error: "No s'ha trobat el centre." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.centre.update({
        where: { id: centreId },
        data: {
          ...(nom ? { nom } : {}),
          ...(cursActiu ? { cursActiu } : {}),
          marcCurricularId,
          normativaCurricularPersonalitzada:
            marcCurricularId === "ALTRE" ? normativaCurricularPersonalitzada : null,
          ...branding,
          agendaProvider,
          agendaCalendarId: agendaProvider === "APP" ? null : agendaCalendarId || null,
          agendaCalendarAccount: agendaProvider === "APP" ? null : agendaCalendarAccount || null,
        },
      });

      const emailCanviat =
        Boolean(agendaCalendarAccount) &&
        agendaCalendarAccount.toLowerCase() !==
          currentCentre.connexioCalendari?.compteEmail?.toLowerCase();
      if (
        agendaProvider === "APP" ||
        agendaProvider !== currentCentre.agendaProvider ||
        emailCanviat
      ) {
        await tx.connexioCalendari.deleteMany({ where: { centreId } });
      } else if (currentCentre.connexioCalendari) {
        await tx.connexioCalendari.update({
          where: { centreId },
          data: { calendarId: agendaCalendarId || "primary" },
        });
      }
    });

    revalidatePath("/administracio");
    revalidatePath("/inici");
    revalidatePath("/agenda-horaris");
    revalidatePath("/", "layout");
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error desant configuració";
    return { success: false, error: msg };
  }
}

export async function desconnectarCalendariCentreAction(): Promise<void> {
  const { centreId } = await validarAdmin();
  await prisma.connexioCalendari.deleteMany({ where: { centreId } });
  revalidatePath("/administracio");
  revalidatePath("/agenda-horaris");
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

  const tipus = session.user.tipus;
  const nivellDocent = session.user.nivellDocent;
  const esAdmin =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivellDocent === "ADMINISTRADOR");
  if (!esAdmin) {
    return { error: "No tens permisos per modificar els mòduls del centre." };
  }

  try {
    await prisma.centre.update({
      where: { id: session.user.centreId },
      data: {
        hasGestio: data.hasGestio,
        hasDrive: data.hasDrive,
        hasHoraris: data.hasHoraris,
        opcionsGestio: { ...data.opcionsGestio },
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