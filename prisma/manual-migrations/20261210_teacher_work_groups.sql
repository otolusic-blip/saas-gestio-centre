BEGIN;

CREATE TYPE "RolMembreGrupDocents" AS ENUM ('PROPIETARI', 'DOCENT');

CREATE TABLE "GrupDocents" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "propietariId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "GrupDocents_propietariId_idx"
  ON "GrupDocents"("propietariId");
ALTER TABLE "GrupDocents"
  ADD CONSTRAINT "GrupDocents_propietariId_fkey"
  FOREIGN KEY ("propietariId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MembreGrupDocents" (
  "id" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "compteId" TEXT NOT NULL,
  "rol" "RolMembreGrupDocents" NOT NULL DEFAULT 'DOCENT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MembreGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MembreGrupDocents_grupId_compteId_key"
  ON "MembreGrupDocents"("grupId", "compteId");
CREATE INDEX "MembreGrupDocents_compteId_idx"
  ON "MembreGrupDocents"("compteId");
ALTER TABLE "MembreGrupDocents"
  ADD CONSTRAINT "MembreGrupDocents_grupId_fkey"
  FOREIGN KEY ("grupId") REFERENCES "GrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembreGrupDocents"
  ADD CONSTRAINT "MembreGrupDocents_compteId_fkey"
  FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InvitacioGrupDocents" (
  "id" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptadaAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvitacioGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InvitacioGrupDocents_tokenHash_key"
  ON "InvitacioGrupDocents"("tokenHash");
CREATE INDEX "InvitacioGrupDocents_grupId_email_acceptadaAt_idx"
  ON "InvitacioGrupDocents"("grupId", "email", "acceptadaAt");
ALTER TABLE "InvitacioGrupDocents"
  ADD CONSTRAINT "InvitacioGrupDocents_grupId_fkey"
  FOREIGN KEY ("grupId") REFERENCES "GrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EsdevenimentGrupDocents" (
  "id" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "titol" TEXT NOT NULL,
  "descripcio" TEXT,
  "inici" TIMESTAMP(3) NOT NULL,
  "final" TIMESTAMP(3),
  "totElDia" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EsdevenimentGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EsdevenimentGrupDocents_grupId_inici_idx"
  ON "EsdevenimentGrupDocents"("grupId", "inici");
ALTER TABLE "EsdevenimentGrupDocents"
  ADD CONSTRAINT "EsdevenimentGrupDocents_grupId_fkey"
  FOREIGN KEY ("grupId") REFERENCES "GrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "QuadernGrupDocents" (
  "id" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuadernGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "QuadernGrupDocents_grupId_idx"
  ON "QuadernGrupDocents"("grupId");
ALTER TABLE "QuadernGrupDocents"
  ADD CONSTRAINT "QuadernGrupDocents_grupId_fkey"
  FOREIGN KEY ("grupId") REFERENCES "GrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AlumneGrupDocents" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "cognoms" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AlumneGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AlumneGrupDocents_quadernId_cognoms_nom_idx"
  ON "AlumneGrupDocents"("quadernId", "cognoms", "nom");
ALTER TABLE "AlumneGrupDocents"
  ADD CONSTRAINT "AlumneGrupDocents_quadernId_fkey"
  FOREIGN KEY ("quadernId") REFERENCES "QuadernGrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AvaluacioGrupDocents" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "data" TIMESTAMP(3),
  "pes" DECIMAL(5,2) NOT NULL DEFAULT 1,
  "puntuacioMaxima" DECIMAL(6,2) NOT NULL DEFAULT 10,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AvaluacioGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AvaluacioGrupDocents_quadernId_data_idx"
  ON "AvaluacioGrupDocents"("quadernId", "data");
ALTER TABLE "AvaluacioGrupDocents"
  ADD CONSTRAINT "AvaluacioGrupDocents_quadernId_fkey"
  FOREIGN KEY ("quadernId") REFERENCES "QuadernGrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "NotaGrupDocents" (
  "id" TEXT NOT NULL,
  "avaluacioId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "valor" DECIMAL(6,2),
  "comentari" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotaGrupDocents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotaGrupDocents_avaluacioId_alumneId_key"
  ON "NotaGrupDocents"("avaluacioId", "alumneId");
CREATE INDEX "NotaGrupDocents_alumneId_idx"
  ON "NotaGrupDocents"("alumneId");
ALTER TABLE "NotaGrupDocents"
  ADD CONSTRAINT "NotaGrupDocents_avaluacioId_fkey"
  FOREIGN KEY ("avaluacioId") REFERENCES "AvaluacioGrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotaGrupDocents"
  ADD CONSTRAINT "NotaGrupDocents_alumneId_fkey"
  FOREIGN KEY ("alumneId") REFERENCES "AlumneGrupDocents"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
