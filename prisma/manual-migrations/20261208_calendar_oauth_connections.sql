BEGIN;

CREATE TABLE "ConnexioCalendari" (
  "id" TEXT NOT NULL,
  "centreId" TEXT,
  "compteId" TEXT,
  "proveidor" TEXT NOT NULL,
  "calendarId" TEXT NOT NULL,
  "compteEmail" TEXT,
  "accessTokenEncrypted" TEXT NOT NULL,
  "refreshTokenEncrypted" TEXT,
  "tokenExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConnexioCalendari_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ConnexioCalendari_owner_check"
    CHECK (("centreId" IS NOT NULL AND "compteId" IS NULL)
        OR ("centreId" IS NULL AND "compteId" IS NOT NULL))
);

CREATE UNIQUE INDEX "ConnexioCalendari_centreId_key"
  ON "ConnexioCalendari"("centreId");
CREATE UNIQUE INDEX "ConnexioCalendari_compteId_key"
  ON "ConnexioCalendari"("compteId");
CREATE INDEX "ConnexioCalendari_proveidor_idx"
  ON "ConnexioCalendari"("proveidor");

ALTER TABLE "ConnexioCalendari"
  ADD CONSTRAINT "ConnexioCalendari_centreId_fkey"
  FOREIGN KEY ("centreId") REFERENCES "Centre"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConnexioCalendari"
  ADD CONSTRAINT "ConnexioCalendari_compteId_fkey"
  FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
