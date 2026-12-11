// Colors disponibles per als quaderns. Les classes es escriuen completes perquè Tailwind les detecti.
export const COLORS_QUADERN = [
  {
    id: "TURQUESA",
    nom: "Turquesa",
    fons: "bg-[oklch(91%_0.09_181)]",
    borde: "border-[oklch(83.5%_0.095_181)]",
    punt: "bg-teal-400",
    text: "text-teal-800",
    capcalera: "bg-teal-100 text-teal-900",
    boto: "border border-[oklch(83.5%_0.095_181)] bg-[oklch(91%_0.09_181)] text-teal-800 hover:brightness-95",
    textActiu: "text-teal-800",
  },
  {
    id: "VERD_CLAR",
    nom: "Verd clar",
    fons: "bg-[oklch(91%_0.09_156)]",
    borde: "border-[oklch(83.5%_0.095_156)]",
    punt: "bg-green-400",
    text: "text-green-800",
    capcalera: "bg-green-100 text-green-900",
    boto: "border border-[oklch(83.5%_0.095_156)] bg-[oklch(91%_0.09_156)] text-green-800 hover:brightness-95",
    textActiu: "text-green-800",
  },
  {
    id: "VERMELL_CLAR",
    nom: "Vermell clar",
    fons: "bg-[oklch(91%_0.09_19)]",
    borde: "border-[oklch(83.5%_0.095_19)]",
    punt: "bg-red-400",
    text: "text-red-800",
    capcalera: "bg-red-100 text-red-900",
    boto: "border border-[oklch(83.5%_0.095_19)] bg-[oklch(91%_0.09_19)] text-red-800 hover:brightness-95",
    textActiu: "text-red-800",
  },
  {
    id: "BLAU_CEL",
    nom: "Blau cel",
    fons: "bg-[oklch(91%_0.09_231)]",
    borde: "border-[oklch(83.5%_0.095_231)]",
    punt: "bg-sky-400",
    text: "text-sky-800",
    capcalera: "bg-sky-100 text-sky-900",
    boto: "border border-[oklch(83.5%_0.095_231)] bg-[oklch(91%_0.09_231)] text-sky-800 hover:brightness-95",
    textActiu: "text-sky-800",
  },
  {
    id: "GROC_PASTEL",
    nom: "Groc pastel",
    fons: "bg-[oklch(91%_0.09_99)]",
    borde: "border-[oklch(83.5%_0.095_99)]",
    punt: "bg-yellow-400",
    text: "text-yellow-800",
    capcalera: "bg-yellow-100 text-yellow-900",
    boto: "border border-[oklch(83.5%_0.095_99)] bg-[oklch(91%_0.09_99)] text-yellow-800 hover:brightness-95",
    textActiu: "text-yellow-800",
  },
  {
    id: "ROSA_PASTEL",
    nom: "Rosa pastel",
    fons: "bg-[oklch(91%_0.09_343)]",
    borde: "border-[oklch(83.5%_0.095_343)]",
    punt: "bg-pink-400",
    text: "text-pink-800",
    capcalera: "bg-pink-100 text-pink-900",
    boto: "border border-[oklch(83.5%_0.095_343)] bg-[oklch(91%_0.09_343)] text-pink-800 hover:brightness-95",
    textActiu: "text-pink-800",
  },
] as const;

export type ColorQuadern = (typeof COLORS_QUADERN)[number]["id"];

export function esColorQuadern(valor: string): valor is ColorQuadern {
  return COLORS_QUADERN.some((color) => color.id === valor);
}

// Retorna les classes del color indicat; si el valor no és vàlid, usa el turquesa per defecte.
export function classesColorQuadern(valor: string) {
  return COLORS_QUADERN.find((color) => color.id === valor) ?? COLORS_QUADERN[0];
}
