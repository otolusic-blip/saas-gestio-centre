"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import {
  CURRICULUMS_PERSONALS_DISPONIBLES,
  CURRICULUM_CATALA,
  esMatriaAvaluable,
  esNivellEducatiu,
} from "@/lib/personal-classes";
import { obtenirEspaiPersonal } from "@/lib/personal-groups";
import { llegirHorariDelFormulari, validarHorari } from "@/lib/personal-schedule";

export async function desarCurriculumPersonalAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();
  const marcCurricularId = String(formData.get("marcCurricularId") || "");
  if (!(CURRICULUMS_PERSONALS_DISPONIBLES as readonly string[]).includes(marcCurricularId)) {
    return { error: "Currículum no disponible." };
  }
  await prisma.espaiPersonal.update({
    where: { id: espai.id },
    data: { marcCurricularId },
  });
  revalidatePath("/compte");
  revalidatePath("/grups-personals");
  return { ok: true };
}

export async function crearGrupPersonalAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();

  const nom = String(formData.get("nom") || "").trim();
  if (!nom || nom.length > 100) {
    return { error: "El nom del grup és obligatori i no pot superar els 100 caràcters." };
  }

  const nivell = String(formData.get("nivell") || "").trim();
  if (!esNivellEducatiu(nivell)) {
    return { error: "Cal escollir un nivell educatiu vàlid." };
  }

  const nomMateria = String(formData.get("nomMateria") || "").trim();
  if (!nomMateria || nomMateria.length > 100) {
    return { error: "El nom de la matèria és obligatori i no pot superar els 100 caràcters." };
  }

  const materiaIds = [...new Set(formData.getAll("materiaIds").map(String).filter(Boolean))];
  if (materiaIds.length === 0) {
    return { error: "Cal seleccionar almenys una matèria avaluable." };
  }

  // Només es poden associar matèries avaluables del currículum i del nivell escollits.
  const materies = await prisma.materiaCurricular.findMany({
    where: {
      id: { in: materiaIds },
      marcCurricularId: espai.marcCurricularId || CURRICULUM_CATALA,
      nivells: { has: nivell },
    },
    select: { id: true, tipus: true },
  });
  const materiesValides = materies.filter((materia) => esMatriaAvaluable(materia.tipus));
  if (materiesValides.length !== materiaIds.length) {
    return { error: "Alguna de les matèries seleccionades no és avaluable per a aquest nivell." };
  }

  const alumnes = String(formData.get("alumnes") || "")
    .split(/\r?\n/)
    .map((linia) => linia.trim())
    .filter(Boolean);
  if (alumnes.length === 0) {
    return { error: "Cal afegir almenys un alumne." };
  }
  if (alumnes.some((nomAlumne) => nomAlumne.length > 150)) {
    return { error: "Els noms dels alumnes no poden superar els 150 caràcters." };
  }

  const { franjes, error: errorFranjes } = llegirHorariDelFormulari(formData);
  if (errorFranjes) return { error: errorFranjes };
  const { horari, error: errorHorari } = validarHorari(franjes);
  if (errorHorari) return { error: errorHorari };

  await prisma.grupPersonal.create({
    data: {
      espaiId: espai.id,
      nom,
      nivell,
      nomMateria,
      horari: horari ?? Prisma.DbNull,
      materies: {
        create: materiesValides.map((materia) => ({ materiaCurricularId: materia.id })),
      },
      alumnes: {
        create: alumnes.map((nomAlumne) => ({ nom: nomAlumne })),
      },
    },
  });

  // Revalidem el layout perquè la barra lateral mostri la missatgeria.
  revalidatePath("/grups-personals");
  revalidatePath("/inici");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function actualitzarGrupPersonalAction(formData: FormData) {
  const espai = await obtenirEspaiPersonal();

  const grupId = String(formData.get("grupId") || "");
  const grup = await prisma.grupPersonal.findFirst({
    where: { id: grupId, espaiId: espai.id },
    select: { id: true },
  });
  if (!grup) return { error: "No s'ha trobat el grup." };

  const { franjes, error: errorFranjes } = llegirHorariDelFormulari(formData);
  if (errorFranjes) return { error: errorFranjes };
  const { horari, error: errorHorari } = validarHorari(franjes);
  if (errorHorari) return { error: errorHorari };

  const alumnes = String(formData.get("alumnes") || "")
    .split(/\r?\n/)
    .map((linia) => linia.trim())
    .filter(Boolean);
  if (alumnes.some((nomAlumne) => nomAlumne.length > 150)) {
    return { error: "Els noms dels alumnes no poden superar els 150 caràcters." };
  }

  await prisma.$transaction([
    prisma.grupPersonal.update({
      where: { id: grup.id },
      data: { horari: horari ?? Prisma.DbNull },
    }),
    ...(alumnes.length > 0
      ? [
          prisma.alumneGrupPersonal.createMany({
            data: alumnes.map((nomAlumne) => ({ grupId: grup.id, nom: nomAlumne })),
          }),
        ]
      : []),
  ]);

  revalidatePath(`/grups-personals/${grup.id}`);
  revalidatePath("/grups-personals");
  return { ok: true };
}
