-- Langkah 2 Sesi 3: Tabel data murid (schema sentra)
-- Rollback: DROP TABLE IF EXISTS "Student";

CREATE TABLE "Student" (
    "id" TEXT NOT NULL,
    "nis" TEXT NOT NULL,
    "nisn" TEXT,
    "nama" TEXT NOT NULL,
    "jenisKelamin" TEXT NOT NULL,
    "angkatan" INTEGER NOT NULL,
    "jurusan" TEXT NOT NULL,
    "tingkat" INTEGER NOT NULL,
    "rombel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AKTIF',
    "statusReason" TEXT,
    "statusDate" TIMESTAMP(3),
    "kontakWali" TEXT,
    "studentRef" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Student_nis_key" ON "Student"("nis");
CREATE UNIQUE INDEX "Student_studentRef_key" ON "Student"("studentRef");
CREATE INDEX "Student_angkatan_tingkat_status_idx" ON "Student"("angkatan", "tingkat", "status");
CREATE INDEX "Student_jurusan_tingkat_idx" ON "Student"("jurusan", "tingkat");
