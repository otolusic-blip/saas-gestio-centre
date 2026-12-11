"use server";

import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CODIS_PER_TIPUS, CODIS_QUALIFICABLE, NOTA_NUMERICA_MAXIMA, NOTA_NUMERICA_MINIMA } from "@/lib/avaluacio-codis";
import { revalidatePath } from "next/cache";
import { assegurarAlumnesQuadernTutoria } from "@/lib/quadern-tutoria";
import { esColorQuadern } from "@/lib/quadern-colors";
import { assolimentAutomatic, mitjanaPonderada, notaEnEscala4, type EscalaQualificacio } from "@/lib/qualificacio-final";

async function obtenirEspaiPersonalId() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  const espaiId = String(user?.personalWorkspaceId || "");
  if (!user || user.contextType !== "PERSONAL" || !espaiId) {
    throw new Error("No tens accés a l'espai personal.");
  }
  return espaiId;
}

export async function crearEsdevenimentPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const titol = String(formData.get("titol") || "").trim();
  const descripcio = String(formData.get("descripcio") || "").trim();
  const inici = new Date(String(formData.get("inici") || ""));
  const finalRaw = String(formData.get("final") || "");
  const final = finalRaw ? new Date(finalRaw) : null;

  if (!titol || titol.length > 120 || Number.isNaN(inici.getTime())) {
    throw new Error("El títol i la data d'inici són obligatoris.");
  }
  if (final && (Number.isNaN(final.getTime()) || final <= inici)) {
    throw new Error("La data final ha de ser posterior a la data d'inici.");
  }

  await prisma.esdevenimentPersonal.create({
    data: {
      espaiId,
      titol,
      descripcio: descripcio || null,
      inici,
      final,
    },
  });
  revalidatePath("/agenda-personal");
}

export async function crearQuadernTutoriaAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const nom = String(formData.get("nom") || "").trim();
  const grupId = String(formData.get("grupId") || "");
  if (!nom || nom.length > 120) throw new Error("El nom del quadern és obligatori.");

  const grup = await prisma.grupPersonal.findFirst({ where: { id: grupId, espaiId }, select: { id: true } });
  if (!grup) throw new Error("Cal seleccionar un grup de l'espai personal.");

  const quadern = await prisma.quadernPersonal.create({
    data: { espaiId, nom, tipus: "TUTORIA", grupId: grup.id },
    select: { id: true },
  });
  await assegurarAlumnesQuadernTutoria(quadern.id);
  revalidatePath("/quaderns-personals");
}

export async function actualitzarColorQuadernTutoriaAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const quadernId = String(formData.get("quadernId") || "");
  const color = String(formData.get("color") || "");
  if (!esColorQuadern(color)) return { error: "El color seleccionat no és vàlid." };

  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: quadernId, espaiId, tipus: "TUTORIA" },
    select: { id: true },
  });
  if (!quadern) return { error: "Quadern no trobat al teu espai." };

  await prisma.quadernPersonal.update({ where: { id: quadern.id }, data: { color } });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

async function alumneTutoriaDelEspai(alumneId: string, espaiId: string) {
  const alumne = await prisma.alumnePersonal.findFirst({
    where: { id: alumneId, quadern: { espaiId, tipus: "TUTORIA" } },
    select: { id: true, quadernId: true },
  });
  if (!alumne) throw new Error("Alumne no trobat al quadern de seguiment tutorial.");
  return alumne;
}

function textOpcional(formData: FormData, camp: string, maxLength = 160) {
  const valor = String(formData.get(camp) || "").trim();
  if (valor.length > maxLength) throw new Error(`El camp ${camp} és massa llarg.`);
  return valor || null;
}

function dataOpcional(formData: FormData, camp: string) {
  const valor = String(formData.get(camp) || "");
  if (!valor) return null;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) throw new Error("La data de naixement no és vàlida.");
  return data;
}

export async function desarDadesAlumneTutoriaAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const alumne = await alumneTutoriaDelEspai(String(formData.get("alumneId") || ""), espaiId);

  await prisma.alumnePersonal.update({
    where: { id: alumne.id },
    data: {
      dataNaixement: dataOpcional(formData, "dataNaixement"),
      tutor1Nom: textOpcional(formData, "tutor1Nom"),
      tutor1Telefon: textOpcional(formData, "tutor1Telefon", 40),
      tutor1Correu: textOpcional(formData, "tutor1Correu"),
      tutor2Nom: textOpcional(formData, "tutor2Nom"),
      tutor2Telefon: textOpcional(formData, "tutor2Telefon", 40),
      tutor2Correu: textOpcional(formData, "tutor2Correu"),
      plaIndividualitzat: formData.get("plaIndividualitzat") === "on",
    },
  });
  revalidatePath("/quaderns-personals");
}

export async function crearEntradaTutoriaAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const alumne = await alumneTutoriaDelEspai(String(formData.get("alumneId") || ""), espaiId);
  const titol = String(formData.get("titol") || "").trim();
  const cos = String(formData.get("cos") || "").trim();
  const data = new Date(String(formData.get("data") || ""));
  if (!titol || titol.length > 160 || !cos || Number.isNaN(data.getTime())) {
    throw new Error("El títol, la data i el cos de l'entrada són obligatoris.");
  }

  await prisma.entradaQuadernTutoria.create({
    data: { quadernId: alumne.quadernId, alumneId: alumne.id, titol, data, cos },
  });
  revalidatePath("/quaderns-personals");
}

export async function crearAlumnePersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const cognoms = String(formData.get("cognoms") || "").trim();
  if (!nom || nom.length > 120 || cognoms.length > 120) {
    throw new Error("Revisa el nom i els cognoms de l'alumne.");
  }

  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: quadernId, espaiId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al teu espai.");

  await prisma.alumnePersonal.create({
    data: { quadernId, nom, cognoms: cognoms || null },
  });
  revalidatePath("/quaderns-personals");
}

export async function crearAvaluacioPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const quadernId = String(formData.get("quadernId") || "");
  const nom = String(formData.get("nom") || "").trim();
  const pes = Number(formData.get("pes") || 1);
  const puntuacioMaxima = Number(formData.get("puntuacioMaxima") || 10);
  const dataRaw = String(formData.get("data") || "");
  const data = dataRaw ? new Date(dataRaw) : null;

  if (!nom || nom.length > 120 || !Number.isFinite(pes) || pes <= 0 ||
      !Number.isFinite(puntuacioMaxima) || puntuacioMaxima <= 0 ||
      (data && Number.isNaN(data.getTime()))) {
    throw new Error("Revisa el nom, el pes, la puntuació màxima i la data.");
  }

  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: quadernId, espaiId },
    select: { id: true },
  });
  if (!quadern) throw new Error("Quadern no trobat al teu espai.");

  await prisma.avaluacioPersonal.create({
    data: {
      quadernId,
      nom,
      data,
      pes: new Prisma.Decimal(pes),
      puntuacioMaxima: new Prisma.Decimal(puntuacioMaxima),
    },
  });
  revalidatePath("/quaderns-personals");
}

