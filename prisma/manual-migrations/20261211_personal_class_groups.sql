BEGIN;

ALTER TABLE "EspaiPersonal"
  ADD COLUMN IF NOT EXISTS "marcCurricularId" TEXT NOT NULL DEFAULT 'CAT-LOMLOE-VIGENT';

CREATE INDEX IF NOT EXISTS "EspaiPersonal_marcCurricularId_idx"
  ON "EspaiPersonal"("marcCurricularId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EspaiPersonal_marcCurricularId_fkey') THEN
    ALTER TABLE "EspaiPersonal"
      ADD CONSTRAINT "EspaiPersonal_marcCurricularId_fkey"
      FOREIGN KEY ("marcCurricularId") REFERENCES "MarcCurricular"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "GrupPersonal" (
  "id" TEXT NOT NULL,
  "espaiId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "nivell" TEXT NOT NULL,
  "nomMateria" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrupPersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "GrupPersonal_espaiId_idx" ON "GrupPersonal"("espaiId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GrupPersonal_espaiId_fkey') THEN
    ALTER TABLE "GrupPersonal"
      ADD CONSTRAINT "GrupPersonal_espaiId_fkey"
      FOREIGN KEY ("espaiId") REFERENCES "EspaiPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "GrupPersonalMateria" (
  "grupId" TEXT NOT NULL,
  "materiaCurricularId" TEXT NOT NULL,
  CONSTRAINT "GrupPersonalMateria_pkey" PRIMARY KEY ("grupId", "materiaCurricularId")
);

CREATE INDEX IF NOT EXISTS "GrupPersonalMateria_materiaCurricularId_idx"
  ON "GrupPersonalMateria"("materiaCurricularId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GrupPersonalMateria_grupId_fkey') THEN
    ALTER TABLE "GrupPersonalMateria"
      ADD CONSTRAINT "GrupPersonalMateria_grupId_fkey"
      FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GrupPersonalMateria_materiaCurricularId_fkey') THEN
    ALTER TABLE "GrupPersonalMateria"
      ADD CONSTRAINT "GrupPersonalMateria_materiaCurricularId_fkey"
      FOREIGN KEY ("materiaCurricularId") REFERENCES "MateriaCurricular"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "AlumneGrupPersonal" (
  "id" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AlumneGrupPersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AlumneGrupPersonal_grupId_idx" ON "AlumneGrupPersonal"("grupId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AlumneGrupPersonal_grupId_fkey') THEN
    ALTER TABLE "AlumneGrupPersonal"
      ADD CONSTRAINT "AlumneGrupPersonal_grupId_fkey"
      FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
