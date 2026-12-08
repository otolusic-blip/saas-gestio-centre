import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AgendaClient from "../agenda/AgendaClient";
import type { AgendaEventItem } from "../agenda/AgendaClient";

export default async function AgendaPersonalPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !espaiId) redirect("/inici");

  const eventsDb = await prisma.esdevenimentPersonal.findMany({
    where: { espaiId },
    orderBy: { inici: "asc" },
    take: 500,
  });
  const events: AgendaEventItem[] = eventsDb.map((event) => ({
    id: event.id,
    titol: event.titol,
    descripcio: event.descripcio,
    inici: event.inici.toISOString(),
    final: event.final?.toISOString() || null,
    tipus: event.tipus,
    totElDia: event.totElDia,
  }));

  return <AgendaClient mode="PERSONAL" events={events} />;
}
