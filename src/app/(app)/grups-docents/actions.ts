"use server";

import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { MAX_TEACHERS_PER_GROUP } from "@/lib/group-pricing";

type GroupSessionUser = Record<string, unknown>;

async function obtenirUsuariActual(): Promise<GroupSessionUser> {
  const session = await auth();
  const user = session?.user as GroupSessionUser | undefined;
  if (!user) throw new Error("No autenticat.");
  return user;
}

async function obtenirEspaiPersonal() {
  const user = await obtenirUsuariActual();
  const compteId = String(user.id || "");
  const espaiId = String(user.personalWorkspaceId || "");
  if (user.contextType !== "PERSONAL" || !compteId || !espaiId) {
    throw new Error("Només es poden gestionar grups des de l'espai personal.");
  }
  const [compte, espai] = await Promise.all([
    prisma.compteUsuari.findUnique({
      where: { id: compteId },
      select: { id: true, email: true },
    }),
    prisma.espaiPersonal.findFirst({
      where: { id: espaiId, compteId },
      select: { id: true },
    }),
  ]);
  if (!compte || !espai) throw new Error("No s'ha trobat l'espai personal.");
  return compte;
}

async function obtenirGrupActual() {
  const user = await obtenirUsuariActual();
  const compteId = String(user.id || "");
  const grupMembreId = String(user.groupMembershipId || "");
  if (user.contextType !== "GROUP" || !compteId || !grupMembreId) {
    throw new Error("No tens accés a l'espai compartit.");
  }
  const membre = await prisma.membreGrupDocents.findFirst({
    where: { id: grupMembreId, compteId },
    select: { id: true, grupId: true },
  });
  if (!membre) throw new Error("Ja no formes part d'aquest grup.");
  return membre;
}

function llegirEmails(raw: FormDataEntryValue | null, emailPropi: string) {
  if (typeof raw !== "string") {
    return { emails: [], error: "Introdueix els correus dels docents convidats." };
  }
  const emails = [...new Set(
    raw
      .split(/[;,\n\r]+/)
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  )];
  if (!emails.length) {
    return { emails, error: "Convida com a mínim un altre docent per crear el grup." };
  }
  if (emails.length > MAX_TEACHERS_PER_GROUP - 1) {
    return { emails, error: "Un grup de docents pot tenir com a màxim 15 membres, comptant-te a tu." };
  }
  if (emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) {
    return { emails, error: "Un o més correus electrònics no són vàlids." };
  }
  if (emails.includes(emailPropi)) {
    return { emails, error: "No cal convidar el teu propi compte." };
  }
  return { emails, error: null };
}

function novaInvitacio(email: string) {
  const token = randomBytes(32).toString("hex");
  return {
    email,
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
}

export async function crearGrupDocentsAction(formData: FormData) {
  const compte = await obtenirEspaiPersonal();
  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) {
    return { error: "El nom del grup és obligatori i no pot superar els 100 caràcters." };
  }
  const { emails, error } = llegirEmails(formData.get("emails"), compte.email);
  if (error) return { error };
  const invitations = emails.map(novaInvitacio);

  const grup = await prisma.grupDocents.create({
    data: {
      nom,
      propietariId: compte.id,
      membres: {
        create: { compteId: compte.id, rol: "PROPIETARI" },
      },
      invitacions: {
        create: invitations.map(({ email, tokenHash, expiresAt }) => ({
          email,
          tokenHash,
          expiresAt,
        })),
      },
    },
    select: { id: true, nom: true },
  });

  revalidatePath("/grups-docents");
  revalidatePath("/inici");
  return {
    grup,
    invitacions: invitations.map(({ email, token }) => ({ email, token })),
  };
}

export async function convidarDocentsGrupAction(formData: FormData) {
  const compte = await obtenirEspaiPersonal();
  const grupId = String(formData.get("grupId") || "");
  const grup = await prisma.grupDocents.findFirst({
    where: { id: grupId, propietariId: compte.id },
    include: {
      membres: { select: { compte: { select: { email: true } } } },
      invitacions: {
        where: { acceptadaAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, email: true },
      },
    },
  });
  if (!grup) return { error: "No s'ha trobat el grup o no n'ets el propietari." };

  const { emails, error } = llegirEmails(formData.get("emails"), compte.email);
  if (error) return { error };

  const membres = new Set(grup.membres.map((membre) => membre.compte.email.toLowerCase()));
  const invitacions = new Map(grup.invitacions.map((invite) => [invite.email.toLowerCase(), invite.id]));
  const nousEmails = emails.filter((email) => !membres.has(email) && !invitacions.has(email));
  const membresPendents = new Set([...membres, ...invitacions.keys()]).size;
  if (membresPendents + nousEmails.length > MAX_TEACHERS_PER_GROUP) {
    return {
      error: "Els grups de docents arriben fins a 15 membres. Per a més docents, cal contractar l'opció de centre.",
    };
  }

  const renovarEmails = emails.filter((email) => invitacions.has(email));
  const creades = [...nousEmails, ...renovarEmails].map(novaInvitacio);
  if (!creades.length) {
    return { error: "Els correus introduïts ja formen part del grup." };
  }
  await prisma.$transaction(async (tx) => {
    for (const invite of creades) {
      const existingId = invitacions.get(invite.email);
      if (existingId) {
        await tx.invitacioGrupDocents.update({
          where: { id: existingId },
          data: {
            tokenHash: invite.tokenHash,
            expiresAt: invite.expiresAt,
            createdAt: new Date(),
          },
        });
      } else {
        await tx.invitacioGrupDocents.create({
          data: {
            grupId,
            email: invite.email,
            tokenHash: invite.tokenHash,
            expiresAt: invite.expiresAt,
          },
        });
      }
    }
  });

  revalidatePath("/grups-docents");
  return {
    invitacions: creades.map(({ email, token }) => ({ email, token })),
  };
}

