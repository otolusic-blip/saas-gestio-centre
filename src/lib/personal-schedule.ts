export type FranjaHorari = { dia: number; inici: string; fi: string };

export const DIES_HORARI = [
  { valor: 1, nom: "Dilluns" },
  { valor: 2, nom: "Dimarts" },
  { valor: 3, nom: "Dimecres" },
  { valor: 4, nom: "Dijous" },
  { valor: 5, nom: "Divendres" },
] as const;

const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// Converteix la franja a minuts per poder comparar hores.
function minutsDelDia(hora: string) {
  const [hores, minuts] = hora.split(":").map(Number);
  return hores * 60 + minuts;
}

// Valida el horari enviat pel client. Retorna null si no hi ha cap franja (horari no definit).
export function validarHorari(franjes: FranjaHorari[]): { horari: FranjaHorari[] | null; error?: string } {
  if (franjes.length === 0) return { horari: null };

  for (const franja of franjes) {
    if (!DIES_HORARI.some((dia) => dia.valor === franja.dia)) {
      return { horari: null, error: "El dia de la franja horària no és vàlid." };
    }
    if (!HORA_REGEX.test(franja.inici) || !HORA_REGEX.test(franja.fi)) {
      return { horari: null, error: "Les hores de l'horari han de tenir el format HH:MM." };
    }
    if (minutsDelDia(franja.inici) >= minutsDelDia(franja.fi)) {
      return { horari: null, error: "L'hora d'inici de cada franja ha de ser anterior a la de fi." };
    }
  }
  return { horari: franjes };
}

// Llegeix les franges del formulari, enviades com a JSON al camp "horari".
export function llegirHorariDelFormulari(formData: FormData): { franjes: FranjaHorari[]; error?: string } {
  const brut = String(formData.get("horari") || "").trim();
  if (!brut) return { franjes: [] };
  try {
    const dades = JSON.parse(brut);
    if (!Array.isArray(dades)) return { franjes: [], error: "L'horari no és vàlid." };
    return {
      franjes: dades.map((franja) => ({
        dia: Number(franja?.dia),
        inici: String(franja?.inici ?? ""),
        fi: String(franja?.fi ?? ""),
      })),
    };
  } catch {
    return { franjes: [], error: "L'horari no és vàlid." };
  }
}

// Text llegible de l'horari, p. ex. "Dilluns 09:00–10:00 · Dijous 11:00–12:00".
export function formatarHorari(franjes: FranjaHorari[] | null) {
  if (!franjes || franjes.length === 0) return null;
  return franjes
    .map((franja) => {
      const dia = DIES_HORARI.find((item) => item.valor === franja.dia)?.nom ?? "";
      return `${dia} ${franja.inici}–${franja.fi}`;
    })
    .join(" · ");
}
