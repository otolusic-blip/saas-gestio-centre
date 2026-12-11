// Codis de qualificació de les activitats SA. Són compartits per la gestió del projecte, el quadern virtual i les accions del servidor.
export const CODIS_FET_NO_FET = [
  { codi: "FET", label: "Fet" },
  { codi: "MILLORABLE", label: "Millorable" },
  { codi: "NO_FET", label: "No fet" },
] as const;

export const CODIS_QUALIFICABLE = [
  { codi: "NP", label: "NP" },
  { codi: "NA", label: "NA" },
  { codi: "AS", label: "AS" },
  { codi: "AN", label: "AN" },
  { codi: "AE", label: "AE" },
] as const;

// Codis del seguiment individual: F (falta) compta com un NP i FJ (falta justificada) no compta per la mitjana.
export const CODIS_SEGUIMENT_QUALIFICABLE = [
  ...CODIS_QUALIFICABLE,
  { codi: "F", label: "F" },
  { codi: "FJ", label: "FJ" },
] as const;

export const NOTA_NUMERICA_MINIMA = 1;
export const NOTA_NUMERICA_MAXIMA = 10;

export type TipusActivitatSA = "FET_NO_FET" | "QUALIFICABLE" | "NUMERICA";

export const CODIS_PER_TIPUS: Record<Exclude<TipusActivitatSA, "NUMERICA">, readonly { codi: string; label: string }[]> = {
  FET_NO_FET: CODIS_FET_NO_FET,
  QUALIFICABLE: CODIS_QUALIFICABLE,
};

export const TIPUS_ACTIVITAT_LABEL: Record<TipusActivitatSA, string> = {
  FET_NO_FET: "Fet / no fet",
  QUALIFICABLE: "Qualificable",
  NUMERICA: "Qualificació numèrica",
};

// Puntuació màxima de la columna del quadern segons el tipus d'activitat.
export const PUNTUACIO_PER_TIPUS: Record<TipusActivitatSA, number> = {
  FET_NO_FET: 1,
  QUALIFICABLE: 10,
  NUMERICA: NOTA_NUMERICA_MAXIMA,
};
