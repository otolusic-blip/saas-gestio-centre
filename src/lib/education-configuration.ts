export const COMPETENCIES_TRANSVERSALS = [
  "Competència Personal, Social i d'Aprendre a Aprendre",
  "Competència Digital",
  "Competència ciutadana",
  "Competència emprenedora",
] as const;

export const MAX_GRUPS_PER_NIVELL = 26;
export const MAX_DESDOBLAMENTS_PER_GRUP = 26;

export const ETAPES_EDUCATIVES = [
  {
    nom: "Infantil",
    nivells: ["I3", "I4", "I5"],
  },
  {
    nom: "Primària",
    nivells: [
      "1r Primària",
      "2n Primària",
      "3r Primària",
      "4t Primària",
      "5è Primària",
      "6è Primària",
    ],
  },
  {
    nom: "Secundària (ESO)",
    nivells: ["1r ESO", "2n ESO", "3r ESO", "4t ESO"],
  },
  {
    nom: "Batxillerat",
    nivells: ["1r Batxillerat", "2n Batxillerat"],
  },
] as const;

export const NIVELLS_EDUCATIUS = ETAPES_EDUCATIVES.flatMap(({ nivells }) => [
  ...nivells,
]);

export function inferirNivellGrup(nom: string, nivell: string | null) {
  if (nivell) return nivell;
  return NIVELLS_EDUCATIUS.find(
    (nivellEducatiu) => nom === nivellEducatiu || nom.startsWith(`${nivellEducatiu} `),
  ) || null;
}

export function etiquetesDesdoblaments(nombreGrups: number, nombreDesdoblaments: number) {
  return Array.from({ length: nombreDesdoblaments }, (_, index) =>
    nombreGrups === 1 ? String.fromCharCode(65 + index) : String(index + 1),
  );
}

export function distribuirDesdoblaments(
  etiquetes: string[],
  nombreSubconjunts: number,
): string[][] {
  if (!nombreSubconjunts) return [];
  return Array.from({ length: nombreSubconjunts }, (_, index) => {
    const inici = Math.floor((index * etiquetes.length) / nombreSubconjunts);
    const final = Math.floor(((index + 1) * etiquetes.length) / nombreSubconjunts);
    return etiquetes.slice(inici, final);
  });
}

export type GrupNivellConfig = {
  nivell: string;
  actiu: boolean;
  nombreLinies: number;
  tipusNoms: "automatic" | "personalitzat";
  nomsPersonalitzats: string[];
  nombreDesdoblaments: number;
  subconjunts: string[][];
};
