# Skema & Standar Database — Agentris

Dokumen ini berisi rancangan skema database **PostgreSQL** untuk **Agentris** (`apps/server`), disusun sebagai acuan pengembangan berdasarkan:
1. Fitur Frontend (`apps/client`: `Catatan`, `Riwayat`, `Dashboard`, `Ulasan`, `Akun`, serta Login).
2. Rancangan API di [docs/API_CONTRACT.md](API_CONTRACT.md) dan standar struktur proyek di [docs/START.md](START.md).
3. Dataset hasil pembersihan tim Data Science di `data-science/datasets/` (`referensi_menu.csv`, `penjualan_sintetis_clean.csv`, dan `pengeluaran_sintetis_clean.csv`).

> **Catatan implementasi:** Skema resmi dijalankan dan dikelola melalui **Prisma ORM 7** pada `apps/server/prisma/schema.prisma` beserta riwayat migrasinya di `apps/server/prisma/migrations/`. Seluruh query database di Backend wajib berada di layer `repositories/` setiap service.

---

## 1. Standar & Konvensi Database

- **DBMS & ORM:** PostgreSQL 15+ diakses melalui **Prisma ORM 7** (`@prisma/adapter-pg` + `pg`) pada `apps/server` dengan variabel koneksi `DATABASE_URL`.
- **Penamaan Tabel & Kolom:** `snake_case` huruf kecil di PostgreSQL (mis. `nama_menu`, `total_transaksi`, `created_at`), lalu dipetakan ke `camelCase` pada response JSON di layer service/controller sesuai [docs/API_CONTRACT.md](API_CONTRACT.md).
- **Nominal Uang (Rupiah):** `INTEGER` (bukan `FLOAT`/`DOUBLE`) dengan constraint `CHECK (>= 0)` karena seluruh transaksi Rupiah tidak memakai desimal dan harus presisi.
- **Tanggal vs Timestamp:**
  - `tanggal` memakai tipe **`DATE`** (`YYYY-MM-DD`) untuk tanggal transaksi (mendukung *backdate* dari `DateInput`).
  - `created_at` / `updated_at` memakai **`TIMESTAMPTZ DEFAULT NOW()`** untuk mencatat waktu asli pencatatan di sistem.
- **Integritas Data Historis (Snapshot):** Tabel `penjualan_detail` menyimpan snapshot `nama_menu` dan `harga_satuan` saat transaksi terjadi, sehingga perubahan harga di tabel `menus` di masa depan tidak merusak laporan historis.
- **Pemisahan Sumber Data:** Kolom `sumber_data` (`'aplikasi'`, `'chat'`, `'sintetis'`, `'primer'`) memungkinkan data *seed* dari tim Data Science hidup berdampingan dengan data transaksi nyata tanpa tercampur saat evaluasi.
- **Keamanan Kredensial:** Password disimpan dalam bentuk hash `bcrypt` (`password_hash`), dan `refresh_tokens` menyimpan hash token (`token_hash`), bukan teks mentah.

---

## 2. Daftar Tabel & Kegunaannya

### Tabel Inti *(Wajib Tahap 1 — Mengacu pada UI & API Saat Ini)*

