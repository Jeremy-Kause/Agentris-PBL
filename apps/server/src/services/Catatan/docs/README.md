# Dokumentasi API Catatan (`services/Catatan`)

Spesifikasi API modul inti **Catatan Transaksi (`Catatan`)** pada `apps/server/src/services/Catatan`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/catatan`, `/penjualan`, dan `/pengeluaran` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `Penjualan` (`penjualan`), `PenjualanDetail` (`penjualan_detail`), `Pengeluaran` (`pengeluaran`), dan relasi ke `Menu` (`menus`) di [prisma/schema.prisma](../../../../prisma/schema.prisma)
- **Generator ID:** Library **`nanoid`** (`customAlphabet`, 8 karakter alfanumerik aman tanpa karakter ambigu):
  - Nota penjualan (`id_transaksi`, `VARCHAR(20)`): `PJ-XXXXXXXX` (contoh: `PJ-7K3P9X2A`)
  - Detail item nota (`id_detail`, `VARCHAR(30)`): `PJ-XXXXXXXX-01`, `PJ-XXXXXXXX-02`, ...
  - Item pengeluaran (`id_pengeluaran`, `VARCHAR(20)`): `PG-XXXXXXXX` (contoh: `PG-4M9W2R7B`)
  - Batch pengeluaran multi-item (`batch_id`, `VARCHAR(36)`): `BATCH-XXXXXXXX` (bernilai `null` jika hanya 1 item)

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi 10 endpoint HTTP (`/catatan`, `/penjualan*`, `/pengeluaran*`), autentikasi `authenticateToken`, serta validasi body (`validate`) dan query (`validateQuery`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `catatanQuerySchema`, `catatanListQuerySchema`, `addPenjualanSchema`, `updatePenjualanSchema`, `addPengeluaranSchema`, dan `updatePengeluaranSchema` memakai `dateOnlySchema` bersama. |
| **Controller** | [controller/catatanController.js](../controller/catatanController.js), [controller/penjualanController.js](../controller/penjualanController.js), [controller/pengeluaranController.js](../controller/pengeluaranController.js) | Handler HTTP terpisah per sub-domain: ringkasan gabungan (`/catatan`), CRUD pemasukan (`/penjualan*`), dan CRUD pengeluaran (`/pengeluaran*`). |
| **Utils** | [utils/catatanFormatter.js](../utils/catatanFormatter.js), [utils/penjualanBuilder.js](../utils/penjualanBuilder.js), [utils/catatanQuery.js](../utils/catatanQuery.js) | Pemetaan response & flattening transaksi, penyusunan detail nota & snapshot harga historis, serta builder filter query. |
| **Repository** | [repositories/penjualanRepository.js](../repositories/penjualanRepository.js), [repositories/pengeluaranRepository.js](../repositories/pengeluaranRepository.js) | Query Prisma terpisah untuk `menus`/`penjualan`/`penjualan_detail` (termasuk `replacePenjualan` dalam `$transaction`) dan `pengeluaran` (`createPengeluaran` dalam `$transaction`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Seluruh endpoint modul `Catatan` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:** Seluruh endpoint (`GET`, `POST`, `PUT`, `DELETE`) dapat diakses oleh semua pengguna terautentikasi (`owner` maupun `staff`).

### Nilai Enum & Konvensi Data
- **Kanal resmi ([`utils/channels.js`](../../../utils/channels.js)):** `sumberPesanan` (pemasukan) dan `kategori` (pengeluaran) memakai kanal resmi `Umum`, `GoFood`, `ShopeeFood` (default `Umum`).
- **Sumber data (`sumberData`):** `aplikasi`, `chat`, `sintetis`, `primer` — input melalui API manual selalu otomatis diisi `'aplikasi'` di Backend.
- **Format waktu:** `tanggal` berformat ketat `YYYY-MM-DD`, `jam` berformat `HH:mm` WIB (`Asia/Jakarta`), dan `createdAt` dalam ISO 8601 UTC.
- **Otoritas kalkulasi di Backend:** Nama menu, `hargaSatuan`, `subtotal`, `totalTransaksi`, `totalBelanja`, dan `sumberData` selalu dihitung/ditetapkan di Backend.

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Catatan |
| :---: | :--- | :--- |
| `200` | `success` | Pengambilan data catatan/penjualan/pengeluaran, detail nota, pembaruan (`PUT`), atau penghapusan (`DELETE`) berhasil. |
| `201` | `success` | Nota penjualan baru atau pengeluaran baru berhasil disimpan (`POST`). |
| `400` | `fail` | Validasi Joi gagal (tanggal bukan `YYYY-MM-DD` / tidak valid, `startDate > endDate`, kanal di luar `Umum`/`GoFood`/`ShopeeFood`, `items` kosong, payload `PUT` tidak lengkap, atau `quantity`/`harga < 1`). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `404` | `fail` | Nota penjualan (`:id`), item detail (`idDetail`), item pengeluaran (`:id`), atau `menuId` tidak ditemukan di database. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Catatan

| Kelompok | Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :--- | :---: | :--- | :--- | :--- |
| Gabungan | [Daftar Catatan Gabungan & Saldo](#51-daftar-catatan-gabungan--saldo) | `GET` | `/api/catatan` | Cookie `accessToken` | Gabungan pemasukan & pengeluaran (1 baris per item) + `balance` (sumber Dashboard & Riwayat). |
| Penjualan | [Tambah Nota Penjualan](#52-tambah-nota-penjualan) | `POST` | `/api/penjualan` | Cookie `accessToken` | Menyimpan 1 nota penjualan dengan harga resmi dari tabel `menus`. |
| Penjualan | [Daftar Nota Penjualan](#53-daftar-nota-penjualan) | `GET` | `/api/penjualan` | Cookie `accessToken` | Daftar nota penjualan beserta `items[]`, `totalPemasukan`, dan `totalTransaksi`. |
| Penjualan | [Detail Nota Penjualan](#54-detail-nota-penjualan) | `GET` | `/api/penjualan/:id` | Cookie `accessToken` | Mengambil detail 1 nota penjualan berdasarkan `idTransaksi`. |
| Penjualan | [Perbarui Nota Penjualan](#55-perbarui-nota-penjualan) | `PUT` | `/api/penjualan/:id` | Cookie `accessToken` | Memperbarui tanggal, sumber pesanan, & seluruh item nota (pertahankan harga historis `idDetail`). |
| Penjualan | [Hapus Nota Penjualan](#56-hapus-nota-penjualan) | `DELETE` | `/api/penjualan/:id` | Cookie `accessToken` | Menghapus nota penjualan beserta seluruh detailnya (`ON DELETE CASCADE`). |
| Pengeluaran | [Tambah Pengeluaran](#57-tambah-pengeluaran) | `POST` | `/api/pengeluaran` | Cookie `accessToken` | Menyimpan 1 atau beberapa item pengeluaran sekaligus dalam 1 transaksi atomik. |
| Pengeluaran | [Daftar Pengeluaran](#58-daftar-pengeluaran) | `GET` | `/api/pengeluaran` | Cookie `accessToken` | Daftar item pengeluaran beserta `totalPengeluaran` dan `totalItem`. |
| Pengeluaran | [Perbarui Pengeluaran](#59-perbarui-pengeluaran) | `PUT` | `/api/pengeluaran/:id` | Cookie `accessToken` | Memperbarui 1 item pengeluaran dengan payload lengkap. |
| Pengeluaran | [Hapus Pengeluaran](#510-hapus-pengeluaran) | `DELETE` | `/api/pengeluaran/:id` | Cookie `accessToken` | Menghapus 1 item pengeluaran secara permanen. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Daftar Catatan Gabungan & Saldo

Mengambil gabungan seluruh catatan pemasukan (diratakan per item detail nota) dan pengeluaran beserta ringkasan `balance`. Diurutkan menurun berdasarkan `tanggal`, lalu `createdAt`. Endpoint ini dipakai langsung oleh halaman **Dashboard** dan **Riwayat**.

- **Method:** `GET`
- **Endpoint:** `/api/catatan`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional (divalidasi `validateQuery(catatanQuerySchema)`):**
  | Parameter | Tipe | Contoh URL | Perilaku |
  | :--- | :--- | :--- | :--- |
  | `startDate` | `string` (`YYYY-MM-DD`) | `/api/catatan?startDate=2026-11-01` | Batas awal tanggal transaksi (inklusif). |
  | `endDate` | `string` (`YYYY-MM-DD`) | `/api/catatan?endDate=2026-12-03` | Batas akhir tanggal transaksi (inklusif; ditolak `400` jika `startDate > endDate`). |
  | `sumberData` | `aplikasi` \| `chat` \| `sintetis` \| `primer` | `/api/catatan?sumberData=aplikasi` | Filter sumber pencatatan data. |
  | `kanal` | `Umum` \| `GoFood` \| `ShopeeFood` | `/api/catatan?kanal=GoFood` | Filter kanal: `namaPembeli` pada pemasukan dan `kategori` pada pengeluaran. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Daftar catatan berhasil diambil",
    "data": {
      "balance": {
        "pemasukan": 8501500,
        "pengeluaran": 3691500,
        "selisih": 4810000
      },
      "transactions": [
        {
          "id": "PJ-7K3P9X2A-01",
          "transaksiId": "PJ-7K3P9X2A",
          "tanggal": "2026-12-03",
          "jam": "12:20",
          "sumberPesanan": "GoFood",
          "menuId": "M-7K3P9X2A",
          "namaItem": "Soto Ayam",
          "jumlah": 3,
          "hargaSatuan": 10000,
          "totalHarga": 30000,
          "tipe": "pemasukan",
          "createdAt": "2026-12-03T05:20:00.000Z"
        },
        {
          "id": "PG-4M9W2R7B",
          "transaksiId": "PG-4M9W2R7B",
          "tanggal": "2026-12-03",
          "jam": "07:20",
          "namaItem": "Ayam 4 kg",
          "kategori": "Umum",
          "keterangan": null,
          "jumlah": 1,
          "totalHarga": 148000,
          "tipe": "pengeluaran",
          "createdAt": "2026-12-03T00:20:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: format tanggal salah, `startDate > endDate`, `kanal` di luar `Umum`/`GoFood`/`ShopeeFood`, atau `page`/`limit` di luar batas. Parameter query yang tidak dikenal diabaikan.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.2 Tambah Nota Penjualan

Menyimpan 1 nota penjualan beserta rincian itemnya. Backend otomatis mengambil `namaMenu` & `harga` resmi dari tabel `menus`, menghitung `subtotal` & `totalTransaksi`, membuat ID nota `PJ-XXXXXXXX` & detail `PJ-XXXXXXXX-01` dst., serta menetapkan `sumberData = "aplikasi"`.

- **Method:** `POST`
- **Endpoint:** `/api/penjualan`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request Body:**
  ```json
  {
    "tanggal": "2026-12-03",
    "sumberPesanan": "Umum",
    "items": [
      { "menuId": "M-7K3P9X2A", "quantity": 2 },
      { "menuId": "M-9B4C6D8E", "quantity": 2 }
    ]
  }
  ```
- **Aturan Validasi (`addPenjualanSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `tanggal` | Ya | `string`, format ketat `YYYY-MM-DD` (kalender valid) | Tanggal transaksi. |
  | `sumberPesanan` | Tidak | `Umum` \| `GoFood` \| `ShopeeFood` | Default `'Umum'`. |
  | `items` | Ya | `array` (minimal 1 elemen) | Setiap elemen wajib memuat `menuId` (`string`, maks. 20 karakter, ada di tabel `menus`) dan `quantity` (`integer >= 1`). |

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "Pesanan berhasil disimpan",
    "data": {
      "idTransaksi": "PJ-7K3P9X2A",
      "tanggal": "2026-12-03",
      "jam": "12:20",
      "sumberPesanan": "Umum",
      "sumberData": "aplikasi",
      "totalItem": 4,
      "totalTransaksi": 26000,
      "items": [
        { "idDetail": "PJ-7K3P9X2A-01", "menuId": "M-7K3P9X2A", "name": "Soto Ayam", "price": 10000, "quantity": 2, "subtotal": 20000 },
        { "idDetail": "PJ-7K3P9X2A-02", "menuId": "M-9B4C6D8E", "name": "Teh Es", "price": 3000, "quantity": 2, "subtotal": 6000 }
      ],
      "createdAt": "2026-12-03T05:20:00.000Z"
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: `{ "status": "fail", "message": "Menu dengan ID '...' tidak ditemukan" }`.

---

### 5.3 Daftar Nota Penjualan

Mengambil daftar pemasukan terkelompok per nota lengkap dengan rincian `items[]`, diurutkan menurun berdasarkan `tanggal`, lalu `createdAt`, lalu `idTransaksi` (supaya urutan antarhalaman stabil).

- **Method:** `GET`
- **Endpoint:** `/api/penjualan`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional (`catatanListQuerySchema`):** `startDate`, `endDate`, `sumberData`, dan `kanal` seperti di [§5.1](#51-daftar-catatan-gabungan--saldo), ditambah pagination:
  | Parameter | Tipe & Batasan | Bawaan | Perilaku |
  | :--- | :--- | :---: | :--- |
  | `page` | `integer` ≥ 1 | `1` | Nomor halaman. |
  | `limit` | `integer` 1–100 | `20` | Jumlah data per halaman. |

  Tanpa `page` dan `limit`, semua data dalam filter dikirim sekaligus dan respons tidak memuat `pagination` (perilaku lama, dipakai dasbor dan Riwayat). Jika salah satunya dikirim, respons menambahkan `pagination: { page, limit, total, totalPages }`; total ringkasan tetap dihitung dari seluruh data dalam filter, bukan hanya halaman itu.
- **Contoh:** `/api/penjualan?kanal=GoFood&page=1&limit=20`
- **Response `200 OK`** (tanpa `page`/`limit`; dengan pagination ditambah `"pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }` di dalam `data`):
  ```json
  {
    "status": "success",
    "message": "Daftar pemasukan berhasil diambil",
    "data": {
      "totalPemasukan": 26000,
      "totalTransaksi": 1,
      "pemasukan": [
        {
          "idTransaksi": "PJ-7K3P9X2A",
          "tanggal": "2026-12-03",
          "jam": "12:20",
          "sumberPesanan": "Umum",
          "sumberData": "aplikasi",
          "totalItem": 4,
          "totalTransaksi": 26000,
          "items": [
            { "idDetail": "PJ-7K3P9X2A-01", "menuId": "M-7K3P9X2A", "name": "Soto Ayam", "price": 10000, "quantity": 2, "subtotal": 20000 },
            { "idDetail": "PJ-7K3P9X2A-02", "menuId": "M-9B4C6D8E", "name": "Teh Es", "price": 3000, "quantity": 2, "subtotal": 6000 }
          ],
          "createdAt": "2026-12-03T05:20:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: format tanggal salah, `startDate > endDate`, `kanal` di luar `Umum`/`GoFood`/`ShopeeFood`, atau `page`/`limit` di luar batas. Parameter query yang tidak dikenal diabaikan.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.4 Detail Nota Penjualan

Mengambil detail 1 nota penjualan berdasarkan `idTransaksi`.

- **Method:** `GET`
- **Endpoint:** `/api/penjualan/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:** `id` (`idTransaksi`, mis. `PJ-7K3P9X2A`).
- **Response `200 OK`:** Mengembalikan `status: "success"`, `message: "Detail pemasukan berhasil diambil"`, dan `data` berbentuk 1 objek nota seperti pada `POST /api/penjualan`.
- **Error Umum:**
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: `{ "status": "fail", "message": "Transaksi '...' tidak ditemukan" }`.

---

### 5.5 Perbarui Nota Penjualan

Mengganti tanggal, sumber pesanan, dan seluruh item nota dalam 1 transaksi atomik (`replacePenjualan`). `totalTransaksi` dan `subtotal` dihitung ulang di Backend.
- **Item lama** dikirim dengan `idDetail` → mempertahankan `namaMenu` & `hargaSatuan` historis saat nota dulu dibuat.
- **Item baru** dikirim dengan `menuId` → memakai `namaMenu` & `harga` menu terbaru dari tabel `menus`.

- **Method:** `PUT`
- **Endpoint:** `/api/penjualan/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:** `id` (`idTransaksi`).
- **Request Body** *(payload lengkap)*:
  ```json
  {
    "tanggal": "2026-12-03",
    "sumberPesanan": "ShopeeFood",
    "items": [
      { "idDetail": "PJ-7K3P9X2A-01", "quantity": 3 },
      { "menuId": "M-5F6G7H8J", "quantity": 1 }
    ]
  }
  ```
- **Aturan Validasi (`updatePenjualanSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `tanggal` | Ya | `string`, format ketat `YYYY-MM-DD` (kalender valid) | Tanggal transaksi. |
  | `sumberPesanan` | Tidak | `Umum` \| `GoFood` \| `ShopeeFood` | Default `'Umum'`. |
  | `items` | Ya | `array` (minimal 1 elemen) | Tiap elemen wajib memiliki `idDetail` (maks. 30 karakter) **atau** `menuId` (maks. 20 karakter), serta `quantity` (`integer >= 1`). |

- **Response `200 OK`:** `{ "status": "success", "message": "Nota berhasil diperbarui", "data": { ...format nota GET /api/penjualan/:id } }`.
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: nota, `idDetail`, atau `menuId` tidak ditemukan.

---

### 5.6 Hapus Nota Penjualan

Menghapus nota penjualan beserta seluruh baris `penjualan_detail`-nya secara otomatis (`ON DELETE CASCADE`).

- **Method:** `DELETE`
- **Endpoint:** `/api/penjualan/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:** `id` (`idTransaksi`).
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Nota berhasil dihapus"
  }
  ```
- **Error Umum:**
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: nota tidak ditemukan.

---

### 5.7 Tambah Pengeluaran

Menyimpan 1 atau beberapa item pengeluaran dalam 1 transaksi atomik (`prisma.$transaction`). Jika `items.length > 1`, backend otomatis mengisi `batchId` (`BATCH-XXXXXXXX`); jika hanya 1 item, `batchId` bernilai `null`. Seluruh item dalam 1 request memakai `kategori` yang sama.

- **Method:** `POST`
- **Endpoint:** `/api/pengeluaran`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request Body:**
  ```json
  {
    "tanggal": "2026-12-03",
    "kategori": "Umum",
    "items": [
      { "item": "Ayam 2 kilo", "harga": 74000 },
      { "item": "Bumbu racik", "harga": 15000, "keterangan": "Pasar pagi" }
    ]
  }
  ```
- **Aturan Validasi (`addPengeluaranSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `tanggal` | Ya | `string`, format ketat `YYYY-MM-DD` (kalender valid) | Tanggal pengeluaran. |
  | `kategori` | Tidak | `Umum` \| `GoFood` \| `ShopeeFood` | Default `'Umum'`. |
  | `items` | Ya | `array` (minimal 1 elemen) | Tiap elemen: `item` (wajib, 1–150 karakter), `harga` (wajib, integer `>= 1`), `keterangan` (opsional, string/`""`/`null`). |

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "Pengeluaran berhasil disimpan",
    "data": {
      "batchId": "BATCH-8N2Q4V6Y",
      "tanggal": "2026-12-03",
      "jam": "08:15",
      "kategori": "Umum",
      "sumberData": "aplikasi",
      "totalItem": 2,
      "totalBelanja": 89000,
      "records": [
        {
          "idPengeluaran": "PG-4M9W2R7B",
          "batchId": "BATCH-8N2Q4V6Y",
          "tanggal": "2026-12-03",
          "jam": "08:15",
          "item": "Ayam 2 kilo",
          "kategori": "Umum",
          "keterangan": null,
          "harga": 74000,
          "sumberData": "aplikasi",
          "createdAt": "2026-12-03T01:15:00.000Z"
        },
        {
          "idPengeluaran": "PG-6T3K9P2X",
          "batchId": "BATCH-8N2Q4V6Y",
          "tanggal": "2026-12-03",
          "jam": "08:15",
          "item": "Bumbu racik",
          "kategori": "Umum",
          "keterangan": "Pasar pagi",
          "harga": 15000,
          "sumberData": "aplikasi",
          "createdAt": "2026-12-03T01:15:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.8 Daftar Pengeluaran

Mengambil daftar item pengeluaran beserta ringkasan `totalPengeluaran` dan `totalItem`, diurutkan menurun berdasarkan `tanggal`, lalu `createdAt`, lalu `idPengeluaran`.

- **Method:** `GET`
- **Endpoint:** `/api/pengeluaran`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional (`catatanListQuerySchema`):** `startDate`, `endDate`, `sumberData`, dan `kanal` seperti di [§5.1](#51-daftar-catatan-gabungan--saldo), ditambah pagination:
  | Parameter | Tipe & Batasan | Bawaan | Perilaku |
  | :--- | :--- | :---: | :--- |
  | `page` | `integer` ≥ 1 | `1` | Nomor halaman. |
  | `limit` | `integer` 1–100 | `20` | Jumlah data per halaman. |

  Tanpa `page` dan `limit`, semua data dalam filter dikirim sekaligus dan respons tidak memuat `pagination` (perilaku lama, dipakai dasbor dan Riwayat). Jika salah satunya dikirim, respons menambahkan `pagination: { page, limit, total, totalPages }`; total ringkasan tetap dihitung dari seluruh data dalam filter, bukan hanya halaman itu.
- **Contoh:** `/api/pengeluaran?kanal=Umum&page=2&limit=10`
- **Response `200 OK`** (tanpa `page`/`limit`; dengan pagination ditambah `pagination` di dalam `data`):
  ```json
  {
    "status": "success",
    "message": "Daftar pengeluaran berhasil diambil",
    "data": {
      "totalPengeluaran": 89000,
      "totalItem": 2,
      "pengeluaran": [
        {
          "idPengeluaran": "PG-4M9W2R7B",
          "batchId": "BATCH-8N2Q4V6Y",
          "tanggal": "2026-12-03",
          "jam": "08:15",
          "item": "Ayam 2 kilo",
          "kategori": "Umum",
          "keterangan": null,
          "harga": 74000,
          "sumberData": "aplikasi",
          "createdAt": "2026-12-03T01:15:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: format tanggal salah, `startDate > endDate`, `kanal` di luar `Umum`/`GoFood`/`ShopeeFood`, atau `page`/`limit` di luar batas. Parameter query yang tidak dikenal diabaikan.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.9 Perbarui Pengeluaran

Memperbarui 1 item pengeluaran menggunakan **payload lengkap** (`tanggal`, `kategori`, `item`, `harga` wajib diisi; `keterangan` opsional) agar selaras dengan semantik `PUT` pada `Menus` dan `Penjualan`.

- **Method:** `PUT`
- **Endpoint:** `/api/pengeluaran/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:** `id` (`idPengeluaran`, mis. `PG-4M9W2R7B`).
- **Request Body** *(seluruh field utama wajib diisi)*:
  ```json
  {
    "tanggal": "2026-12-03",
    "kategori": "GoFood",
    "item": "Kemasan GoFood",
    "harga": 25000,
    "keterangan": "Kemasan pesanan online"
  }
  ```
- **Aturan Validasi (`updatePengeluaranSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `tanggal` | Ya | `string`, format ketat `YYYY-MM-DD` (kalender valid) | Tanggal pengeluaran. |
  | `kategori` | Ya | `Umum` \| `GoFood` \| `ShopeeFood` | Kanal pengeluaran. |
  | `item` | Ya | `string`, trimmed, 1–150 karakter | Nama barang/biaya. |
  | `harga` | Ya | `integer >= 1` | Nominal Rupiah tanpa desimal. |
  | `keterangan` | Tidak | `string`, `""`, atau `null` | Disimpan `null` bila kosong. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Pengeluaran berhasil diperbarui",
    "data": {
      "idPengeluaran": "PG-4M9W2R7B",
      "batchId": "BATCH-8N2Q4V6Y",
      "tanggal": "2026-12-03",
      "jam": "08:15",
      "item": "Kemasan GoFood",
      "kategori": "GoFood",
      "keterangan": "Kemasan pesanan online",
      "harga": 25000,
      "sumberData": "aplikasi",
      "createdAt": "2026-12-03T01:15:00.000Z"
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: field wajib tidak lengkap atau format salah.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: `{ "status": "fail", "message": "Pengeluaran '...' tidak ditemukan" }`.

---

### 5.10 Hapus Pengeluaran

Menghapus 1 item pengeluaran secara permanen dari tabel `pengeluaran`.

- **Method:** `DELETE`
- **Endpoint:** `/api/pengeluaran/:id`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Path Parameter:** `id` (`idPengeluaran`).
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Pengeluaran berhasil dihapus"
  }
  ```
- **Error Umum:**
  - `401 Unauthorized`: belum login / token tidak valid.
  - `404 Not Found`: item pengeluaran tidak ditemukan.
