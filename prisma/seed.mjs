import { PrismaClient, NivellDocent, TipusUsuari } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const email = "admin@demo.cat";
const password = process.env.DEMO_ADMIN_PASSWORD;

if (!password) {
  throw new Error("Set DEMO_ADMIN_PASSWORD before running the Prisma seed.");
}

try {
  const centreByCode = await prisma.centre.findUnique({
    where: { codi: "INSTITUT-DEMO" },
  });
  const centreByName = await prisma.centre.findFirst({
    where: { nom: { equals: "Institut Demo", mode: "insensitive" } },
  });

  if (centreByCode && centreByName && centreByCode.id !== centreByName.id) {
    throw new Error("Institut Demo matches different centre records by code and name.");
  }

  const centre = centreByCode
    ? await prisma.centre.update({
        where: { id: centreByCode.id },
        data: { nom: "Institut Demo" },
      })
    : centreByName || await prisma.centre.create({
        data: { codi: "INSTITUT-DEMO", nom: "Institut Demo" },
      });

  const compte = await prisma.compteUsuari.upsert({
    where: { email },
    update: {},
    create: { email, password: await bcrypt.hash(password, 12) },
  });

  if (!compte.password) {
    await prisma.compteUsuari.update({
      where: { id: compte.id },
      data: { password: await bcrypt.hash(password, 12) },
    });
  }

  const usuari = await prisma.usuari.upsert({
    where: {
      centreId_compteId_tipus: {
        centreId: centre.id,
        compteId: compte.id,
        tipus: TipusUsuari.DOCENT,
      },
    },
    update: { nom: "Admin Demo", actiu: true, nivellDocent: NivellDocent.ADMINISTRADOR },
    create: {
      nom: "Admin Demo",
      actiu: true,
      tipus: TipusUsuari.DOCENT,
      nivellDocent: NivellDocent.ADMINISTRADOR,
      compteId: compte.id,
      centreId: centre.id,
    },
  });

  await prisma.docent.upsert({
    where: { usuariId: usuari.id },
    update: {
      nom: "Admin",
      cognoms: "Demo",
      rolNom: "Administrador/a",
    },
    create: {
      usuariId: usuari.id,
      centreId: centre.id,
      codiDocent: "ADMIN-DEMO",
      nom: "Admin",
      cognoms: "Demo",
      rolNom: "Administrador/a",
      steamVals: "Cap",
    },
  });
} finally {
  await prisma.$disconnect();
}