| No | Nama Tabel | Kegunaan Utama | Endpoint & Halaman Terkait |
| :---: | :--- | :--- | :--- |
| 1 | `users` | Menyimpan akun pengguna (`owner` / `staff`) untuk autentikasi & otorisasi. | `/api/users`, `/api/auth/login`, `/api/auth/me` |
| 2 | `refresh_tokens` | Menyimpan sesi refresh token untuk rotasi token & logout aman. | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` |
| 3 | `menus` | Katalog daftar menu warung (ID, kategori, nama menu, harga, gambar, status aktif). | `GET /api/menus`, `GET /api/menus/name/:name`, `GET/POST/PUT/DELETE /api/menus/:id` (`Catatan` → `MenuItems`, `Search`, halaman `Kelola Menu`) |
| 4 | `penjualan` | Header nota pemasukan (1 baris = 1 nota transaksi). | `GET/POST/PUT/DELETE /api/penjualan`, `GET /api/catatan`, `GET /api/dashboard` (`PB-01`, `PB-04`) |
| 5 | `penjualan_detail` | Rincian menu di dalam setiap nota penjualan. | `POST/PUT /api/penjualan`, `GET /api/catatan`, `GET /api/dashboard` (`PB-05` Top Terlaris) |
| 6 | `pengeluaran` | Catatan item pengeluaran/belanja operasional warung (mendukung multi-item per input via `batch_id`). | `GET/POST/PUT/DELETE /api/pengeluaran`, `GET /api/catatan`, `GET /api/dashboard` (`PB-02`, `PB-03`) |

### Tabel Saran Tambahan *(Tahap 2 — Fitur AI Chat & Halaman Ulasan)*

| No | Nama Tabel | Kegunaan Utama | Endpoint & Halaman Terkait |
| :---: | :--- | :--- | :--- |
| 7 | `chat_logs` | Disiapkan di skema untuk riwayat percakapan persisten (`GET /api/chat/history` — status `Ditunda`). Pada fase testing saat ini, draft konfirmasi aksi (`POST /api/chat`, `POST /api/chat/confirm`) disimpan sementara di memori server (`Map`, TTL 15 menit). | `GET /api/chat/history` *(Ditunda)*, `POST /api/chat`, `POST /api/chat/confirm` |
| 8 | `ulasan` | Menyimpan ulasan pelanggan warung beserta hasil analisis sentimen dari AI Service. | `GET /api/ulasan`, `POST /api/ulasan`, `DELETE /api/ulasan/:id`, AI `POST /sentiment` |

---

## 3. Diagram Relasi Antar Tabel (ERD)

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "memiliki"
    users ||--o{ penjualan : "mencatat"
    users ||--o{ pengeluaran : "mencatat"
    users ||--o{ chat_logs : "mengirim"
    penjualan ||--|{ penjualan_detail : "berisi"
    menus ||--o{ penjualan_detail : "direferensikan"

    users {
        varchar id PK
        varchar nama
        varchar email UK
        text password_hash
        varchar role
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_tokens {
        bigserial id PK
        varchar user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }

    menus {
        varchar id_menu PK
        varchar kategori
        varchar nama_menu UK
        integer harga
        text gambar_url
        boolean aktif
        timestamptz created_at
        timestamptz updated_at
    }

    penjualan {
        varchar id_transaksi PK
        varchar user_id FK
        date tanggal
        varchar sumber_pesanan
        integer total_transaksi
        varchar sumber_data
        timestamptz created_at
    }

    penjualan_detail {
        varchar id_detail PK
        varchar id_transaksi FK
        varchar id_menu FK
        varchar nama_menu
        integer jumlah
        integer harga_satuan
        integer subtotal
    }

    pengeluaran {
        varchar id_pengeluaran PK
        varchar batch_id
        varchar user_id FK
        date tanggal
        varchar nama_item
        varchar kategori
        text keterangan
        integer total
        varchar sumber_data
        timestamptz created_at
    }

    chat_logs {
        bigserial id PK
        varchar action_id UK
        varchar user_id FK
        text pesan_user
        varchar intent
        real confidence
        varchar response_type
        varchar status_konfirmasi
        jsonb draft_payload
        text balasan_ai
        varchar ref_transaksi_id
        varchar status
        varchar kode_error
        int durasi_ms
        timestamptz created_at
    }

    ulasan {
        varchar id_ulasan PK
        varchar sumber
        varchar nama_pelanggan
        smallint rating
        text isi_ulasan
        varchar sentimen
        real confidence
        date tanggal_ulasan
        timestamptz created_at
    }
```

### Ringkasan Relasi & Aturan Penghapusan (`ON DELETE`)
1. `users (1) ──< (N) refresh_tokens` (`ON DELETE CASCADE`): Jika akun dihapus, seluruh sesi token miliknya ikut terhapus.
2. `users (1) ──< (N) penjualan` (`ON DELETE SET NULL`): `user_id` bersifat *nullable* agar data historis/seed CSV tetap valid dan riwayat nota tidak hilang bila akun pegawai dihapus.
3. `users (1) ──< (N) pengeluaran` (`ON DELETE SET NULL`): Sama seperti `penjualan`, menjaga histori keuangan tetap utuh.
4. `penjualan (1) ──< (1..N) penjualan_detail` (`ON DELETE CASCADE`): Satu nota wajib memiliki minimal 1 item detail; menghapus nota otomatis menghapus seluruh item rinciannya.
5. `menus (1) ──< (N) penjualan_detail` (`ON DELETE SET NULL`): Menghapus menu tidak merusak nota lama karena `nama_menu` dan `harga_satuan` sudah di-snapshot di `penjualan_detail`.
6. `users (1) ──< (N) chat_logs` (`ON DELETE CASCADE`): Mengikat riwayat chat ke pengguna yang sedang login.

