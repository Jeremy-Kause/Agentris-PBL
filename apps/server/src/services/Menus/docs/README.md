# Dokumentasi API Menu (`services/Menus`)

Spesifikasi API modul **Katalog Menu** pada `apps/server/src/services/Menus`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/menus` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `Menu` (tabel `menus` di [prisma/schema.prisma](../../../../prisma/schema.prisma))
- **Generator ID:** Library **`nanoid`** (`customAlphabet`) dengan format prefix `M-` + 8 karakter alfanumerik aman (contoh: `M-7K3P9X2A`, kolom `id_menu` bertipe `VARCHAR(20)`).

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint HTTP, autentikasi `authenticateToken`, otorisasi `authorizeRole('owner')`, serta validasi body (`validate`) dan query (`validateQuery`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `menuQuerySchema`, `addMenuSchema`, dan `updateMenuSchema`. |
| **Controller** | [controller/menuController.js](../controller/menuController.js) | Handler HTTP CRUD menu (cek duplikasi nama *case-insensitive*, lempar exception, kirim response). |
| **Utils** | [utils/menuFormatter.js](../utils/menuFormatter.js) | Pemetaan field response `formatMenu` dan helper generator ID menu. |
| **Repository** | [repositories/menuRepository.js](../repositories/menuRepository.js) | Query Prisma ke tabel `menus` (filter `search` & `kategori`, serta operasi CRUD). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Seluruh endpoint `/api/menus*` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:**
  - `GET /api/menus`, `GET /api/menus/:id` → semua user terautentikasi (`owner` maupun `staff`).
  - `POST /api/menus`, `PUT /api/menus/:id`, `DELETE /api/menus/:id` → khusus role `owner` (`authorizeRole('owner')`). Role lain menerima `403`.

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Menu |
| :---: | :--- | :--- |
| `200` | `success` | Daftar/filter menu, detail menu, pembaruan (`PUT`), atau penghapusan (`DELETE`) berhasil. |
| `201` | `success` | Menu baru berhasil ditambahkan (`POST /api/menus`). |
| `400` | `fail` | Validasi Joi gagal pada body `POST`/`PUT` (field wajib tidak lengkap, `price < 0`, tipe salah) atau parameter query `GET` tidak dikenal. |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `403` | `fail` | User bukan `owner` mencoba mengakses `POST`, `PUT`, atau `DELETE`. |
| `404` | `fail` | Menu dengan `:id` tidak ditemukan. |
| `409` | `fail` | Nama menu sudah terdaftar (pengecekan *case-insensitive*). |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Menu

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Tambah Menu](#51-tambah-menu) | `POST` | `/api/menus` | Cookie `accessToken` + role `owner` | Menambahkan menu baru dengan ID `nanoid` otomatis (contoh: `M-7K3P9X2A`). |
| [Daftar & Filter Menu](#52-daftar--filter-menu) | `GET` | `/api/menus` | Cookie `accessToken` | Mengambil semua menu atau menyaring lewat query URL `?search=` dan `?kategori=`. |
| [Detail Menu](#53-detail-menu) | `GET` | `/api/menus/:id` | Cookie `accessToken` | Mengambil detail 1 menu berdasarkan ID (`idMenu`). |
| [Perbarui Menu](#54-perbarui-menu) | `PUT` | `/api/menus/:id` | Cookie `accessToken` + role `owner` | Memperbarui data menu dengan payload lengkap (`name`, `kategori`, `price`). |
| [Hapus Menu](#55-hapus-menu) | `DELETE` | `/api/menus/:id` | Cookie `accessToken` + role `owner` | Menghapus menu yang belum pernah terjual; menu yang sudah pernah terjual dinonaktifkan. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Tambah Menu

Menambahkan menu baru ke katalog. ID menu dibuat otomatis oleh backend menggunakan library **`nanoid`** (`customAlphabet`, format `M-` + 8 karakter alfanumerik aman tanpa karakter ambigu, misalnya `M-7K3P9X2A`).

- **Method:** `POST`
- **Endpoint:** `/api/menus`
- **Auth:** Cookie `accessToken` + role `owner`
- **Request Body:**
  ```json
  {
    "name": "Soto Ayam",
    "kategori": "Soto",
    "price": 10000
  }
  ```
- **Aturan Validasi (`addMenuSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `name` | Ya | `string`, trimmed, 1–100 karakter | Harus unik (*case-insensitive*). |
  | `kategori` | Ya | `string`, trimmed, 1–50 karakter | Kategori menu (mis. `Soto`, `Minuman`). |
  | `price` | Ya | `integer`, `>= 0` | Nominal Rupiah tanpa desimal. |

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "Menu berhasil ditambahkan",
    "data": {
      "id": "M-7K3P9X2A",
      "name": "Soto Ayam",
      "kategori": "Soto",
      "price": 10000,
      "createdAt": "2026-12-03T05:00:00.000Z",
      "updatedAt": "2026-12-03T05:00:00.000Z"
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `403 Forbidden`: role bukan `owner`.
  - `409 Conflict`: `{ "status": "fail", "message": "Menu 'Soto Ayam' sudah terdaftar" }`.

---

### 5.2 Daftar & Filter Menu

Mengambil daftar menu dari database melalui satu endpoint terpadu, dikelompokkan per kategori. Urutan kategori mengikuti menu pertama yang didaftarkan di kategori itu (data contoh: Soto, Penyetan, Nasi Goreng, Minuman, Donat), dan menu di dalam kategori urut sesuai `idMenu` (`M001`, `M002`, …). Menu baru masuk ke kelompok kategorinya, bukan ke akhir daftar. Seluruh query parameter bersifat opsional dan dapat digabungkan; secara default (ketika `search` dan `kategori` kosong atau tidak dikirim), endpoint mengembalikan **semua menu dari seluruh kategori**.

- **Method:** `GET`
- **Endpoint:** `/api/menus`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional (pada URL, divalidasi `validateQuery(menuQuerySchema)`):**
  | Parameter | Tipe | Default | Contoh URL | Perilaku |
  | :--- | :--- | :--- | :--- | :--- |
  | `search` | `string` | `""` (kosong, tanpa filter nama) | `/api/menus?search=Soto` | Filter substring pada `namaMenu` (*case-insensitive*, di-trim). |
  | `kategori` | `string` | `""` (kosong, semua kategori) | `/api/menus?kategori=Soto` | Filter sama persis (`equals`) pada `kategori` (*case-insensitive*, di-trim). |

  *Contoh kombinasi filter:* `GET /api/menus?search=Ayam&kategori=Soto`

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Daftar menu berhasil diambil",
    "data": [
      {
        "id": "M-7K3P9X2A",
        "name": "Soto Ayam",
        "kategori": "Soto",
        "price": 10000,
        "createdAt": "2026-12-03T05:00:00.000Z",
        "updatedAt": "2026-12-03T05:00:00.000Z"
      }
    ]
  }
  ```
  *(Jika tidak ada menu yang sesuai filter, mengembalikan `200 OK` dengan `"data": []`.)*
- **Error Umum:**
  - `400 Bad Request`: terdapat parameter query di luar `search` dan `kategori`.

---

### 5.3 Detail Menu

Mengambil detail 1 menu berdasarkan `idMenu`.

- **Method:** `GET`
- **Endpoint:** `/api/menus/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:**
  - `id` (`string`, maks. 20 karakter): ID menu, misalnya `M-7K3P9X2A`.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Detail menu berhasil diambil",
    "data": {
      "id": "M-7K3P9X2A",
      "name": "Soto Ayam",
      "kategori": "Soto",
      "price": 10000,
      "createdAt": "2026-12-03T05:00:00.000Z",
      "updatedAt": "2026-12-03T05:00:00.000Z"
    }
  }
  ```
- **Error Umum:**
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: `{ "status": "fail", "message": "Menu dengan ID 'M-TIDAKADA' tidak ditemukan" }`.

---

### 5.4 Perbarui Menu

Memperbarui data menu yang sudah ada menggunakan **payload lengkap** sesuai semantik `PUT`. Seluruh field utama wajib dikirim pada body request. Response mengembalikan data menu terbaru beserta `updatedAt` terbaru tanpa `createdAt`.

- **Method:** `PUT`
- **Endpoint:** `/api/menus/:id`
- **Auth:** Cookie `accessToken` + role `owner`
- **Path Parameter:**
  - `id` (`string`): ID menu yang akan diubah.
- **Request Body** *(seluruh field wajib diisi)*:
  ```json
  {
    "name": "Soto Ayam Spesial",
    "kategori": "Soto",
    "price": 12000
  }
  ```
- **Aturan Validasi (`updateMenuSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `name` | Ya | `string`, trimmed, 1–100 karakter | Harus unik (*case-insensitive*) terhadap menu lain. |
  | `kategori` | Ya | `string`, trimmed, 1–50 karakter | Kategori menu (mis. `Soto`, `Minuman`). |
  | `price` | Ya | `integer`, `>= 0` | Nominal Rupiah tanpa desimal. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Menu berhasil diperbarui",
    "data": {
      "id": "M-7K3P9X2A",
      "name": "Soto Ayam Spesial",
      "kategori": "Soto",
      "price": 12000,
      "updatedAt": "2026-12-03T05:10:00.000Z"
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: salah satu field wajib tidak dikirim atau format tidak valid.
  - `403 Forbidden`: role bukan `owner`.
  - `404 Not Found`: ID menu tidak ditemukan.
  - `409 Conflict`: `name` baru bentrok dengan menu lain.

---

### 5.5 Hapus Menu

Menghapus menu dari katalog. Menu yang **sudah pernah terjual** (dipakai di `penjualan_detail`) tidak dihapus, melainkan dinonaktifkan (`aktif = false`, soft delete) supaya transaksi lama tetap tersambung ke menunya. Menu itu tetap muncul di daftar Kelola Menu dengan status Habis dan bisa diaktifkan lagi lewat `PUT /api/menus/:id`. Menu yang belum pernah terjual dihapus permanen.

- **Method:** `DELETE`
- **Endpoint:** `/api/menus/:id`
- **Auth:** Cookie `accessToken` + role `owner`
- **Path Parameter:**
  - `id` (`string`): ID menu yang akan dihapus.
- **Dampak Relasi Database:**
  Relasi `menus (1) ──< (N) penjualan_detail` menggunakan `ON DELETE SET NULL`, dan `nama_menu` serta `harga_satuan` di-snapshot pada `penjualan_detail`. Karena menu yang sudah terjual hanya dinonaktifkan, `id_menu` di nota lama tidak ikut terhapus.
- **Response `200 OK`:** field `deleted` menunjukkan hasilnya.
  - Menu belum pernah terjual (dihapus permanen):
    ```json
    {
      "status": "success",
      "message": "Menu berhasil dihapus",
      "data": { "id": "M024", "name": "Es jeruk", "kategori": "Minuman", "price": 5000, "aktif": true, "deleted": true, "...": "..." }
    }
    ```
  - Menu sudah pernah terjual (dinonaktifkan):
    ```json
    {
      "status": "success",
      "message": "Menu sudah pernah terjual, jadi dinonaktifkan agar riwayat transaksi tetap utuh",
      "data": { "id": "M001", "name": "Soto ayam", "kategori": "Soto", "price": 10000, "aktif": false, "deleted": false, "...": "..." }
    }
    ```
- **Error Umum:**
  - `403 Forbidden`: role bukan `owner`.
  - `404 Not Found`: ID menu tidak ditemukan.
