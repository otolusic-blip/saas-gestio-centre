import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AgendaClient from "../agenda/AgendaClient";
import type { AgendaEventItem, DocentAgendaOption } from "../agenda/AgendaClient";

export default async function AgendaHorarisPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const contextType = String(user?.contextType || "");
  const tipus = String(user?.tipus || "");
  const centreId = String(user?.centreId || "");
  const membershipId = String(user?.membershipId || "");

  if (
    !user ||
    contextType !== "CENTRE" ||
    !centreId ||
    !membershipId ||
    !["DOCENT", "ALUMNE", "SUPERADMIN"].includes(tipus)
  ) {
    redirect("/inici");
  }

  const esDocent = tipus === "DOCENT" || tipus === "SUPERADMIN";
  const query = await searchParams;
  const initialTab = query.tab === "pendents" ? "PENDENTS" : "CALENDARI";
  const [eventsDb, docentsDb] = await Promise.all([
    prisma.esdevenimentCentre.findMany({
      where: esDocent
        ? {
            centreId,
            OR: [
              { creadorId: membershipId },
              { assignacions: { some: { destinatariId: membershipId } } },
            ],
          }
        : { centreId, visibleAlumnat: true },
      include: {
        creador: { select: { nom: true } },
        assignacions: {
          include: { destinatari: { select: { id: true, nom: true } } },
        },
      },
      orderBy: { inici: "asc" },
      take: 500,
    }),
    esDocent
      ? prisma.usuari.findMany({
          where: {
            centreId,
            actiu: true,
            tipus: "DOCENT",
            id: { not: membershipId },
          },
          select: { id: true, nom: true },
          orderBy: { nom: "asc" },
        })
      : Promise.resolve([] as DocentAgendaOption[]),
  ]);

  const events: AgendaEventItem[] = eventsDb.map((event) => {
    const assignment = event.assignacions.find(
      (item) => item.destinatariId === membershipId,
    );
    return {
      id: event.id,
      titol: event.titol,
      descripcio: event.descripcio,
      inici: event.inici.toISOString(),
      final: event.final?.toISOString() || null,
      tipus: event.tipus,
      totElDia: event.totElDia,
      creadorNom: event.creador.nom,
      assignats:
        event.creadorId === membershipId
          ? event.assignacions.map((item) => item.destinatari.nom)
          : [],
      assignacioMeva: assignment
        ? {
            id: assignment.id,
            llegidaAt: assignment.llegidaAt?.toISOString() || null,
            resoltaAt: assignment.resoltaAt?.toISOString() || null,
          }
        : null,
    };
  });

  const docents: DocentAgendaOption[] = docentsDb.map((docent) => ({
    id: docent.id,
    nom: docent.nom,
  }));
  const notifications = esDocent
    ? await prisma.assignacioEsdeveniment.count({
        where: {
          destinatariId: membershipId,
          llegidaAt: null,
          resoltaAt: null,
        },
      })
    : 0;

  return (
    <AgendaClient
      mode={esDocent ? "CENTRE_DOCENT" : "CENTRE_ALUMNE"}
      events={events}
      docents={docents}
      initialTab={initialTab}
      notifications={notifications}
    />
  );
}
