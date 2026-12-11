-- Color de cada quadern personal (pestanya activa, vora de la targeta i capçaleres de taules).
BEGIN;

ALTER TABLE "QuadernPersonal" ADD COLUMN IF NOT EXISTS "color" TEXT NOT NULL DEFAULT 'TURQUESA';

COMMIT;
