"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AcceptarInvitacioForm({ token }: { token: string }) {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [missatge, setMissatge] = useState("");
  const [carregant, setCarregant] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMissatge("");
    setCarregant(true);
    try {
      const response = await fetch("/api/grups-docents/acceptar-invitacio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, nom, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "No s'ha pogut acceptar la invitació.");
        return;
      }
      setMissatge(`Ja formes part de «${data.groupName}». Torna a iniciar sessió amb aquest compte i selecciona aquest espai.`);
      setPassword("");
      router.refresh();
    } catch {
      setError("Error de xarxa en connectar amb el servidor.");
    } finally {
      setCarregant(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 flex items-center justify-center">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Invitació a un grup de docents</h1>
        <p className="mt-2 text-sm text-slate-600">
          Si ja tens compte, inicia sessió amb el correu convidat i torna a obrir aquest enllaç. Si encara no tens compte, crea&apos;n un amb les dades següents.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {missatge && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{missatge}</p>}
          <label className="block text-sm font-medium text-slate-700">
            Nom (només per a comptes nous)
            <input value={nom} onChange={(event) => setNom(event.target.value)} maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Contrasenya (només per a comptes nous)
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} maxLength={72} autoComplete="new-password" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <button type="submit" disabled={!token || carregant} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {carregant ? "Acceptant..." : "Acceptar invitació"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">Anar a l&apos;inici de sessió</Link>
        </p>
      </section>
    </main>
  );
}