---

## 4. Detail Struktur Setiap Tabel

### 4.1 `users`
Menyimpan kredensial dan role pengguna untuk autentikasi (`login`) dan otorisasi (`owner`/`staff`). Akun `owner` dibuat lewat seed, sedangkan akun `staff` dibuat pemilik lewat `POST /api/users`.

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `VARCHAR(20)` | `PRIMARY KEY` | ID pengguna (mis. `USR-001` atau UUID). |
| `nama` | `VARCHAR(100)` | `NOT NULL` | Nama lengkap pengguna (mis. `Pak Tommy`). |
| `email` | `VARCHAR(150)` | `NOT NULL, UNIQUE` | Disimpan huruf kecil (*lowercase*), dipakai saat login. |
| `password_hash` | `TEXT` | `NOT NULL` | Hash password menggunakan `bcrypt`. |
| `role` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'owner'` | Nilai valid: `'owner'`, `'staff'`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu akun dibuat. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu perubahan profil/password terakhir. |

---

### 4.2 `refresh_tokens`
Mengelola sesi login jangka panjang (`7d`) agar `POST /api/auth/refresh` dan `POST /api/auth/logout` dapat memverifikasi dan mencabut token secara aman.

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | ID baris auto-increment. |
| `user_id` | `VARCHAR(20)` | `NOT NULL, FK -> users(id)` | Pemilik sesi token (`ON DELETE CASCADE`). |
| `token_hash` | `TEXT` | `NOT NULL, UNIQUE` | Hash SHA-256 dari refresh token. |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Waktu kedaluwarsa token. |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Diisi timestamp saat user melakukan logout. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu token diterbitkan. |

---

### 4.3 `menus`
Menyimpan daftar menu warung. Data awal diisi dari [referensi_menu.csv](../data-science/datasets/reference/referensi_menu.csv) (`M001`–`M023`), sedangkan menu baru di-generate secara berurutan oleh `generateNextMenuId` (`M001`, `M002`, `M003`, ...) di `apps/server/src/services/Menus/utils/menuFormatter.js`.

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_menu` | `VARCHAR(10)` | `PRIMARY KEY` | Kode unik menu berurutan hasil generator `generateNextMenuId` (`M001`, `M002`, ...) beserta ID seed `M001`–`M023`. |
| `kategori` | `VARCHAR(50)` | `NOT NULL` | Kategori (`Soto`, `Penyetan`, `Nasi Goreng`, `Minuman`, `Donat`). |
| `nama_menu` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Nama menu (dipetakan ke `name` pada API & `Menu.jsx`). |
| `harga` | `INTEGER` | `NOT NULL, CHECK (harga >= 0)` | Harga satuan dalam Rupiah (dipetakan ke `price`). |
| `gambar_url` | `TEXT` | `NULL` | URL foto/gambar menu opsional (dipetakan ke `image` pada API). |
| `aktif` | `BOOLEAN` | `NOT NULL, DEFAULT true` | Status aktif menu di katalog (diindeks lewat `idx_menus_aktif`, mendukung filter `?aktif=true\|false`). |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu menu ditambahkan. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu pembaruan harga/info menu. |

---

