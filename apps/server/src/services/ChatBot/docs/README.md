# Dokumentasi API ChatBot (`services/ChatBot`)

Spesifikasi API modul **Asisten AI ChatBot (`ChatBot`)** pada `apps/server/src/services/ChatBot`. Dokumen ini adalah **acuan utama** modul; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Status: `Rencana`.** Backend belum mengimplementasikan route `/api/chat`. Frontend (`src/apis/chatApi.js`, `src/hooks/useChatBot.js`) sudah memanggil `POST /api/chat` dan `POST /api/chat/confirm` sesuai kontrak di bawah; selama endpoint belum ada, chatbot menampilkan pesan bahwa asisten belum aktif.

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/chat` (didaftarkan di [src/routes/index.js](../../../routes/index.js) saat modul diimplementasikan)
- **Model Database:** `ChatLog` (tabel `chat_logs` di [prisma/schema.prisma](../../../../prisma/schema.prisma), detail kolom di [DATABASE_SCHEMA.md §4.7](../../../../../../docs/DATABASE_SCHEMA.md#47-chat_logs-fitur-ai-chat--konfirmasi-transaksi))
- **Integrasi AI Service:** `POST /classify` (klasifikasi intent) dan `POST /extract` (ekstraksi entitas) pada `${AI_SERVICE_URL}`. Lihat [§6](#6-kontrak-internal-backend--ai-service).

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint `/chat`, `/chat/confirm`, `/chat/history`, autentikasi `authenticateToken`, dan validasi. |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi pesan chat, keputusan konfirmasi, dan query riwayat. |
| **Controller** | [controller/chatBotController.js](../controller/chatBotController.js) | Orkestrasi alur chat: panggil AI Service, simpan draft, eksekusi/batalkan tool, dan kirim response. |
| **Repository** | [repositories/chatBotRepository.js](../repositories/chatBotRepository.js) | Query Prisma ke tabel `chat_logs` serta penyimpanan transaksi `penjualan`/`pengeluaran` saat konfirmasi disetujui. |

---

## 2. Autentikasi & Otorisasi

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Autentikasi & Role
- Seluruh endpoint `/api/chat*` dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js).
- Token dibaca dari **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend), atau fallback header `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL.
- **Hak Akses Role:** Seluruh endpoint dapat diakses oleh semua pengguna terautentikasi (`owner` maupun `staff`).

### Aturan Modul
- **Konfirmasi wajib:** Mutasi transaksi via chat (`pemasukan` / `pengeluaran`) **tidak langsung disimpan**. Backend menyimpan draft ke `chat_logs`, lalu transaksi baru disimpan setelah pengguna menyetujui lewat `POST /api/chat/confirm`.
- **Frontend tidak memanggil AI Service langsung.** Seluruh komunikasi ke AI Service dilakukan oleh Backend.

### Alur Kerja ChatBot

Endpoint `POST /api/chat` menangani **2 jenis masukan utama**:

1. **Input berupa Task (Perintah Pencatatan: `pemasukan` atau `pengeluaran`):**
   - Backend tidak langsung menyimpan ke tabel transaksi.
   - Backend menyimpan draft ke `chat_logs` (`status_konfirmasi = 'pending'`) dan mengembalikan:
     - `data.reply`: pesan pengantar dari AI.
     - `data.confirmation`: objek konfirmasi menjalankan tool (`actionId`, `tool`, `title`, `description`, `summary`, `status: "pending"`, `draft`) yang langsung dirender oleh `ChatConfirmation.jsx`.
   - Eksekusi tool simpan transaksi baru dijalankan saat pengguna menekan **Konfirmasi** (`POST /api/chat/confirm` dengan `decision: "approved"`). Jika menekan **Batal** (`decision: "rejected"`), transaksi tidak disimpan.

2. **Input berupa Pertanyaan / Non-Task (`rekap`, butuh klarifikasi, atau `di_luar_konteks`):**
   - Untuk pertanyaan rekap: Backend mengambil angka aktual dari PostgreSQL lalu menyusun jawabannya di `data.reply`.
   - Untuk pesan ambigu / di luar konteks: Backend mengembalikan permintaan klarifikasi / penolakan sopan di `data.reply`.
   - `data.confirmation` bernilai `null`.

