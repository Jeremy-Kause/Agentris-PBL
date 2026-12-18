# Agentris Server (`apps/server`)

REST API Agentris. Node.js (ESM), Express 5, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Joi, dan JWT di cookie `HttpOnly`.

## Prasyarat

| Komponen | Versi |
| :--- | :--- |
| Node.js | `>= 20.19` (syarat Prisma 7) |
| npm | `>= 10` |
| PostgreSQL | `>= 15`, lokal atau cloud |
| AI Service (opsional) | Untuk chat dan sentimen. Lihat [README AI Service](../ai-service/README.md) |

## Menjalankan

Semua perintah dari folder `apps/server`.

### Langkah 1 — Install

```bash
npm install
```

### Langkah 2 — Siapkan `.env`

Buat database kosong, lalu salin template.

```bash
psql -U postgres -c "CREATE DATABASE agentris;"
```

```powershell
Copy-Item .env.example .env
```

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `DATABASE_URL` | Ya | Koneksi PostgreSQL. Lokal: `postgresql://USER:PASSWORD@localhost:5432/agentris`. Cloud: tambahkan `?sslmode=require` |
| `ACCESS_TOKEN_KEY`, `REFRESH_TOKEN_KEY` | Ya | Secret JWT, string acak panjang |
| `ACCESS_TOKEN_AGE`, `REFRESH_TOKEN_AGE` | Tidak | Masa berlaku token, default `1h` dan `7d` |
| `CLIENT_URL` | Saat deploy | Origin Client untuk CORS, tanpa `/` di akhir. Default `http://localhost:5173` |
| `NODE_ENV` | Saat deploy | `production` membuat cookie `secure` dan `sameSite=none` |
| `PORT`, `HOST` | Tidak | Default `3000` dan `localhost` (`HOST` hanya untuk log) |
| `TRUST_PROXY_HOPS` | Saat deploy | Jumlah proxy di depan server. Default `0` |
| `AI_SERVICE_URL` | Untuk AI | Alamat AI Service. Default `http://127.0.0.1:8000` hanya untuk chat. Tanpa nilai ini, sentimen ulasan dilewati |
| `AI_SERVICE_TIMEOUT_MS` | Tidak | Batas tunggu `POST /api/chat`, default `30000` |
| `AI_INTERNAL_API_KEY` | Untuk AI | Secret `X-API-Key`, sama dengan di AI Service |
| `SEED_OWNER_NAMA`, `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD` | Untuk seed | Akun pemilik. Password minimal 8 karakter |

Saat deploy, isi `CLIENT_URL`, `AI_SERVICE_URL`, dan `NODE_ENV=production`. Nilai bawaannya mengarah ke localhost.

Membuat secret acak:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### Langkah 3 — Migrasi database

```bash
npm run prisma:deploy
npm run prisma:generate
```

### Langkah 4 — Buat akun pemilik

```bash
npm run prisma:seed
```

Membuat satu akun `owner` dari `SEED_OWNER_*`. Jika emailnya sudah ada, akun tidak diubah. Tidak ada data contoh lain.

### Langkah 5 — Jalankan server

```bash
npm run dev
```

Produksi: `npm start`.

### Langkah 6 — Cek server aktif

`GET http://localhost:3000/` menjawab:

```json
{ "status": "ok", "message": "Agentris API is running" }
```

## Script

| Script | Fungsi |
| :--- | :--- |
| `npm start` | Jalankan server |
| `npm run dev` | Jalankan dengan auto-reload (`nodemon`) |
| `npm test` | Tes otomatis di `test/` |
| `npm run prisma:generate` | Bangun ulang Prisma Client |
| `npm run prisma:migrate` | Buat migrasi baru (development) |
| `npm run prisma:deploy` | Terapkan migrasi yang ada |
| `npm run prisma:seed` | Buat akun pemilik |
| `npm run prisma:studio` | Lihat isi tabel di browser |

