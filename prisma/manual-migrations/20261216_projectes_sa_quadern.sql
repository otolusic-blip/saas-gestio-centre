-- Vincula projectes amb quaderns virtuals, activitats amb avaluacions, correctors i competències.
BEGIN;

ALTER TABLE "QuadernPersonal" ADD COLUMN IF NOT EXISTS "projecteId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "QuadernPersonal_projecteId_key" ON "QuadernPersonal"("projecteId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuadernPersonal_projecteId_fkey') THEN
    ALTER TABLE "QuadernPersonal"
      ADD CONSTRAINT "QuadernPersonal_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "ProjecteSAActivitat" ADD COLUMN IF NOT EXISTS "correctorCompteId" TEXT;
ALTER TABLE "ProjecteSAActivitat" ADD COLUMN IF NOT EXISTS "avaluacioPersonalId" TEXT;
CREATE INDEX IF NOT EXISTS "ProjecteSAActivitat_correctorCompteId_idx" ON "ProjecteSAActivitat"("correctorCompteId");
CREATE UNIQUE INDEX IF NOT EXISTS "ProjecteSAActivitat_avaluacioPersonalId_key" ON "ProjecteSAActivitat"("avaluacioPersonalId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitat_correctorCompteId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitat"
      ADD CONSTRAINT "ProjecteSAActivitat_correctorCompteId_fkey"
      FOREIGN KEY ("correctorCompteId") REFERENCES "CompteUsuari"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitat_avaluacioPersonalId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitat"
      ADD CONSTRAINT "ProjecteSAActivitat_avaluacioPersonalId_fkey"
      FOREIGN KEY ("avaluacioPersonalId") REFERENCES "AvaluacioPersonal"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSAActivitatCompetencia" (
  "activitatId" TEXT NOT NULL,
  "competenciaId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSAActivitatCompetencia_pkey" PRIMARY KEY ("activitatId", "competenciaId")
);

CREATE INDEX IF NOT EXISTS "ProjecteSAActivitatCompetencia_competenciaId_idx" ON "ProjecteSAActivitatCompetencia"("competenciaId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitatCompetencia_activitatId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitatCompetencia"
      ADD CONSTRAINT "ProjecteSAActivitatCompetencia_activitatId_fkey"
      FOREIGN KEY ("activitatId") REFERENCES "ProjecteSAActivitat"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitatCompetencia_competenciaId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitatCompetencia"
      ADD CONSTRAINT "ProjecteSAActivitatCompetencia_competenciaId_fkey"
      FOREIGN KEY ("competenciaId") REFERENCES "CompetenciaEspecifica"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
