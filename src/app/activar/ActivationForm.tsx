"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ActivationForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmacio, setConfirmacio] = useState("");
  const [error, setError] = useState("");
  const [carregant, setCarregant] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmacio) {
      setError("Les contrasenyes no coincideixen.");
      return;
    }

    setCarregant(true);
    try {
      const response = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "No s'ha pogut activar el compte.");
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
        <h1 className="text-2xl font-bold text-slate-900">Activa el teu compte</h1>
        <p className="text-sm text-slate-500 mt-2">
          Si encara no tens compte, defineix una contrasenya. Si ja en tens, inicia sessió i torna a obrir l&apos;enllaç.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          {error && (
            <div role="alert" className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <label className="block text-sm font-medium text-slate-700">
            Contrasenya (només per a comptes nous)
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={password ? 10 : undefined}
              maxLength={72}
              autoComplete="new-password"
              className="mt-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Repeteix la contrasenya
            <input
              type="password"
              value={confirmacio}
              onChange={(event) => setConfirmacio(event.target.value)}
              minLength={confirmacio ? 10 : undefined}
              maxLength={72}
              autoComplete="new-password"
              className="mt-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={carregant || !token}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm"
          >
            {carregant ? "Activant..." : "Activar compte"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">
            Tornar a l&apos;inici de sessió
          </Link>
        </p>
      </section>
    </main>
  );
}
