-- Penugasan internal SENTRA (contoh: tu_verifier). Tidak menyentuh tabel lama.
CREATE TABLE "StaffAssignment" (
 "id" TEXT NOT NULL,
 "subjectNip" TEXT NOT NULL,
 "duty" TEXT NOT NULL,
 "active" BOOLEAN NOT NULL DEFAULT true,
 "assignedBy" TEXT NOT NULL,
 "note" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "revokedAt" TIMESTAMP(3),
 CONSTRAINT "StaffAssignment_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StaffAssignment_duty_check" CHECK ("duty" IN ('tu_verifier')),
 CONSTRAINT "StaffAssignment_nip_check" CHECK ("subjectNip" ~ '^[0-9]{8,24}$')
);
CREATE UNIQUE INDEX "StaffAssignment_subjectNip_duty_key" ON "StaffAssignment"("subjectNip","duty");
CREATE INDEX "StaffAssignment_duty_active_idx" ON "StaffAssignment"("duty","active");

-- Postur RLS sama dengan tabel SENTRA lain (backend_owner_all untuk sentra_app).
ALTER TABLE "StaffAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffAssignment" FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sentra_app') THEN
    EXECUTE 'CREATE POLICY backend_owner_all ON "StaffAssignment" TO sentra_app USING (true) WITH CHECK (true)';
  END IF;
END
$$;
