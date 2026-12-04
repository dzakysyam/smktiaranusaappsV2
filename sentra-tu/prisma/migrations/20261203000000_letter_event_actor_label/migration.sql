-- Label pelaku yang aman ditampilkan pada timeline Surat Keluar.
-- Aditif dan nullable: baris lama tetap valid dan tampil "Nama tidak tersedia".
-- NIP mentah tetap hanya di kolom actorId dan tidak dikirim ke browser.
ALTER TABLE "LetterEvent" ADD COLUMN "actorName" TEXT;
ALTER TABLE "LetterEvent" ADD COLUMN "actorRole" TEXT;

-- Rollback manual (bila diperlukan):
-- ALTER TABLE "LetterEvent" DROP COLUMN "actorRole";
-- ALTER TABLE "LetterEvent" DROP COLUMN "actorName";
