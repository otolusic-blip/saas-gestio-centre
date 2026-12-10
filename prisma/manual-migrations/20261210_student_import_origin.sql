DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'OrigenImportacioAlumne'
  ) THEN
    CREATE TYPE "OrigenImportacioAlumne" AS ENUM ('MANUAL', 'ADDITIO', 'DINANTIA', 'CSV');
  END IF;
END
$$;

ALTER TABLE "Alumne"
  ADD COLUMN IF NOT EXISTS "origenImportacio" "OrigenImportacioAlumne" NOT NULL DEFAULT 'MANUAL';