```mermaid
sequenceDiagram
    actor User as Pak Tommy (Client)
    participant BE as Backend (/api/chat)
    participant AI as AI Service (:8000)
    participant DB as PostgreSQL

    User->>BE: POST /api/chat { text }
    BE->>AI: POST /classify { text }
    AI-->>BE: { intent, confidence, perlu_konfirmasi }

    alt Input berupa Task (pemasukan / pengeluaran jelas)
        BE->>AI: POST /extract { text, intent, reference_date, menus }
        AI-->>BE: { tanggal, items[], needs_clarification }
        BE->>DB: INSERT chat_logs (action_id, draft_payload, status='pending')
        BE-->>User: { status, message, data: { reply, confirmation } }
        User->>BE: POST /api/chat/confirm { actionId, decision }
        alt decision = approved
            BE->>DB: Simpan ke penjualan/pengeluaran + update chat_logs ('approved')
            BE-->>User: 201 { status, message, data: { actionId, status, reply, transaction } }
        else decision = rejected
            BE->>DB: Update chat_logs ('rejected')
            BE-->>User: 200 { status, message, data: { actionId, status, reply, transaction: null } }
        end
    else Input berupa Pertanyaan (rekap / klarifikasi / di_luar_konteks)
        opt intent = rekap
            BE->>AI: POST /extract { text, intent: "rekap", reference_date }
            AI-->>BE: { period, start_date, end_date, metric }
            BE->>DB: Query data rekap aktual
        end
        BE->>DB: INSERT chat_logs (status='none')
        BE-->>User: { status, message, data: { reply, confirmation: null } }
    end
```

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul ChatBot |
| :---: | :--- | :--- |
| `200` | `success` | Pesan chat berhasil diproses, riwayat chat berhasil diambil, atau konfirmasi ditolak (`decision: "rejected"`). |
| `201` | `success` | Konfirmasi disetujui (`decision: "approved"`) dan transaksi dari chat berhasil disimpan. |
| `400` | `fail` | Validasi Joi gagal (`text` kosong / lebih dari 500 karakter, `decision` di luar `approved`/`rejected`, atau `limit` di luar batas). |
| `401` | `fail` | Cookie `accessToken` / header `Bearer` tidak ada, tidak valid, atau kedaluwarsa. |
| `409` | `fail` | Konfirmasi dengan `actionId` yang sama sudah pernah diproses. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |
| `503` | `error` | AI Service sedang tidak tersedia / model belum siap. |

---

## 4. Ringkasan Fitur & Endpoint ChatBot

