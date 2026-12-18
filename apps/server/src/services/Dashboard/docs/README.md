# Dashboard

Ringkasan untuk halaman Dasbor: saldo, sorotan nota, grafik, menu terlaris, transaksi terbaru, dan sentimen ulasan, semuanya untuk satu periode. Dapat dipakai `owner` maupun `staff`.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response). Definisi angka dan contoh hitungan ada di [Dashboard Contract](../../../../../../docs/DASHBOARD_CONTRACT.md).

| Method | Endpoint | Akses |
| :---: | :--- | :--- |
| `GET` | [`/api/dashboard`](#get-apidashboard) | Login |

## GET /api/dashboard

Query:

| Param | Aturan |
| :--- | :--- |
| `period` | `hari`, `minggu` (default), `bulan`, `tahun`, atau `custom` |
| `startDate`, `endDate` | `YYYY-MM-DD`. Wajib hanya bila `period=custom`, dan `startDate` tidak boleh lebih besar dari `endDate` |

Rentang tanggal (hari ini mengikuti WIB):

| `period` | Rentang |
| :--- | :--- |
| `hari` | hari ini |
| `minggu` | 6 hari lalu sampai hari ini |
| `bulan` | tanggal 1 sampai hari terakhir bulan berjalan |
| `tahun` | 1 Januari sampai hari ini |
| `custom` | `startDate` sampai `endDate` |

Response `200`:

```json
{
  "status": "success",
  "message": "Ringkasan dashboard berhasil diambil",
  "data": {
    "filter": { "period": "minggu", "startDate": "2026-12-12", "endDate": "2026-12-18" },
    "balance": { "pemasukan": 906000, "pengeluaran": 426000, "selisih": 480000 },
    "highlights": { "totalNota": 13, "averageOrderValue": 69692, "maxDailyNota": 3, "busiestDates": ["2026-12-18"] },
    "chart": {
      "type": "bar",
      "granularity": "day",
      "series": [ { "key": "2026-12-18", "label": "Jum", "fullDate": "Jumat, 18 Des 2026", "pemasukan": 120000, "pengeluaran": 74000 } ]
    },
    "topMenus": [ { "rank": 1, "name": "Soto ayam", "sold": 40, "revenue": 400000 } ],
    "recentTransactions": [ { "id": "PJ-7K3P9X2A-01", "transaksiId": "PJ-7K3P9X2A", "tanggal": "2026-12-18", "jam": "12:20", "namaItem": "Soto ayam", "jumlah": 2, "totalHarga": 20000, "tipe": "pemasukan", "createdAt": "2026-12-18T05:20:00.000Z" } ],
    "sentiment": { "total": 10, "positif": 7, "negatif": 2, "netral": 1, "belumDianalisis": 0, "positifPct": 70, "negatifPct": 20, "netralPct": 10 }
  }
}
```

Isi `data`:

| Field | Arti |
| :--- | :--- |
| `filter` | Rentang yang dipakai (`period` diulang apa adanya, atau `custom`) |
| `balance` | Total pemasukan, pengeluaran, dan `selisih` (Sisa Pemasukan) |
| `highlights` | Jumlah nota, rata-rata nilai nota (dibulatkan), jumlah nota tertinggi per hari, dan tanggal-tanggalnya |
| `chart` | Grafik pemasukan dan pengeluaran. Lihat tabel di bawah |
| `topMenus` | Maksimal 5 menu, urut unit terjual terbanyak, lalu omzet, lalu nama |
| `recentTransactions` | 5 transaksi terakhir (pemasukan dan pengeluaran) |
| `sentiment` | Hitungan ulasan pada rentang yang sama (berdasarkan tanggal ulasan) |

Grafik (`chart.granularity`):

| `granularity` | Dipakai saat | Titik |
| :--- | :--- | :--- |
| `time_slot` | satu hari | `pagi` (00.00–10.59), `siang` (11.00–14.59), `sore` (15.00–17.59), `malam` (18.00–23.59) |
| `day` | `minggu`, `bulan`, atau `custom` sampai 62 hari | satu titik per hari. `type` `bar` untuk `minggu` atau `custom` ≤ 14 hari, selain itu `area` |
| `month` | rentang lebih dari 62 hari (mis. `tahun`) | satu titik per bulan |

Error: `400` `period` tidak dikenal, `custom` tanpa tanggal, atau `startDate` > `endDate`. `401` belum login.

---

Kode: [routes](../routes/index.js) · [controller](../controller/dashboardController.js) · [utils](../utils)
