BEGIN;

ALTER TABLE "Centre"
  ADD COLUMN "agendaProvider" TEXT NOT NULL DEFAULT 'APP',
  ADD COLUMN "agendaCalendarId" TEXT,
  ADD COLUMN "agendaCalendarAccount" TEXT;

ALTER TABLE "EsdevenimentPersonal"
  ADD COLUMN "tipus" TEXT NOT NULL DEFAULT 'PERSONAL',
  ADD COLUMN "totElDia" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "EsdevenimentCentre" (
  "id" TEXT NOT NULL,
  "centreId" TEXT NOT NULL,
  "creadorId" TEXT NOT NULL,
  "titol" TEXT NOT NULL,
  "descripcio" TEXT,
  "inici" TIMESTAMP(3) NOT NULL,
  "final" TIMESTAMP(3),
  "tipus" TEXT NOT NULL DEFAULT 'TASCA',
  "totElDia" BOOLEAN NOT NULL DEFAULT false,
  "visibleAlumnat" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EsdevenimentCentre_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EsdevenimentCentre_centreId_inici_idx"
  ON "EsdevenimentCentre"("centreId", "inici");
CREATE INDEX "EsdevenimentCentre_creadorId_inici_idx"
  ON "EsdevenimentCentre"("creadorId", "inici");
ALTER TABLE "EsdevenimentCentre"
  ADD CONSTRAINT "EsdevenimentCentre_centreId_fkey"
  FOREIGN KEY ("centreId") REFERENCES "Centre"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EsdevenimentCentre"
  ADD CONSTRAINT "EsdevenimentCentre_creadorId_fkey"
  FOREIGN KEY ("creadorId") REFERENCES "Usuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AssignacioEsdeveniment" (
  "id" TEXT NOT NULL,
  "esdevenimentId" TEXT NOT NULL,
  "destinatariId" TEXT NOT NULL,
  "llegidaAt" TIMESTAMP(3),
  "resoltaAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssignacioEsdeveniment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AssignacioEsdeveniment_esdevenimentId_destinatariId_key"
  ON "AssignacioEsdeveniment"("esdevenimentId", "destinatariId");
CREATE INDEX "AssignacioEsdeveniment_destinatariId_llegidaAt_resoltaAt_idx"
  ON "AssignacioEsdeveniment"("destinatariId", "llegidaAt", "resoltaAt");
ALTER TABLE "AssignacioEsdeveniment"
  ADD CONSTRAINT "AssignacioEsdeveniment_esdevenimentId_fkey"
  FOREIGN KEY ("esdevenimentId") REFERENCES "EsdevenimentCentre"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignacioEsdeveniment"
  ADD CONSTRAINT "AssignacioEsdeveniment_destinatariId_fkey"
  FOREIGN KEY ("destinatariId") REFERENCES "Usuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
