-- Qualificació final dels quaderns d'avaluació: per matèria, activitats ponderades i assoliment per alumne.
BEGIN;

CREATE TABLE IF NOT EXISTS "QualificacioFinalMateria" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "materiaCurricularId" TEXT,
  "escala" INTEGER NOT NULL DEFAULT 10,
  "comentariGeneral" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QualificacioFinalMateria_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "QualificacioFinalMateria_quadernId_materiaCurricularId_key"
  ON "QualificacioFinalMateria"("quadernId", "materiaCurricularId");

CREATE TABLE IF NOT EXISTS "QualificacioFinalActivitat" (
  "qualificacioId" TEXT NOT NULL,
  "avaluacioId" TEXT NOT NULL,
  "percentatge" DECIMAL(5,2) NOT NULL DEFAULT 0,
  CONSTRAINT "QualificacioFinalActivitat_pkey" PRIMARY KEY ("qualificacioId", "avaluacioId")
);

CREATE INDEX IF NOT EXISTS "QualificacioFinalActivitat_avaluacioId_idx" ON "QualificacioFinalActivitat"("avaluacioId");

CREATE TABLE IF NOT EXISTS "QualificacioFinalAlumne" (
  "qualificacioId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "assolimentValor" INTEGER,
  "assolimentCodi" TEXT,
  "comentari" TEXT,
  CONSTRAINT "QualificacioFinalAlumne_pkey" PRIMARY KEY ("qualificacioId", "alumneId")
);

CREATE INDEX IF NOT EXISTS "QualificacioFinalAlumne_alumneId_idx" ON "QualificacioFinalAlumne"("alumneId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalMateria_quadernId_fkey') THEN
    ALTER TABLE "QualificacioFinalMateria"
      ADD CONSTRAINT "QualificacioFinalMateria_quadernId_fkey"
      FOREIGN KEY ("quadernId") REFERENCES "QuadernPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalMateria_materiaCurricularId_fkey') THEN
    ALTER TABLE "QualificacioFinalMateria"
      ADD CONSTRAINT "QualificacioFinalMateria_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalActivitat_qualificacioId_fkey') THEN
    ALTER TABLE "QualificacioFinalActivitat"
      ADD CONSTRAINT "QualificacioFinalActivitat_qualificacioId_fkey"
      FOREIGN KEY ("qualificacioId") REFERENCES "QualificacioFinalMateria"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalActivitat_avaluacioId_fkey') THEN
    ALTER TABLE "QualificacioFinalActivitat"
      ADD CONSTRAINT "QualificacioFinalActivitat_avaluacioId_fkey"
      FOREIGN KEY ("avaluacioId") REFERENCES "AvaluacioPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalAlumne_qualificacioId_fkey') THEN
    ALTER TABLE "QualificacioFinalAlumne"
      ADD CONSTRAINT "QualificacioFinalAlumne_qualificacioId_fkey"
      FOREIGN KEY ("qualificacioId") REFERENCES "QualificacioFinalMateria"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QualificacioFinalAlumne_alumneId_fkey') THEN
    ALTER TABLE "QualificacioFinalAlumne"
      ADD CONSTRAINT "QualificacioFinalAlumne_alumneId_fkey"
      FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
