-- Foto profil per pengguna SENTRA (kunci subjek SSO Humanis). Tidak menyentuh tabel lama.
CREATE TABLE "ProfilePhoto" (
 "subject" TEXT NOT NULL,
 "mime" TEXT NOT NULL,
 "bytes" BYTEA NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ProfilePhoto_pkey" PRIMARY KEY ("subject"),
 CONSTRAINT "ProfilePhoto_mime_check" CHECK ("mime" IN ('image/jpeg', 'image/png', 'image/webp')),
 CONSTRAINT "ProfilePhoto_size_check" CHECK (octet_length("bytes") BETWEEN 1 AND 1000000)
);

-- Postur RLS sama dengan tabel SENTRA lain (backend_owner_all untuk sentra_app).
ALTER TABLE "ProfilePhoto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProfilePhoto" FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sentra_app') THEN
    EXECUTE 'CREATE POLICY backend_owner_all ON "ProfilePhoto" TO sentra_app USING (true) WITH CHECK (true)';
  END IF;
END
$$;
