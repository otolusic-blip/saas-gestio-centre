BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'TipusAvaluacioSA') THEN
    CREATE TYPE "TipusAvaluacioSA" AS ENUM ('FET_NO_FET', 'NUMERICA');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSAActivitat" (
  "id" TEXT NOT NULL,
  "projecteId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "tipus" "TipusAvaluacioSA" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjecteSAActivitat_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProjecteSAActivitat_projecteId_idx" ON "ProjecteSAActivitat"("projecteId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAActivitat_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSAActivitat"
      ADD CONSTRAINT "ProjecteSAActivitat_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSAMembre" (
  "projecteId" TEXT NOT NULL,
  "compteId" TEXT NOT NULL,
  CONSTRAINT "ProjecteSAMembre_pkey" PRIMARY KEY ("projecteId", "compteId")
);

CREATE INDEX IF NOT EXISTS "ProjecteSAMembre_compteId_idx" ON "ProjecteSAMembre"("compteId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAMembre_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSAMembre"
      ADD CONSTRAINT "ProjecteSAMembre_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSAMembre_compteId_fkey') THEN
    ALTER TABLE "ProjecteSAMembre"
      ADD CONSTRAINT "ProjecteSAMembre_compteId_fkey"
      FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProjecteSASessio" (
  "id" TEXT NOT NULL,
  "projecteId" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "data" DATE NOT NULL,
  "horaInici" TEXT NOT NULL,
  "horaFi" TEXT NOT NULL,
  "bloquejada" BOOLEAN NOT NULL DEFAULT false,
  "activitatId" TEXT,
  CONSTRAINT "ProjecteSASessio_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProjecteSASessio_projecteId_grupId_data_horaInici_key"
  ON "ProjecteSASessio"("projecteId", "grupId", "data", "horaInici");
CREATE INDEX IF NOT EXISTS "ProjecteSASessio_projecteId_data_idx" ON "ProjecteSASessio"("projecteId", "data");
CREATE INDEX IF NOT EXISTS "ProjecteSASessio_activitatId_idx" ON "ProjecteSASessio"("activitatId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSASessio_projecteId_fkey') THEN
    ALTER TABLE "ProjecteSASessio"
      ADD CONSTRAINT "ProjecteSASessio_projecteId_fkey"
      FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSASessio_grupId_fkey') THEN
    ALTER TABLE "ProjecteSASessio"
      ADD CONSTRAINT "ProjecteSASessio_grupId_fkey"
      FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjecteSASessio_activitatId_fkey') THEN
    ALTER TABLE "ProjecteSASessio"
      ADD CONSTRAINT "ProjecteSASessio_activitatId_fkey"
      FOREIGN KEY ("activitatId") REFERENCES "ProjecteSAActivitat"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

COMMIT;
