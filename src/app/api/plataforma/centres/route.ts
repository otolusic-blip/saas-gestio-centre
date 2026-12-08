import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma, TipusUsuari, NivellDocent } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function obtenirComptePersonal() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const personalId = String(user?.personalStaffId || "");
  if (!user || user.contextType !== "PLATAFORMA" || !compteId || !personalId) return null;

  const personal = await prisma.personalAplicacio.findFirst({
    where: { id: personalId, compteId, actiu: true },
    select: { id: true },
  });
  return personal ? compteId : null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Origen de la petició no vàlid." }, { status: 403 });
  }

  const comptePersonal = await obtenirComptePersonal();
  if (!comptePersonal) {
    return NextResponse.json({ error: "No tens permisos per donar d'alta centres." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Dades no vàlides." }, { status: 400 });
  }

  const payload = body as {
    nom?: unknown;
    codi?: unknown;
    cursActiu?: unknown;
    adminEmail?: unknown;
    adminNom?: unknown;
    adminPrimerCognom?: unknown;
    adminSegonCognom?: unknown;
  };
  const nom = String(payload.nom || "").trim();
  const codi = String(payload.codi || "").trim().toUpperCase();
  const cursActiu = String(payload.cursActiu || "").trim() || "2026-2027";
  const adminEmail = String(payload.adminEmail || "").trim().toLowerCase();
  const adminNom = String(payload.adminNom || "").trim();
  const adminPrimerCognom = String(payload.adminPrimerCognom || "").trim();
  const adminSegonCognom = String(payload.adminSegonCognom || "").trim();

  if (
    !nom ||
    nom.length > 160 ||
    !/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(codi) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) ||
    adminEmail.length > 254 ||
    !adminNom ||
    !adminPrimerCognom ||
    adminNom.length > 120 ||
    adminPrimerCognom.length > 120 ||
    adminSegonCognom.length > 120
  ) {
    return NextResponse.json({ error: "Revisa les dades del centre i de la persona administradora." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const compte = await tx.compteUsuari.findUnique({
        where: { email: adminEmail },
        include: { membresies: { select: { tipus: true } } },
      });
      if (compte?.membresies.some((membership) => membership.tipus === TipusUsuari.DOCENT)) {
        throw new Error("Aquest compte ja està vinculat com a docent a un altre centre.");
      }

      const centre = await tx.centre.create({
        data: { nom, codi, cursActiu },
      });

      const account =
        compte ||
        (await tx.compteUsuari.create({
          data: { email: adminEmail, password: null },
          include: { membresies: true },
        }));

      const membership = await tx.usuari.create({
        data: {
          compteId: account.id,
          centreId: centre.id,
          nom: `${adminNom} ${[adminPrimerCognom, adminSegonCognom].filter(Boolean).join(" ")}`.trim(),
          tipus: TipusUsuari.DOCENT,
          nivellDocent: NivellDocent.ADMINISTRADOR,
          actiu: false,
        },
      });
      await tx.docent.create({
        data: {
          usuariId: membership.id,
          centreId: centre.id,
          nom: adminNom,
          cognoms: [adminPrimerCognom, adminSegonCognom].filter(Boolean).join(" "),
          rolNom: "Administrador/a del centre",
        },
      });

      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const now = new Date();
      await tx.invitacioCompte.create({
        data: {
          compteId: account.id,
          membresiaId: membership.id,
          tokenHash,
          expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      const activationUrl = `${new URL(request.url).origin}/activar?token=${token}`;

      return { centre: centre.nom, adminEmail, activationUrl };
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Aquest compte ja està vinculat com a docent a un altre centre.") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Ja existeix un centre amb aquest codi." }, { status: 409 });
    }
    console.error("Error donant d'alta el centre des de la consola:", error);
    return NextResponse.json({ error: "No s'ha pogut crear el centre." }, { status: 500 });
  }
}
