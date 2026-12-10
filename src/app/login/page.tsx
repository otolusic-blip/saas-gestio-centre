"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type ContextOption = {
  id: string;
  nom: string;
  tipus: string;
  contextType: string;
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [contexts, setContexts] = useState<ContextOption[]>([]);
  const [contextId, setContextId] = useState("");
  const [error, setError] = useState("");
  const [carregant, setCarregant] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("Introdueix el correu i la contrasenya.");
      return;
    }

    setCarregant(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, contextId }),
      });

      const data = await res.json();

      if (res.ok && data.requiresContextSelection) {
        setContexts(data.contexts);
        setContextId(data.contexts[0]?.id || "");
        setCarregant(false);
        return;
      }

      if (!res.ok) {
        setError(data.error || "No s'ha pogut iniciar sessió.");
        setCarregant(false);
        return;
      }

      router.push("/inici");
      router.refresh();
    } catch {
      setError("Error de xarxa en connectar amb el servidor.");
      setCarregant(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-600 text-white text-2xl mb-3">
            🎓
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Gestió Centre</h1>
          <p className="text-sm text-slate-500 mt-1">
            Accés a la plataforma de gestió acadèmica i horaris
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Correu electrònic del centre
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setContexts([]);
                setContextId("");
              }}
              placeholder="admin@demo.cat"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contrasenya
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {contexts.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Espai</label>
              <select
                value={contextId}
                onChange={(e) => setContextId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              >
                {contexts.map((context) => (
                  <option key={context.id} value={context.id}>
                    {context.nom} · {context.contextType === "GROUP" ? "Grup Premium" : context.tipus}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={carregant}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
          >
            {carregant ? "Comprovant credencials..." : "Entrar al sistema"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Ets docent independent?{" "}
          <Link href="/registre" className="font-semibold text-blue-700 hover:underline">
            Crea un compte personal
          </Link>
        </p>
      </div>
    </div>
  );
}