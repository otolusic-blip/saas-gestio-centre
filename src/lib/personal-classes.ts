import { NIVELLS_EDUCATIUS } from "@/lib/education-configuration";

export const CURRICULUM_CATALA = "CAT-LOMLOE-VIGENT";

// Només el currículum català està disponible; els altres s'afegiran més endavant.
export const CURRICULUMS_PERSONALS_DISPONIBLES = [CURRICULUM_CATALA] as const;

// Els eixos d'infantil (EIX) no són matèries avaluables.
export function esMatriaAvaluable(tipus: string) {
  return tipus !== "EIX";
}

export function esNivellEducatiu(valor: string) {
  return (NIVELLS_EDUCATIUS as readonly string[]).includes(valor);
}