export async function desarNotaPersonalAction(formData: FormData) {
  const espaiId = await obtenirEspaiPersonalId();
  const avaluacioId = String(formData.get("avaluacioId") || "");
  const alumneId = String(formData.get("alumneId") || "");
  const comentariEnviat = formData.has("comentari");
  const comentari = String(formData.get("comentari") || "").trim();
  const codi = String(formData.get("codi") || "").trim();
  const valorText = String(formData.get("valor") ?? "");

  if (comentari.length > 500) {
    return { error: "El comentari és massa llarg." };
  }

  const [avaluacio, alumne] = await Promise.all([
    prisma.avaluacioPersonal.findFirst({
      where: { id: avaluacioId, quadern: { espaiId } },
      select: {
        id: true,
        quadernId: true,
        puntuacioMaxima: true,
        activitat: { select: { tipus: true } },
      },
    }),
    prisma.alumnePersonal.findFirst({
      where: { id: alumneId, quadern: { espaiId } },
      select: { id: true, quadernId: true },
    }),
  ]);
  if (!avaluacio || !alumne || avaluacio.quadernId !== alumne.quadernId) {
    return { error: "Aquesta avaluació o aquest alumne no pertanyen al teu espai." };
  }

  const tipus = avaluacio.activitat?.tipus;
  let valor: Prisma.Decimal | null = null;
  let codiNota: string | null = null;

  if (tipus === "FET_NO_FET" || tipus === "QUALIFICABLE") {
    // Les activitats de projecte amb codi només accepten els codis del seu tipus.
    const permesos = CODIS_PER_TIPUS[tipus].map((item) => item.codi) as string[];
    if (codi && !permesos.includes(codi)) {
      return { error: "El codi de qualificació no és vàlid per a aquesta activitat." };
    }
    codiNota = codi || null;
  } else if (tipus === "NUMERICA") {
    const numero = Number(valorText);
    if (!Number.isFinite(numero) || numero < NOTA_NUMERICA_MINIMA || numero > NOTA_NUMERICA_MAXIMA) {
      return { error: `La nota ha d'estar entre ${NOTA_NUMERICA_MINIMA} i ${NOTA_NUMERICA_MAXIMA}.` };
    }
    valor = new Prisma.Decimal(numero);
  } else {
    // Avaluació lliure del quadern (no vinculada a cap projecte).
    const numero = Number(valorText);
    if (!Number.isFinite(numero) || numero < 0) {
      return { error: "La nota ha de ser vàlida i no pot ser negativa." };
    }
    if (numero > avaluacio.puntuacioMaxima.toNumber()) {
      return { error: "La nota no pot superar la puntuació màxima de l'avaluació." };
    }
    valor = new Prisma.Decimal(numero);
  }

  // Només s'actualitza el comentari si el formulari l'envia, per no esborrar-lo en desar només la nota.
  const dadesComentari = comentariEnviat ? { comentari: comentari || null } : {};
  await prisma.notaPersonal.upsert({
    where: { avaluacioId_alumneId: { avaluacioId, alumneId } },
    update: { valor, codi: codiNota, ...dadesComentari },
    create: {
      avaluacioId,
      alumneId,
      valor,
      codi: codiNota,
      comentari: comentari || null,
    },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

const CODIS_ASSOLIMENT = CODIS_QUALIFICABLE.map((item) => item.codi as string);

function validarEscalaQualificacio(escala: number): escala is EscalaQualificacio {
  return escala === 4 || escala === 10;
}

async function obtenirQualificacioPropia(qualificacioId: string, espaiId: string) {
  return prisma.qualificacioFinalMateria.findFirst({
    where: { id: qualificacioId, quadern: { espaiId } },
    select: { id: true, quadernId: true, escala: true },
  });
}

export async function activarQualificacioFinalAction(input: { quadernId: string; escala: number; avaluacioIds: string[] }) {
  const espaiId = await obtenirEspaiPersonalId();
  if (!validarEscalaQualificacio(input.escala)) {
    return { error: "L'escala ha de ser sobre 4 o sobre 10." };
  }
  const quadern = await prisma.quadernPersonal.findFirst({
    where: { id: input.quadernId, espaiId, tipus: "AVALUACIO", projecteId: { not: null } },
    select: { id: true },
  });
  if (!quadern) {
    return { error: "Aquest quadern no pot tenir qualificació final." };
  }

  const avaluacions = await prisma.avaluacioPersonal.findMany({
    where: { quadernId: quadern.id, id: { in: input.avaluacioIds } },
    select: { id: true, activitat: { select: { materiaCurricularId: true, tipus: true } } },
  });
  // Les activitats fet/no fet no entren a la qualificació final.
  const qualificables = avaluacions.filter((avaluacio) => avaluacio.activitat?.tipus !== "FET_NO_FET");
  if (qualificables.length === 0) {
    return { error: "Selecciona almenys una activitat qualificable." };
  }

  // Cada matèria té la seva qualificació; les activitats sense matèria van a la clau buida.
  const perMateria = new Map<string, string[]>();
  for (const avaluacio of qualificables) {
    const clau = avaluacio.activitat?.materiaCurricularId ?? "";
    perMateria.set(clau, [...(perMateria.get(clau) ?? []), avaluacio.id]);
  }

  await prisma.$transaction(async (tx) => {
    const existents = await tx.qualificacioFinalMateria.findMany({
      where: { quadernId: quadern.id },
      select: { id: true, materiaCurricularId: true },
    });
    for (const existent of existents) {
      if (!perMateria.has(existent.materiaCurricularId ?? "")) {
        await tx.qualificacioFinalMateria.delete({ where: { id: existent.id } });
      }
    }

    for (const [clau, avaluacioIds] of perMateria) {
      const materiaCurricularId = clau || null;
      const existent = existents.find((item) => (item.materiaCurricularId ?? "") === clau);
      const qualificacio = existent
        ? await tx.qualificacioFinalMateria.update({ where: { id: existent.id }, data: { escala: input.escala } })
        : await tx.qualificacioFinalMateria.create({
            data: { quadernId: quadern.id, materiaCurricularId, escala: input.escala },
          });

      await tx.qualificacioFinalActivitat.deleteMany({
        where: { qualificacioId: qualificacio.id, avaluacioId: { notIn: avaluacioIds } },
      });
      // Pes inicial igual per a cada activitat de la matèria; es pot ajustar després.
      const percentatge = new Prisma.Decimal(Math.round((100 / avaluacioIds.length) * 100) / 100);
      for (const avaluacioId of avaluacioIds) {
        await tx.qualificacioFinalActivitat.upsert({
          where: { qualificacioId_avaluacioId: { qualificacioId: qualificacio.id, avaluacioId } },
          update: { percentatge },
          create: { qualificacioId: qualificacio.id, avaluacioId, percentatge },
        });
      }
    }
  });

  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function desarPercentatgeActivitatQualificacioAction(input: {
  qualificacioId: string;
  avaluacioId: string;
  percentatge: number;
}) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await obtenirQualificacioPropia(input.qualificacioId, espaiId);
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };
  if (!Number.isFinite(input.percentatge) || input.percentatge < 0 || input.percentatge > 100) {
    return { error: "El percentatge ha d'estar entre 0 i 100." };
  }
  const avaluacio = await prisma.avaluacioPersonal.findFirst({
    where: { id: input.avaluacioId, quadernId: qualificacio.quadernId },
    select: { id: true, activitat: { select: { tipus: true } } },
  });
  if (!avaluacio) return { error: "Aquesta activitat no pertany a aquest quadern." };
  if (avaluacio.activitat?.tipus === "FET_NO_FET") {
    return { error: "Les activitats fet/no fet no entren a la qualificació final." };
  }

  const percentatge = new Prisma.Decimal(input.percentatge);

  await prisma.qualificacioFinalActivitat.upsert({
    where: { qualificacioId_avaluacioId: { qualificacioId: qualificacio.id, avaluacioId: avaluacio.id } },
    update: { percentatge },
    create: { qualificacioId: qualificacio.id, avaluacioId: avaluacio.id, percentatge },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function eliminarActivitatQualificacioAction(input: { qualificacioId: string; avaluacioId: string }) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await obtenirQualificacioPropia(input.qualificacioId, espaiId);
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };
  await prisma.qualificacioFinalActivitat.deleteMany({
    where: { qualificacioId: qualificacio.id, avaluacioId: input.avaluacioId },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// Assoliment: a l'escala 4 es guarda el codi (NP..AE) i el seu valor 0–4; a l'escala 10, un enter 0–10.
export async function desarQualificacioAlumneAction(input: {
  qualificacioId: string;
  alumneId: string;
  assolimentCodi?: string | null;
  assolimentValor?: number | null;
  comentari?: string | null;
}) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await obtenirQualificacioPropia(input.qualificacioId, espaiId);
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };
  const alumne = await prisma.alumnePersonal.findFirst({
    where: { id: input.alumneId, quadernId: qualificacio.quadernId },
    select: { id: true },
  });
  if (!alumne) return { error: "Aquest alumne no pertany a aquest quadern." };

  const dades: { assolimentCodi?: string | null; assolimentValor?: number | null; comentari?: string | null } = {};

  if (input.assolimentCodi !== undefined) {
    if (input.assolimentCodi === null) {
      dades.assolimentCodi = null;
      dades.assolimentValor = null;
    } else {
      const index = CODIS_ASSOLIMENT.indexOf(input.assolimentCodi);
      if (qualificacio.escala !== 4 || index < 0) {
        return { error: "L'assoliment no és vàlid per a aquesta escala." };
      }
      dades.assolimentCodi = input.assolimentCodi;
      dades.assolimentValor = index;
    }
  }

  if (input.assolimentValor !== undefined) {
    if (input.assolimentValor === null) {
      dades.assolimentValor = null;
      dades.assolimentCodi = null;
    } else {
      if (qualificacio.escala !== 10 || !Number.isInteger(input.assolimentValor) || input.assolimentValor < 0 || input.assolimentValor > 10) {
        return { error: "L'assoliment ha de ser un enter entre 0 i 10." };
      }
      dades.assolimentValor = input.assolimentValor;
      dades.assolimentCodi = null;
    }
  }

  if (input.comentari !== undefined) {
    const comentari = (input.comentari ?? "").trim();
    if (comentari.length > 1000) return { error: "El comentari és massa llarg." };
    dades.comentari = comentari || null;
  }

  await prisma.qualificacioFinalAlumne.upsert({
    where: { qualificacioId_alumneId: { qualificacioId: qualificacio.id, alumneId: alumne.id } },
    update: dades,
    create: { qualificacioId: qualificacio.id, alumneId: alumne.id, ...dades },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

export async function desarComentariGeneralQualificacioAction(input: { qualificacioId: string; comentari: string }) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await obtenirQualificacioPropia(input.qualificacioId, espaiId);
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };
  const comentari = input.comentari.trim();
  if (comentari.length > 2000) return { error: "El comentari és massa llarg." };
  await prisma.qualificacioFinalMateria.update({
    where: { id: qualificacio.id },
    data: { comentariGeneral: comentari || null },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// L'opció "afegir comentari" és global del quadern: s'aplica a totes les matèries de la qualificació final.
export async function canviarComentarisActiusQualificacioAction(input: { qualificacioId: string; activa: boolean }) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await obtenirQualificacioPropia(input.qualificacioId, espaiId);
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };
  await prisma.qualificacioFinalMateria.updateMany({
    where: { quadernId: qualificacio.quadernId },
    data: { comentarisActius: input.activa },
  });
  revalidatePath("/quaderns-personals");
  return { ok: true };
}

// Calcula l'assoliment de cada alumne amb nota a partir de la mitjana ponderada de les activitats de la matèria.
export async function assignarAssolimentsAutomaticsAction(input: { qualificacioId: string }) {
  const espaiId = await obtenirEspaiPersonalId();
  const qualificacio = await prisma.qualificacioFinalMateria.findFirst({
    where: { id: input.qualificacioId, quadern: { espaiId } },
    select: {
      id: true,
      escala: true,
      quadernId: true,
      activitats: {
        select: {
          avaluacioId: true,
          percentatge: true,
          avaluacio: {
            select: {
              puntuacioMaxima: true,
              notes: { select: { alumneId: true, valor: true, codi: true } },
            },
          },
        },
      },
    },
  });
  if (!qualificacio) return { error: "Aquesta qualificació no pertany al teu espai." };

  const alumnes = await prisma.alumnePersonal.findMany({
    where: { quadernId: qualificacio.quadernId },
    select: { id: true },
  });

  const operacions = [];
  for (const alumne of alumnes) {
    const elements = qualificacio.activitats.map((activitat) => {
      const nota = activitat.avaluacio.notes.find((item) => item.alumneId === alumne.id);
      return {
        percentatge: activitat.percentatge.toNumber(),
        notaEscala4: notaEnEscala4({
          codi: nota?.codi,
          valor: nota?.valor?.toNumber(),
          puntuacioMaxima: activitat.avaluacio.puntuacioMaxima.toNumber(),
        }),
      };
    });
    const assoliment = assolimentAutomatic(mitjanaPonderada(elements), qualificacio.escala as EscalaQualificacio);
    if (!assoliment) continue;
    const dades = { assolimentValor: assoliment.valor, assolimentCodi: assoliment.codi };
    operacions.push(
      prisma.qualificacioFinalAlumne.upsert({
        where: { qualificacioId_alumneId: { qualificacioId: qualificacio.id, alumneId: alumne.id } },
        update: dades,
        create: { qualificacioId: qualificacio.id, alumneId: alumne.id, ...dades },
      }),
    );
  }
  await prisma.$transaction(operacions);

  revalidatePath("/quaderns-personals");
  return { ok: true, actualitzats: operacions.length };
}
