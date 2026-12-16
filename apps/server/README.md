# Agentris Backend API (`apps/server`)

Backend REST API untuk aplikasi **Agentris**, dibangun dengan **Node.js (ESM)**, **Express 5**, **Prisma ORM 7** (`@prisma/adapter-pg` + `pg`), **PostgreSQL**, dan **Joi**.

---

## 1. Struktur Project

```text
apps/server/
├── prisma/
│   ├── migrations/
│   │   ├── 20261203094458_init/
│   │   │   └── migration.sql        # DDL awal 8 tabel database
│   │   └── migration_lock.toml      # Pengunci provider database (postgresql)
│   ├── schema.prisma                # Definisi model & relasi Prisma
│   └── seed.js                      # Seed akun pemilik dari .env
│
├── src/
│   ├── cache/                       # Modul caching (jika diperlukan)
│   ├── exceptions/                  # Custom error classes (HTTP 4xx)
│   │   ├── ClientError.js           # Base class exception
│   │   ├── InvariantError.js        # 400 Bad Request / validasi
│   │   ├── AuthenticationError.js   # 401 Unauthorized
│   │   ├── AuthorizationError.js    # 403 Forbidden
│   │   ├── NotFoundError.js         # 404 Not Found
│   │   ├── ConflictError.js         # 409 Conflict
│   │   ├── TooManyRequestsError.js  # 429 Too Many Requests
│   │   └── index.js                 # Barrel export semua exception
│   │
│   ├── middlewares/
│   │   ├── auth.js                  # authenticateToken (cek access token dari cookie/Bearer)
│   │   ├── error.js                 # Global error handler Express
│   │   ├── rateLimit.js             # loginRateLimiter (batas percobaan login gagal per IP)
│   │   └── validate.js              # Middleware validasi request berbasis Joi
│   │
│   ├── routes/
│   │   └── index.js                 # Agregasi seluruh router service (/api)
│   │
│   ├── security/
│   │   ├── cookieOptions.js         # Konfigurasi cookie HttpOnly accessToken & refreshToken
│   │   └── tokenManager.js          # Generate & verifikasi JWT access/refresh token
│   │
│   ├── services/                    # Modul fitur berbasis domain
│   │   ├── <NamaService>/           # Pola yang sama untuk setiap modul:
│   │   │   ├── controller/          #   alur bisnis & response
│   │   │   ├── docs/README.md       #   spesifikasi API modul (acuan utama)
│   │   │   ├── repositories/        #   query Prisma
│   │   │   ├── routes/index.js      #   definisi endpoint & middleware
│   │   │   ├── utils/               #   helper khusus modul (opsional)
│   │   │   └── validation/schema.js #   skema Joi
│   │   ├── Authentication/          # Sesi login (login, refresh, logout)
│   │   ├── Catatan/                 # Pencatatan pemasukan & pengeluaran
│   │   ├── ChatBot/                 # Asisten AI Chat (rencana)
│   │   ├── Dashboard/               # Ringkasan dashboard & riwayat
│   │   ├── Menus/                   # Katalog menu
│   │   ├── Ulasan/                  # Ulasan & sentimen pelanggan
│   │   └── Users/                   # Akun pengguna (register & profil /auth/me)
│   │
│   ├── utils/
│   │   ├── prisma.js                # Singleton PrismaClient dengan PrismaPg adapter
│   │   └── response.js              # Template helper response JSON seragam
│   │
│   └── index.js                     # Entry point Express server
│
├── .env                             # Konfigurasi environment lokal (jangan di-commit)
├── .env.example                     # Template variabel environment
├── .gitignore
├── package.json
└── prisma.config.js                 # Konfigurasi Prisma CLI & datasource URL
```

### Peran Folder & Lapisan Arsitektur

| Folder / Layer | Fungsi |
| :--- | :--- |
| `src/index.js` | Inisialisasi Express, middleware global (`cors`, `express.json`), mounting `/api`, dan `errorHandler`. |
| `src/routes/index.js` | Menghubungkan seluruh route dari setiap folder di `src/services/`. |
| `src/middlewares/` | Middleware lintas fitur (validasi Joi, `authenticateToken`, batas percobaan login, dan penanganan error global). |
| `src/security/` | Pembuatan/verifikasi token JWT (`tokenManager.js`) dan konfigurasi cookie `HttpOnly` (`cookieOptions.js`). |
| `src/exceptions/` | Kumpulan class error terstruktur agar controller cukup `throw new ...Error()` tanpa kirim manual `res.status()`. |
| `src/utils/` | Utilitas bersama (`prisma.js` untuk koneksi DB, `response.js` untuk format JSON sukses/error). |
| `prisma/` | Skema database (`schema.prisma`), riwayat migrasi SQL (`migrations/`), dan seed akun pemilik (`seed.js`). |

