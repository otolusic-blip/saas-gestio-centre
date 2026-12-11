-- Comentaris de la qualificació final: opció global del quadern (s'aplica a totes les matèries).
ALTER TABLE "QualificacioFinalMateria" ADD COLUMN IF NOT EXISTS "comentarisActius" BOOLEAN NOT NULL DEFAULT false;
