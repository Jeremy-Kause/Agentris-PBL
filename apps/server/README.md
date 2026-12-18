# Agentris Backend API (`apps/server`)

Backend REST API untuk aplikasi **Agentris**, dibangun dengan **Node.js (ESM)**, **Express 5**, **Prisma ORM 7** (`@prisma/adapter-pg` + `pg`), **PostgreSQL**, **Joi**, dan autentikasi **JWT + Cookie `HttpOnly`**.

---

## 1. Prasyarat & Minimum Requirements

Pastikan tools dan layanan berikut sudah siap sebelum menjalankan server:

| Tool / Komponen | Minimum Requirement | Keterangan | Cara Cek |
| :--- | :--- | :--- | :--- |
| **Git** | Versi terbaru | Untuk meng-clone repository project. | `git --version` |
| **Node.js** | `>= 20.19.0` atau `>= 22.12.0` / `>= 24.0.0` *(disarankan LTS terbaru)* | Wajib untuk **Prisma ORM 7** (`^20.19 \|\| ^22.12 \|\| >=24.0`), **Joi 18** (`>=20`), dan **Express 5** (`>=18`). | `node -v` |
| **npm** | `>= 10` | Package manager bawaan Node.js untuk menginstal dependensi dan menjalankan script. | `npm -v` |
| **PostgreSQL** | `>= 15` | Database utama. Bisa memakai **PostgreSQL lokal** (installer / Docker) atau **PostgreSQL cloud** (Supabase / Neon / Prisma Postgres). | `psql --version` *(jika lokal)* |
| **Prisma CLI & Client** | `v7.x` *(otomatis via `npm install`)* | Tidak perlu install global. Dijalankan lewat script `npm run prisma:*` dengan konfigurasi `prisma.config.js`. | `npx prisma -v` *(setelah `npm install`)* |
| **API Client *(opsional)*** | Postman / Insomnia / cURL | Untuk menguji endpoint REST API. Koleksi Postman tersedia di `../../postman/`. | `curl --version` |
| **AI Service *(opsional)*** | Aktif di `http://localhost:8000` | Diperlukan hanya jika menjalankan fitur integrasi AI (`apps/ai-service`). | Lihat [apps/ai-service/README.md](../ai-service/README.md) |