Setelah `git pull`: `npm install` (bila `package.json` berubah), lalu `npm run prisma:deploy` dan `npm run prisma:generate`.
Setelah mengubah `schema.prisma`: `npm run prisma:migrate -- --name nama_perubahan`, lalu `npm run prisma:generate`.

## Dokumentasi API

Endpoint, request, dan response ada di README tiap modul. Gambaran umum dan alur ada di [API Contract](../../docs/API_CONTRACT.md). Skema tabel ada di [Skema Database](../../docs/DATABASE_SCHEMA.md).

| Modul | Endpoint | Dokumentasi |
| :--- | :--- | :--- |
| Authentication | `/api/auth/login`, `/refresh`, `/logout` | [README](src/services/Authentication/docs/README.md) |
| Users | `/api/users`, `/api/auth/me` | [README](src/services/Users/docs/README.md) |
| Menus | `/api/menus` | [README](src/services/Menus/docs/README.md) |
| Catatan | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | [README](src/services/Catatan/docs/README.md) |
| Dashboard | `/api/dashboard` | [README](src/services/Dashboard/docs/README.md) |
| Ulasan | `/api/ulasan` | [README](src/services/Ulasan/docs/README.md) |
| ChatBot | `/api/chat*` | [README](src/services/ChatBot/docs/README.md) |

Semua endpoint di atas butuh login, kecuali `/api/auth/login`, `/refresh`, dan `/logout`. Koleksi Postman ada di [`postman/`](../../postman).

## Struktur

```text
apps/server/
├── prisma/
│   ├── migrations/          # Riwayat migrasi SQL
│   ├── schema.prisma        # Model dan relasi
│   └── seed.js              # Seed akun pemilik
├── src/
│   ├── exceptions/          # Error class (400, 401, 403, 404, 409, 429, 503, 504)
│   ├── middlewares/         # auth, internalAuth (X-API-Key), rateLimit, validate, error
│   ├── routes/index.js      # Gabungan router semua modul (/api)
│   ├── security/            # JWT (tokenManager) dan opsi cookie
│   ├── services/            # Satu folder per modul (lihat di bawah)
│   ├── utils/               # Prisma, response, tanggal, ID, kanal, dll.
│   └── index.js             # Entry point Express
├── test/                    # Tes otomatis
└── prisma.config.js         # Konfigurasi Prisma CLI
```

Tiap modul di `src/services/<Modul>/` memakai empat lapisan:

| Folder | Tugas |
| :--- | :--- |
| `routes/` | Path HTTP, middleware auth dan validasi |
| `validation/` | Skema Joi |
| `controller/` | Alur bisnis dan response |
| `repositories/` | Satu-satunya tempat query Prisma |

`docs/README.md` di tiap modul berisi spesifikasi endpoint. Modul baru wajib mengikuti pola ini dan didaftarkan di `src/routes/index.js`. Aturan lengkap ada di [START.md](../../docs/START.md).

## Troubleshooting

| Masalah | Solusi |
| :--- | :--- |
| Error versi Node saat `npm run prisma:*` | Pakai Node.js `>= 20.19` |
| `P1001` atau `ECONNREFUSED` | Nyalakan PostgreSQL dan periksa host dan port di `DATABASE_URL` |
| `The server does not support SSL connections` | Hapus `?sslmode=require` untuk PostgreSQL lokal |
| `password authentication failed` atau `database does not exist` | Periksa kredensial dan buat database lebih dulu |
| Tabel atau kolom tidak ada, atau `PrismaClient` tidak ditemukan | Jalankan `npm run prisma:deploy` lalu `npm run prisma:generate` |
| `secretOrPrivateKey must have a value` saat login | Isi `ACCESS_TOKEN_KEY` dan `REFRESH_TOKEN_KEY`, lalu restart |
| CORS error atau cookie tidak tersimpan | Samakan `CLIENT_URL` dengan URL Client. Pakai `NODE_ENV=development` di HTTP lokal |