export async function crearEsdevenimentGrupAction(formData: FormData) {
  const membre = await obtenirGrupActual();
  const titol = String(formData.get("titol") || "").trim();
  const descripcio = String(formData.get("descripcio") || "").trim();
  const inici = new Date(String(formData.get("inici") || ""));
  const finalRaw = String(formData.get("final") || "");
  const final = finalRaw ? new Date(finalRaw) : null;
  if (!titol || titol.length > 120 || descripcio.length > 2000 || Number.isNaN(inici.getTime())) {
    throw new Error("Revisa el títol, la descripció i la data d'inici.");
  }
  if (final && (Number.isNaN(final.getTime()) || final <= inici)) {
    throw new Error("La data final ha de ser posterior a la data d'inici.");
  }
  await prisma.esdevenimentGrupDocents.create({
    data: {
      grupId: membre.grupId,
      titol,
      descripcio: descripcio || null,
      inici,
      final,
      totElDia: formData.get("totElDia") === "on",
    },
  });
  revalidatePath("/agenda-grups");
}

export async function crearQuadernGrupAction(formData: FormData) {
  const membre = await obtenirGrupActual();
  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 120) throw new Error("El nom del quadern és obligatori.");
  await prisma.quadernGrupDocents.create({ data: { grupId: membre.grupId, nom } });
  revalidatePath("/avaluacions-grup");
}

export async function crearAlumneGrupAction(formData: FormData) {
  const membre = await obtenirGrupActual();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const cognoms = String(formData.get("cognoms") || "").trim();
  if (!nom || nom.length > 120 || cognoms.length > 120) {
    throw new Error("Revisa el nom i els cognoms de l'alumne.");
  }
  const quadern = await prisma.quadernGrupDocents.findFirst({
    where: { id: quadernId, grupId: membre.grupId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al grup.");
  await prisma.alumneGrupDocents.create({
    data: { quadernId, nom, cognoms: cognoms || null },
  });
  revalidatePath("/avaluacions-grup");
}

export async function crearAvaluacioGrupAction(formData: FormData) {
  const membre = await obtenirGrupActual();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const pes = Number(formData.get("pes") || 1);
  const puntuacioMaxima = Number(formData.get("puntuacioMaxima") || 10);
  const dataRaw = String(formData.get("data") || "");
  const data = dataRaw ? new Date(dataRaw) : null;
  if (
    !nom ||
    nom.length > 120 ||
    !Number.isFinite(pes) ||
    pes <= 0 ||
    !Number.isFinite(puntuacioMaxima) ||
    puntuacioMaxima <= 0 ||
    (data && Number.isNaN(data.getTime()))
  ) {
    throw new Error("Revisa el nom, el pes, la puntuació màxima i la data.");
  }
  const quadern = await prisma.quadernGrupDocents.findFirst({
    where: { id: quadernId, grupId: membre.grupId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al grup.");
  await prisma.avaluacioGrupDocents.create({
    data: {
      quadernId,
      nom,
      data,
      pes: new Prisma.Decimal(pes),
      puntuacioMaxima: new Prisma.Decimal(puntuacioMaxima),
    },
  });
  revalidatePath("/avaluacions-grup");
}

export async function desarNotaGrupAction(formData: FormData) {
  const membre = await obtenirGrupActual();
  const avaluacioId = String(formData.get("avaluacioId") || "");
  const alumneId = String(formData.get("alumneId") || "");
  const rawValor = formData.get("valor");
  const valor = typeof rawValor === "string" && rawValor.trim() ? Number(rawValor) : Number.NaN;
  const comentari = String(formData.get("comentari") || "").trim();
  if (!Number.isFinite(valor) || valor < 0 || comentari.length > 500) {
    throw new Error("La nota ha de ser vàlida i no pot ser negativa.");
  }

  const [avaluacio, alumne] = await Promise.all([
    prisma.avaluacioGrupDocents.findFirst({
      where: { id: avaluacioId, quadern: { grupId: membre.grupId } },
      select: { id: true, quadernId: true, puntuacioMaxima: true },
    }),
    prisma.alumneGrupDocents.findFirst({
      where: { id: alumneId, quadern: { grupId: membre.grupId } },
      select: { id: true, quadernId: true },
    }),
  ]);
  if (!avaluacio || !alumne || avaluacio.quadernId !== alumne.quadernId) {
    throw new Error("Aquesta avaluació o aquest alumne no pertanyen al teu grup.");
  }
  if (valor > avaluacio.puntuacioMaxima.toNumber()) {
    throw new Error("La nota no pot superar la puntuació màxima de l'avaluació.");
  }
  await prisma.notaGrupDocents.upsert({
    where: { avaluacioId_alumneId: { avaluacioId, alumneId } },
    update: { valor: new Prisma.Decimal(valor), comentari: comentari || null },
    create: {
      avaluacioId,
      alumneId,
      valor: new Prisma.Decimal(valor),
      comentari: comentari || null,
    },
  });
  revalidatePath("/avaluacions-grup");
}
