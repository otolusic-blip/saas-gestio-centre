import { auth } from "@/auth";
import { getExternalCalendarEvents } from "@/lib/calendar-events";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AgendaClient from "../agenda/AgendaClient";
import type { AgendaEventItem } from "../agenda/AgendaClient";

export default async function AgendaPersonalPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !espaiId) redirect("/inici");

  const [eventsDb, personalCalendar] = await Promise.all([
    prisma.esdevenimentPersonal.findMany({
      where: { espaiId },
      orderBy: { inici: "asc" },
      take: 500,
    }),
    prisma.connexioCalendari.findUnique({
      where: { compteId: String(user.id) },
    }),
  ]);
  const personalExternal = await getExternalCalendarEvents(
    personalCalendar,
    "el teu calendari personal",
  );
  const eventsInterns: AgendaEventItem[] = eventsDb.map((event) => ({
    id: event.id,
    titol: event.titol,
    descripcio: event.descripcio,
    inici: event.inici.toISOString(),
    final: event.final?.toISOString() || null,
    tipus: event.tipus,
    totElDia: event.totElDia,
  }));
  const events = [...eventsInterns, ...personalExternal.events].sort(
    (a, b) => new Date(a.inici).getTime() - new Date(b.inici).getTime(),
  );

  return (
    <AgendaClient
      mode="PERSONAL"
      events={events}
      calendarErrors={
        personalExternal.error ? [personalExternal.error] : []
      }
    />
  );
}
