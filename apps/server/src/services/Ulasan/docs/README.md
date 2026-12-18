# Dokumentasi API Ulasan (`services/Ulasan`)

Spesifikasi API modul **Ulasan Pelanggan & Sentimen (`Ulasan`)** pada `apps/server/src/services/Ulasan`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/ulasan` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Model Database:** `Ulasan` (tabel `ulasan` di [prisma/schema.prisma](../../../../prisma/schema.prisma))
- **Generator ID:** Library **`nanoid`** (`customAlphabet`) dengan format prefix `REV-` + 8 karakter alfanumerik aman (contoh: `REV-7K3P9X2A`, kolom `id_ulasan` bertipe `VARCHAR(20)`).
- **Integrasi AI Service:** Saat `POST /api/ulasan`, backend meneruskan batch ulasan ke `${AI_SERVICE_URL}/sentiment` (timeout 8 detik). Analisis sentimen sepenuhnya ditangani tim AI; jika AI Service belum siap/timeout, ulasan tetap disimpan dengan `sentimen: null` dan `confidence: null`.

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint HTTP (`/ulasan`, `/ulasan/:id`), autentikasi `authenticateToken`, otorisasi `authorizeRole('owner')` untuk `DELETE`, serta validasi body (`validate`) dan query (`validateQuery`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `ulasanQuerySchema` dan `addUlasanSchema` memakai `dateOnlySchema` bersama (`YYYY-MM-DD`). |
| **Controller** | [controller/ulasanController.js](../controller/ulasanController.js) | Orkestrasi HTTP (`getUlasan`, `addUlasan`, `deleteUlasan`), lempar exception, dan kirim response. |
| **Utils** | [utils/ulasanFormatter.js](../utils/ulasanFormatter.js), [utils/sentimentClient.js](../utils/sentimentClient.js) | Pemetaan `formatUlasan`, kalkulasi `buildUlasanSummary`, serta klien HTTP ke AI Service `/sentiment` (timeout 8 detik & fallback `null`). |
| **Repository** | [repositories/ulasanRepository.js](../repositories/ulasanRepository.js) | Query Prisma ke tabel `ulasan` (`findAllUlasan`, `createManyUlasan` via `$transaction`, `findUlasanById`, `deleteUlasanById`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Seluruh endpoint `/api/ulasan*` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:**
  - `GET /api/ulasan`, `POST /api/ulasan` → semua user terautentikasi (`owner` maupun `staff`).
  - `DELETE /api/ulasan/:id` → khusus role `owner` (`authorizeRole('owner')`). Role lain menerima `403`.

### Nilai Enum Resmi
- **Kode `sumber`:** `google_maps`, `gofood`, `shopeefood`, `manual` *(Frontend menampilkan label: Google Maps, GoFood, ShopeeFood, Manual)*.
- **Label `sentimen`:** `positif`, `netral`, `negatif` *(atau `null` bila belum dianalisis oleh AI Service)*.

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Ulasan |
| :---: | :--- | :--- |
| `200` | `success` | Pengambilan daftar + ringkasan ulasan (`GET`) atau penghapusan ulasan (`DELETE`) berhasil. |
| `201` | `success` | 1–50 ulasan baru berhasil disimpan (`POST /api/ulasan`). |
| `400` | `fail` | Validasi Joi gagal (format tanggal bukan `YYYY-MM-DD`, `startDate > endDate`, `isiUlasan < 5` karakter, `rating` di luar `1–5`, `sumber`/`sentimen` tidak valid, atau jumlah `reviews` di luar `1–50`). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `403` | `fail` | User bukan `owner` mencoba mengakses `DELETE /api/ulasan/:id`. |
| `404` | `fail` | Ulasan dengan `:id` tidak ditemukan saat menghapus. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Ulasan

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Tambah Ulasan](#51-tambah-ulasan) | `POST` | `/api/ulasan` | Cookie `accessToken` | Menyimpan 1–50 ulasan dengan ID `nanoid` (`REV-XXXXXXXX`) + meminta analisis sentimen ke AI Service (`/sentiment`). |
| [Daftar & Ringkasan Ulasan](#52-daftar--ringkasan-ulasan) | `GET` | `/api/ulasan` | Cookie `accessToken` | Mengambil daftar ulasan beserta ringkasan sentimen & rata-rata rating (mendukung filter query URL). |
| [Hapus Ulasan](#53-hapus-ulasan) | `DELETE` | `/api/ulasan/:id` | Cookie `accessToken` + role `owner` | Menghapus 1 ulasan secara permanen berdasarkan ID (`idUlasan`). |

*(Tidak ada endpoint `PUT /api/ulasan/:id` karena ulasan merupakan data historis pelanggan; kesalahan input cukup dihapus dan dimasukkan ulang.)*

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Tambah Ulasan

Menyimpan 1 hingga 50 ulasan dalam 1 transaksi database (`prisma.$transaction`). ID setiap ulasan dibuat otomatis memakai library **`nanoid`** berformat `REV-` + 8 karakter alfanumerik aman (contoh: `REV-7K3P9X2A`).

- **Method:** `POST`
- **Endpoint:** `/api/ulasan`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request Body:**
  ```json
  {
    "reviews": [
      {
        "sumber": "google_maps",
        "namaPelanggan": "Budi Santoso",
        "rating": 5,
        "isiUlasan": "Soto ayamnya gurih dan porsinya pas.",
        "tanggal": "2026-12-03"
      }
    ]
  }
  ```
- **Aturan Validasi (`addUlasanSchema`):**
  Array `reviews` wajib berisi **1–50 elemen**:
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `sumber` | Tidak | `google_maps` \| `gofood` \| `shopeefood` \| `manual` | Default `'manual'`. |
  | `namaPelanggan` | Tidak | `string` (trimmed), maks. 100 karakter, `""`, atau `null` | String kosong `""` disimpan sebagai `null`. |
  | `rating` | Tidak | `integer` `1–5` atau `null` | Boleh dikosongkan (`null`). |
  | `isiUlasan` | Ya | `string`, trimmed, 5–2000 karakter | Teks ulasan yang diteruskan ke model AI sentimen. |
  | `tanggal` | Ya | `string`, format ketat `YYYY-MM-DD` (kalender valid) | Tanggal ulasan dicatat. |

- **Response `201 Created`:**
  ```json
  {
    "status": "success",
    "message": "1 ulasan berhasil disimpan",
    "data": {
      "saved": [
        {
          "id": "REV-7K3P9X2A",
          "sumber": "google_maps",
          "namaPelanggan": "Budi Santoso",
          "rating": 5,
          "isiUlasan": "Soto ayamnya gurih dan porsinya pas.",
          "sentimen": "positif",
          "confidence": 0.94,
          "tanggal": "2026-12-03",
          "createdAt": "2026-12-03T05:20:00.000Z"
        }
      ]
    }
  }
  ```
  *(Jika AI Service belum aktif / timeout 8 detik, ulasan tetap berhasil disimpan dengan `"sentimen": null` dan `"confidence": null`.)*
- **Error Umum:**
  - `400 Bad Request`: validasi field gagal (mis. `tanggal` bukan `YYYY-MM-DD`, `isiUlasan` < 5 karakter, atau `reviews` kosong).
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.2 Daftar & Ringkasan Ulasan

Mengambil daftar ulasan beserta ringkasan statistik sentimen & rata-rata rating (`summary`), diurutkan menurun berdasarkan `tanggalUlasan` (`desc`), lalu `createdAt` (`desc`). Belum memakai pagination.

- **Method:** `GET`
- **Endpoint:** `/api/ulasan`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional (pada URL, divalidasi `validateQuery(ulasanQuerySchema)`):**
  | Parameter | Tipe | Contoh URL | Perilaku |
  | :--- | :--- | :--- | :--- |
  | `startDate` | `string` (`YYYY-MM-DD`) | `/api/ulasan?startDate=2026-11-01` | Batas awal tanggal ulasan (inklusif). |
  | `endDate` | `string` (`YYYY-MM-DD`) | `/api/ulasan?endDate=2026-12-03` | Batas akhir tanggal ulasan (inklusif; ditolak `400` jika `startDate > endDate`). |
  | `sentimen` | `positif` \| `netral` \| `negatif` | `/api/ulasan?sentimen=positif` | Filter berdasarkan hasil klasifikasi sentimen. |
  | `sumber` | `google_maps` \| `gofood` \| `shopeefood` \| `manual` | `/api/ulasan?sumber=gofood` | Filter berdasarkan kanal sumber ulasan. |
  | `search` | `string` (maks. 100 karakter) | `/api/ulasan?search=soto` | Pencarian substring (*case-insensitive*) di `isiUlasan` atau `namaPelanggan`. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Daftar ulasan berhasil diambil",
    "data": {
      "summary": {
        "total": 12,
        "positif": 8,
        "netral": 0,
        "negatif": 3,
        "belumDianalisis": 1,
        "positifPct": 67,
        "netralPct": 0,
        "negatifPct": 25,
        "averageRating": 4.2
      },
      "reviews": [
        {
          "id": "REV-7K3P9X2A",
          "sumber": "google_maps",
          "namaPelanggan": "Budi Santoso",
          "rating": 5,
          "isiUlasan": "Soto ayamnya gurih dan porsinya pas.",
          "sentimen": "positif",
          "confidence": 0.94,
          "tanggal": "2026-12-03",
          "createdAt": "2026-12-03T05:20:00.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: format tanggal tidak `YYYY-MM-DD`, `startDate > endDate`, atau nilai filter tidak valid.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.3 Hapus Ulasan

Menghapus 1 ulasan secara permanen dari tabel `ulasan`.

- **Method:** `DELETE`
- **Endpoint:** `/api/ulasan/:id`
- **Auth:** Cookie `accessToken` + role `owner`
- **Path Parameter:**
  - `id` (`string`, maks. 20 karakter): ID ulasan, misalnya `REV-7K3P9X2A`.
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Ulasan berhasil dihapus"
  }
  ```
