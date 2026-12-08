BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT lower(btrim("email"))
    FROM "Usuari"
    GROUP BY lower(btrim("email"))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate user emails after normalization; resolve them before migration';
  END IF;
END $$;

CREATE TABLE "CompteUsuari" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "password" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CompteUsuari_pkey" PRIMARY KEY ("id")
);

INSERT INTO "CompteUsuari" ("id", "email", "password", "createdAt", "updatedAt")
SELECT
  gen_random_uuid()::text,
  lower(btrim("email")),
  (array_agg("password" ORDER BY "createdAt"))[1],
  min("createdAt"),
  max("updatedAt")
FROM "Usuari"
GROUP BY lower(btrim("email"));

ALTER TABLE "Usuari" ADD COLUMN "compteId" TEXT;

UPDATE "Usuari" AS membership
SET "compteId" = account."id"
FROM "CompteUsuari" AS account
WHERE account."email" = lower(btrim(membership."email"));

INSERT INTO "Usuari" (
  "id",
  "nom",
  "actiu",
  "tipus",
  "nivellDocent",
  "centreId",
  "createdAt",
  "updatedAt",
  "compteId",
  "email",
  "password"
)
SELECT DISTINCT ON (family."compteId", child."centreId")
  gen_random_uuid()::text,
  family."nom",
  family."actiu",
  family."tipus",
  family."nivellDocent",
  child."centreId",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  family."compteId",
  family."email",
  family."password"
FROM "_FamiliaAlumnes" AS link
JOIN "Usuari" AS family ON family."id" = link."B"
JOIN "Alumne" AS child ON child."id" = link."A"
WHERE family."tipus" = 'FAMILIA'::"TipusUsuari"
  AND family."centreId" <> child."centreId"
  AND NOT EXISTS (
    SELECT 1
    FROM "Usuari" AS existing
    WHERE existing."compteId" = family."compteId"
      AND existing."centreId" = child."centreId"
      AND existing."tipus" = 'FAMILIA'::"TipusUsuari"
  )
ORDER BY family."compteId", child."centreId", family."createdAt";

INSERT INTO "_FamiliaAlumnes" ("A", "B")
SELECT link."A", target."id"
FROM "_FamiliaAlumnes" AS link
JOIN "Usuari" AS family ON family."id" = link."B"
JOIN "Alumne" AS child ON child."id" = link."A"
JOIN "Usuari" AS target
  ON target."compteId" = family."compteId"
  AND target."centreId" = child."centreId"
  AND target."tipus" = 'FAMILIA'::"TipusUsuari"
WHERE family."tipus" = 'FAMILIA'::"TipusUsuari"
  AND family."centreId" <> child."centreId"
ON CONFLICT DO NOTHING;

DELETE FROM "_FamiliaAlumnes" AS link
USING "Usuari" AS family, "Alumne" AS child
WHERE family."id" = link."B"
  AND child."id" = link."A"
  AND family."tipus" = 'FAMILIA'::"TipusUsuari"
  AND family."centreId" <> child."centreId";

ALTER TABLE "Usuari" ALTER COLUMN "compteId" SET NOT NULL;
DROP INDEX "Usuari_email_key";
ALTER TABLE "Usuari" DROP COLUMN "email";
ALTER TABLE "Usuari" DROP COLUMN "password";

CREATE UNIQUE INDEX "CompteUsuari_email_key" ON "CompteUsuari"("email");
CREATE UNIQUE INDEX "Usuari_centreId_compteId_tipus_key"
  ON "Usuari"("centreId", "compteId", "tipus");
CREATE INDEX "Usuari_compteId_idx" ON "Usuari"("compteId");
CREATE UNIQUE INDEX "Usuari_compteId_docent_key"
  ON "Usuari"("compteId")
  WHERE "tipus" = 'DOCENT'::"TipusUsuari";
CREATE UNIQUE INDEX "Usuari_compteId_alumne_key"
  ON "Usuari"("compteId")
  WHERE "tipus" = 'ALUMNE'::"TipusUsuari";

ALTER TABLE "Usuari"
ADD CONSTRAINT "Usuari_compteId_fkey"
FOREIGN KEY ("compteId") REFERENCES "CompteUsuari"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
