import { CODIS_QUALIFICABLE } from "@/lib/avaluacio-codis";

export type EscalaQualificacio = 4 | 10;

// Ordre dels codis qualificables: NP=0, NA=1, AS=2, AN=3, AE=4.
const CODIS_EN_ESCALA_4 = CODIS_QUALIFICABLE.map((item) => item.codi as string);

// Converteix una nota (codi o valor numèric) a l'escala 0–4. Els codis fet/no fet queden fora del càlcul.
export function notaEnEscala4(nota: {
  codi?: string | null;
  valor?: number | null;
  puntuacioMaxima: number;
}): number | null {
  if (nota.codi) {
    const index = CODIS_EN_ESCALA_4.indexOf(nota.codi);
    return index >= 0 ? index : null;
  }
  if (nota.valor == null || !(nota.puntuacioMaxima > 0)) return null;
  return Math.min(4, Math.max(0, (nota.valor / nota.puntuacioMaxima) * 4));
}

// Mitjana ponderada per percentatge. Les activitats sense nota no compten.
export function mitjanaPonderada(elements: { percentatge: number; notaEscala4: number | null }[]): number | null {
  let suma = 0;
  let pes = 0;
  for (const element of elements) {
    if (element.notaEscala4 == null || element.percentatge <= 0) continue;
    suma += element.notaEscala4 * element.percentatge;
    pes += element.percentatge;
  }
  return pes > 0 ? suma / pes : null;
}

// Mitjana de l'escala 0–4 traduïda a l'escala de la qualificació final.
export function mitjanaEnEscala(mitjana4: number, escala: EscalaQualificacio): number {
  return escala === 4 ? mitjana4 : mitjana4 * 2.5;
}

// Assoliment automàtic a partir de la mitjana: codi per a l'escala 4, enter 0–10 per a l'escala 10.
export function assolimentAutomatic(mitjana4: number | null, escala: EscalaQualificacio) {
  if (mitjana4 == null) return null;
  if (escala === 4) {
    const valor = Math.min(4, Math.max(0, Math.round(mitjana4)));
    return { valor, codi: CODIS_EN_ESCALA_4[valor] };
  }
  const valor = Math.min(10, Math.max(0, Math.round(mitjana4 * 2.5)));
  return { valor, codi: null };
}

// Equivalència sobre 10 d'un codi de l'escala 4 (NP=0, NA=2.5, AS=5, AN=7.5, AE=10).
export function codiEnEscala10(codi: string): number | null {
  const index = CODIS_EN_ESCALA_4.indexOf(codi);
  return index >= 0 ? index * 2.5 : null;
}

export type ColorNota = {
  fons: string;
  text: string;
};

// Colors condicionals sobre l'escala de 10. AE ≥9 verd, AN ≥7 groc, AS ≥5 taronja, NA <5 vermell, NP negre.
export function colorNota(valor10: number | null): ColorNota | null {
  if (valor10 == null) return null;
  if (valor10 <= 0) return { fons: "bg-slate-900", text: "text-white" };
  if (valor10 >= 9) return { fons: "bg-emerald-100", text: "text-emerald-900" };
  if (valor10 >= 7) return { fons: "bg-yellow-100", text: "text-yellow-900" };
  if (valor10 >= 5) return { fons: "bg-orange-200", text: "text-orange-900" };
  return { fons: "bg-red-100", text: "text-red-900" };
}