### 4.4 `penjualan`
Header nota pemasukan (1 baris = 1 kali transaksi / 1 nota dari `Basket.jsx` atau `penjualan_sintetis_clean.csv`). Dipakai untuk menghitung **PB-01 (pemasukan)** dan **PB-04 (hari dengan transaksi terbanyak)** pada `GET /api/catatan` dan `GET /api/dashboard`.

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_transaksi` | `VARCHAR(20)` | `PRIMARY KEY` | Nomor nota unik hasil `nanoid` (mis. `PJ-7K3P9X2A`, atau seed `PJ-00001`). |
| `user_id` | `VARCHAR(20)` | `NULL, FK -> users(id)` | Pencatat transaksi (`NULL` untuk data seed historis). |
| `tanggal` | `DATE` | `NOT NULL` | Tanggal transaksi (`DateInput` di halaman `Catatan`). |
| `sumber_pesanan` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'Umum'` | Kanal pesanan resmi: `'Umum'`, `'GoFood'`, atau `'ShopeeFood'` (divalidasi di Backend; dipetakan ke `sumberPesanan` pada JSON API). Dinamai ulang & diindeks (`idx_penjualan_sumber_pesanan`) melalui migrasi Prisma `20261217000000`. |
| `total_transaksi` | `INTEGER` | `NOT NULL, CHECK (total_transaksi >= 0)` | Total seluruh `subtotal` pada nota ini. |
| `sumber_data` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'aplikasi'` | `'aplikasi'`, `'chat'`, `'sintetis'`, atau `'primer'`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu nota masuk ke database. |

---

### 4.5 `penjualan_detail`
Detail item menu yang terjual dalam satu nota. Dipakai untuk **PB-05 (menu terlaris berdasarkan unit terjual)**, panel **Terlaris** di `GET /api/dashboard`, dan daftar baris di `GET /api/catatan` (`TransaksiList`).

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_detail` | `VARCHAR(30)` | `PRIMARY KEY` | ID baris detail unik (mis. `PJ-7K3P9X2A-01`, atau seed `PJ-00001-01`). |
| `id_transaksi` | `VARCHAR(20)` | `NOT NULL, FK -> penjualan(id_transaksi)` | Referensi nota induk (`ON DELETE CASCADE`). |
| `id_menu` | `VARCHAR(10)` | `NULL, FK -> menus(id_menu)` | Referensi ke `menus` (`ON DELETE SET NULL`). |
| `nama_menu` | `VARCHAR(100)` | `NOT NULL` | Snapshot nama menu saat transaksi (dari `jenis_makanan` pada CSV). |
| `jumlah` | `INTEGER` | `NOT NULL, CHECK (jumlah > 0)` | Jumlah porsi terjual. |
| `harga_satuan` | `INTEGER` | `NOT NULL, CHECK (harga_satuan >= 0)` | Snapshot harga satuan saat transaksi. |
| `subtotal` | `INTEGER` | `NOT NULL, CHECK (subtotal = jumlah * harga_satuan)` | Subtotal baris item. |

---

