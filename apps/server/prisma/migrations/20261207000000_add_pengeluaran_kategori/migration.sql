-- AlterTable
ALTER TABLE "pengeluaran" ADD COLUMN "kategori" VARCHAR(30) NOT NULL DEFAULT 'Umum';

-- CreateIndex
CREATE INDEX "idx_pengeluaran_kategori" ON "pengeluaran"("kategori");
