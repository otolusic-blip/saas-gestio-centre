-- Rúbriques d'activitat: matèries múltiples per activitat i taules de rúbrica, ítems i notes.
CREATE TABLE IF NOT EXISTS "ProjecteSAActivitatMateria" (
  "activitatId" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSAActivitatMateria_pkey" PRIMARY KEY ("activitatId", "materiaCurricularId"),
  CONSTRAINT "ProjecteSAActivitatMateria_activitatId_fkey" FOREIGN KEY ("activitatId") REFERENCES "ProjecteSAActivitat"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProjecteSAActivitatMateria_materiaCurricularId_fkey" FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ProjecteSAActivitatMateria_materiaCurricularId_idx" ON "ProjecteSAActivitatMateria"("materiaCurricularId");

-- Les activitats existents passen a tenir la seva matèria principal com a única matèria.
INSERT INTO "ProjecteSAActivitatMateria" ("activitatId", "materiaCurricularId")
SELECT "id", "materiaCurricularId" FROM "ProjecteSAActivitat" WHERE "materiaCurricularId" IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS "Rubrica" (
  "id" TEXT NOT NULL,
  "activitatId" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Rubrica_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Rubrica_activitatId_fkey" FOREIGN KEY ("activitatId") REFERENCES "ProjecteSAActivitat"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Rubrica_materiaCurricularId_fkey" FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Rubrica_activitatId_materiaCurricularId_key" ON "Rubrica"("activitatId", "materiaCurricularId");

CREATE TABLE IF NOT EXISTS "RubricaItem" (
  "id" TEXT NOT NULL,
  "rubricaId" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL,
  "nom" TEXT NOT NULL DEFAULT '',
  "excelent" TEXT NOT NULL DEFAULT '',
  "notable" TEXT NOT NULL DEFAULT '',
  "suficient" TEXT NOT NULL DEFAULT '',
  "insuficient" TEXT NOT NULL DEFAULT '',
  "pes" DECIMAL(5,2) NOT NULL DEFAULT 1,
  CONSTRAINT "RubricaItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RubricaItem_rubricaId_fkey" FOREIGN KEY ("rubricaId") REFERENCES "Rubrica"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "RubricaItem_rubricaId_ordre_key" ON "RubricaItem"("rubricaId", "ordre");

CREATE TABLE IF NOT EXISTS "RubricaNota" (
  "itemId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "nivell" INTEGER NOT NULL,
  CONSTRAINT "RubricaNota_pkey" PRIMARY KEY ("itemId", "alumneId"),
  CONSTRAINT "RubricaNota_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "RubricaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RubricaNota_alumneId_fkey" FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "RubricaNota_alumneId_idx" ON "RubricaNota"("alumneId");

CREATE TABLE IF NOT EXISTS "RubricaAlumne" (
  "rubricaId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "codi" TEXT,
  CONSTRAINT "RubricaAlumne_pkey" PRIMARY KEY ("rubricaId", "alumneId"),
  CONSTRAINT "RubricaAlumne_rubricaId_fkey" FOREIGN KEY ("rubricaId") REFERENCES "Rubrica"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RubricaAlumne_alumneId_fkey" FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "RubricaAlumne_alumneId_idx" ON "RubricaAlumne"("alumneId");