### 4.6 `pengeluaran`
Catatan pengeluaran warung. Dirancang **1 baris per item pengeluaran** dengan kolom opsional `batch_id` dan `keterangan`:
- **Alasan desain:** Langsung cocok 1-ke-1 dengan [pengeluaran_sintetis_clean.csv](../data-science/datasets/processed/pengeluaran_sintetis_clean.csv), mempermudah agregasi `SUM(total)` & penggabungan data pada `GET /api/catatan` dan `GET /api/dashboard` (serta rencana `GET /api/riwayat`), **sekaligus** mendukung input multi-item dari `ExpenseForm.jsx` (seluruh item dalam 1 kali klik *Konfirmasi Pengeluaran* diberi `batch_id` dan `keterangan` yang sama).

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_pengeluaran` | `VARCHAR(20)` | `PRIMARY KEY` | Nomor pengeluaran unik hasil `nanoid` (mis. `PG-4M9W2R7B`, atau seed `PG-00001`). |
| `batch_id` | `VARCHAR(36)` | `NULL` | ID pengelompokan hasil `nanoid` (`BATCH-XXXXXXXX`) jika beberapa item diinput sekaligus dari 1 form. |
| `user_id` | `VARCHAR(20)` | `NULL, FK -> users(id)` | Pencatat pengeluaran (`NULL` untuk data seed historis). |
| `tanggal` | `DATE` | `NOT NULL` | Tanggal belanja/biaya (`DateInput`). |
| `nama_item` | `VARCHAR(150)` | `NOT NULL` | Nama item yang dibeli (mis. `Ayam 2 kilo`, `Bumbu racik`; dari kolom `keterangan` CSV). |
| `kategori` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'Umum'` | Kanal biaya: `'Umum'`, `'GoFood'`, atau `'ShopeeFood'` (divalidasi di Backend). Ditambahkan oleh migrasi `20261207000000_add_pengeluaran_kategori`. |
| `keterangan` | `TEXT` | `NULL` | Catatan belanja opsional (mis. `Belanja pasar pagi`). |
| `total` | `INTEGER` | `NOT NULL, CHECK (total > 0)` | Nominal pengeluaran item dalam Rupiah. |
| `sumber_data` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'aplikasi'` | `'aplikasi'`, `'chat'`, `'sintetis'`, atau `'primer'`. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu data masuk ke database. |

---

### 4.7 `chat_logs` *(Fitur AI Chat & Konfirmasi Transaksi)*
Disiapkan dalam skema database untuk menyimpan riwayat interaksi chat pengguna dengan Agentris secara persisten (`GET /api/chat/history`, status **`Ditunda`**) beserta jejak draft transaksi (`action_id` + `draft_payload`).

> **Catatan implementasi saat ini (Fase Testing):** Endpoint aktif `POST /api/chat` dan `POST /api/chat/confirm` belum menulis ke tabel `chat_logs`. Riwayat percakapan berjalan sementara 1 sesi di state Frontend, sedangkan draft konfirmasi aksi (`actionId`) disimpan sementara di memori server menggunakan `Map` dengan TTL **15 menit** (`apps/server/src/services/ChatBot/utils/draftStore.js`).

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGSERIAL` | `PRIMARY KEY` | ID pesan chat. |
| `action_id` | `VARCHAR(36)` | `NULL, UNIQUE` | ID unik kartu konfirmasi (mis. `ACT-00125`); diisi hanya jika `response_type = 'confirmation'`. |
| `user_id` | `VARCHAR(20)` | `NOT NULL, FK -> users(id)` | Pengguna pengirim pesan (`ON DELETE CASCADE`). |
| `pesan_user` | `TEXT` | `NOT NULL` | Teks asli pesan (1–500 karakter). |
| `intent` | `VARCHAR(30)` | `NULL` | `pemasukan`, `pengeluaran`, `rekap`, `di_luar_konteks`; `NULL` jika AI gagal sebelum mengklasifikasi. |
| `confidence` | `REAL` | `NULL, CHECK (confidence >= 0 AND confidence <= 1)` | Skor keyakinan dari AI Service; `NULL` jika tidak tersedia. |
| `response_type` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'reply'` | `'confirmation'`, `'reply'`, `'clarification'`, atau `'error'` (AI Service gagal). |
| `status_konfirmasi` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'none'` | `'none'` (bukan mutasi), `'pending'`, `'processing'`, `'approved'`, `'rejected'`, atau `'failed'` (eksekusi gagal). |
| `draft_payload` | `JSONB` | `NULL` | Snapshot draft transaksi resmi (item, harga, tanggal, total) untuk dieksekusi saat `POST /api/chat/confirm`. Menu yang belum dikenali AI ada di `payload.unknownItems`. Jika pengguna mengedit draft sebelum menyimpan, berisi `edited: true` dan `originalPayload` (draft asli dari AI). |
| `balasan_ai` | `TEXT` | `NOT NULL` | Teks balasan yang dikirim kembali ke pengguna. |
| `ref_transaksi_id` | `VARCHAR(36)` | `NULL` | Mengacu ke `id_transaksi`, `batch_id`, atau `id_pengeluaran` jika konfirmasi disetujui (`approved`). |
| `status` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'sukses'` | Hasil pemrosesan pesan: `'sukses'` atau `'gagal'`. |
| `kode_error` | `VARCHAR(30)` | `NULL` | Kode kegagalan: `AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `AI_UNAVAILABLE`, atau `SERVER_ERROR`. |
| `durasi_ms` | `INTEGER` | `NULL` | Lama pemrosesan pesan di Backend, termasuk menunggu AI Service (milidetik). |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu percakapan. |

---

### 4.8 `ulasan` *(Saran — Halaman Ulasan & Sentimen AI)*
Menyimpan ulasan pelanggan untuk halaman `Ulasan` (`/ulasan`) beserta hasil klasifikasi sentimen dari `POST /sentiment`.

| Kolom | Tipe | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id_ulasan` | `VARCHAR(20)` | `PRIMARY KEY` | ID unik ulasan hasil `nanoid` (mis. `REV-7K3P9X2A`). |
| `sumber` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'manual'` | `'google_maps'`, `'gofood'`, `'shopeefood'`, `'manual'`. |
| `nama_pelanggan` | `VARCHAR(100)` | `NULL` | Nama pemberi ulasan (opsional / anonim). |
| `rating` | `SMALLINT` | `NULL, CHECK (rating BETWEEN 1 AND 5)` | Rating bintang 1–5 jika tersedia. |
| `isi_ulasan` | `TEXT` | `NOT NULL` | Teks ulasan pelanggan. |
| `sentimen` | `VARCHAR(20)` | `NULL` | Hasil AI: `'positif'`, `'netral'`, `'negatif'`. |
| `confidence` | `REAL` | `NULL, CHECK (confidence >= 0 AND confidence <= 1)` | Skor keyakinan model sentimen. |
| `tanggal_ulasan` | `DATE` | `NOT NULL` | Tanggal ulasan ditulis. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | Waktu data masuk ke database. |