- **Error Umum:**
  - `401 Unauthorized`: belum login / token tidak valid.
  - `403 Forbidden`: role bukan `owner`.
  - `404 Not Found`: `{ "status": "fail", "message": "Ulasan 'REV-TIDAKADA' tidak ditemukan" }`.

---

## 6. Kontrak Internal Backend ↔ AI Service (`POST /sentiment`)

Analisis sentimen ulasan ditangani sepenuhnya oleh **tim AI** pada layanan internal `${AI_SERVICE_URL}/sentiment` (status `Rencana`; lihat juga [peta endpoint AI Service](../../../../../../docs/API_CONTRACT.md#52-ringkasan-seluruh-endpoint)). Backend mengirim batch ulasan dengan batas waktu **8 detik** (`SENTIMENT_TIMEOUT_MS = 8000`) lalu menyimpan `sentiment` dan `confidence` langsung ke database.

- **Method & Endpoint Internal:** `POST http://localhost:8000/sentiment`
- Backend mengirim header `X-API-Key` berisi nilai `AI_INTERNAL_API_KEY` yang sama dengan ai-service.
- **Request Body (dikirim Backend ke AI Service):**
  ```json
  {
    "reviews": [
      {
        "id": "REV-7K3P9X2A",
        "text": "Soto ayamnya gurih dan porsinya pas."
      }
    ]
  }
  ```
- **Response `200 OK` (diharapkan Backend dari AI Service):**
  ```json
  {
    "results": [
      {
        "id": "REV-7K3P9X2A",
        "sentiment": "positif",
        "confidence": 0.94
      }
    ],
    "summary": {
      "positif": 1,
      "netral": 0,
      "negatif": 0
    }
  }
  ```
  - Field yang dibaca Backend dari setiap elemen `results`: `id` (dicocokkan dengan `idUlasan`), `sentiment` (`"positif"` | `"netral"` | `"negatif"`), dan `confidence` (`0.0`–`1.0`).
  - Jika `AI_SERVICE_URL` belum diisi, AI Service mengembalikan status non-2xx, atau melewati timeout 8 detik, Backend otomatis menyimpan ulasan dengan `sentimen: null` dan `confidence: null` tanpa menggagalkan penyimpanan ulasan.
