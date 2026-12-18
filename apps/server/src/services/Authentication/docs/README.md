# Authentication

Login, perpanjang sesi, dan logout. Token dikirim lewat cookie `HttpOnly`, tidak pernah ada di body JSON.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Akses |
| :---: | :--- | :--- |
| `POST` | [`/api/auth/login`](#post-apiauthlogin) | Publik |
| `POST` | [`/api/auth/refresh`](#post-apiauthrefresh) | Cookie `refreshToken` |
| `POST` | [`/api/auth/logout`](#post-apiauthlogout) | Cookie `refreshToken` (opsional) |

Profil pengguna (`GET /api/auth/me`) ada di [Users](../../Users/docs/README.md#get-apiauthme).

## Cookie

| Cookie | Path | Masa berlaku (`.env`) |
| :--- | :--- | :--- |
| `accessToken` | `/` | `ACCESS_TOKEN_AGE` (default `1h`) |
| `refreshToken` | `/api/auth` | `REFRESH_TOKEN_AGE` (default `7d`) |

- Saat `NODE_ENV=production`, cookie memakai `secure` dan `sameSite=none`. Di development memakai `sameSite=lax`.
- Server hanya menyimpan hash SHA-256 `refreshToken` di tabel `refresh_tokens`.
- Endpoint terproteksi juga menerima header `Authorization: Bearer <accessToken>` (untuk Postman atau cURL).

## POST /api/auth/login

Akses: publik. Maksimal **5 login gagal per 15 menit untuk tiap IP**, setelah itu `429`.

Request:

```json
{ "email": "pemilik@contoh.com", "password": "<password>" }
```

Response `200` (dengan `Set-Cookie` untuk `accessToken` dan `refreshToken`):

```json
{
  "status": "success",
  "message": "Login berhasil",
  "data": {
    "user": { "id": "USR-001", "nama": "Pemilik Warung", "initials": "PW", "email": "pemilik@contoh.com", "role": "owner" }
  }
}
```

Error: `400` input tidak valid, `401` `Email atau password salah`, `429` terlalu banyak percobaan.

Catatan batas login:
- Hanya respons `401` yang dihitung. Hitungan ada di memori proses, jadi kembali nol saat server restart.
- Di balik proxy hosting, isi `TRUST_PROXY_HOPS` sesuai jumlah proxy. Jika tetap `0`, semua pengguna berbagi satu IP dan satu batas.

## POST /api/auth/refresh

Akses: cookie `refreshToken` (atau body `{ "refreshToken": "..." }` untuk pengujian). Menerbitkan cookie `accessToken` baru.

Response `200`:

```json
{ "status": "success", "message": "Token berhasil diperbarui" }
```

Error `401`: token tidak ada, tidak valid, kedaluwarsa, sudah dicabut, atau pengguna sudah tidak ada. Bila token ada tetapi ditolak, kedua cookie ikut dihapus.

## POST /api/auth/logout

Akses: cookie `refreshToken` (opsional). Tidak butuh `accessToken`, jadi pengguna tetap bisa keluar saat sesinya habis. Server mencabut `refreshToken` (jika ada) dan menghapus kedua cookie.

Response `200`:

```json
{ "status": "success", "message": "Logout berhasil" }
```

---

Kode: [routes](../routes/index.js) · [controller](../controller/authController.js) · tabel `RefreshToken` di [schema.prisma](../../../../prisma/schema.prisma)
