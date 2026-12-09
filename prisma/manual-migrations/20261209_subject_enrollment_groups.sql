BEGIN;

ALTER TABLE "Materia"
  ADD COLUMN "esMatriculable" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "AgrupacioMateria" (
  "id" TEXT NOT NULL,
  "nom" TEXT NOT NULL,
  "nivell" TEXT,
  "ambit" TEXT,
  "tipus" TEXT NOT NULL DEFAULT 'MATERIES',
  "interdisciplinari" BOOLEAN NOT NULL DEFAULT false,
  "centreId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgrupacioMateria_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgrupacioMateria_centreId_nom_nivell_key"
  ON "AgrupacioMateria"("centreId", "nom", "nivell");
CREATE INDEX "AgrupacioMateria_centreId_nivell_idx"
  ON "AgrupacioMateria"("centreId", "nivell");
ALTER TABLE "AgrupacioMateria"
  ADD CONSTRAINT "AgrupacioMateria_centreId_fkey"
  FOREIGN KEY ("centreId") REFERENCES "Centre"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "_GrupMateries" (
  "A" TEXT NOT NULL,
  "B" TEXT NOT NULL,
  CONSTRAINT "_GrupMateries_AB_pkey" PRIMARY KEY ("A", "B")
);
CREATE INDEX "_GrupMateries_B_index"
  ON "_GrupMateries"("B");
ALTER TABLE "_GrupMateries"
  ADD CONSTRAINT "_GrupMateries_A_fkey"
  FOREIGN KEY ("A") REFERENCES "Grup"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_GrupMateries"
  ADD CONSTRAINT "_GrupMateries_B_fkey"
  FOREIGN KEY ("B") REFERENCES "Materia"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "_AgrupacioMateries" (
  "A" TEXT NOT NULL,
  "B" TEXT NOT NULL,
  CONSTRAINT "_AgrupacioMateries_AB_pkey" PRIMARY KEY ("A", "B")
);
CREATE INDEX "_AgrupacioMateries_B_index"
  ON "_AgrupacioMateries"("B");
ALTER TABLE "_AgrupacioMateries"
  ADD CONSTRAINT "_AgrupacioMateries_A_fkey"
  FOREIGN KEY ("A") REFERENCES "AgrupacioMateria"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_AgrupacioMateries"
  ADD CONSTRAINT "_AgrupacioMateries_B_fkey"
  FOREIGN KEY ("B") REFERENCES "Materia"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
