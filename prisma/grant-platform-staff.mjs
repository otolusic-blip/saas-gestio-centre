import { PrismaClient } from "@prisma/client";

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Usage: npm run platform:grant -- user@example.com");
}

const prisma = new PrismaClient();
try {
  const account = await prisma.compteUsuari.findUnique({
    where: { email },
    select: { id: true, password: true },
  });
  if (!account?.password) {
    throw new Error("The account must exist and have an activated password first.");
  }

  await prisma.personalAplicacio.upsert({
    where: { compteId: account.id },
    update: { actiu: true },
    create: { compteId: account.id },
  });
  console.log(`Platform staff access enabled for ${email}.`);
} finally {
  await prisma.$disconnect();
}
