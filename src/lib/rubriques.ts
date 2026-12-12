// Utilitats de rúbriques compartides entre servidor i client. No depenen de Prisma.

export const NIVELLS_RUBRICA = [
  { nivell: 4, nom: "Excel·lent", camp: "excelent" },
  { nivell: 3, nom: "Notable", camp: "notable" },
  { nivell: 2, nom: "Suficient", camp: "suficient" },
  { nivell: 1, nom: "No assolit", camp: "insuficient" },
] as const;

export type ModeRubrica = "SEPARADA" | "COMBINADA";

export type ItemRubricaCalcul = { pes: number; nivell?: number | null };

export function nivellRubricaValid(valor: string) {
  return /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(valor) && Number(valor) <= 4;
}

// Els pesos han de sumar 100 perquè la mitjana sigui vàlida.
export function pesosSumen100(items: { pes: number }[]) {
  const total = items.reduce((suma, item) => suma + item.pes, 0);
  return Math.abs(total - 100) < 0.01;
}

// Mitjana ponderada en escala de 0 a 4.
// Retorna null si falta algun nivell o si els pesos no sumen 100.
export function mitjanaRubrica(items: ItemRubricaCalcul[]) {
  if (items.length === 0 || !pesosSumen100(items)) return null;
  if (items.some((item) => item.nivell == null)) return null;
  const suma = items.reduce((acumulat, item) => acumulat + item.pes * (item.nivell as number), 0);
  return Math.round((suma / 100) * 100) / 100;
}

// Converteix la mitjana de 4 a la nota de l'activitat: numèrica (sobre 10) = mitjana × 2,5; la resta, escala de 4.
export function notaRubricaSobre10(mitjana4: number) {
  return Math.round(mitjana4 * 2.5 * 100) / 100;
}
