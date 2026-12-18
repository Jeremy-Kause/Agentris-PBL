# Catatan

Pencatatan pemasukan (nota penjualan) dan pengeluaran, plus daftar gabungan untuk halaman Catatan dan Riwayat. Semua endpoint bisa dipakai `owner` maupun `staff`.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Fungsi |
| :---: | :--- | :--- |
| `GET` | [`/api/catatan`](#get-apicatatan) | Saldo dan semua transaksi (gabungan) |
| `GET` | [`/api/penjualan`](#get-apipenjualan) | Daftar nota penjualan |
| `POST` | [`/api/penjualan`](#post-apipenjualan) | Tambah nota |
| `GET` | [`/api/penjualan/:id`](#get-apipenjualanid) | Detail nota |
| `PUT` | [`/api/penjualan/:id`](#put-apipenjualanid) | Ubah nota |
| `DELETE` | [`/api/penjualan/:id`](#delete-apipenjualanid) | Hapus nota |
| `GET` | [`/api/pengeluaran`](#get-apipengeluaran) | Daftar pengeluaran |
| `POST` | [`/api/pengeluaran`](#post-apipengeluaran) | Tambah pengeluaran |
| `PUT` | [`/api/pengeluaran/:id`](#put-apipengeluaranid) | Ubah pengeluaran |
| `DELETE` | [`/api/pengeluaran/:id`](#delete-apipengeluaranid) | Hapus pengeluaran |

## Aturan umum

- `tanggal` berformat `YYYY-MM-DD`. `jam` berformat `HH:mm` (WIB). `createdAt` berformat ISO 8601 UTC.
- Kanal resmi: `Umum` (default), `GoFood`, `ShopeeFood`. Dipakai sebagai `sumberPesanan` (pemasukan) dan `kategori` (pengeluaran). Nilai lain ditolak `400`.
- `sumberData` (`aplikasi`, `chat`, `sintetis`, `primer`) dan semua nominal (`price`, `subtotal`, `totalTransaksi`) **dihitung server**. Input lewat API ini selalu `aplikasi`.
- Filter daftar (query, semua opsional): `startDate`, `endDate`, `sumberData`, `kanal` (kanal = `sumberPesanan` pada penjualan, `kategori` pada pengeluaran). `startDate` tidak boleh lebih besar dari `endDate`.
- Daftar `/api/penjualan` dan `/api/pengeluaran` menerima `page` dan `limit` (1–100). Tanpa keduanya, semua data dikirim dan `pagination` tidak ada.
- Urutan daftar: tanggal terbaru dulu.

Bentuk nota (`penjualan`):

```json
{
  "idTransaksi": "PJ-7K3P9X2A", "tanggal": "2026-12-18", "jam": "12:20",
  "sumberPesanan": "Umum", "sumberData": "aplikasi", "totalItem": 3, "totalTransaksi": 23000,
  "items": [
    { "idDetail": "PJ-7K3P9X2A-01", "menuId": "M001", "name": "Soto ayam", "price": 10000, "quantity": 2, "subtotal": 20000 },
    { "idDetail": "PJ-7K3P9X2A-02", "menuId": "M012", "name": "Teh es", "price": 3000, "quantity": 1, "subtotal": 3000 }
  ],
  "createdAt": "2026-12-18T05:20:00.000Z"
}
```

Bentuk catatan pengeluaran:

```json
{
  "idPengeluaran": "PG-4M9W2R7B", "batchId": null, "tanggal": "2026-12-18", "jam": "08:10",
  "item": "Ayam 2 kilo", "kategori": "Umum", "keterangan": null, "harga": 74000,
  "sumberData": "aplikasi", "createdAt": "2026-12-18T01:10:00.000Z"
}
```

`batchId` (`BATCH-XXXXXXXX`) hanya terisi bila beberapa item disimpan sekaligus.

## GET /api/catatan

Semua transaksi pada filter, satu baris per item penjualan dan per catatan pengeluaran, terbaru dulu. Tanpa pagination.

Response `200`:

```json
{
  "status": "success",
  "message": "Daftar catatan berhasil diambil",
  "data": {
    "balance": { "pemasukan": 23000, "pengeluaran": 74000, "selisih": -51000 },
    "transactions": [
      { "id": "PJ-7K3P9X2A-01", "transaksiId": "PJ-7K3P9X2A", "tanggal": "2026-12-18", "jam": "12:20", "sumberPesanan": "Umum", "menuId": "M001", "namaItem": "Soto ayam", "jumlah": 2, "hargaSatuan": 10000, "totalHarga": 20000, "tipe": "pemasukan", "createdAt": "2026-12-18T05:20:00.000Z" },
      { "id": "PG-4M9W2R7B", "transaksiId": "PG-4M9W2R7B", "tanggal": "2026-12-18", "jam": "08:10", "namaItem": "Ayam 2 kilo", "kategori": "Umum", "keterangan": null, "jumlah": 1, "totalHarga": 74000, "tipe": "pengeluaran", "createdAt": "2026-12-18T01:10:00.000Z" }
    ]
  }
}
```

`balance.selisih` = pemasukan − pengeluaran (ditampilkan sebagai **Sisa Pemasukan**).

## GET /api/penjualan

Response `200` `data`:

```json
{ "totalPemasukan": 23000, "totalTransaksi": 1, "pemasukan": [ /* nota */ ], "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 } }
```

## POST /api/penjualan

Request:

```json
{ "tanggal": "2026-12-18", "sumberPesanan": "Umum", "items": [ { "menuId": "M001", "quantity": 2 } ] }
```

`items` minimal 1, `quantity` bilangan bulat ≥ 1. Harga diambil dari menu saat ini. Response `201` (`Pesanan berhasil disimpan`): `data` berisi nota. Error: `400`, `404` menu tidak ditemukan.

## GET /api/penjualan/:id

Response `200`: `data` berisi nota. Error `404` bila tidak ada.

## PUT /api/penjualan/:id

Mengganti isi nota. Request:

```json
{ "tanggal": "2026-12-18", "sumberPesanan": "GoFood", "items": [ { "idDetail": "PJ-7K3P9X2A-01", "quantity": 3 }, { "menuId": "M012", "quantity": 1 } ] }
```

- Item lama dikirim dengan `idDetail`: nama dan harga saat nota dibuat dipertahankan.
- Item baru dikirim dengan `menuId`: memakai harga menu saat ini.
- Item yang tidak dikirim akan dihapus dari nota. `idDetail` dibuat ulang berurutan.

Response `200` (`Nota berhasil diperbarui`): `data` berisi nota. Error: `400`, `404` nota, item, atau menu tidak ditemukan.

## DELETE /api/penjualan/:id

Response `200` (`Nota berhasil dihapus`). Rincian item ikut terhapus. Error `404`.

## GET /api/pengeluaran

Response `200` `data`:

```json
{ "totalPengeluaran": 74000, "totalItem": 1, "pengeluaran": [ /* catatan */ ], "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 } }
```

## POST /api/pengeluaran

Request:

```json
{ "tanggal": "2026-12-18", "kategori": "Umum", "items": [ { "item": "Ayam 2 kilo", "harga": 74000, "keterangan": "Belanja pasar" } ] }
```

`items` minimal 1. `item` 1–150 karakter, `harga` bilangan bulat ≥ 1, `keterangan` opsional. Response `201` (`Pengeluaran berhasil disimpan`):

```json
{ "batchId": null, "tanggal": "2026-12-18", "jam": "08:10", "kategori": "Umum", "sumberData": "aplikasi", "totalItem": 1, "totalBelanja": 74000, "records": [ /* catatan */ ] }
```

## PUT /api/pengeluaran/:id

Mengubah satu catatan. Request (semua wajib kecuali `keterangan`):

```json
{ "tanggal": "2026-12-18", "kategori": "Umum", "item": "Ayam 3 kilo", "harga": 110000, "keterangan": null }
```

Response `200` (`Pengeluaran berhasil diperbarui`): `data` berisi catatan terbaru. Error: `400`, `404`.

## DELETE /api/pengeluaran/:id

Response `200` (`Pengeluaran berhasil dihapus`). Error `404`.

---

Kode: [routes](../routes/index.js) · [controller](../controller) · tabel `Penjualan`, `PenjualanDetail`, `Pengeluaran` di [schema.prisma](../../../../prisma/schema.prisma)
