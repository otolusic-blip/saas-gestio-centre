-- Seguiments individuals com a pestanya del quadern d'avaluació del projecte: un quadern pot tenir diversos seguiments.
DROP INDEX IF EXISTS "SeguimentIndividual_quadernId_key";
CREATE INDEX IF NOT EXISTS "SeguimentIndividual_quadernId_idx" ON "SeguimentIndividual"("quadernId");
ALTER TABLE "SeguimentIndividual" ADD COLUMN IF NOT EXISTS "nom" TEXT NOT NULL DEFAULT 'Seguiment individual';
ALTER TABLE "SeguimentIndividual" ALTER COLUMN "nom" DROP DEFAULT;