| Fitur | Method | Endpoint | Auth / Role | Deskripsi |
| :--- | :---: | :--- | :--- | :--- |
| [Kirim Pesan](#51-kirim-pesan) | `POST` | `/api/chat` | Cookie `accessToken` | Mengirim pesan ke asisten AI; mengembalikan draft konfirmasi (task) atau jawaban langsung (pertanyaan). |
| [Konfirmasi Eksekusi Tool](#52-konfirmasi-eksekusi-tool) | `POST` | `/api/chat/confirm` | Cookie `accessToken` | Menyetujui atau membatalkan penyimpanan transaksi berdasarkan `actionId`. |
| [Riwayat Chat](#53-riwayat-chat) | `GET` | `/api/chat/history` | Cookie `accessToken` | Mengambil riwayat percakapan beserta status konfirmasinya. |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Kirim Pesan

Mengirim teks pesan ke asisten Agentris.

- **Method:** `POST`
- **Endpoint:** `/api/chat`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request Body:**
  ```json
  {
    "text": "Terjual 3 soto ayam & 2 teh es"
  }
  ```
- **Aturan Validasi:**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `text` | Ya | `string`, 1–500 karakter | Pesan asli dari pengguna. |
  | `tanggal` | Tidak | `string`, format `YYYY-MM-DD` | Tanggal acuan transaksi; default hari ini (WIB). |

- **Response — Kasus 1: Input berupa Task (Pencatatan Pemasukan / Pengeluaran → Perlu Konfirmasi Tool):**

  Contoh `pemasukan`:
  ```json
  {
    "status": "success",
    "message": "Draft transaksi siap dikonfirmasi",
    "data": {
      "reply": "Sebelum dicatat, mohon konfirmasi detail pemasukan berikut:",
      "confirmation": {
        "actionId": "ACT-00125",
        "tool": "create_penjualan",
        "title": "Tambah catatan pemasukan?",
        "description": "3x Soto Ayam (Rp30.000), 2x Teh Es (Rp6.000) • Total Rp36.000",
        "summary": "Catatan pemasukan (Rp36.000)",
        "status": "pending",
        "draft": {
          "tanggal": "2026-12-03",
          "items": [
            { "menuId": "M001", "name": "Soto Ayam", "quantity": 3, "price": 10000, "subtotal": 30000 },
            { "menuId": "M012", "name": "Teh Es", "quantity": 2, "price": 3000, "subtotal": 6000 }
          ],
          "total": 36000
        }
      }
    }
  }
  ```

  Contoh `pengeluaran` (`"Belanja ayam 2 kg 74rb"`):
  ```json
  {
    "status": "success",
    "message": "Draft transaksi siap dikonfirmasi",
    "data": {
      "reply": "Sebelum dicatat, mohon konfirmasi detail pengeluaran berikut:",
      "confirmation": {
        "actionId": "ACT-00126",
        "tool": "create_pengeluaran",
        "title": "Tambah catatan pengeluaran?",
        "description": "Ayam 2 kg • Rp74.000 (2026-12-03)",
        "summary": "Catatan pengeluaran Ayam 2 kg (Rp74.000)",
        "status": "pending",
        "draft": {
          "tanggal": "2026-12-03",
          "items": [
            { "item": "Ayam 2 kg", "harga": 74000 }
          ],
          "total": 74000
        }
      }
    }
  }
  ```

- **Response — Kasus 2: Input berupa Pertanyaan (Rekap, Klarifikasi, atau Di Luar Konteks):**

  Contoh pertanyaan rekap (`"Rekap pemasukan hari ini"`):
  ```json
  {
    "status": "success",
    "message": "Jawaban asisten berhasil diambil",
    "data": {
      "reply": "Ringkasan hari ini (3 Des 2026):\n\n- Total pemasukan: Rp791.000\n- Total pengeluaran: Rp224.000\n- Untung kotor: Rp567.000",
      "confirmation": null
    }
  }
  ```

  Contoh pesan ambigu / di luar konteks:
  ```json
  {
    "status": "success",
    "message": "Jawaban asisten berhasil diambil",
    "data": {
      "reply": "Maaf, saya hanya bisa membantu mencatat pemasukan, pengeluaran, dan melihat rekap warung.",
      "confirmation": null
    }
  }
  ```

- **Error Umum:**
  - `400 Bad Request`: `text` kosong atau lebih dari 500 karakter.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `503 Service Unavailable`: `{ "status": "error", "message": "Layanan AI sedang tidak tersedia, silakan gunakan pencatatan manual" }`.

---

### 5.2 Konfirmasi Eksekusi Tool

Menjalankan atau membatalkan tool transaksi berdasarkan `actionId` yang tersimpan di `chat_logs`.

- **Method:** `POST`
- **Endpoint:** `/api/chat/confirm`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Request Body:**
  ```json
  {
    "actionId": "ACT-00125",
    "decision": "approved"
  }
  ```
- **Aturan Validasi:**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `actionId` | Ya | `string` | ID draft dari `data.confirmation.actionId` pada `POST /api/chat`. |
  | `decision` | Ya | `approved` \| `rejected` | Keputusan pengguna atas draft transaksi. |

- **Response `201 Created` (`decision: "approved"`):**
  ```json
  {
    "status": "success",
    "message": "Transaksi dari chat berhasil disimpan",
    "data": {
      "actionId": "ACT-00125",
      "status": "approved",
      "reply": "Pemasukan berhasil dicatat untuk 3 Des 2026:\n\n- 3x Soto Ayam (Rp30.000)\n- 2x Teh Es (Rp6.000)\n\nTotal pemasukan: Rp36.000.",
      "transaction": {
        "refId": "PJ-01150",
        "tanggal": "2026-12-03",
        "total": 36000
      }
    }
  }
  ```
- **Response `200 OK` (`decision: "rejected"`):**
  ```json
  {
    "status": "success",
    "message": "Pencatatan dibatalkan",
    "data": {
      "actionId": "ACT-00125",
      "status": "rejected",
      "reply": "Baik, pencatatan pemasukan dibatalkan.",
      "transaction": null
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: `actionId` kosong atau `decision` bukan `approved`/`rejected`.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `409 Conflict`: `{ "status": "fail", "message": "Konfirmasi transaksi ini sudah pernah diproses sebelumnya" }`.

---

### 5.3 Riwayat Chat

Mengambil riwayat percakapan pengguna beserta status konfirmasi setiap draft transaksi.

- **Method:** `GET`
- **Endpoint:** `/api/chat/history`
- **Auth:** Cookie `accessToken` (semua role terautentikasi)
- **Query Parameter Opsional:**
  | Parameter | Tipe | Default | Perilaku |
  | :--- | :--- | :--- | :--- |
  | `limit` | `integer` | `30` | Jumlah pesan yang diambil, maks. `100`. |

- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Riwayat chat berhasil diambil",
    "data": {
      "messages": [
        {
          "id": "msg-101-user",
          "role": "user",
          "content": "Terjual 3 soto ayam & 2 teh es",
          "createdAt": "2026-12-03T05:10:00.000Z"
        },
        {
          "id": "msg-101-assistant",
          "role": "assistant",
          "content": "Sebelum dicatat, mohon konfirmasi detail pemasukan berikut:",
          "confirmation": {
            "actionId": "ACT-00125",
            "tool": "create_penjualan",
            "title": "Tambah catatan pemasukan?",
            "description": "3x Soto Ayam (Rp30.000), 2x Teh Es (Rp6.000) • Total Rp36.000",
            "summary": "Catatan pemasukan (Rp36.000)",
            "status": "approved"
          },
          "createdAt": "2026-12-03T05:10:01.000Z"
        }
      ]
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: `limit` bukan integer atau melebihi `100`.
  - `401 Unauthorized`: belum login / token tidak valid.

---

## 6. Kontrak Internal Backend ↔ AI Service

Kontrak internal antara **Backend (`apps/server`)** dan **AI Service (`apps/ai-service`, `http://localhost:8000`)**. Error dari AI Service (`422 VALIDATION_ERROR`, `503 MODEL_NOT_READY`, `500 INTERNAL_ERROR`) selalu dinormalisasi Backend menjadi `{ "status": "fail" | "error", "message": "..." }` sebelum dikirim ke Frontend.

### 6.1 `POST /classify` *(Aktif)*

Klasifikasi 4 intent (`pemasukan`, `pengeluaran`, `rekap`, `di_luar_konteks`). Spesifikasi lengkap ada di [README AI Service](../../../../../ai-service/README.md#post-classify).

- **Request Body:** `{ "text": "laku soto ayam 3 porsi 30rb" }`
- **Response `200 OK`:** `{ "intent": "pemasukan", "confidence": 0.924, "perlu_konfirmasi": false }`

### 6.2 `POST /extract` *(Rencana)*

Ekstraksi item transaksi atau parameter query rekap dari teks pesan.

- **Request Body (contoh `pemasukan`):**
  ```json
  {
    "text": "Terjual 3 soto ayam & 2 es teh",
    "intent": "pemasukan",
    "reference_date": "2026-12-03",
    "menus": [
      { "id": "M001", "name": "Soto Ayam", "price": 10000 },
      { "id": "M012", "name": "Teh Es", "price": 3000 }
    ]
  }
  ```
- **Response `200 OK`:**
  - `pemasukan`: `{ "intent": "pemasukan", "tanggal": "2026-12-03", "items": [{ "menu_id": "M001", "menu_name": "Soto Ayam", "quantity": 3 }], "needs_clarification": false }`
  - `pengeluaran`: `{ "intent": "pengeluaran", "tanggal": "2026-12-03", "items": [{ "item": "Ayam 2 kg", "harga": 74000 }], "needs_clarification": false }`
  - `rekap`: `{ "intent": "rekap", "period": "minggu", "start_date": "2026-11-27", "end_date": "2026-12-03", "metric": "ringkasan", "needs_clarification": false }`
