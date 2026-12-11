-- Seguiment individual: tipus de quadern SEGUIMENT, ítems per sessió i notes per alumne.
ALTER TYPE "TipusQuadernPersonal" ADD VALUE IF NOT EXISTS 'SEGUIMENT';

CREATE TABLE IF NOT EXISTS "SeguimentIndividual" (
  "id" TEXT NOT NULL,
  "quadernId" TEXT NOT NULL,
  "projecteId" TEXT NOT NULL,
  "grupId" TEXT NOT NULL,
  "tipusNota" "TipusAvaluacioSA" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SeguimentIndividual_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SeguimentIndividual_quadernId_fkey" FOREIGN KEY ("quadernId") REFERENCES "QuadernPersonal"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SeguimentIndividual_projecteId_fkey" FOREIGN KEY ("projecteId") REFERENCES "ProjecteSA"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SeguimentIndividual_grupId_fkey" FOREIGN KEY ("grupId") REFERENCES "GrupPersonal"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "SeguimentIndividual_quadernId_key" ON "SeguimentIndividual"("quadernId");
CREATE INDEX IF NOT EXISTS "SeguimentIndividual_projecteId_idx" ON "SeguimentIndividual"("projecteId");
CREATE INDEX IF NOT EXISTS "SeguimentIndividual_grupId_idx" ON "SeguimentIndividual"("grupId");

CREATE TABLE IF NOT EXISTS "SeguimentItem" (
  "id" TEXT NOT NULL,
  "seguimentId" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "ordre" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SeguimentItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SeguimentItem_seguimentId_fkey" FOREIGN KEY ("seguimentId") REFERENCES "SeguimentIndividual"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "SeguimentItem_seguimentId_ordre_key" ON "SeguimentItem"("seguimentId", "ordre");

CREATE TABLE IF NOT EXISTS "SeguimentNota" (
  "id" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "sessioId" TEXT NOT NULL,
  "alumneId" TEXT NOT NULL,
  "valor" DECIMAL(6,2),
  "codi" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SeguimentNota_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SeguimentNota_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "SeguimentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SeguimentNota_sessioId_fkey" FOREIGN KEY ("sessioId") REFERENCES "ProjecteSASessio"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SeguimentNota_alumneId_fkey" FOREIGN KEY ("alumneId") REFERENCES "AlumnePersonal"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "SeguimentNota_itemId_sessioId_alumneId_key" ON "SeguimentNota"("itemId", "sessioId", "alumneId");
CREATE INDEX IF NOT EXISTS "SeguimentNota_sessioId_idx" ON "SeguimentNota"("sessioId");
CREATE INDEX IF NOT EXISTS "SeguimentNota_alumneId_idx" ON "SeguimentNota"("alumneId");
