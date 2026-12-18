# Dokumentasi API Users (`services/Users`)

Spesifikasi API modul **Pengguna (`Users`)** pada `apps/server/src/services/Users`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Catatan Ruang Lingkup:** Modul `Users` menangani daftar akun dan pembuatan akun staf oleh pemilik (`GET`/`POST /api/users`), serta profil pengguna aktif (`GET /api/auth/me`). Tidak ada pendaftaran akun untuk umum: akun pemilik pertama dibuat lewat `npm run prisma:seed` (lihat [README server](../../../../README.md#langkah-4--buat-akun-pemilik)). Endpoint sesi autentikasi (`login`, `refresh`, `logout`) dikelola oleh modul [`services/Authentication`](../../Authentication/docs/README.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/users` dan `/auth/me` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `User` (tabel `users` di [prisma/schema.prisma](../../../../prisma/schema.prisma))
- **Generator ID:** Sequential ber-prefix `USR-` + 3 digit angka (`USR-001`, `USR-002`, ...) melalui `generateNextUserId` (kolom `id` bertipe `VARCHAR(20)`).

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint HTTP (`/users`, `/auth/me`), autentikasi `authenticateToken`, otorisasi `authorizeRole('owner')`, dan validasi body (`validate`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `createUserSchema` (dipakai juga oleh seed akun pemilik). |
| **Controller** | [controller/userController.js](../controller/userController.js) | Handler HTTP `getUsers`, `createStaff`, dan `getMe` (cek duplikasi email, hash password dengan `bcryptjs`, lempar exception, kirim response). |
| **Utils** | [utils/userFormatter.js](../utils/userFormatter.js) | Helper `getInitials`, `formatUser` (dipakai bersama oleh `Users` & `Authentication`), dan `generateNextUserId`. |
| **Repository** | [repositories/userRepository.js](../repositories/userRepository.js) | Query Prisma ke tabel `users` (`findLatestUser`, `findAllUsers`, `findUserByEmail`, `findUserById`, `createUser`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Semua endpoint modul ini dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:**
  - `GET /api/users` dan `POST /api/users` khusus role `owner` (`authorizeRole('owner')`). Role lain menerima `403`.
  - Akun yang dibuat lewat `POST /api/users` **selalu** ber-role `staff`. Field `role` di body diabaikan.
  - `GET /api/auth/me` dapat diakses oleh seluruh pengguna yang memiliki `accessToken` valid.

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Users |
| :---: | :--- | :--- |
| `200` | `success` | Daftar akun (`GET /api/users`) atau profil pengguna aktif (`GET /api/auth/me`) berhasil diambil. |
| `201` | `success` | Akun staf berhasil dibuat (`POST /api/users`). |
| `400` | `fail` | Validasi Joi gagal pada body `POST /api/users` (mis. `nama` < 2 karakter, format `email` tidak valid, atau `password` < 8 karakter). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `403` | `fail` | Pengguna selain `owner` memanggil `GET`/`POST /api/users`. |
| `404` | `fail` | Data pengguna berdasarkan `req.user.id` tidak ditemukan di database saat memanggil `GET /api/auth/me`. |
| `409` | `fail` | Email sudah terdaftar di tabel `users` (sudah dinormalisasi ke huruf kecil). |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Users

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Daftar Akun](#51-daftar-akun) | `GET` | `/api/users` | Cookie `accessToken` + role `owner` | Menampilkan semua akun yang bisa masuk ke aplikasi, urut berdasarkan ID. |
| [Tambah Akun Staf](#52-tambah-akun-staf) | `POST` | `/api/users` | Cookie `accessToken` + role `owner` | Membuat akun ber-role `staff` dengan ID otomatis `USR-002`, `USR-003`, dst. |
| [Profil Pengguna Aktif](#53-profil-pengguna-aktif) | `GET` | `/api/auth/me` | Cookie `accessToken` | Mengambil data profil pengguna yang sedang terautentikasi. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Daftar Akun

Mengambil semua akun di tabel `users`, diurutkan berdasarkan `id`. Hash password tidak ikut diambil.

- **Method:** `GET`
- **Endpoint:** `/api/users`
- **Auth:** Cookie `accessToken` + role `owner`
- **Request:** Tanpa parameter URL maupun request body.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Daftar akun berhasil diambil",
    "data": {
      "users": [
        {
          "id": "USR-001",
          "nama": "Pak Tommy",
          "initials": "PT",
          "email": "tommy@agentris.id",
          "role": "owner",
          "createdAt": "2026-12-01T01:55:00.000Z"
        },
        {
          "id": "USR-002",
          "nama": "Siti Kasir",
          "initials": "SK",
          "email": "siti@warung.id",
          "role": "staff",
          "createdAt": "2026-12-18T02:10:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `401 Unauthorized`: token tidak ada, salah, atau kedaluwarsa.
  - `403 Forbidden`: `{ "status": "fail", "message": "Kamu tidak memiliki izin untuk melakukan aksi ini" }`.

---

### 5.2 Tambah Akun Staf

Membuat akun staf baru. Backend mengecek keunikan `email`, menghasilkan ID berurutan (`USR-001`, `USR-002`, ...), mengenkripsi password memakai `bcryptjs` (10 salt rounds), dan selalu menetapkan `role` sebagai `staff`.

- **Method:** `POST`
- **Endpoint:** `/api/users`
- **Auth:** Cookie `accessToken` + role `owner`
- **Request Body:**
  ```json
  {
    "nama": "Siti Kasir",
    "email": "siti@warung.id",
    "password": "Kasir12345"
  }
  ```
- **Aturan Validasi (`createUserSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `nama` | Ya | `string`, trimmed, 2–100 karakter | Dipakai juga untuk membentuk `initials` (maks. 2 huruf kapital awal kata). |
  | `email` | Ya | `string`, trimmed, lowercase, format email valid, maks. 150 karakter | Harus unik di tabel `users`. |
  | `password` | Ya | `string`, 8–100 karakter | Disimpan dalam bentuk hash `bcrypt` (`passwordHash`), tidak dikembalikan di response. |

  Field lain, termasuk `role`, dibuang oleh middleware `validate` (`stripUnknown`), sehingga akun pemilik tidak bisa dibuat lewat endpoint ini.

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "Akun staf berhasil dibuat",
    "data": {
      "user": {
        "id": "USR-002",
        "nama": "Siti Kasir",
        "initials": "SK",
        "email": "siti@warung.id",
        "role": "staff",
        "createdAt": "2026-12-18T02:10:00.000Z"
      }
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `401 Unauthorized`: token tidak ada, salah, atau kedaluwarsa.
  - `403 Forbidden`: pengguna bukan `owner`.
  - `409 Conflict`: `{ "status": "fail", "message": "Email sudah terdaftar" }`.

---

### 5.3 Profil Pengguna Aktif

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
  *(Berbeda dari `GET`/`POST /api/users`, respons `GET /api/auth/me` menggunakan `formatUser(user)` tanpa `createdAt` dan langsung mengembalikan objek profil di dalam `data`, tidak dibungkus key `user`.)*
- **Error Umum:**
  - `401 Unauthorized`: token tidak ada, salah, atau kedaluwarsa (`{ "status": "fail", "message": "Unauthorized" }`).
  - `404 Not Found`: `{ "status": "fail", "message": "Pengguna tidak ditemukan" }`.
