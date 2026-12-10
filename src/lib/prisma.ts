import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function hasCurrentCurriculumDelegates(client?: PrismaClient) {
  return (
    typeof client?.marcCurricular?.findMany === "function" &&
    typeof client?.materiaCurricular?.findMany === "function" &&
    typeof client?.grupPersonal?.findMany === "function" &&
    typeof client?.projecteSA?.findMany === "function"
  );
}

const cachedPrisma = globalForPrisma.prisma;
export const prisma =
  cachedPrisma && hasCurrentCurriculumDelegates(cachedPrisma)
    ? cachedPrisma
    : new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;