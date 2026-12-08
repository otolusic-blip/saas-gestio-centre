BEGIN;

ALTER TABLE "CompteUsuari"
  ADD COLUMN "dashboardConfig" JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE "Centre"
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "sidebarColor" TEXT NOT NULL DEFAULT '#0f172a',
  ADD COLUMN "backgroundColor" TEXT NOT NULL DEFAULT '#f8fafc',
  ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#2563eb';

ALTER TABLE "EspaiPersonal"
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "sidebarColor" TEXT NOT NULL DEFAULT '#0f172a',
  ADD COLUMN "backgroundColor" TEXT NOT NULL DEFAULT '#f8fafc',
  ADD COLUMN "accentColor" TEXT NOT NULL DEFAULT '#2563eb';

COMMIT;
