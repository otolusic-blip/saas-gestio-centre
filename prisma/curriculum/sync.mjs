import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const dataPath = resolve("prisma/curriculum/catalog.json");
const curriculumId = "CAT-LOMLOE-VIGENT";
const framework = {
  id: curriculumId,
  nom: "Currículum català vigent (LOMLOE)",
  descripcio: "Marc vigent a Catalunya amb normativa específica per etapa educativa.",
  normativa: [
    {
      etapa: "Infantil",
      norma: "Decret 21/2023, de 7 de febrer",
      url: "https://xtec.gencat.cat/ca/curriculum/infantil/decret-21-2023/",
    },
    {
      etapa: "Primària i ESO",
      norma: "Decret 175/2022, de 27 de setembre, i modificacions vigents, inclòs el Decret 480/2024",
      url: "https://xtec.gencat.cat/ca/curriculum/primaria/curriculum-175-2022/",
    },
    {
      etapa: "Batxillerat",
      norma: "Decret 171/2022, de 20 de setembre, segons el catàleg oficial de XTEC",
      url: "https://xtec.gencat.cat/ca/curriculum/batxillerat/curriculum-171-2022/",
    },
  ],
};

function assertCatalog(catalog) {
  if (
    catalog.curriculumId !== curriculumId ||
    !Array.isArray(catalog.subjects) ||
    !catalog.subjects.length
  ) {
    throw new Error("El catàleg no correspon al marc curricular esperat.");
  }

  const subjectIds = new Set();
  for (const subject of catalog.subjects) {
    if (
      !subject.id ||
      subject.id !== subject.codi ||
      subjectIds.has(subject.id) ||
      !Array.isArray(subject.competencies) ||
      !Array.isArray(subject.criteris) ||
      !Array.isArray(subject.sabers)
    ) {
      throw new Error(`Identificador de matèria invàlid o duplicat: ${subject.id}`);
    }
    subjectIds.add(subject.id);
    const competencyIds = new Set(subject.competencies.map((item) => item.id));
    if (competencyIds.size !== subject.competencies.length) {
      throw new Error(`Hi ha competències duplicades a ${subject.id}.`);
    }
    for (const criterion of subject.criteris) {
      if (
        criterion.competenciaEspecificaId &&
        !competencyIds.has(criterion.competenciaEspecificaId)
      ) {
        throw new Error(`Criteri ${criterion.id} apunta a una competència inexistent.`);
      }
    }
  }
}

const catalog = JSON.parse(await readFile(dataPath, "utf8"));
assertCatalog(catalog);

const materialIds = catalog.subjects.map((subject) => subject.id);
const competencies = catalog.subjects.flatMap((subject) =>
  subject.competencies.map((item) => ({
    id: item.id,
    materiaCurricularId: subject.id,
    codi: item.codi,
    descripcio: item.descripcio,
    ordre: item.ordre,
  })),
);
const criteria = catalog.subjects.flatMap((subject) =>
  subject.criteris.map((item) => ({
    id: item.id,
    materiaCurricularId: subject.id,
    competenciaEspecificaId: item.competenciaEspecificaId,
    codi: item.codi,
    descripcio: item.descripcio,
    abastCurricular: item.abastCurricular,
    ordre: item.ordre,
  })),
);
const sabers = catalog.subjects.flatMap((subject) =>
  subject.sabers.map((item) => ({
    id: item.id,
    materiaCurricularId: subject.id,
    bloc: item.bloc,
    descripcio: item.descripcio,
    abastCurricular: item.abastCurricular,
    ordre: item.ordre,
  })),
);

const prisma = new PrismaClient();
try {
  const staleIds = await prisma.$transaction(async (tx) => {
    await tx.marcCurricular.upsert({
      where: { id: framework.id },
      create: framework,
      update: {
        nom: framework.nom,
        descripcio: framework.descripcio,
        normativa: framework.normativa,
      },
    });

    const stale = await tx.materiaCurricular.findMany({
      where: { marcCurricularId: curriculumId, id: { notIn: materialIds } },
      select: {
        id: true,
        _count: { select: { materiesCentre: true } },
      },
    });
    const linkedStale = stale.filter((item) => item._count.materiesCentre > 0);
    if (linkedStale.length) {
      throw new Error(
        `No es poden retirar matèries curriculars encara enllaçades: ${linkedStale.map((item) => item.id).join(", ")}`,
      );
    }

    for (const subject of catalog.subjects) {
      const material = {
        id: subject.id,
        codi: subject.codi,
        codiOficial: subject.codiOficial,
        nom: subject.nom,
        etapa: subject.etapa,
        nivells: subject.nivells,
        abastCurricular: subject.abastCurricular,
        tipus: subject.tipus,
        marcCurricularId: subject.marcCurricularId,
        fontUrl: subject.fontUrl,
        contingutOficial: subject.contingutOficial,
        ordre: subject.ordre,
      };
      await tx.materiaCurricular.upsert({
        where: { id: subject.id },
        create: material,
        update: {
          codi: material.codi,
          codiOficial: material.codiOficial,
          nom: material.nom,
          etapa: material.etapa,
          nivells: material.nivells,
          abastCurricular: material.abastCurricular,
          tipus: material.tipus,
          marcCurricularId: material.marcCurricularId,
          fontUrl: material.fontUrl,
          contingutOficial: material.contingutOficial,
          ordre: material.ordre,
        },
      });
    }

    if (materialIds.length) {
      await tx.competenciaEspecifica.deleteMany({
        where: { materiaCurricularId: { in: materialIds } },
      });
      await tx.criteriAvaluacio.deleteMany({
        where: { materiaCurricularId: { in: materialIds } },
      });
      await tx.saberCurricular.deleteMany({
        where: { materiaCurricularId: { in: materialIds } },
      });
    }
    if (competencies.length) await tx.competenciaEspecifica.createMany({ data: competencies });
    if (criteria.length) await tx.criteriAvaluacio.createMany({ data: criteria });
    if (sabers.length) await tx.saberCurricular.createMany({ data: sabers });

    const staleIds = stale.map((item) => item.id);
    if (staleIds.length) {
      await tx.materiaCurricular.deleteMany({ where: { id: { in: staleIds } } });
    }
    return staleIds;
  }, { maxWait: 10_000, timeout: 300_000 });

  console.log(JSON.stringify({
    curriculumId,
    materies: materialIds.length,
    competencies: competencies.length,
    criteris: criteria.length,
    sabers: sabers.length,
    retirades: staleIds.length,
  }, null, 2));
} finally {
  await prisma.$disconnect();
}
