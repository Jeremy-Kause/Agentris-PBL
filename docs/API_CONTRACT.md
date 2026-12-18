# Dokumentasi API Agentris — Pengantar & Peta Endpoint

## 1. Pengantar

Dokumen ini adalah pintu masuk dokumentasi komunikasi data antara **Frontend (`apps/client`)**, **Backend (`apps/server`)**, dan **AI Service (`apps/ai-service`)** pada proyek **Agentris**. Isinya hanya hal yang berlaku lintas modul: arsitektur, alur utama, konvensi request/response, status code, dan peta seluruh endpoint.

**Spesifikasi lengkap setiap endpoint** (parameter, aturan validasi, contoh request/response, dan error) ada di **README modul** masing-masing.

Seluruh endpoint Backend (`apps/server`) **hanya** menggunakan 3 bentuk JSON berikut (sesuai `src/utils/response.js` dan `src/middlewares/error.js`):

**1. Sukses dengan Data (`200` / `201`):**
```json
{
  "status": "success",
  "message": "Daftar catatan berhasil diambil",
  "data": {
    "balance": {},
    "transactions": []
  }
}
```

**2. Sukses tanpa Data (`200`, mis. logout):**
```json
{
  "status": "success",
  "message": "Logout berhasil"
}
```

**3. Gagal / Error (`4xx` → `"fail"`, `5xx` → `"error"`):**
```json
{
  "status": "fail",
  "message": "Pesan kesalahan yang jelas"
}
```
*(Tidak ada field tambahan di top-level seperti `meta`, `errors`, atau `code`. Untuk error validasi Joi `400`, rincian kesalahan digabung ke dalam string `message`. Khusus error AI pada `POST /api/chat` (`503`/`504`), kode error dikirim di `data.code`: `AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, atau `AI_UNAVAILABLE`.)*

### Kode Status HTTP

| HTTP Status | `status` | Keterangan |
| :---: | :--- | :--- |
| `200` | `success` | Request berhasil (`GET`, update, delete, logout). |
| `201` | `success` | Resource baru berhasil dibuat (`POST` transaksi/menu/ulasan/akun staf). |
| `400` | `fail` | Validasi input gagal / format salah / rentang tanggal terbalik. |
| `401` | `fail` | Tidak terautentikasi (token tidak ada, salah, atau kedaluwarsa). |
| `403` | `fail` | Tidak memiliki izin akses (*role* tidak sesuai). |
| `404` | `fail` | Resource atau ID tidak ditemukan. |
| `409` | `fail` | Konflik data (email/nama menu sudah terdaftar, atau konfirmasi chat sudah diproses). |
| `429` | `fail` | Terlalu banyak percobaan login yang gagal dari IP yang sama. |
| `500` | `error` | Kesalahan tak terduga di server. |
| `503` | `error` | Layanan AI sedang tidak tersedia / model belum siap / kuota AI habis. |
| `504` | `error` | AI Service tidak menjawab dalam batas waktu (khusus `POST /api/chat`, `data.code: "AI_TIMEOUT"`). |

---

## 3. Ringkasan Seluruh Endpoint

| Service | Method | Endpoint | Auth | Status | Modul Backend / Keterangan |
| :--- | :---: | :--- | :--- | :---: | :--- |
| Backend | `GET` | `/` | Publik | Aktif | `src/index.js` — Cek server hidup |
| Backend | `GET` | `/api/health` | Publik | Rencana | Cek status server, DB, & AI Service |
| Backend | `POST` | `/api/auth/login` | Publik | Aktif | `services/Authentication` — Login JWT |
| Backend | `POST` | `/api/auth/refresh` | Cookie `refreshToken` | Aktif | `services/Authentication` — Perbarui cookie `accessToken` |
| Backend | `POST` | `/api/auth/logout` | Cookie `accessToken` | Aktif | `services/Authentication` — Hapus cookie & cabut refresh token |
| Backend | `GET` | `/api/auth/me` | Cookie `accessToken` | Aktif | `services/Users` — Profil user aktif |
| Backend | `GET` | `/api/users` | Cookie `accessToken` + role `owner` | Aktif | `services/Users` — Daftar akun |
| Backend | `POST` | `/api/users` | Cookie `accessToken` + role `owner` | Aktif | `services/Users` — Tambah akun staf |
| Backend | `GET` | `/api/menus` | Cookie `accessToken` | Aktif | `services/Menus` — Daftar menu dikelompokkan per kategori (`?search=&kategori=&aktif=`) |
| Backend | `GET` | `/api/menus/name/:name` | Cookie `accessToken` | Aktif | `services/Menus` — Cari menu berdasarkan nama |
| Backend | `GET` | `/api/menus/:id` | Cookie `accessToken` | Aktif | `services/Menus` — Detail menu berdasarkan ID |
| Backend | `POST` | `/api/menus` | Cookie (`owner`) | Aktif | `services/Menus` — Tambah menu baru |
| Backend | `PUT` | `/api/menus/:id` | Cookie (`owner`) | Aktif | `services/Menus` — Perbarui menu |
| Backend | `DELETE` | `/api/menus/:id` | Cookie (`owner`) | Aktif | `services/Menus` — Hapus menu; menu yang sudah pernah terjual dinonaktifkan (`data.deleted: false`) |
| Backend | `GET` | `/api/catatan` | Cookie `accessToken` | Aktif | `services/Catatan` — Gabungan pemasukan & pengeluaran per item + `balance` (dipakai Dashboard & Riwayat; `?startDate=&endDate=&sumberData=&kanal=`) |
| Backend | `GET` | `/api/penjualan` | Cookie `accessToken` | Aktif | `services/Catatan` — Daftar nota penjualan (`?kanal=&page=&limit=` + filter tanggal/sumber) |
| Backend | `POST` | `/api/penjualan` | Cookie `accessToken` | Aktif | `services/Catatan` — Simpan nota pemasukan |
| Backend | `GET` | `/api/penjualan/:id` | Cookie `accessToken` | Aktif | `services/Catatan` — Detail 1 nota |
| Backend | `PUT` | `/api/penjualan/:id` | Cookie `accessToken` | Aktif | `services/Catatan` — Ubah tanggal, pembeli, & item nota |
| Backend | `DELETE` | `/api/penjualan/:id` | Cookie `accessToken` | Aktif | `services/Catatan` — Hapus nota beserta detailnya |
| Backend | `GET` | `/api/pengeluaran` | Cookie `accessToken` | Aktif | `services/Catatan` — Daftar pengeluaran (`?kanal=&page=&limit=` + filter tanggal/sumber) |
| Backend | `POST` | `/api/pengeluaran` | Cookie `accessToken` | Aktif | `services/Catatan` — Simpan pengeluaran (multi-item + `kategori`) |
| Backend | `PUT` | `/api/pengeluaran/:id` | Cookie `accessToken` | Aktif | `services/Catatan` — Ubah 1 item pengeluaran |
| Backend | `DELETE` | `/api/pengeluaran/:id` | Cookie `accessToken` | Aktif | `services/Catatan` — Hapus 1 item pengeluaran |
| Backend | `GET` | `/api/dashboard` | Cookie `accessToken` | Rencana | `services/Dashboard` — Agregasi di server. Saat ini Dashboard dihitung di Frontend dari `/api/catatan` & `/api/ulasan` |
| Backend | `GET` | `/api/riwayat` | Cookie `accessToken` | Rencana | `services/Dashboard` — Riwayat + pagination. Saat ini Riwayat memakai `/api/catatan` |
| Backend | `GET` | `/api/ulasan` | Cookie `accessToken` | Aktif | `services/Ulasan` — Daftar ulasan & ringkasan sentimen |
| Backend | `POST` | `/api/ulasan` | Cookie `accessToken` | Aktif | `services/Ulasan` — Simpan ulasan + analisis sentimen AI (jika tersedia) |
| Backend | `DELETE` | `/api/ulasan/:id` | Cookie (`owner`) | Aktif | `services/Ulasan` — Hapus ulasan |
| Backend | `GET` | `/api/chat/history` | Cookie `accessToken` | Aktif | `services/ChatBot` — Riwayat percakapan & status konfirmasi (`?page=&limit=`) |
| Backend | `POST` | `/api/chat` | Cookie `accessToken` | Aktif | `services/ChatBot` — Kirim pesan AI (task konfirmasi atau jawaban pertanyaan) |
| Backend | `POST` | `/api/chat/confirm` | Cookie `accessToken` | Aktif | `services/ChatBot` — Setujui / batalkan konfirmasi eksekusi tool |
| AI Service | `GET` | `/health` | Internal | Aktif | Cek proses FastAPI |
| AI Service | `POST` | `/classify` | Internal | Aktif | Klasifikasi 4 intent (`pemasukan`, `pengeluaran`, `rekap`, `di_luar_konteks`) |
| AI Service | `POST` | `/extract` | Internal | Rencana | Ekstraksi item transaksi / parameter query rekap |
| AI Service | `POST` | `/sentiment` | Internal | Aktif | Klasifikasi sentimen ulasan (`positif`, `negatif`) |
| AI Service | `GET` | `/v1/forecast` | Header `X-API-Key` | Aktif | Prediksi porsi harian per menu (`?tanggal=YYYY-MM-DD`, bawaan besok WIB) |

> Seluruh endpoint data memakai middleware `authenticateToken`. Baris bertanda Cookie (`owner`) juga memakai `authorizeRole('owner')`; role lain mendapat `403`.
> **Aturan sumber kebenaran:** README modul di `apps/server/src/services/<NamaModul>/docs/README.md` adalah **patokan resmi** setiap service. Implementasi kode wajib mengikuti README. Menambah atau mengubah endpoint dimulai dari README modul, lalu kode dan peta endpoint di dokumen ini menyusul. Bila ada perbedaan antara README modul dan kode atau dokumen ini, **README modul yang berlaku**.
>
> *Pembaruan 10 Des 2026: spesifikasi detail dipindah dari dokumen ini ke README modul.*

### 1.1 Peta Dokumentasi Modul

| Modul | Service | Prefix Endpoint | Status | Dokumentasi Lengkap |
| :--- | :--- | :--- | :---: | :--- |
| Pengguna (`Users`) | Backend | `/api/users`, `/api/auth/me` | `Aktif` | [services/Users/docs/README.md](../apps/server/src/services/Users/docs/README.md) |
| Autentikasi Sesi (`Authentication`) | Backend | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | `Aktif` | [services/Authentication/docs/README.md](../apps/server/src/services/Authentication/docs/README.md) |
| Katalog Menu (`Menus`) | Backend | `/api/menus` | `Aktif` | [services/Menus/docs/README.md](../apps/server/src/services/Menus/docs/README.md) |
| Catatan Transaksi (`Catatan`) | Backend | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | `Aktif` | [services/Catatan/docs/README.md](../apps/server/src/services/Catatan/docs/README.md) |
| Dashboard & Riwayat (`Dashboard`) | Backend | `/api/dashboard`, `/api/riwayat` | `Aktif` / `Rencana` | [services/Dashboard/docs/README.md](../apps/server/src/services/Dashboard/docs/README.md) |
| Ulasan & Sentimen (`Ulasan`) | Backend | `/api/ulasan` | `Aktif` | [services/Ulasan/docs/README.md](../apps/server/src/services/Ulasan/docs/README.md) |
| AI ChatBot (`ChatBot`) | Backend | `/api/chat`, `/api/chat/tools` | `Rencana` | [services/ChatBot/docs/README.md](../apps/server/src/services/ChatBot/docs/README.md) |
| Health Check & Setup Server | Backend | `/`, `/api/health` | `Aktif` / `Rencana` | [apps/server/README.md](../apps/server/README.md#health-check) |
| AI Service Internal | AI Service | `/health`, `/classify`, `/v1/forecast` | `Aktif` | [apps/ai-service/README.md](../apps/ai-service/README.md#dokumentasi-api) |
| AI Service Internal | AI Service | `/chat`, `/sentiment` | `Rencana` | `/chat`: [ChatBot README §7](../apps/server/src/services/ChatBot/docs/README.md#7-kontrak-internal-backend--ai-service-post-chat) · `/sentiment`: [Ulasan README §6](../apps/server/src/services/Ulasan/docs/README.md#6-kontrak-internal-backend--ai-service-post-sentiment) |

Skema tabel database ada di [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), dan struktur folder serta setup lokal ada di [START.md](START.md).

### 1.2 Arti Label Status & Level Akses

- **`Aktif`**: Endpoint sudah diimplementasikan dan tersedia di service terkait.
- **`Rencana`**: Kontrak sudah ditetapkan untuk integrasi Frontend/Backend, namun implementasi endpoint belum aktif sepenuhnya.
- **Level Akses:**
  - **Publik**: Dapat diakses tanpa autentikasi.
  - **Cookie `accessToken`**: Memerlukan sesi login aktif (`authenticateToken`).
  - **Cookie `refreshToken`**: Khusus pembaruan sesi dan logout pada `/api/auth/*`.
  - **Cookie `accessToken` + role `owner`**: Memerlukan login dengan role `owner` (`authorizeRole('owner')`); role lain ditolak dengan `403`.
  - **Header `X-API-Key` (Internal AI)** dipakai Backend saat memanggil AI Service dan oleh AI Service saat memanggil endpoint tool Backend (`/api/chat/tools*`). Kedua layanan memakai `AI_INTERNAL_API_KEY`.
  - **Internal**: Hanya diakses dari Backend (`apps/server`) ke AI Service (`apps/ai-service`).

### 1.3 Aturan Integrasi, Struktur & Keamanan

1. **Single Gateway via Backend:** Frontend **tidak** memanggil AI Service secara langsung. Seluruh permintaan database maupun AI melewati Backend (`http://localhost:3000/api`).
2. **Penempatan Kode:**
   - Di Frontend (`apps/client`), seluruh fungsi HTTP Axios wajib ditempatkan di `apps/client/src/apis/` (jangan membuat `src/services/`).
   - Di Backend (`apps/server`), setiap endpoint wajib diimplementasikan di `apps/server/src/services/<NamaDomain>/` (4 lapisan: `routes`, `validation`, `controller`, `repositories`, ditambah `docs/README.md` sebagai spesifikasi) dan didaftarkan di `src/routes/index.js`. Lihat aturan lengkap di [START.md](START.md).
3. **Otoritas Data Sensitif di Backend:** Field sensitif seperti `sumberData` (`"aplikasi"` vs `"chat"`), harga menu resmi (`price`), dan kalkulasi `subtotal`/`total` **selalu ditentukan di Backend**.
4. **Konfirmasi Aksi AI (*Write Tools*):** Seluruh aksi tulis via AI ChatBot (tambah/ubah/hapus menu maupun pemasukan/pengeluaran) **wajib melalui konfirmasi pengguna** (`POST /api/chat` → `POST /api/chat/confirm`) sebelum dijalankan di Backend. Endpoint eksekusi tool internal (`/api/chat/tools/execute`) dikunci khusus untuk *Read Tools*.
5. **Pengelolaan Token JWT:** Pengelolaan & verifikasi JWT (`accessToken`, `refreshToken`) sepenuhnya ditangani di Backend (`src/security/tokenManager.js`, `src/middlewares/auth.js`, `src/services/Authentication/`). Frontend **tidak** menyimpan atau membaca token.
6. **Kanal Penjualan Resmi:** Field `namaPembeli` (pemasukan) dan `kategori` (pengeluaran) hanya menerima `"Umum"`, `"GoFood"`, atau `"ShopeeFood"` (default `"Umum"`). Nilai lain ditolak dengan `400`.

---

## 2. Arsitektur & Alur Sistem

### 2.1 Topologi Service & Base URL

```text
Frontend (Vite :5173)  ──▶  Backend API (Express :3000/api)  ──▶  PostgreSQL (Prisma)
                                         │
                                         ▼
                             AI Service (FastAPI :8000)
```

| Service | Folder | Base URL (Development) | Akses |
| :--- | :--- | :--- | :--- |
| **Frontend** | `apps/client` | `http://localhost:5173` | Browser / User |
| **Backend API** | `apps/server` | `http://localhost:3000/api` | Publik (diakses Frontend via CORS) |
| **AI Service** | `apps/ai-service` | `http://localhost:8000` | Internal (hanya diakses Backend) |

### 2.2 Konfigurasi Environment

Daftar variabel `.env` resmi untuk Frontend, Backend, dan AI Service ada di [START.md §4](START.md#4-prasyarat--standar-environment-variable-env). Contoh `.env` Backend ada di [apps/server/README.md](../apps/server/README.md#langkah-2--siapkan-file-env).

### 2.3 Alur Autentikasi & Sesi (`HttpOnly` Cookie)

1. Pengguna masuk melalui `POST /api/auth/login`. Tidak ada pendaftaran untuk umum: akun pemilik dibuat lewat seed, dan akun staf dibuat pemilik lewat `POST /api/users`.
2. Jika kredensial valid, Backend mengirim cookie `HttpOnly` berisi `accessToken` (path `/`) dan `refreshToken` (path `/api/auth`), sementara body JSON hanya mengembalikan profil `user`.
3. Setiap permintaan ke endpoint terproteksi dari Frontend mengirim cookie secara otomatis (`withCredentials: true`). Middleware `authenticateToken` memverifikasi token dan menempelkan data pengguna ke `req.user`.
4. Jika `accessToken` kedaluwarsa (`401`), Frontend memanggil `POST /api/auth/refresh` agar Backend menerbitkan `accessToken` baru berdasarkan cookie `refreshToken` yang masih aktif.
5. Saat `POST /api/auth/logout` dipanggil, Backend menghapus kedua cookie dan mencabut sesi di tabel `refresh_tokens`.

Detail mekanisme cookie, opsi environment, dan fallback body ada di [Authentication README §2](../apps/server/src/services/Authentication/docs/README.md#2-autentikasi--otorisasi).

### 2.4 Alur AI ChatBot (Ringkas — LLM Tool Calling)

AI Service menyinkronkan daftar 12 tools (3 `read` + 9 `write`) dari `GET /api/chat/tools` (`X-API-Key`). Saat pengguna mengirim pesan lewat `POST /api/chat`, Backend meneruskan teks beserta `referenceDate` dan konteks `userRole` (dari JWT) ke AI Service (`POST /chat`):

- **Alur READ (menu, catatan/riwayat, kondisi sentimen):** AI Service memanggil `POST /api/chat/tools/execute` (`X-API-Key`), menerima data ringkas dari Backend, lalu LLM menyusun jawaban akhir di `data.reply` (`confirmation: null`).
- **Alur WRITE (tambah/ubah/hapus menu atau catatan):** AI Service mengembalikan draft `tool_call`. Backend memverifikasi role, validasi Joi, dan harga resmi di database, menyimpan draft di tabel `chat_logs` (`ACT-XXXXXXXX`, berlaku 15 menit), lalu mengirim objek `confirmation` ke Frontend. Aksi baru dieksekusi di Backend setelah pengguna menyetujui lewat `POST /api/chat/confirm`. Draft pemasukan dan pengeluaran bisa diedit dulu di Frontend; isi hasil edit dikirim di `payload` dan dihitung ulang oleh Backend. Menu yang tidak dikenali AI ada di `payload.unknownItems` dan harus dipilih atau dihapus sebelum disimpan.

Diagram alur lengkap ada di [ChatBot README §2](../apps/server/src/services/ChatBot/docs/README.md#alur-kerja-chatbot-read-vs-write).

---

## 3. Konvensi Umum Request & Response

Konvensi di bagian ini berlaku untuk **seluruh** endpoint Backend dan tidak diulang di README modul.

### 3.1 Header Standar & Autentikasi

```http
Content-Type: application/json
Accept: application/json
```

> **Autentikasi:** Memakai **cookie `HttpOnly`** (`accessToken` & `refreshToken`) yang diatur dan diverifikasi penuh oleh Backend. Frontend wajib memakai `withCredentials: true` dan tidak menyimpan token di JavaScript (`localStorage`/`sessionStorage`). *(Untuk pengujian di Postman/cURL, `authenticateToken` juga tetap menerima header `Authorization: Bearer <accessToken>`.)*

### 3.2 Konvensi Format Data

| Jenis Data | Format Standar | Contoh |
| :--- | :--- | :--- |
| **Tanggal** | `YYYY-MM-DD` (WIB / `Asia/Jakarta`) | `"2026-12-03"` |
| **Jam** | `HH:mm` (24 jam, WIB) | `"12:20"` |
| **Timestamp** | ISO 8601 UTC | `"2026-12-03T05:20:00.000Z"` |
| **Nominal Rupiah** | `integer` tanpa desimal | `15000` |
| **Penamaan Field** | `camelCase` di seluruh JSON Backend API | `namaPembeli`, `totalTransaksi` |

*(Mapping antara `camelCase` di Backend API dan `snake_case` di database PostgreSQL / AI Service dilakukan sepenuhnya di Backend.)*

### 3.3 Template Umum Request Body & Validasi

Request body cukup berisi **payload inti** yang dibutuhkan endpoint (tidak dibungkus `status`/`message`), contoh:

```json
{
  "text": "Terjual 3 soto ayam & 2 teh es"
}
```

Body (`validate`) dan query (`validateQuery`) divalidasi oleh [`src/middlewares/validate.js`](../apps/server/src/middlewares/validate.js) dengan opsi Joi `{ abortEarly: false, allowUnknown: false, stripUnknown: true }`, sehingga field atau parameter di luar skema ditolak dengan `400`.

### 3.4 Template Umum Response Backend

Seluruh endpoint Backend (`apps/server`) **hanya** menggunakan 3 bentuk JSON berikut (sesuai `src/utils/response.js` dan `src/middlewares/error.js`):

**1. Sukses dengan Data (`200` / `201`):**
```json
{
  "status": "success",
  "message": "Daftar catatan berhasil diambil",
  "data": {
    "balance": {},
    "transactions": []
  }
}
```

**2. Sukses tanpa Data (`200`, mis. logout atau delete):**
```json
{
  "status": "success",
  "message": "Logout berhasil"
}
```

**3. Gagal / Error (`4xx` → `"fail"`, `5xx` → `"error"`):**
```json
{
  "status": "fail",
  "message": "Pesan kesalahan yang jelas"
}
```

> **Catatan Konsistensi:** Tidak ada field tambahan di top-level seperti `meta`, `errors`, atau `code`. Untuk error validasi Joi (`400`), middleware `ErrorHandler` mengirim pesan detail pertama (`err.details[0].message`) ke dalam string `message`. Khusus error AI pada `POST /api/chat` (`503`/`504`), kode error ada di `data.code` (`AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `AI_UNAVAILABLE`).

---

## 4. Daftar Status Code HTTP

**Response `200 OK`:**
```json
{
  "status": "success",
  "message": "Riwayat chat berhasil diambil",
  "data": {
    "chats": [
      {
        "id": "41",
        "pesanUser": "Terjual 3 soto ayam & 2 teh es",
        "balasanAi": "Mohon konfirmasi catatan pemasukan berikut.",
        "intent": "pemasukan",
        "responseType": "confirmation",
        "status": "sukses",
        "kodeError": null,
        "confirmation": {
          "actionId": "ACT-7K3P9X2A",
          "tool": "create_penjualan",
          "title": "Tambah catatan pemasukan?",
          "description": "3x Soto ayam (Rp 30.000), 2x Teh es (Rp 6.000) | Tanggal: 2026-12-03 | Kanal: Umum",
          "summary": "Catatan pemasukan (Rp 36.000)",
          "status": "approved",
          "expiresAt": "2026-12-03T05:25:01.000Z"
        },
        "createdAt": "2026-12-03T05:10:01.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

---

## 6. Spesifikasi AI Service Internal (`http://localhost:8000`)

Kontrak internal antara **Backend (`apps/server`)** dan **AI Service (`apps/ai-service`)**. Endpoint `/health` dan `/classify` mengikuti implementasi aktual di `apps/ai-service/app/main.py`.

Hanya `GET /health` yang publik. Endpoint lainnya membutuhkan header `X-API-Key`. Key yang hilang atau salah menghasilkan HTTP 401 (`UNAUTHORIZED`).

### 6.1 `GET /health` *(Aktif)*
```json
{
  "status": "ok"
}
```

### 6.2 `POST /classify` *(Aktif)*
**Request:**
```json
{
  "text": "laku soto ayam 3 porsi 30rb"
}
```
**Response `200 OK`:**
```json
{
  "intent": "pemasukan",
  "confidence": 0.924,
  "perlu_konfirmasi": false
}
```
**Error aktual FastAPI:** `422` (`VALIDATION_ERROR`), `503` (`MODEL_NOT_READY`), `500` (`INTERNAL_ERROR`) — Backend menormalisasinya menjadi `{ "status": "fail" | "error", "message": "..." }` sebelum dikirim ke Frontend.

### 6.3 `POST /extract` *(Rencana)*
**Request (contoh `pemasukan`):**
```json
{
  "text": "Terjual 3 soto ayam & 2 es teh",
  "intent": "pemasukan",
  "reference_date": "2026-12-03",
  "menus": [
    { "id": "M001", "name": "Soto Ayam", "price": 10000 },
    { "id": "M012", "name": "Teh Es", "price": 3000 }
  ]
}
```

**Response `200 OK` (`intent: "pemasukan"`):**
```json
{
  "intent": "pemasukan",
  "tanggal": "2026-12-03",
  "items": [
    { "menu_id": "M001", "menu_name": "Soto Ayam", "quantity": 3 },
    { "menu_id": "M012", "menu_name": "Teh Es", "quantity": 2 }
  ],
  "needs_clarification": false,
  "clarification_reason": null
}
```

**Response `200 OK` (`intent: "pengeluaran"`):**
```json
{
  "intent": "pengeluaran",
  "tanggal": "2026-12-03",
  "items": [
    { "item": "Ayam 2 kg", "harga": 74000 },
    { "item": "Minyak goreng", "harga": 19000 }
  ],
  "needs_clarification": false,
  "clarification_reason": null
}
```

**Response `200 OK` (`intent: "rekap"`):**
```json
{
  "intent": "rekap",
  "period": "minggu",
  "start_date": "2026-11-27",
  "end_date": "2026-12-03",
  "metric": "top_menu",
  "needs_clarification": false,
  "clarification_reason": null
}
```
*(Nilai `metric` yang didukung: `"ringkasan"`, `"pemasukan"`, `"pengeluaran"`, `"untung_kotor"`, `"top_menu"`, `"sentimen"`.)*

---

### 6.4 Analisis Sentimen Ulasan *(Untuk Halaman `Ulasan` & Kartu Sentimen `Dashboard`)*

#### `POST /sentiment`

Kirim 1–50 ulasan per request. AI Service menerapkan ambang dari artefak model pada probabilitas kelas positif. `confidence` berisi probabilitas kelas yang dipilih. Model saat ini memprediksi `positif` dan `negatif`, dengan `netral: 0` pada ringkasan. Format error mengikuti skema AI Service pada bagian ini.

**Request Body:**
```json
{
  "reviews": [
    { "id": "REV-001", "text": "Kuah sotonya segar banget, harga ramah di kantong." }
  ]
}
```
**Response `200 OK`:**
```json
{
  "results": [
    { "id": "REV-001", "sentiment": "positif", "confidence": 0.94 }
  ],
  "summary": { "positif": 1, "netral": 0, "negatif": 0 }
}
```

---

### 6.5 Forecast Penjualan Harian per Menu *(Untuk Kartu Saran Belanja Besok — `#42`)*

#### `GET /v1/forecast` *(Aktif)*

Menyediakan saran jumlah porsi harian (`prediksi_porsi` berupa integer `>= 0`) untuk seluruh 23 menu warung agar Backend Express dapat mem-proxy dan menampilkannya di kartu saran persiapan belanja besok tanpa frontend mengakses AI Service secara langsung.

- **Header wajib:** `X-API-Key: <AI_INTERNAL_API_KEY>` (wajib sama dengan `AI_INTERNAL_API_KEY` di environment Backend & AI Service).
- **Query parameter opsional:** `tanggal` dalam format `YYYY-MM-DD`. Jika tidak disertakan, AI Service otomatis memilih tanggal **besok menurut WIB (`Asia/Jakarta`)**.
- **Caching:** AI Service men-cache hasil prediksi per tanggal di memori sehingga panggilan berulang di hari yang sama dijawab cepat dan konsisten.

**Contoh Request:**
```http
GET /v1/forecast?tanggal=2026-11-01
X-API-Key: <AI_INTERNAL_API_KEY>
```

**Response `200 OK`:**
```json
{
  "tanggal": "2026-11-01",
  "hari": "Minggu",
  "model": "random_forest_mae",
  "sumber_data": "sintetis",
  "last_observed_date": "2026-10-31",
  "catatan_data": "Prediksi berbasis data penjualan sintetis hingga 2026-10-31; gunakan sebagai acuan awal sebelum transaksi nyata terkumpul minimal 4-8 minggu.",
  "total_porsi": 22,
  "predictions": [
    { "menu_id": "M001", "nama_menu": "Soto ayam", "kategori": "Soto", "prediksi_porsi": 4 },
    { "menu_id": "M012", "nama_menu": "Teh es", "kategori": "Minuman", "prediksi_porsi": 4 },
    { "menu_id": "M014", "nama_menu": "Jeruk es", "kategori": "Minuman", "prediksi_porsi": 3 }
  ]
}
```

**Error aktual FastAPI (`ErrorResponse`):**
- `401` (`UNAUTHORIZED`): Header `X-API-Key` tidak dikirim atau tidak valid.
- `422` (`VALIDATION_ERROR`): Parameter `tanggal` bukan tanggal kalender valid dengan format `YYYY-MM-DD`.
- `503` (`MODEL_NOT_READY`): File `apps/ai-service/models/forecast_model.joblib` belum tersedia atau gagal dimuat — Backend FS dapat meneruskan status fallback agar kartu di Frontend menampilkan pesan informatif tanpa memutus halaman Dashboard.
- `500` (`INTERNAL_ERROR`): Kegagalan internal saat menjalankan prediksi.

**Catatan integrasi Backend FS (`#42`):** Backend cukup meneruskan request terautentikasi (cookie `accessToken`) ke `GET ${AI_SERVICE_URL}/v1/forecast` dengan header `X-API-Key: process.env.AI_INTERNAL_API_KEY` lalu membungkus payload JSON ke amplop standar `{ "status": "success", "message": "...", "data": { ... } }`.

---

## 7. Catatan Environment
| HTTP Status | `status` | Keterangan |
| :---: | :--- | :--- |
| `200` | `success` | Request berhasil (`GET`, update, delete, logout, atau konfirmasi chat ditolak). |
| `201` | `success` | Resource baru berhasil dibuat (`POST` akun staf, menu, penjualan, pengeluaran, ulasan, atau konfirmasi chat disetujui). |
| `400` | `fail` | Validasi input gagal / format salah / rentang tanggal terbalik / nilai kanal di luar daftar resmi. |
| `401` | `fail` | Tidak terautentikasi (cookie/token tidak ada, salah, atau kedaluwarsa). |
| `403` | `fail` | Tidak memiliki izin akses (*role* tidak sesuai, mis. non-`owner` memanggil endpoint khusus `owner`). |
| `404` | `fail` | Resource, ID transaksi, detail item, atau menu tidak ditemukan. |
| `409` | `fail` | Konflik data (email atau nama menu sudah terdaftar, atau konfirmasi chat sudah pernah diproses). |
| `429` | `fail` | Terlalu banyak percobaan login yang gagal dari IP yang sama (maksimal 5 per 15 menit). |
| `500` | `error` | Kesalahan tak terduga di server. |
| `503` | `error` | Layanan AI sedang tidak tersedia / model belum siap / kuota AI habis. |
| `504` | `error` | AI Service tidak menjawab dalam batas waktu (khusus `POST /api/chat`, `data.code: "AI_TIMEOUT"`). |

Penyebab spesifik tiap status code per modul ada di bagian **"3. Daftar Status Code HTTP"** pada README modul.

> **Error dari AI Service (FastAPI):** AI Service mengembalikan status `422` (`VALIDATION_ERROR`), `503` (`MODEL_NOT_READY`), atau `500` (`INTERNAL_ERROR`). Backend selalu menormalisasi error tersebut ke format `{ "status": "fail" | "error", "message": "..." }` sebelum diteruskan ke Frontend.

---

## 5. Peta Endpoint

### 5.1 Gambaran Fitur API

| No | Fitur | Service / Modul | Status | Deskripsi Singkat |
| :---: | :--- | :--- | :---: | :--- |
| 1 | [Health Check](../apps/server/README.md#health-check) | Backend (`src/index.js`) | `Aktif` / `Rencana` | Pemeriksaan status hidup server API, koneksi database, dan AI Service. |
| 2 | Pengguna & Autentikasi ([Users](../apps/server/src/services/Users/docs/README.md), [Authentication](../apps/server/src/services/Authentication/docs/README.md)) | Backend (`services/Users`, `services/Authentication`) | `Aktif` | Login, refresh token, logout, profil pengguna aktif berbasis `HttpOnly` cookie, serta pembuatan akun staf oleh pemilik. |
| 3 | [Katalog Menu](../apps/server/src/services/Menus/docs/README.md) | Backend (`services/Menus`) | `Aktif` | Pengelolaan daftar menu warung (lihat/cari/filter, detail per ID, tambah, ubah, dan hapus menu). |
| 4 | [Catatan Transaksi](../apps/server/src/services/Catatan/docs/README.md) | Backend (`services/Catatan`) | `Aktif` | Riwayat transaksi gabungan (`/api/catatan`), nota penjualan (`/api/penjualan`), dan pengeluaran (`/api/pengeluaran`). |
| 5 | [Dashboard & Riwayat](../apps/server/src/services/Dashboard/docs/README.md) | Backend (`services/Dashboard`) | `Aktif` / `Rencana` | Agregasi saldo, highlights, grafik adaptif, top 5 terlaris, transaksi terbaru, & sentimen (`/api/dashboard` aktif; `/api/riwayat` rencana). |
| 6 | [Ulasan Pelanggan & Sentimen](../apps/server/src/services/Ulasan/docs/README.md) | Backend (`services/Ulasan`) | `Aktif` | Daftar ulasan beserta ringkasan sentimen, penyimpanan ulasan baru (opsional terhubung AI), dan penghapusan ulasan. |
| 7 | [AI ChatBot](../apps/server/src/services/ChatBot/docs/README.md) | Backend (`services/ChatBot`) | `Rencana` | Asisten percakapan berbasis LLM Tool Calling: penyedia katalog & eksekutor *read tools* (menu, catatan, sentimen) serta konfirmasi *write tools* (kelola menu & catatan). |
| 8 | [AI Service Internal](../apps/ai-service/README.md#dokumentasi-api) | AI Service (`apps/ai-service`) | `Aktif` / `Rencana` | Orkestrasi LLM Tool Calling (`/chat`), klasifikasi intent (`/classify`), dan analisis sentimen ulasan (`/sentiment`). |

### 5.2 Ringkasan Seluruh Endpoint

Kolom **Spesifikasi** menaut langsung ke bagian endpoint di README modul.

| Service | Fitur | Method | Endpoint | Auth / Role | Status | Spesifikasi |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- |
| Backend | Health Check | `GET` | `/` | Publik | `Aktif` | [Server README · Health Check](../apps/server/README.md#health-check) |
| Backend | Health Check | `GET` | `/api/health` | Publik | `Rencana` | [Server README · Health Check](../apps/server/README.md#health-check) |
| Backend | Autentikasi | `POST` | `/api/auth/login` | Publik | `Aktif` | [Authentication §5.1](../apps/server/src/services/Authentication/docs/README.md#51-login) |
| Backend | Autentikasi | `POST` | `/api/auth/refresh` | Cookie `refreshToken` | `Aktif` | [Authentication §5.2](../apps/server/src/services/Authentication/docs/README.md#52-perbarui-access-token-refresh) |
| Backend | Autentikasi | `POST` | `/api/auth/logout` | Cookie `refreshToken` *(opsional)* | `Aktif` | [Authentication §5.3](../apps/server/src/services/Authentication/docs/README.md#53-logout) |
| Backend | Autentikasi | `GET` | `/api/auth/me` | Cookie `accessToken` | `Aktif` | [Users §5.3](../apps/server/src/services/Users/docs/README.md#53-profil-pengguna-aktif) |
| Backend | Akun | `GET` | `/api/users` | Cookie `accessToken` + role `owner` | `Aktif` | [Users §5.1](../apps/server/src/services/Users/docs/README.md#51-daftar-akun) |
| Backend | Akun | `POST` | `/api/users` | Cookie `accessToken` + role `owner` | `Aktif` | [Users §5.2](../apps/server/src/services/Users/docs/README.md#52-tambah-akun-staf) |
| Backend | Katalog Menu | `POST` | `/api/menus` | Cookie `accessToken` + role `owner` | `Aktif` | [Menus §5.1](../apps/server/src/services/Menus/docs/README.md#51-tambah-menu) |
| Backend | Katalog Menu | `GET` | `/api/menus` | Cookie `accessToken` | `Aktif` | [Menus §5.2](../apps/server/src/services/Menus/docs/README.md#52-daftar--filter-menu) |
| Backend | Katalog Menu | `GET` | `/api/menus/:id` | Cookie `accessToken` | `Aktif` | [Menus §5.3](../apps/server/src/services/Menus/docs/README.md#53-detail-menu) |
| Backend | Katalog Menu | `PUT` | `/api/menus/:id` | Cookie `accessToken` + role `owner` | `Aktif` | [Menus §5.4](../apps/server/src/services/Menus/docs/README.md#54-perbarui-menu) |
| Backend | Katalog Menu | `DELETE` | `/api/menus/:id` | Cookie `accessToken` + role `owner` | `Aktif` | [Menus §5.5](../apps/server/src/services/Menus/docs/README.md#55-hapus-menu) |
| Backend | Catatan | `GET` | `/api/catatan` | Cookie `accessToken` | `Aktif` | [Catatan §5.1](../apps/server/src/services/Catatan/docs/README.md#51-daftar-catatan-gabungan--saldo) |
| Backend | Catatan | `POST` | `/api/penjualan` | Cookie `accessToken` | `Aktif` | [Catatan §5.2](../apps/server/src/services/Catatan/docs/README.md#52-tambah-nota-penjualan) |
| Backend | Catatan | `GET` | `/api/penjualan` | Cookie `accessToken` | `Aktif` | [Catatan §5.3](../apps/server/src/services/Catatan/docs/README.md#53-daftar-nota-penjualan) |
| Backend | Catatan | `GET` | `/api/penjualan/:id` | Cookie `accessToken` | `Aktif` | [Catatan §5.4](../apps/server/src/services/Catatan/docs/README.md#54-detail-nota-penjualan) |
| Backend | Catatan | `PUT` | `/api/penjualan/:id` | Cookie `accessToken` | `Aktif` | [Catatan §5.5](../apps/server/src/services/Catatan/docs/README.md#55-perbarui-nota-penjualan) |
| Backend | Catatan | `DELETE` | `/api/penjualan/:id` | Cookie `accessToken` | `Aktif` | [Catatan §5.6](../apps/server/src/services/Catatan/docs/README.md#56-hapus-nota-penjualan) |
| Backend | Catatan | `POST` | `/api/pengeluaran` | Cookie `accessToken` | `Aktif` | [Catatan §5.7](../apps/server/src/services/Catatan/docs/README.md#57-tambah-pengeluaran) |
| Backend | Catatan | `GET` | `/api/pengeluaran` | Cookie `accessToken` | `Aktif` | [Catatan §5.8](../apps/server/src/services/Catatan/docs/README.md#58-daftar-pengeluaran) |
| Backend | Catatan | `PUT` | `/api/pengeluaran/:id` | Cookie `accessToken` | `Aktif` | [Catatan §5.9](../apps/server/src/services/Catatan/docs/README.md#59-perbarui-pengeluaran) |
| Backend | Catatan | `DELETE` | `/api/pengeluaran/:id` | Cookie `accessToken` | `Aktif` | [Catatan §5.10](../apps/server/src/services/Catatan/docs/README.md#510-hapus-pengeluaran) |
| Backend | Dashboard | `GET` | `/api/dashboard` | Cookie `accessToken` | `Aktif` | [Dashboard §5.1](../apps/server/src/services/Dashboard/docs/README.md#51-ringkasan-dashboard) |
| Backend | Dashboard | `GET` | `/api/riwayat` | Cookie `accessToken` | `Rencana` | [Dashboard §5.2](../apps/server/src/services/Dashboard/docs/README.md#52-riwayat-transaksi-rencana) |
| Backend | Ulasan | `POST` | `/api/ulasan` | Cookie `accessToken` | `Aktif` | [Ulasan §5.1](../apps/server/src/services/Ulasan/docs/README.md#51-tambah-ulasan) |
| Backend | Ulasan | `GET` | `/api/ulasan` | Cookie `accessToken` | `Aktif` | [Ulasan §5.2](../apps/server/src/services/Ulasan/docs/README.md#52-daftar--ringkasan-ulasan) |
| Backend | Ulasan | `DELETE` | `/api/ulasan/:id` | Cookie `accessToken` + role `owner` | `Aktif` | [Ulasan §5.3](../apps/server/src/services/Ulasan/docs/README.md#53-hapus-ulasan) |
| Backend | AI ChatBot | `POST` | `/api/chat` | Cookie `accessToken` | `Aktif` | [ChatBot §5.1](../apps/server/src/services/ChatBot/docs/README.md#51-kirim-pesan) |
| Backend | AI ChatBot | `POST` | `/api/chat/confirm` | Cookie `accessToken` *(+ `owner` untuk menu)* | `Aktif` | [ChatBot §5.2](../apps/server/src/services/ChatBot/docs/README.md#52-konfirmasi-eksekusi-aksi) |
| Backend | AI ChatBot | `GET` | `/api/chat/tools` | Header `X-API-Key` | `Rencana` | [ChatBot §5.3](../apps/server/src/services/ChatBot/docs/README.md#53-katalog--skema-tools) |
| Backend | AI ChatBot | `POST` | `/api/chat/tools/execute` | Header `X-API-Key` *(khusus `read`)* | `Rencana` | [ChatBot §5.4](../apps/server/src/services/ChatBot/docs/README.md#54-eksekusi-read-tool) |
| Backend | AI ChatBot | `GET` | `/api/chat/history` | Cookie `accessToken` | `Aktif` | [ChatBot §5.5](../apps/server/src/services/ChatBot/docs/README.md#55-riwayat-chat) |
| AI Service | AI Internal | `GET` | `/health` | Publik | `Aktif` | [AI Service README](../apps/ai-service/README.md#get-health) |
| AI Service | AI Internal | `POST` | `/classify` | Header `X-API-Key` | `Aktif` | [AI Service README](../apps/ai-service/README.md#post-classify) |
| AI Service | AI Internal | `POST` | `/extract` | Header `X-API-Key` | `Aktif` | [AI Worker](../apps/ai-service/docs/AI_WORKER.md) |
| AI Service | AI Internal | `POST` | `/chat` | Header `X-API-Key` | `Aktif` | [ChatBot §7](../apps/server/src/services/ChatBot/docs/README.md#7-kontrak-internal-backend--ai-service-post-chat) |
| AI Service | AI Internal | `POST` | `/sentiment` | Header `X-API-Key` | `Aktif` | [Ulasan §6](../apps/server/src/services/Ulasan/docs/README.md#6-kontrak-internal-backend--ai-service-post-sentiment) |
| AI Service | Forecast | `GET` | `/v1/forecast` | Header `X-API-Key` | `Aktif` | [API Contract §6.5](#65-forecast-penjualan-harian-per-menu-untuk-kartu-saran-belanja-besok-42) · [AI Service README](../apps/ai-service/README.md#get-v1forecast) |

> Seluruh endpoint data Backend memakai middleware `authenticateToken`. Endpoint bertanda **+ role `owner`** juga memakai `authorizeRole('owner')`.
