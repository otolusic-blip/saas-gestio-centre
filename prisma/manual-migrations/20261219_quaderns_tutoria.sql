-- Quaderns de seguiment tutorial: tipus de quadern, grup vinculat, dades de l'alumne i entrades.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TipusQuadernPersonal') THEN
    CREATE TYPE "TipusQuadernPersonal" AS ENUM ('AVALUACIO', 'TUTORIA');
  END IF;
END $$;

ALTER TABLE "QuadernPersonal" ADD COLUMN IF NOT EXISTS "tipus" "TipusQuadernPersonal" NOT NULL DEFAULT 'AVALUACIO';
ALTER TABLE "QuadernPersonal" ADD COLUMN IF NOT EXISTS "grupId" TEXT;
CREATE INDEX IF NOT EXISTS "QuadernPersonal_grupId_idx" ON "QuadernPersonal"("grupId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuadernPersonal_grupId_fkey') THEN
    ALTER TABLE "QuadernPersonal"
      ADD CONSTRAINT "QuadernPersonal_grupId_fkey"
      FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "dataNaixement" TIMESTAMP(3);
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor1Nom" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor1Telefon" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor1Correu" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor2Nom" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor2Telefon" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "tutor2Correu" TEXT;
ALTER TABLE "AlumnePersonal" ADD COLUMN IF NOT EXISTS "plaIndividualitzat" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "EntradaQuadernTutoria" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "titol" TEXT NOT NULL,
  "data" DATE NOT NULL,
  "cos" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EntradaQuadernTutoria_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "EntradaQuadernTutoria_alumneId_data_idx" ON "EntradaQuadernTutoria"("alumneId", "data");
CREATE INDEX IF NOT EXISTS "EntradaQuadernTutoria_quadernId_idx" ON "EntradaQuadernTutoria"("quadernId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EntradaQuadernTutoria_quadernId_fkey') THEN
    ALTER TABLE "EntradaQuadernTutoria"
      ADD CONSTRAINT "EntradaQuadernTutoria_quadernId_fkey"
      FOREIGN KEY ("quadernId") REFERENCES "QuadernPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EntradaQuadernTutoria_alumneId_fkey') THEN
    ALTER TABLE "EntradaQuadernTutoria"
      ADD CONSTRAINT "EntradaQuadernTutoria_alumneId_fkey"
      FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
