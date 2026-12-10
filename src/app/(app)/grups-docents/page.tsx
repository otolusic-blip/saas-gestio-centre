import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import GrupsDocentsClient from "./GrupsDocentsClient";

export default async function GrupsDocentsPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  if (!user || user.contextType !== "PERSONAL" || !compteId) redirect("/inici");

  const groups = await prisma.grupDocents.findMany({
    where: { propietariId: compteId },
    orderBy: { createdAt: "desc" },
    include: {
      membres: { select: { compte: { select: { email: true } } } },
      invitacions: {
        where: { acceptadaAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "asc" },
        select: { id: true, email: true, expiresAt: true },
      },
    },
  });

  return (
    <GrupsDocentsClient
      groups={groups.map((group) => ({
        ...group,
        invitacions: group.invitacions.map((invite) => ({
          ...invite,
          expiresAt: invite.expiresAt.toISOString(),
        })),
      }))}
    />
  );
}
