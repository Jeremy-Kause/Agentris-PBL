-- Riwayat chat menyimpan setiap permintaan, termasuk yang gagal sebelum AI sempat mengklasifikasi.
ALTER TABLE "chat_logs" ALTER COLUMN "intent" DROP NOT NULL,
ALTER COLUMN "confidence" DROP NOT NULL,
ADD COLUMN     "durasi_ms" INTEGER,
ADD COLUMN     "kode_error" VARCHAR(30),
ADD COLUMN     "status" VARCHAR(20) NOT NULL DEFAULT 'sukses';
