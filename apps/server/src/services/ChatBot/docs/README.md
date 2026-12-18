# ChatBot

Asisten chat berbasis LLM untuk mencatat transaksi dan bertanya soal menu, rekap, dan sentimen. Server menjadi perantara antara Client dan AI Service.
Format respons dan status code umum ada di [API Contract](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

| Method | Endpoint | Akses | Fungsi |
| :---: | :--- | :--- | :--- |
| `POST` | [`/api/chat`](#post-apichat) | Login | Kirim pesan |
| `POST` | [`/api/chat/confirm`](#post-apichatconfirm) | Login | Setujui atau tolak draft transaksi |
| `GET` | [`/api/chat/history`](#get-apichathistory) | Login | Riwayat chat milik sendiri |
| `GET` | [`/api/chat/tools`](#get-apichattools) | `X-API-Key` | Katalog tool untuk AI Service |
| `POST` | [`/api/chat/tools/execute`](#post-apichattoolsexecute) | `X-API-Key` | Jalankan tool baca untuk AI Service |

## Alur

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    participant A as AI Service
    C->>S: POST /api/chat {text}
    S->>A: POST /chat {text, referenceDate, userRole}
    alt Tanya (menu, rekap, sentimen)
        A->>S: POST /api/chat/tools/execute
        S-->>A: data ringkas
        A-->>S: type reply
        S-->>C: {reply, confirmation: null}
    else Catat transaksi
        A-->>S: type tool_call
        S->>S: validasi, hitung harga resmi, simpan draft di chat_logs
        S-->>C: {reply, confirmation}
        C->>S: POST /api/chat/confirm {actionId, decision}
        S-->>C: transaksi tersimpan
    end
```

- Tool **baca** (`get_menus`, `get_transactions`, `get_sentiment_summary`) langsung dijalankan. Tool **tulis** (`create_penjualan`, `create_pengeluaran`) hanya membuat draft. Transaksi baru disimpan setelah pengguna menyetujui.
- Draft berlaku **15 menit** dan hanya bisa diproses sekali oleh pemiliknya. Setiap pesan, termasuk yang gagal, dicatat di tabel `chat_logs`.
- Harga, subtotal, dan total selalu dihitung ulang server dari menu aktif. Transaksi dari chat disimpan dengan `sumberData: "chat"`.

## POST /api/chat

Request (`text` 1–500 karakter):

```json
{ "text": "Terjual 3 soto ayam dan 2 teh es" }
```

Response `200`, jawaban biasa:

```json
{ "status": "success", "message": "Pesan berhasil diproses", "data": { "reply": "Soto ayam tersedia seharga Rp10.000.", "confirmation": null } }
```

Response `200`, draft transaksi (`message` `Draft transaksi berhasil dibuat`):

```json
{
  "status": "success",
  "message": "Draft transaksi berhasil dibuat",
  "data": {
    "reply": "Sebelum dicatat, mohon konfirmasi detail pemasukan berikut:",
    "confirmation": {
      "actionId": "ACT-7K3P9X2A",
      "tool": "create_penjualan",
      "method": "POST",
      "targetEndpoint": "/api/penjualan",
      "title": "Tambah catatan pemasukan?",
      "description": "3x Soto ayam (Rp30.000), 2x Teh es (Rp6.000) | Tanggal: 2026-12-18 | Kanal: Umum",
      "summary": "Catatan pemasukan (Rp36.000)",
      "payload": {
        "tanggal": "2026-12-18", "sumberPesanan": "Umum",
        "items": [
          { "menuId": "M001", "name": "Soto ayam", "quantity": 3, "price": 10000, "subtotal": 30000 },
          { "menuId": "M012", "name": "Teh es", "quantity": 2, "price": 3000, "subtotal": 6000 }
        ],
        "total": 36000
      },
      "status": "pending",
      "expiresAt": "2026-12-18T05:35:00.000Z"
    }
  }
}
```

- Untuk `create_pengeluaran`, `payload` berisi `tanggal`, `kategori`, `items` (`item`, `harga`, `keterangan`), dan `total`.
- Menu yang disebut pengguna tetapi tidak dikenali ada di `payload.unknownItems` (`[{ "name", "quantity" }]`). Pengguna harus memilih menu atau menghapusnya sebelum menyimpan.
- Jika draft tidak valid, server membalas teks biasa (`confirmation: null`) dan tidak membuat draft.

Error AI (kode ada di `data.code`):

| Status | `data.code` | Arti |
| :---: | :--- | :--- |
| `504` | `AI_TIMEOUT` | AI Service tidak menjawab dalam `AI_SERVICE_TIMEOUT_MS` (default 30000 ms) |
| `503` | `AI_QUOTA_EXCEEDED` | Kuota AI habis |
| `503` | `AI_UNAVAILABLE` | AI Service tidak bisa dihubungi atau responsnya tidak valid |

Error lain: `400` teks kosong atau lebih dari 500 karakter, `401` belum login.

## POST /api/chat/confirm

Request:

```json
{ "actionId": "ACT-7K3P9X2A", "decision": "approved" }
```

`decision` adalah `approved` atau `rejected`. Untuk mengubah draft sebelum disimpan, kirim `payload` hasil edit (wajib memuat `total` yang dilihat pengguna). Server menghitung ulang dan menolak bila totalnya berbeda:

```json
{
  "actionId": "ACT-7K3P9X2A", "decision": "approved",
  "payload": { "tanggal": "2026-12-18", "sumberPesanan": "Umum", "items": [ { "menuId": "M001", "quantity": 4 } ], "total": 40000 }
}
```

`items` pada edit hanya berisi `menuId` dan `quantity` (pemasukan), atau `item`, `harga`, `keterangan` (pengeluaran). Nama dan harga menu diambil dari server.

Response `200`, ditolak:

```json
{ "status": "success", "message": "Aksi dibatalkan", "data": { "actionId": "ACT-7K3P9X2A", "tool": "create_penjualan", "status": "rejected", "reply": "Baik, transaksi tidak jadi dicatat.", "result": null } }
```

Response `201`, disetujui:

```json
{
  "status": "success",
  "message": "Aksi dari chat berhasil dijalankan",
  "data": {
    "actionId": "ACT-7K3P9X2A", "tool": "create_penjualan", "status": "approved",
    "summary": "Catatan pemasukan (Rp36.000)",
    "reply": "Pemasukan berhasil dicatat untuk 18 Desember 2026: ...",
    "result": { "idTransaksi": "PJ-7K3P9X2A", "tanggal": "2026-12-18", "totalTransaksi": 36000 }
  }
}
```

`result` untuk pengeluaran: `{ "idPengeluaran": [...], "batchId", "tanggal", "totalPengeluaran" }`.

| Status | Penyebab |
| :---: | :--- |
| `400` | Masih ada `unknownItems`, isian edit tidak lengkap, atau menu sudah tidak tersedia |
| `403` | Draft milik pengguna lain |
| `404` | `actionId` tidak ada atau draft sudah lewat 15 menit |
| `409` | Draft sudah diproses, atau total berbeda dari hitungan server (harga menu berubah) |

## GET /api/chat/history

Riwayat chat milik pengguna yang login, terbaru dulu. Query: `page` (default 1), `limit` (default 20, maks. 50).

Response `200` `data`:

```json
{
  "chats": [
    {
      "id": "125", "pesanUser": "Terjual 3 soto ayam dan 2 teh es", "balasanAi": "Sebelum dicatat, ...",
      "intent": "pemasukan", "responseType": "confirmation", "status": "sukses", "kodeError": null,
      "confirmation": { /* kartu konfirmasi seperti di POST /api/chat */ },
      "createdAt": "2026-12-18T05:20:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

- `responseType`: `reply`, `confirmation`, atau `error`. `status`: `sukses` atau `gagal` (`kodeError` terisi saat gagal).
- `confirmation.status`: `pending`, `processing`, `approved`, `rejected`, `failed`, atau `expired` (draft `pending` yang lewat 15 menit).

## GET /api/chat/tools

Hanya untuk AI Service. Header `X-API-Key: <AI_INTERNAL_API_KEY>`. Mengembalikan katalog tool beserta skema parameternya:

```json
{ "status": "success", "message": "Daftar tool berhasil diambil", "data": { "version": "1.0", "executeEndpoint": "/api/chat/tools/execute", "tools": [ { "name": "get_menus", "type": "read", "requiresConfirmation": false, "allowedRoles": ["owner", "staff"], "description": "...", "parameters": { } } ] } }
```

| Tool | Jenis | Fungsi |
| :--- | :---: | :--- |
| `get_menus` | baca | Daftar menu aktif (`search`, `kategori` opsional) |
| `get_transactions` | baca | Saldo, jumlah nota, menu terlaris, dan daftar transaksi (`startDate`, `endDate`, `tipe`, `sumberData`, `limit`) |
| `get_sentiment_summary` | baca | Ringkasan sentimen ulasan (`startDate`, `endDate`) |
| `create_penjualan` | tulis | Draft pemasukan (`tanggal`, `sumberPesanan`, `items` berisi `menuId` dan `quantity`) |
| `create_pengeluaran` | tulis | Draft pengeluaran (`tanggal`, `kategori`, `items` berisi `item`, `harga`, `keterangan`) |

## POST /api/chat/tools/execute

Hanya untuk AI Service. Header `X-API-Key`. Hanya tool **baca**. Tool tulis ditolak `403`.

Request:

```json
{ "tool": "get_menus", "arguments": { "search": "soto" }, "userRole": "owner" }
```

`userRole` adalah `owner` atau `staff` (default `staff`). Response `200`:

```json
{ "status": "success", "message": "READ tool berhasil dijalankan", "data": { "tool": "get_menus", "result": { "total": 1, "menus": [ { "id": "M001", "name": "Soto ayam", "kategori": "Soto", "price": 10000 } ] } } }
```

`result` per tool:

| Tool | Isi `result` |
| :--- | :--- |
| `get_menus` | `total`, `menus[]` (`id`, `name`, `kategori`, `price`) |
| `get_transactions` | `periode`, `balance`, `totalNota`, `averageOrderValue`, `topMenus`, `totalReturned`, `transactions[]` |
| `get_sentiment_summary` | `startDate`, `endDate`, `dominantSentiment`, lalu ringkasan seperti `summary` di [Ulasan](../../Ulasan/docs/README.md#get-apiulasan) |

Error: `401` `X-API-Key` hilang atau salah, `503` `AI_INTERNAL_API_KEY` belum diatur di server, `404` tool tidak dikenal, `400` argumen tidak valid.

## Kontrak Server ke AI Service

Server memanggil `POST {AI_SERVICE_URL}/chat` dengan header `X-API-Key`. Dokumentasi AI Service ada di [README AI Service](../../../../../ai-service/README.md).

```json
// request
{ "text": "Terjual 3 soto ayam dan 2 teh es", "referenceDate": "2026-12-18", "userRole": "owner" }
```

Respons jawaban biasa: `{ "type": "reply", "reply": "..." }`.
Respons draft tulis:

```json
{
  "type": "tool_call",
  "reply": "Sebelum dicatat, mohon konfirmasi detail pemasukan berikut:",
  "tool": { "name": "create_penjualan", "arguments": { "tanggal": "2026-12-18", "sumberPesanan": "Umum", "items": [ { "menuId": "M001", "quantity": 3 } ] } },
  "unmatchedItems": [ { "name": "Es kelapa", "quantity": 1 } ]
}
```

`unmatchedItems`, `intent`, dan `confidence` bersifat opsional. `intent` dan `confidence` disimpan ke `chat_logs`. Status `429` dari AI Service menjadi `AI_QUOTA_EXCEEDED`.

---

Kode: [routes](../routes/index.js) · [controller](../controller) · [utils](../utils) · tabel `ChatLog` di [schema.prisma](../../../../prisma/schema.prisma)
