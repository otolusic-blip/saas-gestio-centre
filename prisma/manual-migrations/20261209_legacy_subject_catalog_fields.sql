BEGIN;

ALTER TABLE "Materia"
  ADD COLUMN "nivell" TEXT,
  ADD COLUMN "ambit" TEXT,
  ADD COLUMN "materiesAvaluables" TEXT,
  ADD COLUMN "interdisciplinari" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Materia_centreId_nivell_ambit_idx"
  ON "Materia"("centreId", "nivell", "ambit");

COMMIT;