---

## 5. Script DDL Lengkap (PostgreSQL)

Script berikut siap dijalankan langsung pada database PostgreSQL untuk membuat seluruh tabel, constraint, dan index:

```sql
-- =========================================================
-- AGENTRIS — PostgreSQL Database Schema
-- =========================================================

-- 1. Tabel Users (Autentikasi & Otorisasi)
CREATE TABLE users (
  id            VARCHAR(20) PRIMARY KEY,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(20) NOT NULL DEFAULT 'owner'
                CHECK (role IN ('owner', 'staff')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Refresh Tokens (Sesi & Logout)
CREATE TABLE refresh_tokens (
  id         BIGSERIAL PRIMARY KEY,
  user_id    VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);

-- 3. Tabel Menus (Katalog Menu Warung)
CREATE TABLE menus (
  id_menu    VARCHAR(10) PRIMARY KEY,
  kategori   VARCHAR(50) NOT NULL,
  nama_menu  VARCHAR(100) NOT NULL UNIQUE,
  harga      INTEGER NOT NULL CHECK (harga >= 0),
  gambar_url TEXT,
  aktif      BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_menus_kategori ON menus (kategori);
CREATE INDEX idx_menus_aktif ON menus (aktif);

-- 4. Tabel Penjualan (Header Nota Pemasukan)
CREATE TABLE penjualan (
  id_transaksi    VARCHAR(20) PRIMARY KEY,
  user_id         VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
  tanggal         DATE NOT NULL,
  sumber_pesanan  VARCHAR(30) NOT NULL DEFAULT 'Umum',
  total_transaksi INTEGER NOT NULL CHECK (total_transaksi >= 0),
  sumber_data     VARCHAR(20) NOT NULL DEFAULT 'aplikasi'
                  CHECK (sumber_data IN ('aplikasi', 'chat', 'sintetis', 'primer')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_penjualan_tanggal ON penjualan (tanggal);
CREATE INDEX idx_penjualan_sumber_pesanan ON penjualan (sumber_pesanan);
CREATE INDEX idx_penjualan_sumber_data ON penjualan (sumber_data);

-- 5. Tabel Penjualan Detail (Rincian Item per Nota)
CREATE TABLE penjualan_detail (
  id_detail    VARCHAR(30) PRIMARY KEY,
  id_transaksi VARCHAR(20) NOT NULL REFERENCES penjualan(id_transaksi) ON DELETE CASCADE,
  id_menu      VARCHAR(10) REFERENCES menus(id_menu) ON DELETE SET NULL,
  nama_menu    VARCHAR(100) NOT NULL,
  jumlah       INTEGER NOT NULL CHECK (jumlah > 0),
  harga_satuan INTEGER NOT NULL CHECK (harga_satuan >= 0),
  subtotal     INTEGER NOT NULL CHECK (subtotal = jumlah * harga_satuan)
);

CREATE INDEX idx_penjualan_detail_transaksi ON penjualan_detail (id_transaksi);
CREATE INDEX idx_penjualan_detail_menu ON penjualan_detail (id_menu);

-- 6. Tabel Pengeluaran (Catatan Belanja & Biaya Operasional)
CREATE TABLE pengeluaran (
  id_pengeluaran VARCHAR(20) PRIMARY KEY,
  batch_id       VARCHAR(36),
  user_id        VARCHAR(20) REFERENCES users(id) ON DELETE SET NULL,
  tanggal        DATE NOT NULL,
  nama_item      VARCHAR(150) NOT NULL,
  kategori       VARCHAR(30) NOT NULL DEFAULT 'Umum',
  keterangan     TEXT,
  total          INTEGER NOT NULL CHECK (total > 0),
  sumber_data    VARCHAR(20) NOT NULL DEFAULT 'aplikasi'
                 CHECK (sumber_data IN ('aplikasi', 'chat', 'sintetis', 'primer')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pengeluaran_tanggal ON pengeluaran (tanggal);
CREATE INDEX idx_pengeluaran_batch_id ON pengeluaran (batch_id);
CREATE INDEX idx_pengeluaran_sumber_data ON pengeluaran (sumber_data);
CREATE INDEX idx_pengeluaran_kategori ON pengeluaran (kategori);

-- 7. Tabel Chat Logs (Riwayat, Draft Konfirmasi & Audit AI Chat)
CREATE TABLE chat_logs (
  id                BIGSERIAL PRIMARY KEY,
  action_id         VARCHAR(36) UNIQUE,
  user_id           VARCHAR(20) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pesan_user        TEXT NOT NULL,
  intent            VARCHAR(30)
                    CHECK (intent IN ('pemasukan', 'pengeluaran', 'rekap', 'di_luar_konteks')),
  confidence        REAL CHECK (confidence >= 0 AND confidence <= 1),
  response_type     VARCHAR(20) NOT NULL DEFAULT 'reply'
                    CHECK (response_type IN ('confirmation', 'reply', 'clarification', 'error')),
  status_konfirmasi VARCHAR(20) NOT NULL DEFAULT 'none'
                    CHECK (status_konfirmasi IN ('none', 'pending', 'processing', 'approved', 'rejected', 'failed')),
  draft_payload     JSONB,
  balasan_ai        TEXT NOT NULL,
  ref_transaksi_id  VARCHAR(36),
  status            VARCHAR(20) NOT NULL DEFAULT 'sukses' CHECK (status IN ('sukses', 'gagal')),
  kode_error        VARCHAR(30),
  durasi_ms         INTEGER,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_logs_user_created ON chat_logs (user_id, created_at DESC);
CREATE INDEX idx_chat_logs_action_id ON chat_logs (action_id) WHERE action_id IS NOT NULL;

-- 8. Tabel Ulasan (Saran — Halaman Ulasan & Sentimen AI)
CREATE TABLE ulasan (
  id_ulasan      VARCHAR(20) PRIMARY KEY,
  sumber         VARCHAR(30) NOT NULL DEFAULT 'manual',
  nama_pelanggan VARCHAR(100),
  rating         SMALLINT CHECK (rating BETWEEN 1 AND 5),
  isi_ulasan     TEXT NOT NULL,
  sentimen       VARCHAR(20) CHECK (sentimen IN ('positif', 'netral', 'negatif')),
  confidence     REAL CHECK (confidence >= 0 AND confidence <= 1),
  tanggal_ulasan DATE NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ulasan_tanggal ON ulasan (tanggal_ulasan DESC);
CREATE INDEX idx_ulasan_sentimen ON ulasan (sentimen);
```

