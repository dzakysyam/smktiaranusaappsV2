-- Langkah 3 Sesi 3: Tabel master tarif, perluasan StudentCharge, dan pemetaan jenis lama
-- Rollback:
--   DROP TABLE IF EXISTS "TariffRule";
--   ALTER TABLE "StudentCharge" DROP CONSTRAINT IF EXISTS "StudentCharge_studentId_fkey";
--   ALTER TABLE "StudentCharge" DROP COLUMN IF EXISTS "studentId", DROP COLUMN IF EXISTS "jenis",
--     DROP COLUMN IF EXISTS "tahunAjaran", DROP COLUMN IF EXISTS "tingkatSaatTerbit",
--     DROP COLUMN IF EXISTS "nominalTerbit", DROP COLUMN IF EXISTS "dikoreksiOleh", DROP COLUMN IF EXISTS "alasanKoreksi";

CREATE TABLE "TariffRule" (
    "id" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "angkatan" INTEGER NOT NULL,
    "tingkat" INTEGER NOT NULL,
    "tahunAjaran" TEXT NOT NULL,
    "jurusan" TEXT,
    "jurusanKey" TEXT NOT NULL DEFAULT 'ALL',
    "nominal" INTEGER NOT NULL,
    "berlakuMulai" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibuatOleh" TEXT NOT NULL,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TariffRule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TariffRule_jenis_angkatan_tingkat_tahunAjaran_jurusanKey_key"
  ON "TariffRule"("jenis", "angkatan", "tingkat", "tahunAjaran", "jurusanKey");
CREATE INDEX "TariffRule_tahunAjaran_angkatan_tingkat_idx"
  ON "TariffRule"("tahunAjaran", "angkatan", "tingkat");

ALTER TABLE "StudentCharge"
  ADD COLUMN IF NOT EXISTS "studentId" TEXT,
  ADD COLUMN IF NOT EXISTS "jenis" TEXT,
  ADD COLUMN IF NOT EXISTS "tahunAjaran" TEXT,
  ADD COLUMN IF NOT EXISTS "tingkatSaatTerbit" INTEGER,
  ADD COLUMN IF NOT EXISTS "nominalTerbit" INTEGER,
  ADD COLUMN IF NOT EXISTS "dikoreksiOleh" TEXT,
  ADD COLUMN IF NOT EXISTS "alasanKoreksi" TEXT;

ALTER TABLE "StudentCharge"
  ADD CONSTRAINT "StudentCharge_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "StudentCharge_studentId_jenis_period_idx"
  ON "StudentCharge"("studentId", "jenis", "period");

-- Migrasi non-destruktif jenis lama: SPMB -> PANGKAL, TAHUNAN -> KEGIATAN, SPP -> SPP
UPDATE "StudentCharge" SET "jenis" = 'PANGKAL' WHERE "kind" = 'SPMB' AND "jenis" IS NULL;
UPDATE "StudentCharge" SET "jenis" = 'KEGIATAN' WHERE "kind" = 'TAHUNAN' AND "jenis" IS NULL;
UPDATE "StudentCharge" SET "jenis" = 'SPP' WHERE "kind" = 'SPP' AND "jenis" IS NULL;
UPDATE "StudentCharge" SET "nominalTerbit" = "amount" WHERE "nominalTerbit" IS NULL;
UPDATE "StudentCharge" c
  SET "studentId" = s."id", "tingkatSaatTerbit" = s."tingkat"
  FROM "Student" s
  WHERE s."studentRef" = c."studentRef" AND c."studentId" IS NULL;
