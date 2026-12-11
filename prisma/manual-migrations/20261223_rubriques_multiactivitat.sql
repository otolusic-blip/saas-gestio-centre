-- Rúbriques multiactivitat: una rúbrica pertany a un projecte i pot cobrir una o diverses activitats (N:M).
-- Additiva sobre 20261222_rubriques.sql, que ja està aplicada. Les dades existents es conserven.

ALTER TABLE "Rubrica" ADD COLUMN IF NOT EXISTS "projecteId" TEXT;
ALTER TABLE "Rubrica" ADD COLUMN IF NOT EXISTS "nom" TEXT NOT NULL DEFAULT 'Rúbrica';
ALTER TABLE "Rubrica" ADD COLUMN IF NOT EXISTS "mode" TEXT NOT NULL DEFAULT 'SEPARADA';

UPDATE "Rubrica" r
SET "projecteId" = a."projecteId", "nom" = 'Rúbrica ' || a."nom"
FROM "ProjecteSAActivitat" a
WHERE a."id" = r."activitatId" AND r."projecteId" IS NULL;

ALTER TABLE "Rubrica" ALTER COLUMN "projecteId" SET NOT NULL;
ALTER TABLE "Rubrica" DROP CONSTRAINT IF EXISTS "Rubrica_projecteId_fkey";
ALTER TABLE "Rubrica" ADD CONSTRAINT "Rubrica_projecteId_fkey" FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "Rubrica_projecteId_idx" ON "Rubrica"("projecteId");

CREATE TABLE IF NOT EXISTS "RubricaActivitat" (
  "rubricaId" TEXT NOT NULL,
  "activitatId" TEXT NOT NULL,
  CONSTRAINT "RubricaActivitat_pkey" PRIMARY KEY ("rubricaId", "activitatId"),
  CONSTRAINT "RubricaActivitat_rubricaId_fkey" FOREIGN KEY ("rubricaId") REFERENCES "Rubrica"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RubricaActivitat_activitatId_fkey" FOREIGN KEY ("activitatId") REFERENCES "ProjecteSAActivitat"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "RubricaActivitat_activitatId_idx" ON "RubricaActivitat"("activitatId");

INSERT INTO "RubricaActivitat" ("rubricaId", "activitatId")
SELECT "id", "activitatId" FROM "Rubrica" WHERE "activitatId" IS NOT NULL
ON CONFLICT DO NOTHING;

-- Competència de cada ítem (en rúbriques multiactivitat cada ítem escull la seva).
ALTER TABLE "RubricaItem" ADD COLUMN IF NOT EXISTS "competenciaId" TEXT;
ALTER TABLE "RubricaItem" DROP CONSTRAINT IF EXISTS "RubricaItem_competenciaId_fkey";
ALTER TABLE "RubricaItem" ADD CONSTRAINT "RubricaItem_competenciaId_fkey" FOREIGN KEY ("competenciaId") REFERENCES "CompetenciaEspecifica"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "RubricaItem_competenciaId_idx" ON "RubricaItem"("competenciaId");

-- El codi qualificable (NA, AS, AN, AE) és per alumne i per activitat.
ALTER TABLE "RubricaAlumne" ADD COLUMN IF NOT EXISTS "activitatId" TEXT;
UPDATE "RubricaAlumne" ra
SET "activitatId" = r."activitatId"
FROM "Rubrica" r
WHERE r."id" = ra."rubricaId" AND ra."activitatId" IS NULL AND r."activitatId" IS NOT NULL;
DELETE FROM "RubricaAlumne" WHERE "activitatId" IS NULL;
ALTER TABLE "RubricaAlumne" ALTER COLUMN "activitatId" SET NOT NULL;
ALTER TABLE "RubricaAlumne" DROP CONSTRAINT IF EXISTS "RubricaAlumne_pkey";
ALTER TABLE "RubricaAlumne" ADD CONSTRAINT "RubricaAlumne_pkey" PRIMARY KEY ("rubricaId", "activitatId", "alumneId");
ALTER TABLE "RubricaAlumne" DROP CONSTRAINT IF EXISTS "RubricaAlumne_rubricaId_activitatId_fkey";
ALTER TABLE "RubricaAlumne" ADD CONSTRAINT "RubricaAlumne_rubricaId_activitatId_fkey" FOREIGN KEY ("rubricaId", "activitatId") REFERENCES "RubricaActivitat"("rubricaId", "activitatId") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "RubricaAlumne_activitatId_idx" ON "RubricaAlumne"("activitatId");

-- Ara la relació amb l'activitat és a RubricaActivitat i la matèria la donen les competències.
ALTER TABLE "Rubrica" DROP COLUMN IF EXISTS "activitatId";
ALTER TABLE "Rubrica" DROP COLUMN IF EXISTS "materiaCurricularId";
