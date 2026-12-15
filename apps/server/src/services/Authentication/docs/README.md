# Dokumentasi API Authentication (`services/Authentication`)

Spesifikasi API modul **Autentikasi Sesi (`Authentication`)** pada `apps/server/src/services/Authentication`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Catatan Ruang Lingkup:** Modul `Authentication` menangani siklus sesi login (`POST /api/auth/login`), pembaruan access token (`POST /api/auth/refresh`), dan logout (`POST /api/auth/logout`). Pendaftaran akun (`POST /api/auth/register`) dan pengambilan profil pengguna (`GET /api/auth/me`) dikelola oleh modul [`services/Users`](../../Users/docs/README.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/auth` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `RefreshToken` (tabel `refresh_tokens`) & relasi ke `User` (`users`) di [prisma/schema.prisma](../../../../prisma/schema.prisma)
- **Keamanan & Token:** Dikelola oleh [`tokenManager.js`](../../../security/tokenManager.js) (JWT `accessToken` & `refreshToken`) dan [`cookieOptions.js`](../../../security/cookieOptions.js) (cookie `HttpOnly` dengan `maxAge` sinkron terhadap `ACCESS_TOKEN_AGE` & `REFRESH_TOKEN_AGE` di `.env`).

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint HTTP (`/auth/login`, `/auth/refresh`, `/auth/logout`), middleware validasi (`validate`), dan pembatas percobaan login (`loginRateLimiter` dari [`middlewares/rateLimit.js`](../../../middlewares/rateLimit.js)). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `loginSchema` dan `refreshTokenSchema`. |
| **Controller** | [controller/authController.js](../controller/authController.js) | Handler HTTP `login`, `refreshToken`, dan `logout` (verifikasi `bcryptjs`, penerbitan JWT, validasi/pencabutan sesi). |
| **Utils** | [utils/authHelpers.js](../utils/authHelpers.js) | Helper `hashToken` (SHA-256), `setAuthCookies`, `clearAuthCookies`, dan `resolveRefreshTokenExpiry`. |
| **Repository** | [repositories/authRepository.js](../repositories/authRepository.js) | Query Prisma ke tabel `refresh_tokens` (`createRefreshToken`, `findRefreshTokenByHash`, `revokeRefreshTokenByHash`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Mekanisme Cookie `HttpOnly` & Token
- **`accessToken`:** Cookie `HttpOnly` dengan `path: '/'`, masa berlaku mengikuti `ACCESS_TOKEN_AGE` (default `1h`). Dikirim otomatis browser ke seluruh endpoint `/api/*` saat `withCredentials: true`.
- **`refreshToken`:** Cookie `HttpOnly` dengan `path: '/api/auth'`, masa berlaku mengikuti `REFRESH_TOKEN_AGE` (default `7d`). Hanya dikirim browser ke `/api/auth/*` (`/api/auth/refresh` & `/api/auth/logout`) dan hash SHA-256-nya dicatat pada tabel `refresh_tokens`. Setiap token memuat `jti` acak, sehingga dua login pada detik yang sama tetap menghasilkan sesi terpisah.
- **Opsi Environment ([`cookieOptions.js`](../../../security/cookieOptions.js)):**
  - `development`: `httpOnly: true`, `secure: false`, `sameSite: 'lax'`.
  - `production`: `httpOnly: true`, `secure: true`, `sameSite: 'none'`.
- **Fallback Body (Opsional):** `/api/auth/refresh` dan `/api/auth/logout` memprioritaskan cookie `refreshToken`, tetapi tetap menerima fallback `req.body.refreshToken` (tervalidasi `refreshTokenSchema`) untuk kebutuhan pengujian/client non-cookie.

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Authentication |
| :---: | :--- | :--- |
| `200` | `success` | Login berhasil, `accessToken` berhasil diperbarui (`refresh`), atau sesi berhasil diakhiri (`logout`). |
| `400` | `fail` | Validasi Joi gagal (`loginSchema` atau `refreshTokenSchema`), mis. format `email` tidak valid, `password` kosong, atau `refreshToken` di body berupa string kosong/bukan string. |
| `401` | `fail` | Email/password salah saat login, atau `refreshToken` tidak ada, tidak valid, kedaluwarsa, sudah dicabut, atau pengguna tidak ditemukan saat refresh. |
| `429` | `fail` | Percobaan login gagal dari IP yang sama sudah mencapai batas (lihat [5.1 Login](#51-login)). |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Authentication

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Login](#51-login) | `POST` | `/api/auth/login` | Publik | Memverifikasi kredensial, menyimpan hash sesi `refreshToken`, dan menerbitkan cookie `accessToken` & `refreshToken`. |
| [Perbarui Access Token (Refresh)](#52-perbarui-access-token-refresh) | `POST` | `/api/auth/refresh` | Cookie `refreshToken` | Memvalidasi `refreshToken` aktif di database dan menerbitkan cookie `accessToken` baru. |
| [Logout](#53-logout) | `POST` | `/api/auth/logout` | Cookie `refreshToken` *(opsional)* | Mencabut sesi `refreshToken` di database (jika ada) dan menghapus cookie `accessToken` & `refreshToken` tanpa syarat `accessToken`. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Login

Memverifikasi `email` dan `password` pengguna, menyimpan hash SHA-256 `refreshToken` ke tabel `refresh_tokens`, lalu mengirim cookie `HttpOnly` `accessToken` dan `refreshToken`. Token tidak dikembalikan di JSON body.

- **Method:** `POST`
- **Endpoint:** `/api/auth/login`
- **Auth:** Publik (tanpa cookie/token)
- **Request Body:**
  ```json
  {
    "email": "tommy@agentris.id",
    "password": "Password123"
  }
  ```
- **Aturan Validasi (`loginSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `email` | Ya | `string`, trimmed, lowercase, format email valid | Dicocokkan terhadap kolom `users.email`. |
  | `password` | Ya | `string` | Diverifikasi terhadap `users.passwordHash` memakai `bcryptjs`. |

- **Batas Percobaan Login (`loginRateLimiter`):**
  - Maksimal **5 login gagal per 15 menit untuk setiap IP**. Percobaan berikutnya ditolak dengan `429` sampai jendela 15 menit selesai, termasuk bila password-nya benar.
  - Hanya respons `401` yang dihitung. Login berhasil, body tidak valid (`400`), dan gangguan server (`500`) tidak dihitung.
  - Sisa waktu tunggu tersedia di `message` dan header `Retry-After` (detik).
  - Hitungan disimpan di memori proses, sehingga kembali ke nol saat server di-restart.
  - Di balik proxy hosting, `TRUST_PROXY_HOPS` pada `.env` wajib sesuai jumlah proxy. Jika tetap `0`, IP yang terbaca adalah IP proxy sehingga semua pengguna berbagi batas yang sama.

- **Response `200 OK`:**
  Backend menyertakan header `Set-Cookie: accessToken=...; HttpOnly; Path=/` dan `Set-Cookie: refreshToken=...; HttpOnly; Path=/api/auth`.
  ```json
  {
    "status": "success",
    "message": "Login berhasil",
    "data": {
      "user": {
        "id": "USR-001",
        "nama": "Pak Tommy",
        "initials": "PT",
        "email": "tommy@agentris.id",
        "role": "owner"
      }
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: format email salah atau field wajib tidak diisi.
  - `401 Unauthorized`: `{ "status": "fail", "message": "Email atau password salah" }`.
  - `429 Too Many Requests`: `{ "status": "fail", "message": "Terlalu banyak percobaan login yang gagal. Coba lagi dalam 15 menit." }`.

---

### 5.2 Perbarui Access Token (Refresh)

Menerbitkan cookie `accessToken` baru berdasarkan `refreshToken` yang masih valid, belum dicabut (`revokedAt === null`), dan belum melewati `expiresAt` di tabel `refresh_tokens`. Jika validasi gagal, backend otomatis membersihkan kedua cookie (`clearAuthCookies`).

- **Method:** `POST`
- **Endpoint:** `/api/auth/refresh`
- **Auth:** Cookie `refreshToken` *(atau fallback body `refreshToken`)*
- **Request Body:** Tidak dibutuhkan saat memakai cookie `HttpOnly`. Jika memakai fallback body, divalidasi oleh `refreshTokenSchema`:
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `refreshToken` | Tidak | `string`, trimmed, min. 1 karakter | Fallback opsional bila client tidak mengirim cookie `refreshToken`. |

- **Response `200 OK`:**
  Backend mengirim header `Set-Cookie: accessToken=...; HttpOnly; Path=/` baru.
  ```json
  {
    "status": "success",
    "message": "Token berhasil diperbarui"
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: field `refreshToken` di request body dikirim dengan format tidak valid (mis. string kosong atau bukan string).
  - `401 Unauthorized`:
    - `{ "status": "fail", "message": "Refresh token tidak ditemukan" }`
    - `{ "status": "fail", "message": "Refresh token tidak valid" }`
    - `{ "status": "fail", "message": "Refresh token tidak valid atau telah dicabut" }`
    - `{ "status": "fail", "message": "Pengguna tidak ditemukan" }`

---

### 5.3 Logout

Mengakhiri sesi pengguna dengan mencabut `refreshToken` di tabel `refresh_tokens` (`revokedAt = NOW()`) jika token tersedia, lalu menghapus cookie `accessToken` dan `refreshToken` di browser. Endpoint ini **tidak memakai middleware `authenticateToken`** agar pengguna tetap bisa logout bersih meskipun `accessToken` sudah kedaluwarsa.

- **Method:** `POST`
- **Endpoint:** `/api/auth/logout`
- **Auth:** Cookie `refreshToken` *(opsional; tanpa syarat `accessToken`)*
- **Request Body:** Tidak dibutuhkan saat memakai cookie `HttpOnly`. Jika memakai fallback body, divalidasi oleh `refreshTokenSchema` (`refreshToken` opsional, string trimmed min. 1 karakter).
- **Response `200 OK`:**
  Backend mengirim header penghapusan cookie untuk `accessToken` (`Path=/`) dan `refreshToken` (`Path=/api/auth`).
  ```json
  {
    "status": "success",
    "message": "Logout berhasil"
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: field `refreshToken` di request body dikirim dengan format tidak valid.
