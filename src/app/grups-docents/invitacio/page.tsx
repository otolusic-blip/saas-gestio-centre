import AcceptarInvitacioForm from "./AcceptarInvitacioForm";

interface PageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function InvitacioGrupPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return <AcceptarInvitacioForm token={token} />;
}
