import ActivationForm from "./ActivationForm";

interface PageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function ActivarComptePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  return <ActivationForm token={token} />;
}
