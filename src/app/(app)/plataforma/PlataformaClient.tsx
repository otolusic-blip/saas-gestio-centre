"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  estadistiques: {
    centres: number;
    comptes: number;
    membresies: number;
    espaisPersonals: number;
    alumnes: number;
    docents: number;
    databaseBytes: string;
  };
}

export default function PlataformaClient({ estadistiques }: Props) {
  const router = useRouter();
  const [resultat, setResultat] = useState<{ error?: string; activationUrl?: string; centre?: string } | null>(null);
  const [carregant, setCarregant] = useState(false);

  async function crearCentre(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCarregant(true);
    setResultat(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    try {
      const response = await fetch("/api/plataforma/centres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setResultat({ error: data.error || "No s'ha pogut donar d'alta el centre." });
        return;
      }
      setResultat({ centre: data.centre, activationUrl: data.activationUrl || undefined });
      form.reset();
      router.refresh();
    } catch {
      setResultat({ error: "Error de xarxa en connectar amb el servidor." });
    } finally {
      setCarregant(false);
    }
  }

  const databaseGigabytes = Number(estadistiques.databaseBytes) / 1024 ** 3;
  const cards: { label: string; value: string }[] = [
    { label: "Centres", value: estadistiques.centres.toLocaleString("ca-ES") },
    { label: "Comptes globals", value: estadistiques.comptes.toLocaleString("ca-ES") },
    { label: "Membresies de centre", value: estadistiques.membresies.toLocaleString("ca-ES") },
    { label: "Espais personals", value: estadistiques.espaisPersonals.toLocaleString("ca-ES") },
    { label: "Alumnes", value: estadistiques.alumnes.toLocaleString("ca-ES") },
    { label: "Docents", value: estadistiques.docents.toLocaleString("ca-ES") },
    {
      label: "Base de dades (global)",
      value: `${databaseGigabytes.toLocaleString("ca-ES", { maximumFractionDigits: 2 })} GB`,
    },
  ];

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Consola de plataforma</h1>
        <p className="mt-1 text-sm text-slate-600">
          Estadístiques agregades i alta inicial de centres.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </section>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        La mida mostrada és global per a tota la base Neon, no desglossada per centre. L&apos;emmagatzematge de fitxers i la facturació encara no es mesuren perquè no hi ha servei de fitxers ni proveïdor de pagaments connectat.
      </div>

      <section className="max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Donar d&apos;alta un centre</h2>
        <p className="mt-1 text-sm text-slate-500">
          Es crearà també el compte del primer administrador. Si és un compte nou, hauràs de compartir-li l&apos;enllaç d&apos;activació.
        </p>

        <form onSubmit={crearCentre} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Nom del centre
            <input name="nom" required maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Codi únic
            <input name="codi" required minLength={3} maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9-]{2,39}" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 uppercase" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Curs actiu
            <input name="cursActiu" defaultValue="2026-2027" maxLength={20} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <div className="sm:col-span-2">
            <h3 className="font-semibold text-slate-800">Primer administrador</h3>
          </div>
          <label className="text-sm font-medium text-slate-700">
            Correu electrònic
            <input name="adminEmail" type="email" required maxLength={254} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Nom
            <input name="adminNom" required maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Primer cognom
            <input name="adminPrimerCognom" required maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Segon cognom (opcional)
            <input name="adminSegonCognom" maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>

          {resultat?.error && (
            <p role="alert" className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {resultat.error}
            </p>
          )}
          {resultat?.centre && (
            <div role="status" className="sm:col-span-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Centre «{resultat.centre}» creat correctament.
              {resultat.activationUrl && (
                <p className="mt-2 break-all">
                  Enllaç d&apos;activació per a l&apos;administrador:{" "}
                  <a href={resultat.activationUrl} className="font-semibold underline">{resultat.activationUrl}</a>
                </p>
              )}
            </div>
          )}
          <button
            type="submit"
            disabled={carregant}
            className="w-fit rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:col-span-2"
          >
            {carregant ? "Creant centre..." : "Crear centre"}
          </button>
        </form>
      </section>
    </div>
  );
}