Setiap fitur di `src/services/<NamaService>/` dibagi menjadi 4 lapisan:
1. **`routes/index.js`** — Menentukan path HTTP, memasang middleware `authenticateToken` dan `validate(...)`, lalu meneruskan ke controller.
2. **`validation/schema.js`** — Skema validasi payload **Joi**.
3. **`controller/`** — Pelaksana alur bisnis: memproses input, memanggil repository, melempar exception bila ada kondisi gagal, dan mengirim response lewat `utils/response.js`.
4. **`repositories/`** — Satu-satunya tempat melakukan query ke database menggunakan **Prisma Client**.

Selain 4 lapisan kode, setiap modul memiliki **`docs/README.md`** berisi spesifikasi API modul. README ini adalah **acuan utama**: kode wajib mengikuti isinya.

> **Aturan Kolaborasi:** Setiap fitur backend baru **wajib** mengikuti pola 4 lapisan di `src/services/<NamaService>/` dan didaftarkan di `src/routes/index.js`. Lihat batas arsitektur lengkap di [Panduan Memulai (`docs/START.md`)](../../docs/START.md).

---

## 2. Prasyarat

Pastikan perangkat sudah terpasang:
- **Node.js (LTS)** & **npm**
- **PostgreSQL** (lokal atau layanan cloud seperti Prisma Postgres / Supabase / Neon)

---

## 3. Cara Memulai (di Path `apps/server`)

Semua perintah berikut dijalankan dari dalam direktori **`apps/server`**:

### Langkah 1 — Masuk ke folder `apps/server` & install dependencies
```bash
cd apps/server
npm install
```

### Langkah 2 — Siapkan file `.env`
Salin file `.env.example` menjadi `apps/server/.env`, lalu sesuaikan nilainya:
```env
NODE_ENV=development
HOST=localhost
PORT=3000
CLIENT_URL=http://localhost:5173
AI_SERVICE_URL=http://localhost:8000
TRUST_PROXY_HOPS=0

DATABASE_URL_PRISMA="postgresql://USER:PASSWORD@HOST:5432/NAMA_DB?sslmode=require"

ACCESS_TOKEN_KEY=ganti_dengan_secret_access_token_acak
REFRESH_TOKEN_KEY=ganti_dengan_secret_refresh_token_acak
ACCESS_TOKEN_AGE=1h
REFRESH_TOKEN_AGE=7d

SEED_OWNER_NAMA="Nama Pemilik"
SEED_OWNER_EMAIL=pemilik@contoh.com
SEED_OWNER_PASSWORD="ganti_minimal_8_karakter"
```
> **Catatan:** Jangan pernah melakukan `commit` file `.env` yang berisi kredensial/password asli ke Git.

### Langkah 3 — Terapkan migrasi & generate Prisma Client
Jalankan perintah berikut untuk membuat tabel di PostgreSQL sesuai riwayat di `prisma/migrations/` dan menyiapkan `@prisma/client`:
```bash
npm run prisma:deploy
npm run prisma:generate
```

### Langkah 4 — Buat akun pemilik
Isi `SEED_OWNER_NAMA`, `SEED_OWNER_EMAIL`, dan `SEED_OWNER_PASSWORD` di `.env`, lalu jalankan:
```bash
npm run prisma:seed
```
Perintah ini membuat satu akun dengan role `owner` dan menyimpan password sebagai hash `bcrypt`. Jika email tersebut sudah terdaftar, akunnya tidak diubah, sehingga seed aman dijalankan berulang kali.

### Langkah 5 — Jalankan server
- **Mode Development** (auto-reload dengan `nodemon`):
  ```bash
  npm run dev
  ```
- **Mode Production / Normal**:
  ```bash
  npm start
  ```

### Langkah 6 — Cek server aktif
Buka `http://localhost:3000/` di browser atau Postman/cURL. Jika berhasil, server akan merespons:
```json
{
  "status": "ok",
  "message": "Agentris API is running"
}
```

---

## 4. Daftar Script (`package.json`)

