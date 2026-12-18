-- CreateTable
CREATE TABLE "users" (
    "id" VARCHAR(20) NOT NULL,
    "nama" VARCHAR(100) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" VARCHAR(20) NOT NULL DEFAULT 'owner',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" BIGSERIAL NOT NULL,
    "user_id" VARCHAR(20) NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menus" (
    "id_menu" VARCHAR(10) NOT NULL,
    "kategori" VARCHAR(50) NOT NULL,
    "nama_menu" VARCHAR(100) NOT NULL,
    "harga" INTEGER NOT NULL,
    "gambar_url" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id_menu")
);

-- CreateTable
CREATE TABLE "penjualan" (
    "id_transaksi" VARCHAR(20) NOT NULL,
    "user_id" VARCHAR(20),
    "tanggal" DATE NOT NULL,
    "nama_pembeli" VARCHAR(100) NOT NULL DEFAULT 'Umum',
    "total_transaksi" INTEGER NOT NULL,
    "sumber_data" VARCHAR(20) NOT NULL DEFAULT 'aplikasi',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penjualan_pkey" PRIMARY KEY ("id_transaksi")
);

-- CreateTable
CREATE TABLE "penjualan_detail" (
    "id_detail" VARCHAR(30) NOT NULL,
    "id_transaksi" VARCHAR(20) NOT NULL,
    "id_menu" VARCHAR(10),
    "nama_menu" VARCHAR(100) NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "harga_satuan" INTEGER NOT NULL,
    "subtotal" INTEGER NOT NULL,

    CONSTRAINT "penjualan_detail_pkey" PRIMARY KEY ("id_detail")
);

-- CreateTable
CREATE TABLE "pengeluaran" (
    "id_pengeluaran" VARCHAR(20) NOT NULL,
    "batch_id" VARCHAR(36),
    "user_id" VARCHAR(20),
    "tanggal" DATE NOT NULL,
    "nama_item" VARCHAR(150) NOT NULL,
    "keterangan" TEXT,
    "total" INTEGER NOT NULL,
    "sumber_data" VARCHAR(20) NOT NULL DEFAULT 'aplikasi',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengeluaran_pkey" PRIMARY KEY ("id_pengeluaran")
);

-- CreateTable
CREATE TABLE "chat_logs" (
    "id" BIGSERIAL NOT NULL,
    "action_id" VARCHAR(36),
    "user_id" VARCHAR(20) NOT NULL,
    "pesan_user" TEXT NOT NULL,
    "intent" VARCHAR(30) NOT NULL,
    "confidence" REAL NOT NULL,
    "response_type" VARCHAR(20) NOT NULL DEFAULT 'reply',
    "status_konfirmasi" VARCHAR(20) NOT NULL DEFAULT 'none',
    "draft_payload" JSONB,
    "balasan_ai" TEXT NOT NULL,
    "ref_transaksi_id" VARCHAR(36),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ulasan" (
    "id_ulasan" VARCHAR(20) NOT NULL,
    "sumber" VARCHAR(30) NOT NULL DEFAULT 'manual',
    "nama_pelanggan" VARCHAR(100),
    "rating" SMALLINT,
    "isi_ulasan" TEXT NOT NULL,
    "sentimen" VARCHAR(20),
    "confidence" REAL,
    "tanggal_ulasan" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ulasan_pkey" PRIMARY KEY ("id_ulasan")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "menus_nama_menu_key" ON "menus"("nama_menu");

-- CreateIndex
CREATE INDEX "idx_menus_kategori" ON "menus"("kategori");

-- CreateIndex
CREATE INDEX "idx_menus_aktif" ON "menus"("aktif");

-- CreateIndex
CREATE INDEX "idx_penjualan_tanggal" ON "penjualan"("tanggal");

-- CreateIndex
CREATE INDEX "idx_penjualan_sumber_data" ON "penjualan"("sumber_data");

-- CreateIndex
CREATE INDEX "idx_penjualan_detail_transaksi" ON "penjualan_detail"("id_transaksi");

-- CreateIndex
CREATE INDEX "idx_penjualan_detail_menu" ON "penjualan_detail"("id_menu");

-- CreateIndex
CREATE INDEX "idx_pengeluaran_tanggal" ON "pengeluaran"("tanggal");

-- CreateIndex
CREATE INDEX "idx_pengeluaran_batch_id" ON "pengeluaran"("batch_id");

-- CreateIndex
CREATE INDEX "idx_pengeluaran_sumber_data" ON "pengeluaran"("sumber_data");

-- CreateIndex
CREATE UNIQUE INDEX "chat_logs_action_id_key" ON "chat_logs"("action_id");

-- CreateIndex
CREATE INDEX "idx_chat_logs_user_created" ON "chat_logs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_chat_logs_action_id" ON "chat_logs"("action_id");

-- CreateIndex
CREATE INDEX "idx_ulasan_tanggal" ON "ulasan"("tanggal_ulasan" DESC);

-- CreateIndex
CREATE INDEX "idx_ulasan_sentimen" ON "ulasan"("sentimen");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penjualan" ADD CONSTRAINT "penjualan_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penjualan_detail" ADD CONSTRAINT "penjualan_detail_id_transaksi_fkey" FOREIGN KEY ("id_transaksi") REFERENCES "penjualan"("id_transaksi") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penjualan_detail" ADD CONSTRAINT "penjualan_detail_id_menu_fkey" FOREIGN KEY ("id_menu") REFERENCES "menus"("id_menu") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengeluaran" ADD CONSTRAINT "pengeluaran_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_logs" ADD CONSTRAINT "chat_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
