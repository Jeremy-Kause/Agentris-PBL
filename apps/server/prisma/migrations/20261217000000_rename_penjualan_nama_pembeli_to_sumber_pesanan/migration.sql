-- AlterTable
ALTER TABLE "penjualan" RENAME COLUMN "nama_pembeli" TO "sumber_pesanan";
ALTER TABLE "penjualan" ALTER COLUMN "sumber_pesanan" TYPE VARCHAR(30);

-- CreateIndex
CREATE INDEX "idx_penjualan_sumber_pesanan" ON "penjualan"("sumber_pesanan");
