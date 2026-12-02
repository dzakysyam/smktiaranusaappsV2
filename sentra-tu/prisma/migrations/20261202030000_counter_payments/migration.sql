-- Langkah 4 Sesi 3: Pembayaran loket langsung DITERIMA, alokasi multi-tagihan, kwitansi tahunan, dan pemetaan status lama
-- Rollback:
--   DROP TABLE IF EXISTS "PaymentAllocation";
--   DROP TABLE IF EXISTS "ReceiptSequence";
--   ALTER TABLE "StudentPayment" DROP CONSTRAINT IF EXISTS "StudentPayment_studentId_fkey";
--   DROP INDEX IF EXISTS "StudentPayment_receiptNo_key";
--   ALTER TABLE "StudentPayment" DROP COLUMN IF EXISTS "studentId", DROP COLUMN IF EXISTS "receiptNo",
--     DROP COLUMN IF EXISTS "metode", DROP COLUMN IF EXISTS "tanggalBayar", DROP COLUMN IF EXISTS "buktiPath";

ALTER TABLE "StudentPayment"
  DROP CONSTRAINT IF EXISTS "StudentPayment_status_check";

ALTER TABLE "StudentPayment"
  ADD CONSTRAINT "StudentPayment_status_check"
  CHECK ("status" IN ('PENDING', 'VERIFIED', 'REJECTED', 'VOIDED', 'DITERIMA', 'DIBATALKAN'));

ALTER TABLE "StudentPayment"
  ADD COLUMN IF NOT EXISTS "studentId" TEXT,
  ADD COLUMN IF NOT EXISTS "receiptNo" TEXT,
  ADD COLUMN IF NOT EXISTS "metode" TEXT NOT NULL DEFAULT 'TUNAI',
  ADD COLUMN IF NOT EXISTS "tanggalBayar" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "buktiPath" TEXT;

ALTER TABLE "StudentPayment"
  ALTER COLUMN "status" SET DEFAULT 'DITERIMA';

ALTER TABLE "StudentPayment"
  DROP CONSTRAINT IF EXISTS "StudentPayment_studentId_fkey";

ALTER TABLE "StudentPayment"
  ADD CONSTRAINT "StudentPayment_studentId_fkey"
  FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS "StudentPayment_receiptNo_key" ON "StudentPayment"("receiptNo");
CREATE INDEX IF NOT EXISTS "StudentPayment_studentId_tanggalBayar_idx" ON "StudentPayment"("studentId", "tanggalBayar");

CREATE TABLE IF NOT EXISTS "PaymentAllocation" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "StudentPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PaymentAllocation_chargeId_fkey" FOREIGN KEY ("chargeId") REFERENCES "StudentCharge"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentAllocation_paymentId_chargeId_key" ON "PaymentAllocation"("paymentId", "chargeId");
CREATE INDEX IF NOT EXISTS "PaymentAllocation_chargeId_idx" ON "PaymentAllocation"("chargeId");

CREATE TABLE IF NOT EXISTS "ReceiptSequence" (
    "tahun" INTEGER NOT NULL,
    "urutTerakhir" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ReceiptSequence_pkey" PRIMARY KEY ("tahun")
);

-- Migrasi non-destruktif status pembayaran lama & isi alokasi
UPDATE "StudentPayment" SET "status" = 'DITERIMA' WHERE "status" = 'VERIFIED';
UPDATE "StudentPayment" SET "status" = 'DIBATALKAN' WHERE "status" = 'VOIDED';
UPDATE "StudentPayment" p
  SET "studentId" = c."studentId"
  FROM "StudentCharge" c
  WHERE p."chargeId" = c."id" AND p."studentId" IS NULL AND c."studentId" IS NOT NULL;

INSERT INTO "PaymentAllocation" ("id", "paymentId", "chargeId", "nominal")
SELECT p."id", p."id", p."chargeId", p."amount"
FROM "StudentPayment" p
WHERE NOT EXISTS (
  SELECT 1 FROM "PaymentAllocation" a WHERE a."paymentId" = p."id" AND a."chargeId" = p."chargeId"
);
