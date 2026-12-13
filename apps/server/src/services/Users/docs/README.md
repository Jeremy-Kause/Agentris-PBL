# Dokumentasi API Users (`services/Users`)

Spesifikasi API modul **Pengguna (`Users`)** pada `apps/server/src/services/Users`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Catatan Ruang Lingkup:** Modul `Users` hanya menangani pendaftaran akun (`POST /api/auth/register`) dan pengambilan profil pengguna aktif (`GET /api/auth/me`). Endpoint sesi autentikasi (`login`, `refresh`, `logout`) dikelola oleh modul [`services/Authentication`](../../Authentication/docs/README.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/auth` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `User` (tabel `users` di [prisma/schema.prisma](../../../../prisma/schema.prisma))
- **Generator ID:** Sequential ber-prefix `USR-` + 3 digit angka (`USR-001`, `USR-002`, ...) melalui `generateNextUserId` (kolom `id` bertipe `VARCHAR(20)`).

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint HTTP (`/auth/register`, `/auth/me`), autentikasi `authenticateToken`, dan validasi body (`validate`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `registerSchema`. |
| **Controller** | [controller/userController.js](../controller/userController.js) | Handler HTTP `register` dan `getMe` (cek duplikasi email, hash password dengan `bcryptjs`, lempar exception, kirim response). |
| **Utils** | [utils/userFormatter.js](../utils/userFormatter.js) | Helper `getInitials`, `formatUser` (dipakai bersama oleh `Users` & `Authentication`), dan `generateNextUserId`. |
| **Repository** | [repositories/userRepository.js](../repositories/userRepository.js) | Query Prisma ke tabel `users` (`findLatestUser`, `findUserByEmail`, `findUserById`, `createUser`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- `POST /api/auth/register` bersifat **Publik** (tidak membutuhkan token).
- `GET /api/auth/me` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:**
  - Akun baru hasil registrasi otomatis diberi role `owner` (nilai valid pada skema database: `'owner'` / `'staff'`).
  - `GET /api/auth/me` dapat diakses oleh seluruh pengguna yang memiliki `accessToken` valid (tanpa pembatasan `authorizeRole`).

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Users |
| :---: | :--- | :--- |
| `200` | `success` | Pengambilan profil pengguna aktif berhasil (`GET /api/auth/me`). |
| `201` | `success` | Registrasi akun baru berhasil (`POST /api/auth/register`). |
| `400` | `fail` | Validasi Joi gagal pada body `POST /api/auth/register` (mis. `nama` < 2 karakter, format `email` tidak valid, atau `password` < 8 karakter). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa saat memanggil `GET /api/auth/me`. |
| `404` | `fail` | Data pengguna berdasarkan `req.user.id` tidak ditemukan di database saat memanggil `GET /api/auth/me`. |
| `409` | `fail` | Email sudah terdaftar di tabel `users` (sudah dinormalisasi ke huruf kecil). |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Users

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Registrasi Pengguna](#51-registrasi-pengguna) | `POST` | `/api/auth/register` | Publik | Mendaftarkan akun baru dengan ID otomatis `USR-001`, `USR-002`, dst. dan role default `owner`. |
| [Profil Pengguna Aktif](#52-profil-pengguna-aktif) | `GET` | `/api/auth/me` | Cookie `accessToken` | Mengambil data profil pengguna yang sedang terautentikasi. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Registrasi Pengguna

Mendaftarkan akun pengguna baru ke tabel `users`. Backend mengecek keunikan `email`, menghasilkan ID berurutan (`USR-001`, `USR-002`, ...), mengenkripsi password memakai `bcryptjs` (10 salt rounds), serta menetapkan `role` awal sebagai `owner`.

- **Method:** `POST`
- **Endpoint:** `/api/auth/register`
- **Auth:** Publik (tanpa cookie/token)
- **Request Body:**
  ```json
  {
    "nama": "Pak Tommy",
    "email": "tommy@agentris.id",
    "password": "Password123"
  }
  ```
- **Aturan Validasi (`registerSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `nama` | Ya | `string`, trimmed, 2–100 karakter | Dipakai juga untuk membentuk `initials` (maks. 2 huruf kapital awal kata). |
  | `email` | Ya | `string`, trimmed, lowercase, format email valid, maks. 150 karakter | Harus unik di tabel `users`. |
  | `password` | Ya | `string`, 8–100 karakter | Disimpan dalam bentuk hash `bcrypt` (`passwordHash`), tidak dikembalikan di response. |

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "Registrasi berhasil",
    "data": {
      "user": {
        "id": "USR-001",
        "nama": "Pak Tommy",
        "initials": "PT",
        "email": "tommy@agentris.id",
        "role": "owner",
        "createdAt": "2026-12-01T01:55:00.000Z"
      }
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `409 Conflict`: `{ "status": "fail", "message": "Email sudah terdaftar" }`.

---

### 5.2 Profil Pengguna Aktif

Mengambil detail profil pengguna yang sedang login berdasarkan `req.user.id` dari token `accessToken` yang sudah diverifikasi oleh middleware `authenticateToken`.

- **Method:** `GET`
- **Endpoint:** `/api/auth/me`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request:** Tanpa parameter URL maupun request body.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Profil berhasil diambil",
    "data": {
      "id": "USR-001",
      "nama": "Pak Tommy",
      "initials": "PT",
      "email": "tommy@agentris.id",
      "role": "owner"
    }
  }
  ```
  *(Berbeda dari `POST /api/auth/register`, respons `GET /api/auth/me` menggunakan `formatUser(user)` tanpa `createdAt` dan langsung mengembalikan objek profil di dalam `data`, tidak dibungkus key `user`.)*
- **Error Umum:**
  - `401 Unauthorized`: token tidak ada, salah, atau kedaluwarsa (`{ "status": "fail", "message": "Unauthorized" }`).
  - `404 Not Found`: `{ "status": "fail", "message": "Pengguna tidak ditemukan" }`.
