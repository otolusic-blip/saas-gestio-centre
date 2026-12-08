import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import PlataformaClient from "./PlataformaClient";

export default async function PlataformaPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const compteId = String(user?.id || "");
  const personalId = String(user?.personalStaffId || "");
  if (!user || user.contextType !== "PLATAFORMA" || !compteId || !personalId) {
    redirect("/inici");
  }

  const staff = await prisma.personalAplicacio.findFirst({
    where: { id: personalId, compteId, actiu: true },
    select: { id: true },
  });
  if (!staff) redirect("/inici");

  const [centres, comptes, membresies, espaisPersonals, alumnes, docents, sizeRows] =
    await Promise.all([
      prisma.centre.count(),
      prisma.compteUsuari.count(),
      prisma.usuari.count(),
      prisma.espaiPersonal.count(),
      prisma.alumne.count(),
      prisma.docent.count(),
      prisma.$queryRaw<Array<{ bytes: bigint }>>`
        SELECT pg_database_size(current_database()) AS bytes
      `,
    ]);

  return (
    <PlataformaClient
      estadistiques={{
        centres,
        comptes,
        membresies,
        espaisPersonals,
        alumnes,
        docents,
        databaseBytes: (sizeRows[0]?.bytes ?? BigInt(0)).toString(),
      }}
    />
  );
}