---

## 6. Pemetaan Seed Data dari `data-science/datasets/`

Saat melakukan *seeding* awal ke PostgreSQL, berikut pemetaan kolom dari file CSV bersih tim Data Science:

| File CSV Sumber | Tabel Tujuan | Pemetaan Kolom |
| :--- | :--- | :--- |
| `datasets/reference/referensi_menu.csv` | `menus` | `id_menu` → `id_menu`, `kategori` → `kategori`, `nama_menu` → `nama_menu`, `harga` → `harga` |
| `datasets/processed/penjualan_sintetis_clean.csv` | `penjualan` *(group by `id_transaksi`)* | `id_transaksi` → `id_transaksi`, `tanggal` → `tanggal`, kolom kanal/pembeli CSV → `sumber_pesanan`, `total_transaksi` → `total_transaksi`, `sumber_data` → `sumber_data` |
| `datasets/processed/penjualan_sintetis_clean.csv` | `penjualan_detail` *(tiap baris)* | `id_detail` → `id_detail`, `id_transaksi` → `id_transaksi`, lookup `jenis_makanan` → `id_menu` & `nama_menu`, `jumlah` → `jumlah`, `harga_satuan` → `harga_satuan`, `subtotal` → `subtotal` |
| `datasets/processed/pengeluaran_sintetis_clean.csv` | `pengeluaran` | `no` → `id_pengeluaran`, `tanggal` → `tanggal`, `keterangan` → `nama_item`, `total` → `total`, `sumber_data` → `sumber_data` |

> **Urutan Seed Wajib:** `menus` → `penjualan` → `penjualan_detail` → `pengeluaran` (agar foreign key `id_menu` dan `id_transaksi` terpenuhi).
> **Catatan Migrasi Kolom Penjualan:** Sejak migrasi Prisma `20261217000000` di `apps/server/prisma/migrations/`, kolom kanal transaksi pada tabel `penjualan` resmi bernama `sumber_pesanan` (`VARCHAR(30) NOT NULL DEFAULT 'Umum'`) dengan index `idx_penjualan_sumber_pesanan`. Saat mengimpor CSV sintetis lama, nilai kolom kanal/pembeli dipetakan langsung ke `sumber_pesanan`.

