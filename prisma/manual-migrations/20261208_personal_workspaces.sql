BEGIN;

CREATE TABLE "EspaiPersonal" (
  "id" TEXT NOT NULL,
  "compteId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "pla" TEXT NOT NULL DEFAULT 'BASIC',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EspaiPersonal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EspaiPersonal_compteId_key"
  ON "EspaiPersonal"("compteId");
ALTER TABLE "EspaiPersonal"
  ADD CONSTRAINT "EspaiPersonal_compteId_fkey"
  FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EsdevenimentPersonal" (
  "id" TEXT NOT NULL,
  "espaiId" TEXT NOT NULL,
  "titol" TEXT NOT NULL,
  "descripcio" TEXT,
  "inici" TIMESTAMP(3) NOT NULL,
  "final" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EsdevenimentPersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EsdevenimentPersonal_espaiId_inici_idx"
  ON "EsdevenimentPersonal"("espaiId", "inici");
ALTER TABLE "EsdevenimentPersonal"
  ADD CONSTRAINT "EsdevenimentPersonal_espaiId_fkey"
  FOREIGN KEY ("espaiId") REFERENCES "EspaiPersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "QuadernPersonal" (
  "id" TEXT NOT NULL,
  "espaiId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuadernPersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "QuadernPersonal_espaiId_idx"
  ON "QuadernPersonal"("espaiId");
ALTER TABLE "QuadernPersonal"
  ADD CONSTRAINT "QuadernPersonal_espaiId_fkey"
  FOREIGN KEY ("espaiId") REFERENCES "EspaiPersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AlumnePersonal" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "cognoms" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AlumnePersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AlumnePersonal_quadernId_cognoms_nom_idx"
  ON "AlumnePersonal"("quadernId", "cognoms", "nom");
ALTER TABLE "AlumnePersonal"
  ADD CONSTRAINT "AlumnePersonal_quadernId_fkey"
  FOREIGN KEY ("quadernId") REFERENCES "QuadernPersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AvaluacioPersonal" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "data" TIMESTAMP(3),
  "pes" DECIMAL(5,2) NOT NULL DEFAULT 1,
  "puntuacioMaxima" DECIMAL(6,2) NOT NULL DEFAULT 10,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AvaluacioPersonal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AvaluacioPersonal_quadernId_data_idx"
  ON "AvaluacioPersonal"("quadernId", "data");
ALTER TABLE "AvaluacioPersonal"
  ADD CONSTRAINT "AvaluacioPersonal_quadernId_fkey"
  FOREIGN KEY ("quadernId") REFERENCES "QuadernPersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "NotaPersonal" (
  "id" TEXT NOT NULL,
  "avaluacioId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "valor" DECIMAL(6,2),
  "comentari" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotaPersonal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotaPersonal_avaluacioId_alumneId_key"
  ON "NotaPersonal"("avaluacioId", "alumneId");
CREATE INDEX "NotaPersonal_alumneId_idx"
  ON "NotaPersonal"("alumneId");
ALTER TABLE "NotaPersonal"
  ADD CONSTRAINT "NotaPersonal_avaluacioId_fkey"
  FOREIGN KEY ("avaluacioId") REFERENCES "AvaluacioPersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotaPersonal"
  ADD CONSTRAINT "NotaPersonal_alumneId_fkey"
  FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InvitacioCompte" (
  "id" TEXT NOT NULL,
  "compteId" TEXT NOT NULL,
  "membresiaId" TEXT,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usatAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvitacioCompte_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InvitacioCompte_tokenHash_key"
  ON "InvitacioCompte"("tokenHash");
CREATE INDEX "InvitacioCompte_compteId_expiresAt_idx"
  ON "InvitacioCompte"("compteId", "expiresAt");
CREATE INDEX "InvitacioCompte_membresiaId_idx"
  ON "InvitacioCompte"("membresiaId");
ALTER TABLE "InvitacioCompte"
  ADD CONSTRAINT "InvitacioCompte_compteId_fkey"
  FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InvitacioCompte"
  ADD CONSTRAINT "InvitacioCompte_membresiaId_fkey"
  FOREIGN KEY ("membresiaId") REFERENCES "Usuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PersonalAplicacio" (
  "id" TEXT NOT NULL,
  "compteId" TEXT NOT NULL,
  "actiu" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PersonalAplicacio_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PersonalAplicacio_compteId_key"
  ON "PersonalAplicacio"("compteId");
ALTER TABLE "PersonalAplicacio"
  ADD CONSTRAINT "PersonalAplicacio_compteId_fkey"
  FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
