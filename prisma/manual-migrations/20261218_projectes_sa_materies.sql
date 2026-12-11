-- Matèries avaluables de cada projecte i matèria de cada activitat.
BEGIN;

CREATE TABLE IF NOT EXISTS "ProjecteSAMateria" (
  "projecteId" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSAMateria_pkey" PRIMARY KEY ("projecteId", "materiaCurricularId")
);
CREATE INDEX IF NOT EXISTS "ProjecteSAMateria_materiaCurricularId_idx" ON "ProjecteSAMateria"("materiaCurricularId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAMateria_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSAMateria"
      ADD CONSTRAINT "ProjecteSAMateria_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAMateria_materiaCurricularId_fkey') THEN
    ALTER TABLE "ProjecteSAMateria"
      ADD CONSTRAINT "ProjecteSAMateria_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "ProjecteSAActivitat" ADD COLUMN IF NOT EXISTS "materiaCurricularId" TEXT;
CREATE INDEX IF NOT EXISTS "ProjecteSAActivitat_materiaCurricularId_idx" ON "ProjecteSAActivitat"("materiaCurricularId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitat_materiaCurricularId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitat"
      ADD CONSTRAINT "ProjecteSAActivitat_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
