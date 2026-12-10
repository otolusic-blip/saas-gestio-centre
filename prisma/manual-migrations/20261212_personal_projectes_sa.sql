BEGIN;

CREATE TABLE IF NOT EXISTS "ProjecteSA" (
  "id" TEXT NOT NULL,
  "espaiId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "dataInici" DATE NOT NULL,
  "dataFi" DATE NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjecteSA_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProjecteSA_espaiId_idx" ON "ProjecteSA"("espaiId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSA_espaiId_fkey') THEN
    ALTER TABLE "ProjecteSA"
      ADD CONSTRAINT "ProjecteSA_espaiId_fkey"
      FOREIGN KEY ("espaiId") REFERENCES "EspaiPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSAGrup" (
  "projecteId" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSAGrup_pkey" PRIMARY KEY ("projecteId", "grupId")
);

CREATE INDEX IF NOT EXISTS "ProjecteSAGrup_grupId_idx" ON "ProjecteSAGrup"("grupId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAGrup_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSAGrup"
      ADD CONSTRAINT "ProjecteSAGrup_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAGrup_grupId_fkey') THEN
    ALTER TABLE "ProjecteSAGrup"
      ADD CONSTRAINT "ProjecteSAGrup_grupId_fkey"
      FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSACompetencia" (
  "projecteId" TEXT NOT NULL,
  "competenciaId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSACompetencia_pkey" PRIMARY KEY ("projecteId", "competenciaId")
);

CREATE INDEX IF NOT EXISTS "ProjecteSACompetencia_competenciaId_idx" ON "ProjecteSACompetencia"("competenciaId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSACompetencia_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSACompetencia"
      ADD CONSTRAINT "ProjecteSACompetencia_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSACompetencia_competenciaId_fkey') THEN
    ALTER TABLE "ProjecteSACompetencia"
      ADD CONSTRAINT "ProjecteSACompetencia_competenciaId_fkey"
      FOREIGN KEY ("competenciaId") REFERENCES "CompetenciaEspecifica"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
