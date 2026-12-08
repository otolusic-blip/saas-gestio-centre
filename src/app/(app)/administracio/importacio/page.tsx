import { auth } from "@/auth";
import { redirect } from "next/navigation";
import ImportacioClient from "./ImportacioClient";

export default async function ImportacioPage() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const esAdmin =
    user?.tipus === "SUPERADMIN" ||
    (user?.tipus === "DOCENT" && user?.nivellDocent === "ADMINISTRADOR");

  if (!user || (user.contextType && user.contextType !== "CENTRE") || !esAdmin || !user.centreId) {
    redirect("/inici");
  }

  return <ImportacioClient />;
}
