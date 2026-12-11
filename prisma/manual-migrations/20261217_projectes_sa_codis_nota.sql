-- Qualificable com a tipus d'activitat SA i codi de nota per als valors no numèrics.
ALTER TYPE "TipusAvaluacioSA" ADD VALUE IF NOT EXISTS 'QUALIFICABLE';

BEGIN;

ALTER TABLE "NotaPersonal" ADD COLUMN IF NOT EXISTS "codi" TEXT;

COMMIT;
