import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import AdminClient, { UsuariAdminItem } from "./AdminClient";

export default async function AdministracioPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) redirect("/login");

  const tipus = String(user.tipus || "");
  const nivell = String(user.nivellDocent || "");
  const esAdmin =
    tipus === "SUPERADMIN" ||
    (tipus === "DOCENT" && nivell === "ADMINISTRADOR");

  if (!esAdmin) {
    redirect("/inici");
  }

  const centreId = String(user.centreId);

  const [centre, marcsCurriculars, usuarisDb, grupsDb, materiesDb] = await Promise.all([
    prisma.centre.findUnique({
      where: { id: centreId },
      include: {
        marcCurricular: {
          select: { id: true, nom: true, descripcio: true },
        },
        connexioCalendari: {
          select: { proveidor: true, compteEmail: true },
        },
      },
    }),
    prisma.marcCurricular.findMany({
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, descripcio: true },
    }),
    prisma.usuari.findMany({
      where: { centreId },
      orderBy: { createdAt: "desc" },
      include: {
        compte: { select: { email: true } },
        fitxaDocent: {
          include: { equips: { select: { numeroSace: true } } },
        },
        fitxaAlumne: {
          include: {
            equips: { select: { numeroSace: true } },
            families: {
              select: {
                id: true,
                nom: true,
                compte: { select: { email: true } },
              },
            },
          },
        },
        fills: { select: { id: true, nom: true, primerCognom: true } },
      },
    }),
    prisma.grup.findMany({
      where: { centreId },
      orderBy: { nom: "asc" },
      select: {
        id: true,
        nom: true,
        nivell: true,
        desdoblaments: true,
        subconjunts: true,
      },
    }),
    prisma.materia.findMany({
      where: { centreId },
      orderBy: [{ nivell: "asc" }, { ambit: "asc" }, { nom: "asc" }],
      include: {
        grups: { select: { id: true, nom: true, nivell: true } },
      },
    }),
  ]);

  if (!centre) redirect("/inici");

  const curriculumMaterials = await prisma.materiaCurricular.findMany({
    where: { marcCurricularId: centre.marcCurricularId },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
    select: {
      id: true,
      codi: true,
      codiOficial: true,
      nom: true,
      etapa: true,
      nivells: true,
      abastCurricular: true,
      tipus: true,
    },
  });

  const usuaris: UsuariAdminItem[] = usuarisDb.map((u) => ({
    id: u.id,
    nom: u.nom,
    email: u.compte.email,
    actiu: u.actiu,
    tipus: u.tipus,
    nivellDocent: u.nivellDocent,
    fitxaDocent: u.fitxaDocent,
    fitxaAlumne: u.fitxaAlumne
      ? {
          ...u.fitxaAlumne,
          families: u.fitxaAlumne.families.map((familia) => ({
            id: familia.id,
            nom: familia.nom,
            email: familia.compte.email,
          })),
        }
      : null,
    fills: u.fills,
  }));

  const materies = materiesDb.map((materia) => ({
    id: materia.id,
    codi: materia.codi,
    nom: materia.nom,
    nivell: materia.nivell,
    ambit: materia.ambit,
    materiesAvaluables: materia.materiesAvaluables,
    interdisciplinari: materia.interdisciplinari,
    esMatriculable: materia.esMatriculable,
    perDesdoblaments: materia.perDesdoblaments,
    materiaCurricularId: materia.materiaCurricularId,
    grups: materia.grups,
  }));

  const nivellsConfigurats = [...new Set([
    "1r ESO",
    "2n ESO",
    "3r ESO",
    "4t ESO",
    "1r Batxillerat",
    "2n Batxillerat",
    ...grupsDb.map((grup) => grup.nivell || grup.nom),
    ...materiesDb.map((materia) => materia.nivell).filter((nivell): nivell is string => Boolean(nivell)),
  ])].sort((a, b) => a.localeCompare(b, "ca"));
  const nivells = nivellsConfigurats;

  return (
    <AdminClient
      centre={{
        id: centre.id,
        nom: centre.nom,
        codi: centre.codi,
        cursActiu: centre.cursActiu,
        logoUrl: centre.logoUrl,
        sidebarColor: centre.sidebarColor,
        backgroundColor: centre.backgroundColor,
        accentColor: centre.accentColor,
        agendaProvider: centre.agendaProvider,
        agendaCalendarId: centre.agendaCalendarId,
        agendaCalendarAccount: centre.agendaCalendarAccount,
        marcCurricularId: centre.marcCurricularId,
        normativaCurricularPersonalitzada: centre.normativaCurricularPersonalitzada,
        calendarConnection: centre.connexioCalendari,
        hasGestio: centre.hasGestio,
        hasDrive: centre.hasDrive,
        hasHoraris: centre.hasHoraris,
        opcionsGestio:
          centre.opcionsGestio && typeof centre.opcionsGestio === "object"
            ? {
                llistes: true,
                assistencia: true,
                avaluacio: true,
                ...(centre.opcionsGestio as Record<string, boolean>),
              }
            : { llistes: true, assistencia: true, avaluacio: true },
      }}
      usuaris={usuaris}
      grups={grupsDb}
      materies={materies}
      nivells={nivells}
      marcsCurriculars={marcsCurriculars}
      curriculumMaterials={curriculumMaterials}
    />
  );
}