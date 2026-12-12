# Dokumentasi API Agentris — Pengantar & Peta Endpoint

## 1. Pengantar

Dokumen ini adalah pintu masuk dokumentasi komunikasi data antara **Frontend (`apps/client`)**, **Backend (`apps/server`)**, dan **AI Service (`apps/ai-service`)** pada proyek **Agentris**. Isinya hanya hal yang berlaku lintas modul: arsitektur, alur utama, konvensi request/response, status code, dan peta seluruh endpoint.

**Spesifikasi lengkap setiap endpoint** (parameter, aturan validasi, contoh request/response, dan error) ada di **README modul** masing-masing.

> **Aturan sumber kebenaran:** README modul di `apps/server/src/services/<NamaModul>/docs/README.md` adalah **patokan resmi** setiap service. Implementasi kode wajib mengikuti README. Menambah atau mengubah endpoint dimulai dari README modul, lalu kode dan peta endpoint di dokumen ini menyusul. Bila ada perbedaan antara README modul dan kode atau dokumen ini, **README modul yang berlaku**.
>
> *Pembaruan 10 Des 2026: spesifikasi detail dipindah dari dokumen ini ke README modul.*

### 1.1 Peta Dokumentasi Modul

| Modul | Service | Prefix Endpoint | Status | Dokumentasi Lengkap |
| :--- | :--- | :--- | :---: | :--- |
| Pengguna (`Users`) | Backend | `/api/auth/register`, `/api/auth/me` | `Aktif` | [services/Users/docs/README.md](../apps/server/src/services/Users/docs/README.md) |
| Autentikasi Sesi (`Authentication`) | Backend | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | `Aktif` | [services/Authentication/docs/README.md](../apps/server/src/services/Authentication/docs/README.md) |
| Katalog Menu (`Menus`) | Backend | `/api/menus` | `Aktif` | [services/Menus/docs/README.md](../apps/server/src/services/Menus/docs/README.md) |
| Catatan Transaksi (`Catatan`) | Backend | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | `Aktif` | [services/Catatan/docs/README.md](../apps/server/src/services/Catatan/docs/README.md) |
| Dashboard & Riwayat (`Dashboard`) | Backend | `/api/dashboard`, `/api/riwayat` | `Aktif` / `Rencana` | [services/Dashboard/docs/README.md](../apps/server/src/services/Dashboard/docs/README.md) |
| Ulasan & Sentimen (`Ulasan`) | Backend | `/api/ulasan` | `Aktif` | [services/Ulasan/docs/README.md](../apps/server/src/services/Ulasan/docs/README.md) |
| AI ChatBot (`ChatBot`) | Backend | `/api/chat`, `/api/chat/tools` | `Rencana` | [services/ChatBot/docs/README.md](../apps/server/src/services/ChatBot/docs/README.md) |
| Health Check & Setup Server | Backend | `/`, `/api/health` | `Aktif` / `Rencana` | [apps/server/README.md](../apps/server/README.md#health-check) |
| AI Service Internal | AI Service | `/health`, `/classify` | `Aktif` | [apps/ai-service/README.md](../apps/ai-service/README.md#dokumentasi-api) |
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
  - **Header `X-API-Key` (Internal AI)**: Khusus komunikasi server-to-server dari AI Service ke endpoint tool Backend (`/api/chat/tools*`).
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

1. Pengguna masuk melalui `POST /api/auth/login` (atau mendaftar lewat `POST /api/auth/register`).
2. Jika kredensial valid, Backend mengirim cookie `HttpOnly` berisi `accessToken` (path `/`) dan `refreshToken` (path `/api/auth`), sementara body JSON hanya mengembalikan profil `user`.
3. Setiap permintaan ke endpoint terproteksi dari Frontend mengirim cookie secara otomatis (`withCredentials: true`). Middleware `authenticateToken` memverifikasi token dan menempelkan data pengguna ke `req.user`.
4. Jika `accessToken` kedaluwarsa (`401`), Frontend memanggil `POST /api/auth/refresh` agar Backend menerbitkan `accessToken` baru berdasarkan cookie `refreshToken` yang masih aktif.
5. Saat `POST /api/auth/logout` dipanggil, Backend menghapus kedua cookie dan mencabut sesi di tabel `refresh_tokens`.

Detail mekanisme cookie, opsi environment, dan fallback body ada di [Authentication README §2](../apps/server/src/services/Authentication/docs/README.md#2-autentikasi--otorisasi).

### 2.4 Alur AI ChatBot (Ringkas — LLM Tool Calling)

AI Service menyinkronkan daftar 12 tools (3 `read` + 9 `write`) dari `GET /api/chat/tools` (`X-API-Key`). Saat pengguna mengirim pesan lewat `POST /api/chat`, Backend meneruskan teks beserta `referenceDate` dan konteks `userRole` (dari JWT) ke AI Service (`POST /chat`):

- **Alur READ (menu, catatan/riwayat, kondisi sentimen):** AI Service memanggil `POST /api/chat/tools/execute` (`X-API-Key`), menerima data ringkas dari Backend, lalu LLM menyusun jawaban akhir di `data.reply` (`confirmation: null`).
- **Alur WRITE (tambah/ubah/hapus menu atau catatan):** AI Service mengembalikan draft `tool_call`. Backend memverifikasi role, validasi Joi, dan harga resmi di database, menyimpan draft sementara di memori (`ACT-XXXXXXXX`), lalu mengirim objek `confirmation` ke Frontend. Aksi baru dieksekusi di Backend setelah pengguna menyetujui lewat `POST /api/chat/confirm`.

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

> **Catatan Konsistensi:** Tidak ada field tambahan di top-level seperti `meta`, `errors`, atau `code`. Untuk error validasi Joi (`400`), middleware `ErrorHandler` mengirim pesan detail pertama (`err.details[0].message`) ke dalam string `message`.

---

## 4. Daftar Status Code HTTP

| HTTP Status | `status` | Keterangan |
| :---: | :--- | :--- |
| `200` | `success` | Request berhasil (`GET`, update, delete, logout, atau konfirmasi chat ditolak). |
| `201` | `success` | Resource baru berhasil dibuat (`POST` register, menu, penjualan, pengeluaran, ulasan, atau konfirmasi chat disetujui). |
| `400` | `fail` | Validasi input gagal / format salah / rentang tanggal terbalik / nilai kanal di luar daftar resmi. |
| `401` | `fail` | Tidak terautentikasi (cookie/token tidak ada, salah, atau kedaluwarsa). |
| `403` | `fail` | Tidak memiliki izin akses (*role* tidak sesuai, mis. non-`owner` memanggil endpoint khusus `owner`). |
| `404` | `fail` | Resource, ID transaksi, detail item, atau menu tidak ditemukan. |
| `409` | `fail` | Konflik data (email atau nama menu sudah terdaftar, atau konfirmasi chat sudah pernah diproses). |
| `500` | `error` | Kesalahan tak terduga di server. |
| `503` | `error` | Layanan AI sedang tidak tersedia / model belum siap. |

Penyebab spesifik tiap status code per modul ada di bagian **"3. Daftar Status Code HTTP"** pada README modul.

> **Error dari AI Service (FastAPI):** AI Service mengembalikan status `422` (`VALIDATION_ERROR`), `503` (`MODEL_NOT_READY`), atau `500` (`INTERNAL_ERROR`). Backend selalu menormalisasi error tersebut ke format `{ "status": "fail" | "error", "message": "..." }` sebelum diteruskan ke Frontend.

---

## 5. Peta Endpoint

### 5.1 Gambaran Fitur API

| No | Fitur | Service / Modul | Status | Deskripsi Singkat |
| :---: | :--- | :--- | :---: | :--- |
| 1 | [Health Check](../apps/server/README.md#health-check) | Backend (`src/index.js`) | `Aktif` / `Rencana` | Pemeriksaan status hidup server API, koneksi database, dan AI Service. |
| 2 | Pengguna & Autentikasi ([Users](../apps/server/src/services/Users/docs/README.md), [Authentication](../apps/server/src/services/Authentication/docs/README.md)) | Backend (`services/Users`, `services/Authentication`) | `Aktif` | Registrasi akun, login, refresh token, logout, dan profil pengguna aktif berbasis `HttpOnly` cookie. |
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
| Backend | Autentikasi | `POST` | `/api/auth/register` | Publik | `Aktif` | [Users §5.1](../apps/server/src/services/Users/docs/README.md#51-registrasi-pengguna) |
| Backend | Autentikasi | `POST` | `/api/auth/login` | Publik | `Aktif` | [Authentication §5.1](../apps/server/src/services/Authentication/docs/README.md#51-login) |
| Backend | Autentikasi | `POST` | `/api/auth/refresh` | Cookie `refreshToken` | `Aktif` | [Authentication §5.2](../apps/server/src/services/Authentication/docs/README.md#52-perbarui-access-token-refresh) |
| Backend | Autentikasi | `POST` | `/api/auth/logout` | Cookie `refreshToken` *(opsional)* | `Aktif` | [Authentication §5.3](../apps/server/src/services/Authentication/docs/README.md#53-logout) |
| Backend | Autentikasi | `GET` | `/api/auth/me` | Cookie `accessToken` | `Aktif` | [Users §5.2](../apps/server/src/services/Users/docs/README.md#52-profil-pengguna-aktif) |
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
| Backend | AI ChatBot | `POST` | `/api/chat` | Cookie `accessToken` | `Rencana` | [ChatBot §5.1](../apps/server/src/services/ChatBot/docs/README.md#51-kirim-pesan) |
| Backend | AI ChatBot | `POST` | `/api/chat/confirm` | Cookie `accessToken` *(+ `owner` untuk menu)* | `Rencana` | [ChatBot §5.2](../apps/server/src/services/ChatBot/docs/README.md#52-konfirmasi-eksekusi-aksi) |
| Backend | AI ChatBot | `GET` | `/api/chat/tools` | Header `X-API-Key` | `Rencana` | [ChatBot §5.3](../apps/server/src/services/ChatBot/docs/README.md#53-katalog--skema-tools) |
| Backend | AI ChatBot | `POST` | `/api/chat/tools/execute` | Header `X-API-Key` *(khusus `read`)* | `Rencana` | [ChatBot §5.4](../apps/server/src/services/ChatBot/docs/README.md#54-eksekusi-read-tool) |
| Backend | AI ChatBot | `GET` | `/api/chat/history` | Cookie `accessToken` | `Ditunda` | [ChatBot §5.5](../apps/server/src/services/ChatBot/docs/README.md#55-riwayat-chat-ditunda--tahap-berikutnya) |
| AI Service | AI Internal | `GET` | `/health` | Internal | `Aktif` | [AI Service README](../apps/ai-service/README.md#get-health) |
| AI Service | AI Internal | `POST` | `/classify` | Internal | `Aktif` | [AI Service README](../apps/ai-service/README.md#post-classify) |
| AI Service | AI Internal | `POST` | `/chat` | Internal | `Rencana` | [ChatBot §7](../apps/server/src/services/ChatBot/docs/README.md#7-kontrak-internal-backend--ai-service-post-chat) |
| AI Service | AI Internal | `POST` | `/sentiment` | Internal | `Rencana` | [Ulasan §6](../apps/server/src/services/Ulasan/docs/README.md#6-kontrak-internal-backend--ai-service-post-sentiment) |

> Seluruh endpoint data Backend memakai middleware `authenticateToken`. Endpoint bertanda **+ role `owner`** juga memakai `authorizeRole('owner')`.