---

## 7. Contoh Query Kunci (Menjawab `GET /api/catatan`, `GET /api/dashboard` & `PB-01`–`PB-05`)

### Pemasukan, Pengeluaran, dan Sisa Pemasukan (`PB-01`, `PB-02`, `PB-03`)

Dari hasil kueri berikut, aplikasi menghitung **Sisa Pemasukan** (`selisih`) dengan rumus `pemasukan - pengeluaran`.

```sql
SELECT
  COALESCE((SELECT SUM(total_transaksi) FROM penjualan WHERE tanggal BETWEEN $1 AND $2), 0) AS pemasukan,
  COALESCE((SELECT SUM(total) FROM pengeluaran WHERE tanggal BETWEEN $1 AND $2), 0) AS pengeluaran;
```

### Hari dengan Transaksi Tertinggi (`PB-04`)
```sql
WITH harian AS (
  SELECT tanggal, COUNT(*) AS jumlah_nota
  FROM penjualan
  WHERE tanggal BETWEEN $1 AND $2
  GROUP BY tanggal
)
SELECT tanggal, jumlah_nota
FROM harian
WHERE jumlah_nota = (SELECT MAX(jumlah_nota) FROM harian)
ORDER BY tanggal;
```

### Top Menu Terlaris (`PB-05` & Komponen `Terlaris.jsx` / `GET /api/dashboard`)
*(Endpoint `GET /api/dashboard` mengambil 5 menu terlaris; query di bawah dapat disesuaikan lewat `LIMIT`.)*
```sql
SELECT
  d.id_menu AS "menuId",
  d.nama_menu AS "name",
  SUM(d.jumlah)::INT AS "sold",
  SUM(d.subtotal)::INT AS "revenue"
FROM penjualan_detail d
JOIN penjualan p ON p.id_transaksi = d.id_transaksi
WHERE p.tanggal BETWEEN $1 AND $2
GROUP BY d.id_menu, d.nama_menu
ORDER BY "sold" DESC, "revenue" DESC
LIMIT 10;
```

### Daftar Riwayat Gabungan (`TransaksiList.jsx` / `GET /api/catatan` & Rencana `GET /api/riwayat`)
```sql
SELECT * FROM (
  SELECT
    d.id_detail AS id,
    p.id_transaksi AS "transaksiId",
    p.tanggal,
    d.nama_menu AS "namaItem",
    d.jumlah,
    d.subtotal AS "totalHarga",
    'pemasukan' AS tipe,
    NULL::TEXT AS keterangan,
    p.created_at
  FROM penjualan_detail d
  JOIN penjualan p ON p.id_transaksi = d.id_transaksi
  WHERE p.tanggal BETWEEN $1 AND $2

  UNION ALL

  SELECT
    g.id_pengeluaran AS id,
    g.id_pengeluaran AS "transaksiId",
    g.tanggal,
    g.nama_item AS "namaItem",
    1 AS jumlah,
    g.total AS "totalHarga",
    'pengeluaran' AS tipe,
    g.keterangan,
    g.created_at
  FROM pengeluaran g
  WHERE g.tanggal BETWEEN $1 AND $2
) riwayat
ORDER BY tanggal DESC, created_at DESC
LIMIT $3 OFFSET $4;
```

---

## 8. Rekomendasi Tambahan Saat Implementasi di `apps/server`

1. **Gunakan SQL/Prisma Transaction (`prisma.$transaction(...)`)** saat menyimpan `POST /api/penjualan` (insert `penjualan` + multi-row `penjualan_detail`) dan `POST /api/pengeluaran` (multi-row item), agar tidak terjadi data setengah tersimpan jika terjadi error di tengah jalan.
2. **Generate ID berurutan yang aman dari race condition** (mis. memakai PostgreSQL `SEQUENCE` atau pengecekan dalam transaksi atomik) agar tidak bentrok saat ada dua request bersamaan.
3. **Kelola perubahan tabel secara terpusat lewat Prisma** di `apps/server/prisma/schema.prisma` dan commit seluruh folder `apps/server/prisma/migrations/` (serta skrip seed di `apps/server/prisma/seed.js` jika ditambahkan) agar setiap anggota tim memiliki struktur database lokal yang identik.
