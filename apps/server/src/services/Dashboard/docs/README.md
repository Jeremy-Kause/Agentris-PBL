# Dokumentasi API Dashboard (`services/Dashboard`)

Spesifikasi API modul **Dashboard (`Dashboard`)** pada `apps/server/src/services/Dashboard`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/dashboard` (terdaftar di [src/routes/index.js](../../../routes/index.js) dan di-mount pada `/api` di [src/index.js](../../../index.js))
- **Sumber Tabel Database (Read-Only):** `penjualan`, `penjualan_detail`, `pengeluaran`, dan `ulasan` di [prisma/schema.prisma](../../../../prisma/schema.prisma) — tanpa tabel/migrasi tambahan.
- **Strategi Agregasi:** Seluruh 6 query ringkasan dijalankan **paralel** (`Promise.all`) menggunakan kolom minimal dan agregasi langsung di PostgreSQL (`groupBy`, `take: 5`), dengan resolusi tanggal & slot waktu berbasis zona waktu **WIB (`Asia/Jakarta`)**.

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint `GET /dashboard`, autentikasi `authenticateToken`, dan validasi query (`validateQuery`). |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `dashboardQuerySchema` menggunakan `dateOnlySchema` bersama (`period`, serta `startDate` & `endDate` wajib `YYYY-MM-DD` saat `period=custom`). |
| **Controller** | [controller/dashboardController.js](../controller/dashboardController.js) | Orkestrasi HTTP `getDashboard` (resolusi filter, pemanggilan paralel repository, dan pengiriman response). |
| **Utils** | [utils/periodResolver.js](../utils/periodResolver.js), [utils/chartBuilder.js](../utils/chartBuilder.js), [utils/summaryBuilder.js](../utils/summaryBuilder.js) | Resolusi periode WIB, pembentukan 4 mode grafik adaptif (`chart`), serta kalkulasi `balance`, `highlights`, `topMenus` (5), `recentTransactions` (5), dan `sentiment`. |
| **Repository** | [repositories/dashboardRepository.js](../repositories/dashboardRepository.js) | 6 query Prisma ringan (`findPenjualanSummaryRows`, `findPengeluaranSummaryRows`, `findTopMenus`, `findRecentPenjualanItems`, `findRecentPengeluaranItems`, `findSentimentCounts`). |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Endpoint `/api/dashboard` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:** Dapat diakses oleh seluruh pengguna terautentikasi (`owner` maupun `staff`).

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul Dashboard |
| :---: | :--- | :--- |
| `200` | `success` | Ringkasan dashboard berhasil dihitung dan diambil. |
| `400` | `fail` | Validasi Joi gagal (`period` di luar daftar, `period=custom` tanpa `startDate`/`endDate`, format tanggal bukan `YYYY-MM-DD`, tanggal kalender tidak valid, atau `startDate > endDate`). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |

---

## 4. Ringkasan Fitur & Endpoint Dashboard

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Ringkasan Dashboard](#51-ringkasan-dashboard) | `GET` | `/api/dashboard` | Cookie `accessToken` | Mengambil agregasi saldo, highlights nota, grafik adaptif, 5 menu terlaris, 5 transaksi terbaru, dan ringkasan sentimen ulasan dalam 1 request. |
| [Riwayat Transaksi](#52-riwayat-transaksi-rencana) *(Rencana)* | `GET` | `/api/riwayat` | Cookie `accessToken` | Riwayat transaksi gabungan dengan filter tipe dan pagination. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Ringkasan Dashboard

Kolom `balance.selisih` ditampilkan sebagai **Sisa Pemasukan** pada dasbor dan riwayat. Nilainya sama dengan `pemasukan - pengeluaran` untuk periode yang dipilih.

Mengambil seluruh data agregasi halaman **Dashboard** dalam satu panggilan API untuk periode waktu tertentu (mengacu ke zona waktu WIB `Asia/Jakarta`). Jumlah item `topMenus` dan `recentTransactions` ditetapkan masing-masing maksimal **5 item**.

- **Method:** `GET`
- **Endpoint:** `/api/dashboard`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter (divalidasi `validateQuery(dashboardQuerySchema)`):**
  | Parameter | Wajib | Tipe & Nilai Valid | Default | Keterangan |
  | :--- | :---: | :--- | :--- | :--- |
  | `period` | Tidak | `hari` \| `minggu` \| `bulan` \| `tahun` \| `custom` | `minggu` | Rentang periode prasetel (WIB) atau kustom. |
  | `startDate` | Wajib jika `period=custom` | `string` (`YYYY-MM-DD`, kalender valid) | Dihitung dari `period` | Batas awal tanggal (inklusif). |
  | `endDate` | Wajib jika `period=custom` | `string` (`YYYY-MM-DD`, kalender valid) | Hari ini (WIB) | Batas akhir tanggal (inklusif; ditolak `400` jika `startDate > endDate`). |

- **Pemetaan Rentang Tanggal (`data.filter`):**
  - `hari` → hari ini WIB (`1 hari`)
  - `minggu` → 7 hari terakhir (hari ini − 6 hari s.d. hari ini)
  - `bulan` → bulan kalender berjalan dalam WIB, dari tanggal 1 sampai tanggal terakhir (28, 29, 30, atau 31). Februari 2024 berakhir pada tanggal 29 dan Februari 2026 berakhir pada tanggal 28.
  - `tahun` → `YYYY-01-01` s.d. hari ini (tahun berjalan)
  - `custom` → sesuai `startDate` s.d. `endDate`

- **Aturan Grafik Adaptif (`data.chart`):**
  | Kondisi Rentang | `chart.type` | `chart.granularity` | Keterangan `series` |
  | :--- | :---: | :---: | :--- |
  | `hari` atau `custom` (`1` hari) | `"bar"` | `"time_slot"` | 4 slot WIB (`Pagi`, `Siang`, `Sore`, `Malam`); mengembalikan `[]` bila belum ada transaksi sama sekali pada hari itu. |
  | `minggu` atau `custom` (`2–14` hari) | `"bar"` | `"day"` | 1 titik per hari (`label`: hari singkat utk `minggu`, tanggal singkat utk `custom`), maks. 15 hari. |
  | `bulan` atau `custom` (`15–62` hari) | `"area"` | `"day"` | 1 titik per hari (`label`: tanggal singkat `3 Des`), maks. 62 hari. |
  | `tahun` atau `custom` (`> 62` hari) | `"bar"` | `"month"` | 1 titik per bulan (`label`: `Jan`–`Des`), termasuk bulan tanpa transaksi. |

- **Contoh Request URL:**
  - `GET /api/dashboard` *(default `period=minggu`)*
  - `GET /api/dashboard?period=hari`
  - `GET /api/dashboard?period=custom&startDate=2026-11-01&endDate=2026-12-03`

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Ringkasan dashboard berhasil diambil",
    "data": {
      "filter": {
        "period": "minggu",
        "startDate": "2026-11-27",
        "endDate": "2026-12-03"
      },
      "balance": {
        "pemasukan": 3180000,
        "pengeluaran": 1119000,
        "selisih": 2061000
      },
      "highlights": {
        "totalNota": 142,
        "averageOrderValue": 22394,
        "maxDailyNota": 28,
        "busiestDates": ["2026-12-03"]
      },
      "chart": {
        "type": "bar",
        "granularity": "day",
        "series": [
          {
            "key": "2026-11-27",
            "label": "Jum",
            "fullDate": "Jumat, 27 Nov 2026",
            "pemasukan": 483000,
            "pengeluaran": 240000
          },
          {
            "key": "2026-12-03",
            "label": "Kam",
            "fullDate": "Kamis, 3 Des 2026",
            "pemasukan": 791000,
            "pengeluaran": 224000
          }
        ]
      },
      "topMenus": [
        { "rank": 1, "name": "Soto Ayam", "sold": 86, "revenue": 860000 },
        { "rank": 2, "name": "Teh Es", "sold": 79, "revenue": 237000 }
      ],
      "recentTransactions": [
        {
          "id": "PJ-7K3P9X2A-01",
          "transaksiId": "PJ-7K3P9X2A",
          "tanggal": "2026-12-03",
          "jam": "20:10",
          "namaItem": "Teh Es",
          "jumlah": 12,
          "totalHarga": 36000,
          "tipe": "pemasukan",
          "createdAt": "2026-12-03T13:10:00.000Z"
        }
      ],
      "sentiment": {
        "total": 8,
        "positif": 5,
        "negatif": 2,
        "netral": 1,
        "belumDianalisis": 0,
        "positifPct": 63,
        "negatifPct": 25,
        "netralPct": 13
      }
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: `period` tidak valid, `startDate`/`endDate` tidak dikirim saat `period=custom`, format tanggal bukan `YYYY-MM-DD`, atau `startDate > endDate`.
  - `401 Unauthorized`: belum login / token tidak valid.

---

### 5.2 Riwayat Transaksi *(Rencana)*

> **Status: `Rencana`.** Endpoint ini belum diimplementasikan. Halaman Riwayat di Frontend saat ini memakai [`GET /api/catatan`](../../Catatan/docs/README.md#51-daftar-catatan-gabungan--saldo).

Mengambil riwayat transaksi gabungan (pemasukan & pengeluaran) beserta ringkasan `balance` dan pagination.

- **Method:** `GET`
- **Endpoint:** `/api/riwayat`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional:**
  | Parameter | Tipe & Nilai Valid | Default | Keterangan |
  | :--- | :--- | :--- | :--- |
  | `period` | Sama dengan `period` pada [§5.1](#51-ringkasan-dashboard) | `bulan` | Rentang periode (WIB). |
  | `startDate` | `string` (`YYYY-MM-DD`) | Dihitung dari `period` | Batas awal tanggal (inklusif). |
  | `endDate` | `string` (`YYYY-MM-DD`) | Hari ini (WIB) | Batas akhir tanggal (inklusif). |
  | `type` | `semua` \| `pemasukan` \| `pengeluaran` | `semua` | Filter tipe transaksi. |
  | `page` | `integer >= 1` | `1` | Halaman data. |
  | `limit` | `integer`, maks. `200` | `50` | Jumlah baris per halaman. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Riwayat transaksi berhasil diambil",
    "data": {
      "filter": {
        "period": "bulan",
        "startDate": "2026-11-04",
        "endDate": "2026-12-03",
        "type": "semua"
      },
      "balance": {
        "pemasukan": 8501500,
        "pengeluaran": 3691500,
        "selisih": 4810000
      },
      "transactions": [
        {
          "id": "PJ-01148-01",
          "transaksiId": "PJ-01148",
          "tanggal": "2026-12-03",
          "jam": "12:20",
          "namaItem": "Soto Ayam",
          "jumlah": 3,
          "totalHarga": 30000,
          "tipe": "pemasukan"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 50,
        "total": 142,
        "totalPages": 3
      }
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: parameter query tidak valid.
  - `401 Unauthorized`: belum login / token tidak valid.