> **Catatan:** Jika belum memiliki Node.js, unduh versi LTS melalui [nodejs.org](https://nodejs.org/). Jika ingin memasang PostgreSQL lokal, unduh melalui [postgresql.org](https://www.postgresql.org/download/).

---

## 2. Cara Instalasi & Menjalankan dari Awal

Semua perintah di bawah ini dijalankan dari dalam direktori **`apps/server`**.

### Langkah 1 — Clone repository & masuk ke folder server
Jika belum meng-clone repository:
```bash
git clone <url-repository-agentris>
cd agentris/apps/server
```
Jika sudah berada di root repository `agentris`:
```bash
cd apps/server
```

### Langkah 2 — Install dependencies
Install seluruh dependensi termasuk Express, Prisma CLI, `@prisma/client`, `@prisma/adapter-pg`, dan `pg`:
```bash
npm install
```

### Langkah 3 — Siapkan Database PostgreSQL
Pilih salah satu metode database berikut:

#### Opsi A: PostgreSQL Lokal
1. Pastikan service PostgreSQL sudah berjalan:
   - **Windows:** buka *Services* (`services.msc`) lalu pastikan service `postgresql-x64-...` berstatus **Running**.
   - **macOS (Homebrew):** `brew services start postgresql@16`
   - **Linux:** `sudo systemctl start postgresql`
2. Buat database kosong baru (misalnya bernama `agentris`) menggunakan `psql` (atau melalui pgAdmin / DBeaver):
   ```bash
   psql -U postgres -c "CREATE DATABASE agentris;"
   ```
3. Format connection string lokal yang akan dipakai di `.env`:
   ```text
   postgresql://postgres:PASSWORD_POSTGRES_ANDA@localhost:5432/agentris
   ```

#### Opsi B: PostgreSQL Cloud (Supabase / Neon / Prisma Postgres)
1. Buat project/database baru di layanan cloud pilihan (misalnya [Supabase](https://supabase.com/), [Neon](https://neon.tech/), atau [Prisma Postgres](https://www.prisma.io/postgres)).
2. Salin connection string PostgreSQL dari dashboard layanan tersebut (umumnya menggunakan `?sslmode=require`):
   ```text
   postgresql://USER:PASSWORD@HOST:5432/NAMA_DB?sslmode=require
   ```

### Langkah 4 — Siapkan file environment (`.env`)
Salin file template `.env.example` menjadi `.env`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **Windows (Command Prompt / CMD):**
  ```cmd
  copy .env.example .env
  ```
- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Buka `apps/server/.env` lalu sesuaikan seluruh nilainya:
```env
NODE_ENV=development
HOST=localhost
PORT=3000
CLIENT_URL=http://localhost:5173
AI_SERVICE_URL=http://localhost:8000
AI_SERVICE_TIMEOUT_MS=30000

# Contoh PostgreSQL lokal (tanpa SSL):
DATABASE_URL_PRISMA="postgresql://postgres:password_anda@localhost:5432/agentris"
# Contoh PostgreSQL cloud (dengan SSL):
# DATABASE_URL_PRISMA="postgresql://USER:PASSWORD@HOST:5432/NAMA_DB?sslmode=require"

ACCESS_TOKEN_KEY=ganti_dengan_secret_access_token_acak_yang_panjang
REFRESH_TOKEN_KEY=ganti_dengan_secret_refresh_token_acak_yang_panjang
ACCESS_TOKEN_AGE=1h
REFRESH_TOKEN_AGE=7d
```

#### Tips membuat secret JWT acak yang aman
Jalankan perintah berikut dua kali (satu untuk `ACCESS_TOKEN_KEY`, satu untuk `REFRESH_TOKEN_KEY`):
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

#### Penjelasan Variabel `.env`

| Variabel | Contoh / Default | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `development` | Ya | Gunakan `development` saat lokal. Set `production` saat deploy agar cookie `HttpOnly` memakai `secure: true` dan `sameSite: 'none'`. |
| `HOST` | `localhost` | Tidak | Host yang ditampilkan di log server (default `localhost`). |
| `PORT` | `3000` | Tidak | Port Express server (default `3000`). |
| `CLIENT_URL` | `http://localhost:5173` | Ya | Origin Frontend untuk konfigurasi CORS (`credentials: true`). Jangan tambahkan `/` di akhir. |
| `AI_SERVICE_URL` | `http://localhost:8000` | Opsional | Alamat FastAPI AI Service (`apps/ai-service`). |
| `AI_INTERNAL_API_KEY` | | Wajib untuk fitur AI | Secret bersama ai-service untuk header `X-API-Key` pada chat, analisis sentimen, dan panggilan tool internal. |
| `AI_SERVICE_TIMEOUT_MS` | `30000` | Opsional | Batas waktu menunggu jawaban AI Service untuk `POST /api/chat`. Lewat dari ini, chat dibalas `504` dengan `data.code: "AI_TIMEOUT"`. |
| `DATABASE_URL_PRISMA` | `postgresql://...` | Ya | Connection string PostgreSQL yang dibaca oleh `prisma.config.js` dan `src/utils/prisma.js`. |
| `ACCESS_TOKEN_KEY` | *(string acak panjang)* | Ya | Secret key untuk menandatangani & memverifikasi Access Token JWT. |
| `REFRESH_TOKEN_KEY` | *(string acak panjang)* | Ya | Secret key untuk menandatangani & memverifikasi Refresh Token JWT. |
| `ACCESS_TOKEN_AGE` | `1h` | Tidak | Masa berlaku Access Token & cookie-nya (default `1h`). |
| `REFRESH_TOKEN_AGE` | `7d` | Tidak | Masa berlaku Refresh Token & cookie-nya (default `7d`). |

> **Catatan:** Jangan pernah melakukan `commit` file `.env` yang berisi kredensial/password asli ke Git (sudah di-ignore di `.gitignore`).

### Langkah 5 — Terapkan migrasi database & generate Prisma Client
Project ini memakai **Prisma ORM 7** dengan konfigurasi datasource di `prisma.config.js` dan adapter `@prisma/adapter-pg`. Jalankan dua perintah berikut secara berurutan:
```bash
npm run prisma:deploy
npm run prisma:generate
```

Apa yang dilakukan kedua perintah tersebut?
1. **`npm run prisma:deploy`** (`prisma migrate deploy`) — Menerapkan seluruh file migrasi SQL yang ada di `prisma/migrations/` ke database PostgreSQL untuk membentuk 8 tabel (`users`, `refresh_tokens`, `menus`, `penjualan`, `penjualan_detail`, `pengeluaran`, `chat_logs`, `ulasan`).
2. **`npm run prisma:generate`** (`prisma generate`) — Membangun ulang `@prisma/client` agar sinkron dengan `prisma/schema.prisma`.

*(Opsional)* Untuk memeriksa tabel yang sudah terbuat lewat antarmuka web lokal, jalankan:
```bash
npm run prisma:studio
```

### Langkah 6 — Jalankan server
Pilih mode yang diinginkan:
- **Mode Development** (auto-reload otomatis dengan `nodemon` saat kode berubah):
  ```bash
  npm run dev
  ```
- **Mode Production / Normal**:
  ```bash
  npm start
  ```

Jika berhasil, terminal akan menampilkan:
```text
Server running on http://localhost:3000
```

### Langkah 7 — Verifikasi server aktif
Buka **`http://localhost:3000/`** di browser atau jalankan di terminal lain:
```bash
curl http://localhost:3000/
```
Jika berhasil, server akan merespons:
```json
{
  "status": "ok",
  "message": "Agentris API is running"
}
```
Untuk menguji endpoint lainnya (seperti login, akun staf, menu, catatan, ulasan), kamu bisa mengimpor koleksi Postman di `postman/Agentris API.postman_collection.json` atau langsung menjalankan frontend di [apps/client/README.md](../client/README.md).

---

## 3. Daftar Script (`package.json`)

| Script | Perintah Asli | Kegunaan |
| :--- | :--- | :--- |
| `npm start` | `node src/index.js` | Menjalankan server Express secara normal. |
| `npm run dev` | `nodemon src/index.js` | Menjalankan server dengan auto-reload saat file berubah. |
| `npm run prisma:generate` | `prisma generate` | Membangun ulang `@prisma/client` sesuai isi `prisma/schema.prisma`. |
| `npm run prisma:migrate` | `prisma migrate dev` | Membuat file migrasi baru saat development setelah mengubah `schema.prisma`. |
| `npm run prisma:deploy` | `prisma migrate deploy` | Menerapkan migrasi yang sudah ada di `prisma/migrations/` ke database. |
| `npm test` | `node --test` | Menjalankan tes otomatis di `test/` (modul ChatBot dengan AI Service tiruan, tanpa database). |
| `npm run prisma:studio` | `prisma studio` | Membuka antarmuka web lokal untuk melihat & mengelola isi tabel database. |

---

## 4. Alur Kerja Pengembangan & Prisma

- **Setelah `git pull` perubahan terbaru:**
  1. Jika `package.json` berubah:
     ```bash
     npm install
     ```
  2. Sinkronkan migrasi database & Prisma Client:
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

---

## 5. Troubleshooting Umum

| Masalah | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Error versi Node.js saat menjalankan `npm run prisma:*` | Prisma ORM 7 membutuhkan Node.js `^20.19 \|\| ^22.12 \|\| >=24.0`. | Upgrade Node.js ke versi minimum tersebut, lalu jalankan ulang `npm install`. |
| `Can't reach database server` (`P1001`) atau `ECONNREFUSED` | Service PostgreSQL lokal belum menyala, atau host/port di `DATABASE_URL_PRISMA` salah. | Nyalakan service PostgreSQL dan periksa kembali `HOST`, `PORT` (`5432`), dan koneksi internet (jika memakai DB cloud). |
| Error SSL (`The server does not support SSL connections`) | PostgreSQL lokal dipanggil dengan `?sslmode=require`. | Hapus `?sslmode=require` dari `DATABASE_URL_PRISMA` jika memakai PostgreSQL lokal tanpa SSL. |
| `password authentication failed` atau `database "..." does not exist` | Username/password salah atau database belum dibuat. | Pastikan kredensial PostgreSQL benar dan jalankan `CREATE DATABASE agentris;` terlebih dahulu. |
| Error `PrismaClient` tidak ditemukan / kolom tidak ada di database | Migrasi belum dijalankan atau Prisma Client belum di-generate. | Jalankan `npm run prisma:deploy` diikuti `npm run prisma:generate`. |
| Error JWT (`secretOrPrivateKey must have a value`) saat login | `ACCESS_TOKEN_KEY` atau `REFRESH_TOKEN_KEY` di `.env` masih kosong. | Isi kedua variabel tersebut dengan string acak panjang lalu restart server. |
| Error CORS atau cookie login tidak tersimpan di browser | `CLIENT_URL` tidak cocok dengan URL frontend atau `NODE_ENV=production` dipakai di HTTP lokal. | Set `CLIENT_URL=http://localhost:5173` (tanpa `/` di akhir) dan `NODE_ENV=development` saat pengembangan lokal. |

---

## 6. Struktur Project & Arsitektur

```text
apps/server/
├── prisma/
│   ├── migrations/
│   │   ├── 20261203094458_init/
│   │   │   └── migration.sql        # DDL awal 8 tabel database
│   │   └── migration_lock.toml      # Pengunci provider database (postgresql)
│   ├── schema.prisma                # Definisi model & relasi Prisma
│   └── seed.js                      # Seed akun pemilik dari .env
│   │   │   └── migration.sql                    # DDL awal 8 tabel database
│   │   ├── 20261207000000_add_pengeluaran_kategori/
│   │   │   └── migration.sql                    # Penambahan kolom pengeluaran.kategori
│   │   └── migration_lock.toml                  # Pengunci provider database (postgresql)
│   └── schema.prisma                            # Definisi model & relasi Prisma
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
│   │   └── Users/                   # Akun pengguna (daftar & tambah akun staf, profil /auth/me)
│   │
│   ├── utils/
│   │   ├── prisma.js                # Singleton PrismaClient dengan PrismaPg adapter
│   │   ├── response.js              # Template helper response JSON seragam
│   │   └── ...                      # Helper tanggal, durasi, kanal, ID, transaksi, dll.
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
| `src/index.js` | Inisialisasi Express, middleware global (`cors`, `express.json`, `cookie-parser`), mounting `/api`, dan `errorHandler`. |
| `src/routes/index.js` | Menghubungkan seluruh route dari setiap folder di `src/services/`. |
| `src/middlewares/` | Middleware lintas fitur (validasi Joi, `authenticateToken`, batas percobaan login, dan penanganan error global). |
| `src/security/` | Pembuatan/verifikasi token JWT (`tokenManager.js`) dan konfigurasi cookie `HttpOnly` (`cookieOptions.js`). |
| `src/exceptions/` | Kumpulan class error terstruktur agar controller cukup `throw new ...Error()` tanpa kirim manual `res.status()`. |
| `src/utils/` | Utilitas bersama (`prisma.js` untuk koneksi DB, `response.js` untuk format JSON sukses/error). |
| `prisma/` | Skema database (`schema.prisma`), riwayat migrasi SQL (`migrations/`), dan seed akun pemilik (`seed.js`). |
| `src/utils/` | Utilitas bersama (`prisma.js` untuk koneksi DB, `response.js` untuk format JSON sukses/error, helper tanggal/durasi/transaksi). |
| `prisma/` | Skema database (`schema.prisma`) dan riwayat migrasi SQL (`migrations/`). |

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
AI_SERVICE_TIMEOUT_MS=30000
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
| `npm test` | `node --test` | Menjalankan tes otomatis di `test/` (modul ChatBot dengan AI Service tiruan, tanpa database). |
| `npm run prisma:seed` | `prisma db seed` | Membuat akun pemilik dari `SEED_OWNER_*` di `.env` (dilewati jika email sudah terdaftar). |
| `npm run prisma:studio` | `prisma studio` | Membuka antarmuka web lokal untuk melihat & mengelola isi tabel database. |

---

## 5. Dokumentasi Endpoint per Modul
## 7. Dokumentasi Endpoint per Modul

Spesifikasi lengkap setiap endpoint (parameter, validasi, contoh request/response, dan error) ada di README modul. README modul adalah **acuan utama**: kode wajib mengikuti isinya. Peta seluruh endpoint, konvensi umum, dan status code ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../docs/API_CONTRACT.md).

| Modul | Prefix Endpoint | Status | Dokumentasi |
| :--- | :--- | :---: | :--- |
| `Users` | `/api/users`, `/api/auth/me` | `Aktif` | [services/Users/docs/README.md](src/services/Users/docs/README.md) |
| `Authentication` | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | `Aktif` | [services/Authentication/docs/README.md](src/services/Authentication/docs/README.md) |
| `Menus` | `/api/menus` | `Aktif` | [services/Menus/docs/README.md](src/services/Menus/docs/README.md) |
| `Catatan` | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | `Aktif` | [services/Catatan/docs/README.md](src/services/Catatan/docs/README.md) |
| `Dashboard` | `/api/dashboard` *(aktif)*, `/api/riwayat` *(rencana)* | `Aktif` | [services/Dashboard/docs/README.md](src/services/Dashboard/docs/README.md) |
| `Ulasan` | `/api/ulasan` | `Aktif` | [services/Ulasan/docs/README.md](src/services/Ulasan/docs/README.md) |
| `ChatBot` | `/api/chat` | `Rencana` | [services/ChatBot/docs/README.md](src/services/ChatBot/docs/README.md) |

Seluruh endpoint selain `/`, `/api/auth/login`, `/api/auth/refresh`, dan `/api/auth/logout` memakai `authenticateToken`. Modul `ChatBot` masih berupa file kosong (rencana).

### Health Check

| Method | Endpoint | Auth | Status | Keterangan |
| :---: | :--- | :--- | :---: | :--- |
| `GET` | `/` | Publik | `Aktif` | Cek server hidup (didefinisikan di `src/index.js`). |
| `GET` | `/api/health` | Publik | `Rencana` | Cek status server, koneksi database, dan AI Service. |

- **`GET /` — Response `200 OK`:** `{ "status": "ok", "message": "Agentris API is running" }` *(lihat [Langkah 6](#langkah-6--cek-server-aktif))*.
- **`GET /` — Response `200 OK`:** `{ "status": "ok", "message": "Agentris API is running" }` *(lihat [Langkah 7](#langkah-7--verifikasi-server-berjalan))*.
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

> **Migrasi terbaru:** `prisma/migrations/20261207000000_add_pengeluaran_kategori` menambah kolom `pengeluaran.kategori`. Jalankan `npm run prisma:deploy` lalu `npm run prisma:generate` setelah menarik perubahan.

Skema tabel database lengkap ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../docs/DATABASE_SCHEMA.md).
