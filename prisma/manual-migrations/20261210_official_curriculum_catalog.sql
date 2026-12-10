BEGIN;

CREATE TABLE IF NOT EXISTS "MarcCurricular" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "descripcio" TEXT NOT NULL,
  "normativa" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MarcCurricular_pkey" PRIMARY KEY ("id")
);

INSERT INTO "MarcCurricular" ("id", "nom", "descripcio", "normativa")
VALUES
  (
    'CAT-LOMLOE-VIGENT',
    'Currículum català vigent (LOMLOE)',
    'Marc vigent a Catalunya amb normativa específica per etapa educativa.',
    '[
      {"etapa":"Infantil","norma":"Decret 21/2023, de 7 de febrer","url":"https://xtec.gencat.cat/ca/curriculum/infantil/decret-21-2023/"},
      {"etapa":"Primària i ESO","norma":"Decret 175/2022, de 27 de setembre, i modificacions vigents, inclòs el Decret 480/2024","url":"https://xtec.gencat.cat/ca/curriculum/primaria/curriculum-175-2022/"},
      {"etapa":"Batxillerat","norma":"Decret 171/2022, de 20 de setembre, segons el catàleg oficial de XTEC","url":"https://xtec.gencat.cat/ca/curriculum/batxillerat/curriculum-171-2022/"}
    ]'::jsonb
  ),
  (
    'ALTRE',
    'Altre marc curricular',
    'Marc normatiu especificat pel centre.',
    '[]'::jsonb
  )
ON CONFLICT ("id") DO UPDATE SET
  "nom" = EXCLUDED."nom",
  "descripcio" = EXCLUDED."descripcio",
  "normativa" = EXCLUDED."normativa",
  "updatedAt" = CURRENT_TIMESTAMP;

ALTER TABLE "Centre"
  ADD COLUMN IF NOT EXISTS "marcCurricularId" TEXT NOT NULL DEFAULT 'CAT-LOMLOE-VIGENT',
  ADD COLUMN IF NOT EXISTS "normativaCurricularPersonalitzada" TEXT;

CREATE INDEX IF NOT EXISTS "Centre_marcCurricularId_idx"
  ON "Centre"("marcCurricularId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Centre_marcCurricularId_fkey'
  ) THEN
    ALTER TABLE "Centre"
      ADD CONSTRAINT "Centre_marcCurricularId_fkey"
      FOREIGN KEY ("marcCurricularId") REFERENCES "MarcCurricular"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "MateriaCurricular" (
  "id" TEXT NOT NULL,
  "codi" TEXT NOT NULL,
  "codiOficial" TEXT,
  "nom" TEXT NOT NULL,
  "etapa" TEXT NOT NULL,
  "nivells" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "abastCurricular" TEXT NOT NULL,
  "tipus" TEXT NOT NULL,
  "marcCurricularId" TEXT NOT NULL,
  "fontUrl" TEXT NOT NULL,
  "contingutOficial" TEXT NOT NULL DEFAULT '',
  "ordre" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MateriaCurricular_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MateriaCurricular_codi_key"
  ON "MateriaCurricular"("codi");
CREATE INDEX IF NOT EXISTS "MateriaCurricular_marcCurricularId_etapa_ordre_idx"
  ON "MateriaCurricular"("marcCurricularId", "etapa", "ordre");
CREATE INDEX IF NOT EXISTS "MateriaCurricular_nivells_idx"
  ON "MateriaCurricular" USING GIN ("nivells");

ALTER TABLE "Materia"
  ADD COLUMN IF NOT EXISTS "materiaCurricularId" TEXT;
CREATE INDEX IF NOT EXISTS "Materia_materiaCurricularId_idx"
  ON "Materia"("materiaCurricularId");
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Materia_materiaCurricularId_fkey'
  ) THEN
    ALTER TABLE "Materia"
      ADD CONSTRAINT "Materia_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "CompetenciaEspecifica" (
  "id" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  "codi" TEXT NOT NULL,
  "descripcio" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "CompetenciaEspecifica_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CompetenciaEspecifica_materiaCurricularId_codi_key"
  ON "CompetenciaEspecifica"("materiaCurricularId", "codi");
CREATE INDEX IF NOT EXISTS "CompetenciaEspecifica_materiaCurricularId_ordre_idx"
  ON "CompetenciaEspecifica"("materiaCurricularId", "ordre");

CREATE TABLE IF NOT EXISTS "CriteriAvaluacio" (
  "id" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  "competenciaEspecificaId" TEXT,
  "codi" TEXT NOT NULL,
  "descripcio" TEXT NOT NULL,
  "abastCurricular" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "CriteriAvaluacio_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CriteriAvaluacio_materiaCurricularId_abastCurricular_ordre_idx"
  ON "CriteriAvaluacio"("materiaCurricularId", "abastCurricular", "ordre");
CREATE INDEX IF NOT EXISTS "CriteriAvaluacio_competenciaEspecificaId_abastCurricular_ordre_idx"
  ON "CriteriAvaluacio"("competenciaEspecificaId", "abastCurricular", "ordre");

CREATE TABLE IF NOT EXISTS "SaberCurricular" (
  "id" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  "bloc" TEXT NOT NULL,
  "descripcio" TEXT NOT NULL,
  "abastCurricular" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "SaberCurricular_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SaberCurricular_materiaCurricularId_abastCurricular_ordre_idx"
  ON "SaberCurricular"("materiaCurricularId", "abastCurricular", "ordre");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'MateriaCurricular_marcCurricularId_fkey') THEN
    ALTER TABLE "MateriaCurricular"
      ADD CONSTRAINT "MateriaCurricular_marcCurricularId_fkey"
      FOREIGN KEY ("marcCurricularId") REFERENCES "MarcCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetenciaEspecifica_materiaCurricularId_fkey') THEN
    ALTER TABLE "CompetenciaEspecifica"
      ADD CONSTRAINT "CompetenciaEspecifica_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CriteriAvaluacio_materiaCurricularId_fkey') THEN
    ALTER TABLE "CriteriAvaluacio"
      ADD CONSTRAINT "CriteriAvaluacio_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CriteriAvaluacio_competenciaEspecificaId_fkey') THEN
    ALTER TABLE "CriteriAvaluacio"
      ADD CONSTRAINT "CriteriAvaluacio_competenciaEspecificaId_fkey"
      FOREIGN KEY ("competenciaEspecificaId") REFERENCES "CompetenciaEspecifica"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SaberCurricular_materiaCurricularId_fkey') THEN
    ALTER TABLE "SaberCurricular"
      ADD CONSTRAINT "SaberCurricular_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
