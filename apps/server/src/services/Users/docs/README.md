# Users

Profil pengguna aktif dan pengelolaan akun staf oleh pemilik. Tidak ada pendaftaran untuk umum: akun pemilik dibuat lewat `npm run prisma:seed` ([panduan](../../../../README.md#langkah-4--buat-akun-pemilik)).
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Akses |
| :---: | :--- | :--- |
| `GET` | [`/api/auth/me`](#get-apiauthme) | Login (semua role) |
| `GET` | [`/api/users`](#get-apiusers) | Login, role `owner` |
| `POST` | [`/api/users`](#post-apiusers) | Login, role `owner` |

## GET /api/auth/me

Profil pengguna yang sedang login. Tanpa request body.

Response `200` (objek profil langsung di `data`, tidak dibungkus `user`):

```json
{
  "status": "success",
  "message": "Profil berhasil diambil",
  "data": { "id": "USR-001", "nama": "Pemilik Warung", "initials": "PW", "email": "pemilik@contoh.com", "role": "owner" }
}
```

Error: `401` belum login, `404` akun sudah tidak ada.

## GET /api/users

Semua akun, urut berdasarkan `id`. Hash password tidak ikut dikirim. Tanpa request body.

Response `200`:

```json
{
  "status": "success",
  "message": "Daftar akun berhasil diambil",
  "data": {
    "users": [
      { "id": "USR-001", "nama": "Pemilik Warung", "initials": "PW", "email": "pemilik@contoh.com", "role": "owner", "createdAt": "2026-12-01T01:55:00.000Z" },
      { "id": "USR-002", "nama": "Staf Kasir", "initials": "SK", "email": "staf@contoh.com", "role": "staff", "createdAt": "2026-12-18T02:10:00.000Z" }
    ]
  }
}
```

Error: `401` belum login, `403` bukan `owner`.

## POST /api/users

Membuat akun staf. Role selalu `staff`, field `role` di body diabaikan. ID dibuat berurutan (`USR-002`, `USR-003`, ...).

Request:

```json
{ "nama": "Staf Kasir", "email": "staf@contoh.com", "password": "<minimal 8 karakter>" }
```

| Field | Aturan |
| :--- | :--- |
| `nama` | wajib, 2–100 karakter |
| `email` | wajib, format email, maks. 150 karakter, disimpan huruf kecil, harus unik |
| `password` | wajib, 8–100 karakter, disimpan sebagai hash `bcrypt` |

Response `201`:

```json
{
  "status": "success",
  "message": "Akun staf berhasil dibuat",
  "data": {
    "user": { "id": "USR-002", "nama": "Staf Kasir", "initials": "SK", "email": "staf@contoh.com", "role": "staff", "createdAt": "2026-12-18T02:10:00.000Z" }
  }
}
```

Error: `400` input tidak valid, `403` bukan `owner`, `409` `Email sudah terdaftar`.

---

Kode: [routes](../routes/index.js) · [controller](../controller/userController.js) · tabel `User` di [schema.prisma](../../../../prisma/schema.prisma)
