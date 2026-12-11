import { CODIS_QUALIFICABLE, NOTA_NUMERICA_MAXIMA, NOTA_NUMERICA_MINIMA } from "@/lib/avaluacio-codis";

export type TipusNotaSeguiment = "QUALIFICABLE" | "NUMERICA";

// Posició del codi a l'escala 0–4 (NP=0 … AE=4). F compta com a NP i FJ no compta (null).
function posicioCodiSeguiment(codi: string): number | null {
  if (codi === "F") return 0;
  if (codi === "FJ") return null;
  const index = CODIS_QUALIFICABLE.findIndex((item) => item.codi === codi);
  return index >= 0 ? index : null;
}

// Valor d'una nota de seguiment sobre l'escala de 10 (null si no hi ha nota o no compta).
export function valorSeguimentEscala10(nota: { codi?: string | null; valor?: number | null } | undefined): number | null {
  if (!nota) return null;
  if (nota.codi) {
    const posicio = posicioCodiSeguiment(nota.codi);
    return posicio === null ? null : posicio * 2.5;
  }
  return nota.valor ?? null;
}

// Valor d'una nota de seguiment sobre l'escala pròpia del tipus: qualificació 0–4 (NP=0 … AE=4) o numèrica 1–10.
export function valorSeguimentPerTipus(
  nota: { codi?: string | null; valor?: number | null } | undefined,
  tipus: TipusNotaSeguiment,
): number | null {
  if (!nota) return null;
  if (tipus === "QUALIFICABLE") {
    if (!nota.codi) return null;
    return posicioCodiSeguiment(nota.codi);
  }
  return nota.valor ?? null;
}

// Mitjana arrodonida a 2 decimals dels valors informats (els null s'ignoren).
export function mitjanaNotes(valors: (number | null | undefined)[]): number | null {
  const informats = valors.filter((valor): valor is number => typeof valor === "number");
  if (informats.length === 0) return null;
  const suma = informats.reduce((total, valor) => total + valor, 0);
  return Math.round((suma / informats.length) * 100) / 100;
}

// Codi qualificable més proper a una nota sobre 10 (NP=0, NA=2.5, AS=5, AN=7.5, AE=10).
export function codiPerNota10(valor10: number): string {
  const index = Math.min(CODIS_QUALIFICABLE.length - 1, Math.max(0, Math.round(valor10 / 2.5)));
  return CODIS_QUALIFICABLE[index].codi;
}

// Valor que es desa a una avaluació del quadern a partir de la mitjana sobre 10.
// Activitat null = avaluació lliure (escala amb la puntuació màxima de la columna).
export function valorPerAvaluacio(
  valor10: number,
  tipusActivitat: "QUALIFICABLE" | "NUMERICA" | null,
  puntuacioMaxima: number,
): { codi: string | null; valor: number | null } {
  if (tipusActivitat === "QUALIFICABLE") return { codi: codiPerNota10(valor10), valor: null };
  if (tipusActivitat === "NUMERICA") {
    const valor = Math.min(NOTA_NUMERICA_MAXIMA, Math.max(NOTA_NUMERICA_MINIMA, Math.round(valor10 * 100) / 100));
    return { codi: null, valor };
  }
  return { codi: null, valor: Math.round((valor10 / 10) * puntuacioMaxima * 100) / 100 };
}

export function esTipusNotaSeguiment(valor: string): valor is TipusNotaSeguiment {
  return valor === "QUALIFICABLE" || valor === "NUMERICA";
}