| Script | Perintah Asli | Kegunaan |
| :--- | :--- | :--- |
| `npm start` | `node src/index.js` | Menjalankan server Express secara normal. |
| `npm run dev` | `nodemon src/index.js` | Menjalankan server dengan auto-reload saat file berubah. |
| `npm run prisma:generate` | `prisma generate` | Membangun ulang `@prisma/client` sesuai isi `prisma/schema.prisma`. |
| `npm run prisma:migrate` | `prisma migrate dev` | Membuat file migrasi baru saat development setelah mengubah `schema.prisma`. |
| `npm run prisma:deploy` | `prisma migrate deploy` | Menerapkan migrasi yang sudah ada di `prisma/migrations/` ke database. |
| `npm run prisma:seed` | `prisma db seed` | Membuat akun pemilik dari `SEED_OWNER_*` di `.env` (dilewati jika email sudah terdaftar). |
| `npm run prisma:studio` | `prisma studio` | Membuka antarmuka web lokal untuk melihat & mengelola isi tabel database. |

---

## 5. Dokumentasi Endpoint per Modul

Spesifikasi lengkap setiap endpoint (parameter, validasi, contoh request/response, dan error) ada di README modul. README modul adalah **acuan utama**: kode wajib mengikuti isinya. Peta seluruh endpoint, konvensi umum, dan status code ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../docs/API_CONTRACT.md).

| Modul | Prefix Endpoint | Status | Dokumentasi |
| :--- | :--- | :---: | :--- |
| `Users` | `/api/auth/register`, `/api/auth/me` | `Aktif` | [services/Users/docs/README.md](src/services/Users/docs/README.md) |
| `Authentication` | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | `Aktif` | [services/Authentication/docs/README.md](src/services/Authentication/docs/README.md) |
| `Menus` | `/api/menus` | `Aktif` | [services/Menus/docs/README.md](src/services/Menus/docs/README.md) |
| `Catatan` | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | `Aktif` | [services/Catatan/docs/README.md](src/services/Catatan/docs/README.md) |
| `Dashboard` | `/api/dashboard` *(aktif)*, `/api/riwayat` *(rencana)* | `Aktif` | [services/Dashboard/docs/README.md](src/services/Dashboard/docs/README.md) |
| `Ulasan` | `/api/ulasan` | `Aktif` | [services/Ulasan/docs/README.md](src/services/Ulasan/docs/README.md) |
| `ChatBot` | `/api/chat` | `Rencana` | [services/ChatBot/docs/README.md](src/services/ChatBot/docs/README.md) |

Seluruh endpoint selain `/`, `/api/auth/register`, `/api/auth/login`, `/api/auth/refresh`, dan `/api/auth/logout` memakai `authenticateToken`. Modul `ChatBot` masih berupa file kosong (rencana).

### Health Check

| Method | Endpoint | Auth | Status | Keterangan |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/` | Publik | `Aktif` | Cek server hidup (didefinisikan di `src/index.js`). |
| `GET` | `/api/health` | Publik | `Rencana` | Cek status server, koneksi database, dan AI Service. |

- **`GET /` — Response `200 OK`:** `{ "status": "ok", "message": "Agentris API is running" }` *(lihat [Langkah 6](#langkah-6--cek-server-aktif))*.
- **`GET /api/health` *(Rencana)* — Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Agentris API berjalan normal",
    "data": {
      "server": "ok",
      "database": "ok",
      "aiService": "ok"
    }
  }
  ```

> **Migrasi baru:** `prisma/migrations/20261207000000_add_pengeluaran_kategori` menambah kolom `pengeluaran.kategori`. Jalankan `npm run prisma:migrate` (development) atau `npm run prisma:deploy` lalu `npm run prisma:generate`.

Skema tabel database lengkap ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../docs/DATABASE_SCHEMA.md).

---

## 6. Alur Kerja Pengembangan & Prisma

- **Setelah `git pull` perubahan terbaru:**
  1. Jika `package.json` berubah: `npm install`
  2. Sinkronkan migrasi database & client:
     ```bash
     npm run prisma:deploy
     npm run prisma:generate
     ```
- **Jika mengubah struktur tabel di `prisma/schema.prisma`:**
  ```bash
  npm run prisma:migrate -- --name nama_perubahan
  npm run prisma:generate
  ```
  Pastikan file `prisma/schema.prisma` dan seluruh folder `prisma/migrations/` ikut di-commit ke Git agar struktur database tim tetap seragam.
