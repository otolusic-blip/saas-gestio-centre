"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function RegistrePage() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [carregant, setCarregant] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCarregant(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom, email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "No s'ha pogut crear el compte.");
        return;
      }

      router.push("/login");
    } catch {
      setError("Error de xarxa en connectar amb el servidor.");
    } finally {
      setCarregant(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <section className="bg-white w-full max-w-md rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-900">Crea el teu espai personal</h1>
        <p className="text-sm text-slate-500 mt-2">
          Per a docents independents. Els centres i els seus membres s&apos;incorporen per invitació.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          {error && (
            <div role="alert" className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <label className="block text-sm font-medium text-slate-700">
            Nom
            <input
              value={nom}
              onChange={(event) => setNom(event.target.value)}
              required
              maxLength={120}
              autoComplete="name"
              className="mt-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Correu electrònic
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
              autoComplete="email"
              className="mt-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Contrasenya
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={10}
              maxLength={72}
              autoComplete="new-password"
              className="mt-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
            <span className="mt-1 block text-xs text-slate-500">Com a mínim 10 caràcters.</span>
          </label>

          <button
            type="submit"
            disabled={carregant}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm"
          >
            {carregant ? "Creant espai..." : "Crear compte"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Ja tens compte?{" "}
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">
            Inicia sessió
          </Link>
        </p>
      </section>
    </main>
  );
}
