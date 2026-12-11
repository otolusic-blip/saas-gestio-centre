"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { desarNotaPersonalAction } from "../personal/actions";

type NovaNota = { avaluacioId: string; alumneId: string; esCodi: boolean; valor: string };

type ContextNotes = {
  desarNota: (nota: NovaNota) => void;
  valorMostrat: (clau: string, valorInicial: string) => string;
  errorCela: (clau: string) => string | undefined;
};

const NotesContext = createContext<ContextNotes | null>(null);

export function claNota(avaluacioId: string, alumneId: string) {
  return `${avaluacioId}:${alumneId}`;
}

// Desa les notes automàticament en cada canvi. L'estat de desat es mostra a dalt del quadern.
export function NotesQuadernProvider({ children }: { children: ReactNode }) {
  const [guardats, setGuardats] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [enVol, setEnVol] = useState(0);
  const [algunDesat, setAlgunDesat] = useState(false);
  // Només compta la darrera desada de cada cel·la, per evitar que una resposta antiga sobreescrigui una de nova.
  const ultimaSeq = useRef<Record<string, number>>({});
  const seqGlobal = useRef(0);

  function desarNota(nota: NovaNota) {
    // Un camp numèric buit no es desa: evitem guardar un 0 per error.
    if (!nota.esCodi && nota.valor === "") return;

    const clau = claNota(nota.avaluacioId, nota.alumneId);
    const seq = ++seqGlobal.current;
    ultimaSeq.current[clau] = seq;

    // Es mostra el valor nou immediatament; si el desat falla, es marca l'error.
    setGuardats((anterior) => ({ ...anterior, [clau]: nota.valor }));
    setErrors((anterior) => {
      const seguent = { ...anterior };
      delete seguent[clau];
      return seguent;
    });
    setEnVol((n) => n + 1);

    const formData = new FormData();
    formData.set("avaluacioId", nota.avaluacioId);
    formData.set("alumneId", nota.alumneId);
    formData.set(nota.esCodi ? "codi" : "valor", nota.valor);

    desarNotaPersonalAction(formData)
      .then((resultat) => {
        const error = resultat && "error" in resultat ? (resultat.error ?? "No s'ha pogut desar la nota.") : null;
        if (ultimaSeq.current[clau] !== seq) return;
        if (error) setErrors((anterior) => ({ ...anterior, [clau]: error }));
        else setAlgunDesat(true);
      })
      .catch(() => {
        if (ultimaSeq.current[clau] === seq) {
          setErrors((anterior) => ({ ...anterior, [clau]: "No s'ha pogut desar la nota." }));
        }
      })
      .finally(() => setEnVol((n) => n - 1));
  }

  function valorMostrat(clau: string, valorInicial: string) {
    return guardats[clau] ?? valorInicial;
  }

  // Avisa si es vol sortir mentre encara s'està desant.
  useEffect(() => {
    if (enVol === 0) return;
    const avis = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", avis);
    return () => window.removeEventListener("beforeunload", avis);
  }, [enVol]);

  const totalErrors = Object.keys(errors).length;

  return (
    <NotesContext.Provider
      value={{
        desarNota,
        valorMostrat,
        errorCela: (clau) => errors[clau],
      }}
    >
      <EstatDesat enVol={enVol} totalErrors={totalErrors} algunDesat={algunDesat} />
      {children}
    </NotesContext.Provider>
  );
}

export function useNotesQuadern() {
  const context = useContext(NotesContext);
  if (!context) throw new Error("useNotesQuadern s'ha d'usar dins de NotesQuadernProvider.");
  return context;
}

// Indicador d'estat a la part superior del quadern (com Google Drive).
function EstatDesat({ enVol, totalErrors, algunDesat }: { enVol: number; totalErrors: number; algunDesat: boolean }) {
  let text = "";
  let classe = "text-slate-500";
  if (enVol > 0) text = "Desant…";
  else if (totalErrors > 0) {
    text = `${totalErrors} notes no s'han pogut desar`;
    classe = "text-red-600";
  } else if (algunDesat) text = "Tot desat";

  return (
    <div className={`mb-2 h-5 text-right text-xs ${classe}`} aria-live="polite">
      {text}
    </div>
  );
}
