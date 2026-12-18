# Dokumentasi API ChatBot (`services/ChatBot`)

Spesifikasi API modul **Asisten AI ChatBot (`ChatBot`)** berbasis **LLM Tool Calling** pada `apps/server/src/services/ChatBot`. Dokumen ini adalah **acuan utama** modul bagi tim Backend, Frontend, dan Tim AI; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Status implementasi:** Endpoint pesan, konfirmasi, riwayat, katalog tool, dan eksekusi READ telah diimplementasikan. Backend menyimpan riwayat dan draft di tabel `chat_logs`. Manifest memuat `get_menus`, `get_recap`, `create_penjualan`, dan `create_pengeluaran`.
>
> **Catatan cakupan:** Bagian 1–7 tetap memuat rancangan kontrak awal tim, termasuk contoh fitur yang belum diimplementasikan. Status implementasi aktual dan kontrak tambahan fitur rekap dijelaskan pada Bagian 8.
---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/chat` (terdaftar di [src/routes/index.js](../../../routes/index.js)).
- **Peran Backend:** Gerbang aman Frontend ↔ AI Service, **penyedia katalog & eksekutor *READ tools*** bagi tim AI, validator otoritas data (role, harga resmi, ID `nanoid`), serta eksekutor akhir *WRITE tools* setelah konfirmasi pengguna.
- **Penyimpanan Draft:** tabel `chat_logs` ([prisma/schema.prisma](../../../../prisma/schema.prisma)) dengan ID `nanoid` berformat `ACT-XXXXXXXX` (8 karakter alfanumerik aman) di kolom `action_id`, isi draft di `draft_payload`, dan status di `status_konfirmasi`. Draft berlaku **15 menit** sejak dibuat dan tetap bisa dikonfirmasi walau server restart.
- **Log & Riwayat Chat:** setiap pesan yang lolos validasi dicatat satu baris di `chat_logs`, baik berhasil maupun gagal: pesan, intent, confidence, balasan, `status` (`sukses`/`gagal`), `kode_error`, dan `durasi_ms`. Riwayat ini dibaca kembali lewat `GET /api/chat/history`.
- **Integrasi AI Service:** Backend meneruskan pesan ke `POST ${AI_SERVICE_URL}/chat`, sedangkan AI Service mengambil daftar tool dari `GET /api/chat/tools` dan mengeksekusi *READ tools* melalui `POST /api/chat/tools/execute`.

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint user (`/chat`, `/chat/confirm`, `/chat/history`) ber-`authenticateToken` dan endpoint tool internal (`/chat/tools`, `/chat/tools/execute`) ber-`X-API-Key`. |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `chatMessageSchema`, `chatConfirmSchema`, `chatHistoryQuerySchema`, dan `toolExecuteSchema`. |
| **Controller** | [controller/chatBotController.js](../controller/chatBotController.js) | Orkestrasi pesan user (`sendMessage`, `confirmAction`, `getChatHistory`) serta penyedia tool (`getToolsManifest`, `executeReadTool`). |
| **Utils** | `utils/toolRegistry.js`, `utils/toolExecutor.js`, `utils/aiChatClient.js`, `utils/recapService.js` | Registrasi dan eksekusi tool, komunikasi dengan AI Service, serta perhitungan rekap menggunakan data Dashboard. |
| **Repository** | [repositories/chatBotRepository.js](../repositories/chatBotRepository.js) | Akses tabel `chat_logs` (log, draft, riwayat) dan adapter lintas repository (`Menus`, `Catatan`, `Ulasan`). |

---

## 2. Autentikasi, Otorisasi & Alur Kerja

Header, format data, dan template response mengikuti [konvensi umum API](../../../../../../docs/API_CONTRACT.md#3-konvensi-umum-request--response).

### Mekanisme Kredensial & Role (`owner` vs `staff`)

1. **Jalur Pengguna — Frontend → Backend (`POST /api/chat`, `POST /api/chat/confirm`):**
   - Dilindungi middleware [`authenticateToken`](../../../middlewares/auth.js) menggunakan **cookie `HttpOnly` `accessToken`** (`withCredentials: true` di Frontend, atau fallback `Authorization: Bearer <accessToken>` untuk pengujian Postman/cURL).
   - **Frontend TIDAK mengirim `userId` atau `role` pada request body.** Identitas dan role pengguna selalu dibaca secara tepercaya dari hasil verifikasi JWT di `req.user` (`{ id, role }`).
2. **Konteks Role & Autentikasi — Backend → AI Service (`POST ${AI_SERVICE_URL}/chat`):**
   - Panggilan internal ini wajib menyertakan header **`X-API-Key: <AI_INTERNAL_API_KEY>`** (diverifikasi secara *timing-safe* di AI Service).
   - Backend meneruskan `userRole: req.user.role` (`"owner"` atau `"staff"`) ke AI Service **sebagai informasi konteks saja** agar LLM dapat langsung menjawab sopan jika `staff` meminta aksi khusus `owner` (seperti tambah/ubah/hapus menu).
   - **Penegakan keamanan (*enforcement*) tetap mutlak di Backend:** jika AI tetap mengembalikan `tool_call` khusus `owner` untuk user non-`owner`, Backend menolak membuat draft. Selain itu, saat `POST /api/chat/confirm`, Backend memverifikasi kembali `draft.userId === req.user.id` dan kecocokan role.
3. **Jalur Tool Internal — AI Service → Backend (`GET /api/chat/tools`, `POST /api/chat/tools/execute`):**
   - Karena komunikasi terjadi antar-server (Python → Node.js tanpa cookie browser), jalur ini menggunakan header **`X-API-Key: <AI_INTERNAL_API_KEY>`** yang dikonfigurasi melalui `.env` pada kedua service.
   - Endpoint `POST /api/chat/tools/execute` **dikunci hanya untuk tool bertipe `read`**. Upaya mengeksekusi tool bertipe `write` melalui endpoint ini selalu ditolak dengan `403 Forbidden`.

### Aturan Guardrail Modul
- **Konfirmasi wajib untuk seluruh aksi *WRITE*:** Tambah/ubah/hapus menu maupun pemasukan/pengeluaran **tidak pernah langsung dieksekusi oleh AI**. Backend memvalidasi ulang argumen dengan Joi, mengecek data & harga resmi di database, menyimpan draft sementara (`ACT-XXXXXXXX`), lalu mengeksekusi hanya setelah user menyetujui di `POST /api/chat/confirm`.
- **Otoritas Backend:** Harga resmi menu (`menus`), `subtotal`, `totalTransaksi`, ID `nanoid` (`M-`, `PJ-`, `PG-`, `BATCH-`), serta `sumberData: "chat"` selalu ditentukan oleh Backend — bukan dari hitungan LLM.
- **Frontend tidak memanggil AI Service langsung.** Seluruh komunikasi AI melalui Backend.

### Alur Kerja ChatBot (READ vs WRITE)

Diagram dan alur berikut menggambarkan rancangan umum
READ dan WRITE tool. Beberapa tool yang disebutkan
masih merupakan bagian dari rancangan awal tim.

Alur aktual fitur rekap menggunakan hybrid parameter
extraction dan deterministic formatter sebagaimana
dijelaskan pada Bagian 8.7.

1. **Alur READ (Pertanyaan informasi menu, catatan/riwayat, atau kondisi sentimen):**
   - AI Service mengambil daftar tool dari `GET /api/chat/tools`.
   - Saat user bertanya di `POST /api/chat`, AI Service menentukan *read tool* yang sesuai lalu memanggil `POST /api/chat/tools/execute` ke Backend.
   - Backend mengembalikan data ringkas JSON → AI Service memberikannya ke LLM untuk dirangkai menjadi jawaban natural → AI Service mengembalikan `{ type: "reply", reply }` → Backend mengembalikan `{ status: "success", message, data: { reply, confirmation: null } }` ke Frontend.
2. **Alur WRITE (Perintah tambah/ubah/hapus menu atau catatan transaksi):**
   - Bila butuh mencari ID menu atau ID transaksi terlebih dahulu, AI Service boleh memanggil *read tool* (`get_menus` / `get_transactions`) lewat `POST /api/chat/tools/execute`.
   - Setelah menyusun payload sesuai standar kontrak API, AI Service **berhenti** dan mengembalikan `{ type: "tool_call", reply, tool: { name, arguments } }` ke Backend.
   - Backend mengecek role, memvalidasi payload & database, menghitung ulang nominal resmi, menyimpan draft di `chat_logs` (`ACT-XXXXXXXX`, berlaku 15 menit), lalu mengirim `{ status: "success", message, data: { reply, confirmation } }` ke Frontend untuk ditampilkan di `ChatConfirmation.jsx`.
   - User menekan **Konfirmasi** (`decision: "approved"`) atau **Batal** (`decision: "rejected"`) di `POST /api/chat/confirm` → Backend langsung mengeksekusi ke database (atau membatalkan) tanpa memanggil AI Service lagi.

```mermaid
sequenceDiagram
    actor User as Pengguna (Client)
    participant BE as Backend (/api/chat*)
    participant AI as AI Service (:8000)
    participant LLM as LLM API
    participant DB as PostgreSQL

    Note over AI,BE: Sinkronisasi Katalog Tool
    AI->>BE: GET /api/chat/tools (X-API-Key)
    BE-->>AI: Tool manifest & JSON Schema

    User->>BE: POST /api/chat { text } (Cookie accessToken)
    BE->>AI: POST /chat (X-API-Key) { text, referenceDate, userRole }
    AI->>LLM: Prompt + tool definitions + pesan user

    alt Alur READ (Menu, Catatan/Riwayat, Sentimen)
        LLM-->>AI: tool_call (READ: get_menus / get_transactions / get_sentiment_summary)
        AI->>BE: POST /api/chat/tools/execute (X-API-Key) { tool, arguments }
        BE->>DB: Query read-only
        DB-->>BE: Data aktual
        BE-->>AI: 200 { status: "success", message, data }
        AI->>LLM: Kirim hasil tool (role: "tool")
        LLM-->>AI: Kalimat jawaban natural
        AI-->>BE: { type: "reply", reply }
        BE-->>User: 200 { status: "success", message, data: { reply, confirmation: null } }
    else Alur WRITE (Tambah/Ubah/Hapus Menu atau Catatan)
        opt Lookup ID aktual sebelum menyusun payload
            AI->>BE: POST /api/chat/tools/execute { tool: "get_menus" | "get_transactions", arguments }
            BE-->>AI: Data ID aktual
        end
        LLM-->>AI: tool_call (WRITE: create/update/delete menu atau catatan)
        AI-->>BE: { type: "tool_call", reply, tool: { name, arguments } }
        BE->>BE: Cek role + validasi Joi + cek DB & hitung harga resmi
        BE->>DB: Simpan draft di chat_logs (actionId: ACT-XXXXXXXX, berlaku 15 menit)
        BE-->>User: 200 { status: "success", message, data: { reply, confirmation } }
        User->>BE: POST /api/chat/confirm { actionId, decision } (Cookie accessToken)
        alt decision = approved
            BE->>DB: Eksekusi mutasi ke Menus / Penjualan / Pengeluaran
            BE-->>User: 201 / 200 { status: "success", message, data: { actionId, tool, status: "approved", reply, result } }
        else decision = rejected
            BE->>DB: Tandai draft rejected di chat_logs
            BE-->>User: 200 { status: "success", message, data: { actionId, tool, status: "rejected", reply, result: null } }
        end
    end
```

---

## 3. Daftar Status Code HTTP

| HTTP Status | `status` | Penyebab Umum pada Modul ChatBot |
| :---: | :--- | :--- |
| `200` | `success` | Pesan chat berhasil diproses (jawaban READ maupun draft WRITE), manifest tool diambil, *read tool* dieksekusi, konfirmasi ditolak (`rejected`), atau aksi `update_*`/`delete_*` berhasil dieksekusi. |
| `201` | `success` | Konfirmasi disetujui (`decision: "approved"`) untuk aksi pembuatan data baru (`create_menu`, `create_penjualan`, `create_pengeluaran`). |
| `400` | `fail` | Validasi Joi gagal (`text` kosong/>500 karakter, `decision` di luar `approved`/`rejected`, `page`/`limit` riwayat tidak valid, argumen tool tidak valid, atau rentang tanggal terbalik). |
| `401` | `fail` | Cookie `accessToken` tidak valid/kedaluwarsa (jalur User), atau header `X-API-Key` tidak ada/salah (jalur Tool Internal). |
| `403` | `fail` | Pengguna non-`owner` mencoba mengeksekusi aksi menu, pengguna mencoba mengonfirmasi draft milik pengguna lain, atau AI Service mencoba memanggil *write tool* di `/api/chat/tools/execute`. |
| `404` | `fail` | `actionId` tidak ditemukan atau sudah kedaluwarsa (>15 menit), nama tool tidak terdaftar, atau ID menu/transaksi target tidak ditemukan. |
| `409` | `fail` | `actionId` sudah pernah diproses sebelumnya, atau nama menu bentrok (*duplicate*) saat eksekusi `create_menu`/`update_menu`. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |
| `503` | `error` | AI Service tidak dapat dihubungi atau error (`data.code: "AI_UNAVAILABLE"`), atau kuota Gemini habis (`data.code: "AI_QUOTA_EXCEEDED"`). |
| `504` | `error` | AI Service tidak menjawab dalam batas waktu `AI_SERVICE_TIMEOUT_MS` (bawaan 30 detik), `data.code: "AI_TIMEOUT"`. |

---

## 4. Ringkasan Fitur & Endpoint ChatBot

| Jalur | Fitur | Method | Endpoint | Auth / Role | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **User** | [Kirim Pesan](#51-kirim-pesan) | `POST` | `/api/chat` | Cookie `accessToken`, owner/staff | `Aktif` |
| **User** | [Konfirmasi Eksekusi Aksi](#52-konfirmasi-eksekusi-aksi) | `POST` | `/api/chat/confirm` | Cookie `accessToken`, pemilik draft dan role sesuai tool | `Aktif` |
| **Internal AI** | [Katalog & Skema Tools](#53-katalog--skema-tools) | `GET` | `/api/chat/tools` | Header `X-API-Key` | `Aktif` |
| **Internal AI** | [Eksekusi Read Tool](#54-eksekusi-read-tool) | `POST` | `/api/chat/tools/execute` | Header `X-API-Key`, khusus read | `Aktif` |
| **User** | [Riwayat Chat](#55-riwayat-chat) | `GET` | `/api/chat/history` | Cookie `accessToken` | `Aktif` |

---

## 5. Spesifikasi Request & Response per Fitur

### 5.1 Kirim Pesan

Mengirim pesan teks pengguna ke asisten Agentris (tanpa session/history pada masa testing). Mengembalikan jawaban langsung dari LLM untuk alur **READ**, atau objek `confirmation` berisi draft tervalidasi untuk alur **WRITE**.

- **Method:** `POST`
- **Endpoint:** `/api/chat`
- **Auth:** Cookie `accessToken` (semua role terautentikasi; `req.user` dibaca otomatis dari JWT)
- **Request Body:**
  ```json
  {
    "text": "Terjual 3 soto ayam & 2 teh es"
  }
  ```
- **Aturan Validasi (`chatMessageSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `text` | Ya | `string`, trimmed, 1–500 karakter | Pesan asli dari pengguna. |

- **Response `200 OK` — Kasus 1: Alur READ / Jawaban Langsung** *(mis. `"Sentimen minggu ini gimana?"` atau `"Menu soto apa aja?"`)*:
  ```json
  {
    "status": "success",
    "message": "Jawaban asisten berhasil diambil",
    "data": {
      "reply": "Sentimen ulasan minggu ini (27 Nov – 3 Des 2026) dominan **positif** (67%): 8 positif, 2 netral, dan 2 negatif dari total 12 ulasan (rating rata-rata 4,5).",
      "confirmation": null
    }
  }
  ```

- **Response `200 OK` — Kasus 2: Alur WRITE / Draft Konfirmasi Aksi**

  *Contoh A — Tambah Penjualan (`create_penjualan`):*
  ```json
  {
    "status": "success",
    "message": "Draft aksi siap dikonfirmasi",
    "data": {
      "reply": "Sebelum dicatat, mohon konfirmasi detail pemasukan berikut:",
      "confirmation": {
        "actionId": "ACT-7K3P9X2A",
        "tool": "create_penjualan",
        "method": "POST",
        "targetEndpoint": "/api/penjualan",
        "title": "Tambah catatan pemasukan?",
        "description": "3x Soto Ayam (Rp 30.000), 2x Teh Es (Rp 6.000) | Tanggal: 2026-12-03 | Sumber: Umum",
        "summary": "Catatan pemasukan (Rp 36.000)",
        "status": "pending",
        "expiresAt": "2026-12-03T05:35:00.000Z",
        "payload": {
          "tanggal": "2026-12-03",
          "sumberPesanan": "Umum",
          "items": [
            { "menuId": "M-7K3P9X2A", "name": "Soto Ayam", "quantity": 3, "price": 10000, "subtotal": 30000 },
            { "menuId": "M-9B4C6D8E", "name": "Teh Es", "quantity": 2, "price": 3000, "subtotal": 6000 }
          ],
          "total": 36000
        }
      }
    }
  }
  ```

  *Menu yang belum dikenali:* jika AI Service mengirim `unmatchedItems`, draft `create_penjualan` tetap dibuat. Menu yang cocok ada di `payload.items`, sisanya di `payload.unknownItems` dan ikut ditulis di `description` dengan tanda "(belum dikenali)". `payload.items` boleh kosong bila semua menu belum dikenali. Draft seperti ini baru bisa disimpan setelah pengguna memilih menu atau menghapus item tersebut (lihat [§5.2](#52-konfirmasi-eksekusi-aksi)).
  ```json
  "payload": {
    "tanggal": "2026-12-18",
    "namaPembeli": "GoFood",
    "items": [
      { "menuId": "M001", "name": "Soto ayam", "quantity": 2, "price": 10000, "subtotal": 20000 }
    ],
    "unknownItems": [{ "name": "penyetan lele", "quantity": 1 }],
    "total": 20000
  }
  ```

  *Contoh B — Perbarui Menu (`update_menu`, khusus `owner`):*
  ```json
  {
    "status": "success",
    "message": "Draft aksi siap dikonfirmasi",
    "data": {
      "reply": "Sebelum diubah, mohon konfirmasi pembaruan menu berikut:",
      "confirmation": {
        "actionId": "ACT-4M9W2R7B",
        "tool": "update_menu",
        "method": "PUT",
        "targetEndpoint": "/api/menus/M-7K3P9X2A",
        "title": "Perbarui menu Soto Ayam?",
        "description": "Soto Ayam • Kategori: Soto • Harga: Rp10.000 → Rp12.000",
        "summary": "Perbarui menu Soto Ayam (Rp12.000)",
        "status": "pending",
        "expiresAt": "2026-12-03T05:35:00.000Z",
        "payload": {
          "id": "M-7K3P9X2A",
          "name": "Soto Ayam",
          "kategori": "Soto",
          "price": 12000
        }
      }
    }
  }
  ```

  *Contoh C — Hapus Pengeluaran (`delete_pengeluaran`):*
  ```json
  {
    "status": "success",
    "message": "Draft aksi siap dikonfirmasi",
    "data": {
      "reply": "Sebelum dihapus, mohon konfirmasi penghapusan pengeluaran berikut:",
      "confirmation": {
        "actionId": "ACT-9P2V5X8K",
        "tool": "delete_pengeluaran",
        "method": "DELETE",
        "targetEndpoint": "/api/pengeluaran/PG-4M9W2R7B",
        "title": "Hapus catatan pengeluaran?",
        "description": "Ayam 2 kg • Rp74.000 (2026-12-03)",
        "summary": "Hapus pengeluaran Ayam 2 kg (Rp74.000)",
        "status": "pending",
        "expiresAt": "2026-12-03T05:35:00.000Z",
        "payload": {
          "idPengeluaran": "PG-4M9W2R7B"
        }
      }
    }
  }
  ```

- **Penanganan Kegagalan Draft / Role di Backend:**
  - Jika user non-`owner` meminta aksi menu (`create_menu`/`update_menu`/`delete_menu`), Backend tidak membuat draft dan membalas `200 OK` dengan `confirmation: null` serta `reply`: `"Maaf, pengelolaan menu hanya dapat dilakukan oleh akun Owner."` *(atau `403` saat tahap konfirmasi)*.
  - Jika payload `tool_call` dari LLM tidak lolos validasi Joi atau ID menu/transaksi tidak ada di DB, Backend tidak membuat draft rusak dan mengembalikan `200 OK` dengan `confirmation: null` serta `reply` klarifikasi sopan.
- **Pencatatan:** setiap pesan yang lolos validasi Joi menulis tepat satu baris `chat_logs`: pesan, `intent` & `confidence` dari AI Service, balasan, `status`, `kode_error`, dan `durasi_ms`. Pesan yang ditolak validasi (`400`) tidak diteruskan ke AI Service dan tidak dicatat. Gagal menulis log tidak menggagalkan balasan biasa, tetapi draft wajib tersimpan.
- **Error Umum:**
  - `400 Bad Request`: `text` kosong atau lebih dari 500 karakter.
  - `401 Unauthorized`: belum login / token tidak valid.
  - Error AI Service memakai pesan bahasa awam dan menyertakan `data.code` supaya Frontend bisa menawarkan pencatatan manual:
    | HTTP | `data.code` | Penyebab | `message` |
    | :---: | :--- | :--- | :--- |
    | `504` | `AI_TIMEOUT` | AI Service tidak menjawab dalam `AI_SERVICE_TIMEOUT_MS` (bawaan 30 detik). | Asisten terlalu lama menjawab. Coba kirim lagi sebentar lagi, atau catat lewat menu Catat. |
    | `503` | `AI_QUOTA_EXCEEDED` | AI Service membalas `429` (kuota Gemini habis). | Asisten sedang terlalu banyak dipakai. Coba lagi nanti, atau catat lewat menu Catat. |
    | `503` | `AI_UNAVAILABLE` | AI Service mati, membalas `5xx`, atau responsnya tidak dikenali. | Asisten sedang tidak bisa dihubungi. Untuk sementara, catat lewat menu Catat. |

    ```json
    {
      "status": "error",
      "message": "Asisten terlalu lama menjawab. Coba kirim lagi sebentar lagi, atau catat lewat menu Catat.",
      "data": { "code": "AI_TIMEOUT" }
    }
    ```

---

### 5.2 Konfirmasi Eksekusi Aksi

Menjalankan atau membatalkan draft aksi berdasarkan `actionId` yang tersimpan di tabel `chat_logs`. Status draft berpindah `pending` → `processing` → `approved` (atau `failed` jika eksekusi gagal), atau `pending` → `rejected`; perpindahan dikunci di database sehingga satu draft tidak bisa diproses dua kali. Jika disetujui, `ref_transaksi_id` diisi ID nota penjualan atau `batch_id`/ID pengeluaran. Endpoint ini berjalan **sepenuhnya di Backend** tanpa memanggil AI Service lagi.

- **Method:** `POST`
- **Endpoint:** `/api/chat/confirm`
- **Auth:** Cookie `accessToken` (hanya pemilik draft `draft.userId === req.user.id`; khusus tool menu wajib `req.user.role === 'owner'`)
- **Request Body:**
  ```json
  {
    "actionId": "ACT-7K3P9X2A",
    "decision": "approved"
  }
  ```
  Draft `create_penjualan` dan `create_pengeluaran` boleh disimpan dengan isi hasil edit pengguna lewat `payload`:
  ```json
  {
    "actionId": "ACT-7K3P9X2A",
    "decision": "approved",
    "payload": {
      "tanggal": "2026-12-18",
      "namaPembeli": "GoFood",
      "items": [
        { "menuId": "M001", "quantity": 2 },
        { "menuId": "M009", "quantity": 1 }
      ],
      "total": 33000
    }
  }
  ```
- **Aturan Validasi (`chatConfirmSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `actionId` | Ya | `string`, trimmed, 1–36 karakter | ID draft dari `data.confirmation.actionId` pada `POST /api/chat`. |
  | `decision` | Ya | `approved` \| `rejected` | Keputusan pengguna atas draft aksi. |
  | `payload` | Tidak | `object` dengan `total` bilangan bulat ≥ 0 | Isi draft hasil edit. Untuk pemasukan: `tanggal`, `namaPembeli`, `items[{ menuId, quantity }]`. Untuk pengeluaran: `tanggal`, `kategori`, `items[{ item, harga, keterangan? }]`. Diabaikan bila `decision: "rejected"`. |

- **Draft hasil edit:**
  - `payload` divalidasi dengan skema yang sama seperti `POST /api/penjualan` / `POST /api/pengeluaran`. Harga dan total dihitung ulang dari menu aktif di database.
  - `total` wajib sama dengan hitungan server. Jika berbeda (harga menu berubah setelah form dibuka), permintaan ditolak `409` dan draft tetap `pending`.
  - Draft yang masih punya `unknownItems` hanya bisa disimpan dengan `payload`. Tanpa `payload` ditolak `400`.
  - Penolakan validasi (`400`/`409`) terjadi sebelum draft dikunci, jadi pengguna bisa memperbaiki isian lalu menyimpan lagi.
  - Isi akhir disimpan di `draft_payload`. Jika berbeda dari draft AI, ditambah `edited: true` dan `originalPayload` (draft asli dari AI) untuk evaluasi akurasi AI.

- **Response `201 Created` (`decision: "approved"` untuk aksi `create_*`):**
  ```json
  {
    "status": "success",
    "message": "Aksi dari chat berhasil dijalankan",
    "data": {
      "actionId": "ACT-7K3P9X2A",
      "tool": "create_penjualan",
      "status": "approved",
      "summary": "Catatan pemasukan (Rp 36.000)",
      "reply": "Pemasukan berhasil dicatat untuk 3 Des 2026:\n\n- 3x Soto Ayam (Rp30.000)\n- 2x Teh Es (Rp6.000)\n\nTotal pemasukan: Rp36.000.",
      "result": {
        "idTransaksi": "PJ-9M2K4P7W",
        "tanggal": "2026-12-03",
        "totalTransaksi": 36000
      }
    }
  }
  ```
- **Response `200 OK` (`decision: "approved"` untuk aksi `update_*` atau `delete_*`):**
  - Untuk `update_*`: `data.result` memuat ringkasan data terbaru hasil pembaruan.
  - Untuk `delete_*`: `data.result` bernilai `null`.
- **Response `200 OK` (`decision: "rejected"`):**
  ```json
  {
    "status": "success",
    "message": "Aksi dibatalkan",
    "data": {
      "actionId": "ACT-7K3P9X2A",
      "tool": "create_penjualan",
      "status": "rejected",
      "reply": "Baik, aksi tambah catatan pemasukan dibatalkan.",
      "result": null
    }
  }
  ```
- **Error Umum:**
  - `400 Bad Request`: `actionId` kosong, `decision` bukan `approved`/`rejected`, isi `payload` tidak valid (`"Isian draft belum lengkap. Periksa lagi item, jumlah, dan harganya."`), menu di `payload` sudah nonaktif (`"Ada menu yang sudah tidak tersedia. Pilih menu lain, lalu simpan lagi."`), atau draft masih punya menu yang belum dikenali (`"Masih ada menu yang belum dikenali. Pilih menu yang sesuai atau hapus item tersebut."`).
  - `401 Unauthorized`: belum login / token tidak valid.
  - `403 Forbidden`: draft milik user lain atau role bukan `owner` untuk aksi menu.
  - `404 Not Found`: `{ "status": "fail", "message": "Draft tidak ditemukan atau sudah kedaluwarsa" }` (lebih dari 15 menit sejak draft dibuat).
  - `409 Conflict`: `{ "status": "fail", "message": "Draft sudah atau sedang diproses" }`, `"Draft sudah diproses"` jika permintaan lain mengunci draft lebih dulu, `"Harga menu sudah berubah. Periksa lagi totalnya, lalu simpan ulang."` jika `payload.total` berbeda dari hitungan server, atau nama menu bentrok saat eksekusi.

---

### 5.3 Katalog & Skema Tools

Menyediakan daftar seluruh tool yang dimiliki Backend beserta deskripsi, sifat (`read` vs `write`), hak akses role, dan **JSON Schema parameter** agar AI Service dapat mendaftarkannya langsung ke API LLM secara sinkron.

- **Method:** `GET`
- **Endpoint:** `/api/chat/tools`
- **Auth:** Header `X-API-Key: <AI_INTERNAL_API_KEY>` (khusus internal AI Service)
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Daftar tools chatbot berhasil diambil",
    "data": {
      "version": "1.0",
      "executeEndpoint": "/api/chat/tools/execute",
      "tools": [
        {
          "name": "get_menus",
          "type": "read",
          "requiresConfirmation": false,
          "allowedRoles": ["owner", "staff"],
          "description": "Mengambil daftar menu warung beserta id, nama, kategori, dan harga resmi. Gunakan sebelum membuat/mengubah penjualan atau menjawab pertanyaan tentang daftar & harga menu.",
          "parameters": {
            "type": "object",
            "properties": {
              "search": { "type": "string", "description": "Kata kunci nama menu (opsional)" },
              "kategori": { "type": "string", "description": "Nama kategori menu persis (opsional)" }
            },
            "additionalProperties": false
          }
        },
        {
          "name": "create_penjualan",
          "type": "write",
          "requiresConfirmation": true,
          "allowedRoles": ["owner", "staff"],
          "targetEndpoint": "POST /api/penjualan",
          "description": "Membuat draft penjualan. Wajib memanggil get_menus terlebih dahulu untuk mendapatkan menuId resmi.",
          "parameters": {
            "type": "object",
            "properties": {
              "tanggal": { "type": "string", "description": "Tanggal transaksi format YYYY-MM-DD" },
              "sumberPesanan": {
                "type": "string",
                "enum": ["Umum", "GoFood", "ShopeeFood"],
                "default": "Umum",
                "description": "Sumber pesanan: Umum, GoFood, atau ShopeeFood (default Umum)"
              },
              "items": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "object",
                  "properties": {
                    "menuId": { "type": "string", "description": "ID resmi menu dari hasil get_menus" },
                    "quantity": { "type": "integer", "minimum": 1, "description": "Jumlah porsi terjual (bilangan bulat minimal 1)" }
                  },
                  "required": ["menuId", "quantity"],
                  "additionalProperties": false
                }
              }
            },
            "required": ["tanggal", "items"],
            "additionalProperties": false
          }
        }
      ]
    }
  }
  ```
*(Rancangan katalog 12 tools dijelaskan pada [Bagian 6](#6-rancangan-katalog-lengkap-tools-acuan-tim-ai). Manifest runtime aktual berisi empat tools sebagaimana dijelaskan pada [Bagian 8.8](#88-status-tool-manifest).)*
- **Error Umum:**
  - `401 Unauthorized`: header `X-API-Key` tidak ada atau tidak cocok.

---

### 5.4 Eksekusi Read Tool

Endpoint khusus yang dipanggil oleh AI Service untuk menjalankan **tool bertipe `read`** (`get_menus`, `get_transactions`, `get_sentiment_summary`) dan memperoleh data aktual ringkas dari database.

- **Method:** `POST`
- **Endpoint:** `/api/chat/tools/execute`
- **Auth:** Header `X-API-Key: <AI_INTERNAL_API_KEY>` (khusus internal AI Service)
- **Request Body:**
  ```json
  {
    "tool": "get_menus",
    "arguments": {
      "search": "Soto"
    },
    "userRole": "staff"
  }
  ```
- **Aturan Validasi (`toolExecuteSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `tool` | Ya | `string`, trimmed | Nama tool yang akan dijalankan (hanya tool bertipe `read`). |
  | `arguments` | Tidak | `object` (default `{}`) | Parameter sesuai skema masing-masing tool (divalidasi ulang oleh Joi khusus tool terkait). |
  | `userRole` | Tidak | `owner` \| `staff` (default `"staff"`) | Role pengguna untuk pengecekan hak akses `allowedRoles` pada read tool yang dipanggil. |

- **Contoh Response `200 OK` per Read Tool:**

  *1. `get_menus`:*
  ```json
  {
    "status": "success",
    "message": "Tool 'get_menus' berhasil dijalankan",
    "data": {
      "tool": "get_menus",
      "result": {
        "total": 2,
        "menus": [
          { "id": "M-7K3P9X2A", "name": "Soto Ayam", "kategori": "Soto", "price": 10000 },
          { "id": "M-9B4C6D8E", "name": "Teh Es", "kategori": "Minuman", "price": 3000 }
        ]
      }
    }
  }
  ```

  *2. `get_transactions`:*
  ```json
  {
    "status": "success",
    "message": "Tool 'get_transactions' berhasil dijalankan",
    "data": {
      "tool": "get_transactions",
      "result": {
        "periode": { "startDate": "2026-12-03", "endDate": "2026-12-03" },
        "balance": { "pemasukan": 791000, "pengeluaran": 224000, "selisih": 567000 },
        "totalNota": 12,
        "averageOrderValue": 65917,
        "topMenus": [
          { "rank": 1, "name": "Soto Ayam", "sold": 18, "revenue": 180000 }
        ],
        "totalReturned": 2,
        "transactions": [
          {
            "id": "PJ-7K3P9X2A-01",
            "transaksiId": "PJ-7K3P9X2A",
            "tanggal": "2026-12-03",
            "jam": "12:20",
            "sumberPesanan": "Umum",
            "menuId": "M-7K3P9X2A",
            "namaItem": "Soto Ayam",
            "jumlah": 3,
            "hargaSatuan": 10000,
            "totalHarga": 30000,
            "tipe": "pemasukan"
          },
          {
            "id": "PG-4M9W2R7B",
            "transaksiId": "PG-4M9W2R7B",
            "tanggal": "2026-12-03",
            "jam": "07:20",
            "namaItem": "Ayam 2 kg",
            "kategori": "Umum",
            "keterangan": null,
            "jumlah": 1,
            "totalHarga": 74000,
            "tipe": "pengeluaran"
          }
        ]
      }
    }
  }
  ```

  *3. `get_sentiment_summary`:*
  ```json
  {
    "status": "success",
    "message": "Tool 'get_sentiment_summary' berhasil dijalankan",
    "data": {
      "tool": "get_sentiment_summary",
      "result": {
        "startDate": "2026-11-27",
        "endDate": "2026-12-03",
        "dominantSentiment": "positif",
        "total": 12,
        "positif": 8,
        "netral": 2,
        "negatif": 2,
        "belumDianalisis": 0,
        "positifPct": 67,
        "netralPct": 17,
        "negatifPct": 17,
        "averageRating": 4.5
      }
    }
  }
  ```
  *(Jika `total === 0` atau belum ada ulasan tersentimen, `dominantSentiment` bernilai `null`; jika jumlah tertinggi seri antar label, mengembalikan array atau string prioritas `"netral"` / label seri yang dijelaskan di implementasi.)*

- **Error Umum:**
  - `400 Bad Request`: argumen tool tidak valid (mis. tanggal tidak berformat `YYYY-MM-DD` atau `startDate > endDate`).
  - `401 Unauthorized`: header `X-API-Key` tidak ada atau salah.
  - `403 Forbidden`: `{ "status": "fail", "message": "Tool 'create_penjualan' bertipe write dan tidak dapat dijalankan langsung; wajib melalui konfirmasi pengguna" }`.
  - `404 Not Found`: `{ "status": "fail", "message": "Tool '...' tidak terdaftar" }`.

---

### 5.5 Riwayat Chat

Mengambil riwayat chat milik pengguna yang sedang login, dari yang terbaru. Satu item mewakili satu baris `chat_logs`, yaitu satu pesan pengguna beserta balasannya. Frontend memuatnya saat jendela chat pertama kali dibuka.

- **Method:** `GET`
- **Endpoint:** `/api/chat/history?page=1&limit=20`
- **Auth:** Cookie `accessToken` (semua role; hanya riwayat milik sendiri)
- **Query (`chatHistoryQuerySchema`):**
  | Query | Wajib | Tipe & Batasan | Bawaan |
  | :--- | :---: | :--- | :---: |
  | `page` | Tidak | `integer` ≥ 1 | `1` |
  | `limit` | Tidak | `integer` 1–50 | `20` |
- **Response `200 OK`:**
  ```json
  {
    "status": "success",
    "message": "Riwayat chat berhasil diambil",
    "data": {
      "chats": [
        {
          "id": "42",
          "pesanUser": "Beli gas elpiji 22 ribu",
          "balasanAi": "Asisten terlalu lama menjawab. Coba kirim lagi sebentar lagi, atau catat lewat menu Catat.",
          "intent": null,
          "responseType": "error",
          "status": "gagal",
          "kodeError": "AI_TIMEOUT",
          "confirmation": null,
          "createdAt": "2026-12-18T03:12:09.000Z"
        },
        {
          "id": "41",
          "pesanUser": "Terjual 3 soto ayam dan 2 teh es",
          "balasanAi": "Mohon konfirmasi catatan pemasukan berikut.",
          "intent": "pemasukan",
          "responseType": "confirmation",
          "status": "sukses",
          "kodeError": null,
          "confirmation": {
            "actionId": "ACT-ZJA8SZ8R",
            "tool": "create_penjualan",
            "method": "POST",
            "targetEndpoint": "/api/penjualan",
            "title": "Tambah catatan pemasukan?",
            "description": "3x Soto ayam (Rp 30.000), 2x Teh es (Rp 6.000) | Tanggal: 2026-12-18 | Kanal: Umum",
            "summary": "Catatan pemasukan (Rp 36.000)",
            "payload": { "tanggal": "2026-12-18", "namaPembeli": "Umum", "items": ["..."], "total": 36000 },
            "status": "approved",
            "expiresAt": "2026-12-18T03:25:01.000Z"
          },
          "createdAt": "2026-12-18T03:10:01.000Z"
        }
      ],
      "pagination": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 }
    }
  }
  ```
- **Nilai `confirmation.status`:** `pending` (masih bisa dikonfirmasi), `expired` (`pending` tetapi sudah lewat 15 menit), `processing`, `approved`, `rejected`, atau `failed`.
- **Error Umum:**
  - `400 Bad Request`: `page`/`limit` bukan bilangan bulat atau di luar batas.
  - `401 Unauthorized`: belum login / token tidak valid.

---

## 6. Rancangan Katalog Lengkap Tools (Acuan Tim AI)

Bagian ini mempertahankan rancangan awal 12 tools (3 read dan 9 write) sebagai referensi pengembangan tim.

Daftar tersebut bukan manifest runtime aktual. Pada branch pengembangan fitur rekap, manifest aktual berisi empat tools (2 read dan 2 write) sebagaimana dijelaskan pada Bagian 8.8.

Contoh request dan response untuk tool yang belum tersedia merupakan rancangan kontrak, bukan fitur yang sudah dapat dieksekusi.

### 6.1 READ Tools (`type: "read"`, `requiresConfirmation: false`)

Dieksekusi langsung oleh AI Service melalui `POST /api/chat/tools/execute`.

| No | Nama Tool | Status | Parameter (`arguments`) | Kegunaan |
| :---: | :--- | :---: | :--- | :--- |
| 1 | `get_menus` | `Aktif` | `search?` (`string`), `kategori?` (`string`) | Mencari/menampilkan daftar menu & harga resmi, serta lookup `menuId` sebelum menyusun payload penjualan/menu. |
| 2 | `get_transactions` | `Aktif` | `startDate?` (`YYYY-MM-DD`), `endDate?` (`YYYY-MM-DD`), `tipe?` (`semua` \| `pemasukan` \| `pengeluaran`, default `semua`), `sumberData?` (`aplikasi` \| `chat` \| `sintetis` \| `primer`), `limit?` (`integer` 1–50, default `20`) | Menjawab pertanyaan rekap saldo (`balance`), jumlah nota (`totalNota`), rata-rata nota (`averageOrderValue`), 5 menu terlaris (`topMenus`), serta riwayat pemasukan/pengeluaran pada rentang tanggal tertentu. |
| 3 | `get_sentiment_summary` | `Aktif` | `startDate?` (`YYYY-MM-DD`), `endDate?` (`YYYY-MM-DD`) | Menjawab kondisi sentimen ulasan (positif/netral/negatif, jumlah & persentase, `dominantSentiment`, `averageRating`) pada rentang waktu tertentu (atau keseluruhan jika kosong). |

### 6.2 WRITE Tools (`type: "write"`, `requiresConfirmation: true`)

**Tidak dieksekusi di `/api/chat/tools/execute`.** LLM menyusun `arguments` sesuai standar kontrak API berikut lalu AI Service mengembalikannya lewat `POST /chat` (`type: "tool_call"`) untuk dikonfirmasi pengguna.

| No | Nama Tool | Status | Target API | Role | Payload `arguments` Standar | Validasi & Guardrail Backend |
| :---: | :--- | :---: | :--- | :---: | :--- | :--- |
| 4 | `create_menu` | `Rencana` | `POST /api/menus` | `owner` | `{ "name": "Soto Daging", "kategori": "Soto", "price": 15000 }` | `name` unik (*case-insensitive*, 1–100 kar), `kategori` (1–50 kar), `price` int `>= 0`. ID `M-XXXXXXXX`. |
| 5 | `update_menu` | `Rencana` | `PUT /api/menus/:id` | `owner` | `{ "id": "M-7K3P9X2A", "name": "Soto Ayam", "kategori": "Soto", "price": 12000 }` | Wajib payload lengkap (`id`, `name`, `kategori`, `price`); cek eksistensi `id` & keunikan `name`. |
| 6 | `delete_menu` | `Rencana` | `DELETE /api/menus/:id` | `owner` | `{ "id": "M-7K3P9X2A" }` | Cek eksistensi `id`; aman terhadap histori nota (`ON DELETE SET NULL`). |
| 7 | `create_penjualan` | `Aktif` | `POST /api/penjualan` | `owner`, `staff` | `{ "tanggal": "2026-12-03", "sumberPesanan": "Umum", "items": [{ "menuId": "M-7K3P9X2A", "quantity": 3 }] }` | `sumberPesanan` opsional (`enum: ["Umum", "GoFood", "ShopeeFood"]`, `default: "Umum"`). Harga & `totalTransaksi` dihitung ulang dari tabel `menus`; paksa `sumberData: "chat"`. |
| 8 | `update_penjualan` | `Rencana` | `PUT /api/penjualan/:id` | `owner`, `staff` | `{ "idTransaksi": "PJ-7K3P9X2A", "tanggal": "2026-12-03", "sumberPesanan": "ShopeeFood", "items": [{ "idDetail": "PJ-7K3P9X2A-01", "quantity": 3 }, { "menuId": "M-9B4C6D8E", "quantity": 1 }] }` | `sumberPesanan` opsional (`enum: ["Umum", "GoFood", "ShopeeFood"]`, `default: "Umum"`). Item lama kirim `idDetail` (pertahankan harga historis); item baru kirim `menuId` (pakai harga menu saat ini). |
| 9 | `delete_penjualan` | `Rencana` | `DELETE /api/penjualan/:id` | `owner`, `staff` | `{ "idTransaksi": "PJ-7K3P9X2A" }` | Cek eksistensi `idTransaksi`; hapus nota beserta seluruh detailnya (`ON DELETE CASCADE`). |
| 10 | `create_pengeluaran` | `Aktif` | `POST /api/pengeluaran` | `owner`, `staff` | `{ "tanggal": "2026-12-03", "kategori": "Umum", "items": [{ "item": "Ayam 2 kg", "harga": 74000, "keterangan": "Pasar pagi" }] }` | `kategori` opsional (`Umum` \| `GoFood` \| `ShopeeFood`, default `"Umum"`), `harga` int `>= 1`, `keterangan` opsional; paksa `sumberData: "chat"`. |
| 11 | `update_pengeluaran` | `Rencana` | `PUT /api/pengeluaran/:id` | `owner`, `staff` | `{ "idPengeluaran": "PG-4M9W2R7B", "tanggal": "2026-12-03", "kategori": "Umum", "item": "Ayam 2 kg", "harga": 80000, "keterangan": null }` | Wajib payload lengkap (`idPengeluaran`, `tanggal`, `kategori`, `item`, `harga`, plus `keterangan` opsional) sesuai kontrak `PUT /api/pengeluaran/:id`. |
| 12 | `delete_pengeluaran` | `Rencana` | `DELETE /api/pengeluaran/:id` | `owner`, `staff` | `{ "idPengeluaran": "PG-4M9W2R7B" }` | Cek eksistensi `idPengeluaran` sebelum membuat draft & saat konfirmasi. |

---

## 7. Kontrak Internal Backend → AI Service (`POST /chat`)

Kontrak komunikasi dari **Backend (`apps/server`)** menuju **AI Service (`apps/ai-service`, `${AI_SERVICE_URL}`)** untuk orkestrasi LLM Tool Calling (tanpa session/history pada masa testing).

### Request (`POST ${AI_SERVICE_URL}/chat`)

Backend mengirim header `X-API-Key` berisi nilai `AI_INTERNAL_API_KEY` yang sama dengan ai-service.

```json
{
  "text": "Terjual 3 soto ayam lewat GoFood",
  "referenceDate": "2026-12-03",
  "userRole": "owner"
}
```
| Field | Tipe | Keterangan |
| :--- | :--- | :--- |
| `text` | `string` | Pesan asli pengguna (sudah divalidasi 1–500 karakter oleh Backend). |
| `referenceDate` | `string` (`YYYY-MM-DD`) | Tanggal hari ini dalam WIB (`Asia/Jakarta`) sebagai acuan relatif LLM ("hari ini", "kemarin", "minggu ini"). |
| `userRole` | `owner` \| `staff` | Role pengguna dari JWT Backend sebagai konteks batasan akses bagi LLM dan filter manifest tool (penegakan keamanan tetap di Backend). |

### Response `200 OK` dari AI Service

AI Service selalu mengembalikan salah satu dari **2 bentuk** berdasarkan field `type`:

**1. `type: "reply"` (Alur READ selesai, klarifikasi, penolakan role/guardrail, atau di luar konteks):**
```json
{
  "type": "reply",
  "reply": "Sentimen ulasan minggu ini dominan positif (67%) dengan 8 positif, 2 netral, dan 2 negatif.",
  "intent": "rekap",
  "confidence": 0.94
}
```

Untuk `create_penjualan`, menu yang tidak cocok dengan daftar menu dikirim di `unmatchedItems` (maksimal 20, `name` 1–150 karakter, `quantity` bilangan bulat ≥ 1). `tool.arguments.items` hanya berisi menu yang cocok dan boleh kosong:
```json
{
  "type": "tool_call",
  "reply": "Mohon konfirmasi catatan pemasukan berikut. Ada menu yang belum dikenali, pilih menu yang sesuai atau hapus dari daftar.",
  "tool": {
    "name": "create_penjualan",
    "arguments": {
      "tanggal": "2026-12-18",
      "namaPembeli": "GoFood",
      "items": [{ "menuId": "M001", "quantity": 2 }]
    }
  },
  "unmatchedItems": [{ "name": "penyetan lele", "quantity": 1 }]
}
```

Kedua bentuk boleh menyertakan `intent` dan `confidence` hasil klasifikasi. Backend menyimpannya di `chat_logs`. Jika tidak ada, `intent` diisi dari nama tool (`create_penjualan` → `pemasukan`, `create_pengeluaran` → `pengeluaran`) atau dibiarkan `null`.

**2. `type: "tool_call"` (Alur WRITE — LLM sudah memilih tool & menyusun payload sesuai [§6.2](#62-write-tools-type-write-requiresconfirmation-true)):**
```json
{
  "type": "tool_call",
  "reply": "Mohon konfirmasi catatan pemasukan berikut.",
  "tool": {
    "name": "create_penjualan",
    "arguments": {
      "tanggal": "2026-12-03",
      "sumberPesanan": "GoFood",
      "items": [
        {
          "menuId": "M-7K3P9X2A",
          "quantity": 3
        }
      ]
    }
  }
}
```

### Validasi Ketat Template Payload dari Manifest
- AI Service memuat definisi & JSON Schema tool secara dinamis dari `GET /api/chat/tools` (di-cache dengan TTL 60 detik di `app/tool_manifest.py`) dan memfilternya berdasarkan `userRole`.
- Sebelum mengembalikan `type: "tool_call"`, AI Service menormalisasi argumen LLM lalu melakukan **validasi ketat terhadap JSON Schema template manifest** (`required`, tipe data, `enum`, `minimum`, `minItems`, serta penolakan field ekstra saat `additionalProperties: false`). Jika payload tidak lolos validasi template, AI Service tidak mengembalikan `tool_call` melainkan membalas `type: "reply"` yang meminta klarifikasi.
- Di sisi Backend, [`utils/toolExecutor.js`](../utils/toolExecutor.js) tetap memvalidasi ulang `tool.arguments` secara ketat dengan Joi (`allowUnknown: false`, `convert: false`) dan mencocokkan ID/harga resmi ke database sebelum membuat draft konfirmasi.

### Penanganan Error AI Service
- Batas waktu panggilan Backend → AI Service diatur `AI_SERVICE_TIMEOUT_MS` (bawaan **30 detik**), termasuk waktu membaca isi respons.
- Backend memetakan error AI Service ke kode untuk Frontend (detail teknis tidak diteruskan):
  | Kondisi dari AI Service | Respons Backend |
  | :--- | :--- |
  | Tidak menjawab dalam batas waktu | `504`, `data.code: "AI_TIMEOUT"` |
  | HTTP `429` (`QUOTA_EXCEEDED`, kuota Gemini habis) | `503`, `data.code: "AI_QUOTA_EXCEEDED"` |
  | Tidak bisa dihubungi, HTTP `4xx`/`5xx` lain, atau respons tidak dikenali | `503`, `data.code: "AI_UNAVAILABLE"` |
- Pesan untuk pengguna ada di [§5.1](#51-kirim-pesan). Setiap kegagalan tetap dicatat di `chat_logs` dengan `status: "gagal"` dan `kode_error`.

---

## 8. Ekstensi Kontrak Rekap ChatBot

Status: telah diimplementasikan dan diuji secara lokal pada
branch `feature/jalil-ai-recap`. Permintaan yang dikenali parser deterministik tidak memerlukan Gemini untuk ekstraksi parameter.

Bagian ini menjelaskan kontrak aktual fitur rekap ChatBot.
Rancangan tool lainnya pada bagian sebelumnya tetap
dipertahankan sebagai referensi pengembangan tim.

### 8.1 READ Tool: get_recap

| Properti | Nilai |
|---|---|
| Name | `get_recap` |
| Type | `read` |
| Requires Confirmation | `false` |
| Allowed Roles | `owner`, `staff` |
| Method | `POST` |
| Endpoint | `/api/chat/tools/execute` |
| Authentication | `X-API-Key` |

Tool ini menggunakan repository, period resolver, dan
summary builder dari modul Dashboard agar hasil rekap
konsisten dengan data aktual yang ditampilkan aplikasi.

Implementasi utama berada pada:

- `utils/recapService.js`
- `utils/toolRegistry.js`
- `utils/toolExecutor.js`

### 8.2 Parameter dan JSON Schema

| Parameter | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `metric` | string | Ya | Jenis rekap |
| `period` | string | Ya | Periode rekap |
| `startDate` | string | Untuk custom | Tanggal awal |
| `endDate` | string | Untuk custom | Tanggal akhir |

JSON Schema parameter pada tool manifest:

```json
{
  "type": "object",
  "properties": {
    "metric": {
      "type": "string",
      "enum": [
        "ringkasan",
        "pemasukan",
        "pengeluaran",
        "untung_kotor",
        "top_menu",
        "sentimen"
      ]
    },
    "period": {
      "type": "string",
      "enum": [
        "hari",
        "minggu",
        "bulan",
        "tahun",
        "custom"
      ]
    },
    "startDate": {
      "type": "string"
    },
    "endDate": {
      "type": "string"
    }
  },
  "required": ["metric", "period"],
  "additionalProperties": false
}
```

Schema di atas menampilkan struktur inti parameter tanpa
field deskripsi masing-masing properti.

Validasi tanggal dan kewajiban tanggal untuk periode custom
dilakukan kembali oleh Backend.

#### Perbedaan Manifest dan Validasi Runtime

Tool manifest mewajibkan parameter `metric` dan `period`.
AI Service mengikuti kontrak tersebut ketika memanggil
get_recap.

Pada validasi runtime Backend, `metric` tetap wajib,
sedangkan `period` memiliki default `minggu` karena
menggunakan dashboardQuerySchema.

Jika period bernilai custom, startDate dan endDate
wajib disertakan.

Perbedaan ini tidak mengubah kontrak tool manifest.
AI Service tetap harus mengirimkan metric dan period
secara eksplisit.

### 8.3 Metric yang Didukung

| Metric | Keterangan |
|---|---|
| `ringkasan` | Pemasukan, pengeluaran, sisa pemasukan, dan statistik nota |
| `pemasukan` | Total pemasukan pada periode terpilih |
| `pengeluaran` | Total pengeluaran pada periode terpilih |
| `untung_kotor` | Selisih pemasukan dan pengeluaran |
| `top_menu` | Daftar maksimal lima menu terlaris |
| `sentimen` | Ringkasan sentimen ulasan pelanggan |

Metric `untung_kotor` merupakan nama internal untuk
sisa pemasukan, yaitu total pemasukan dikurangi total
pengeluaran, bukan laba kotor akuntansi.

### 8.4 Aturan Periode

Seluruh periode mengikuti kontrak Dashboard dan zona
waktu Asia/Jakarta (WIB).

| Period | Cakupan |
|---|---|
| `hari` | Tanggal hari ini |
| `minggu` | Tujuh hari terakhir termasuk hari ini |
| `bulan` | Tanggal pertama hingga terakhir bulan berjalan |
| `tahun` | Tanggal 1 Januari hingga hari ini |
| `custom` | Rentang tanggal awal dan akhir yang ditentukan |

Aturan validasi:

- Tanggal menggunakan format `YYYY-MM-DD`.
- Tanggal harus valid secara kalender.
- Tanggal awal dan akhir wajib untuk periode custom.
- Rentang tanggal bersifat inklusif.
- Tanggal awal tidak boleh melebihi tanggal akhir.
- Metric dan period harus termasuk nilai yang didukung.

Permintaan kemarin, bulan lalu, bulan dan tahun eksplisit,
serta rentang tanggal tertentu dapat dikonversi menjadi
periode custom oleh AI Service.

### 8.5 Contoh Request

Request internal:

```http
POST /api/chat/tools/execute
Content-Type: application/json
X-API-Key: <AI_INTERNAL_API_KEY>
```

Request body:

```json
{
  "tool": "get_recap",
  "arguments": {
    "metric": "ringkasan",
    "period": "custom",
    "startDate": "2026-11-01",
    "endDate": "2026-11-30"
  }
}
```

Contoh request menggunakan periode relatif:

```json
{
  "tool": "get_recap",
  "arguments": {
    "metric": "pemasukan",
    "period": "hari"
  }
}
```

### 8.6 Struktur Response

Hasil tool dikembalikan melalui `data.tool` dan
`data.result`.

Setiap result memiliki `metric` dan `filter`.

Field tambahan berdasarkan metric:

| Metric | Field hasil |
|---|---|
| `ringkasan` | `balance`, `highlights` |
| `pemasukan` | `pemasukan` |
| `pengeluaran` | `pengeluaran` |
| `untung_kotor` | `sisaPemasukan` |
| `top_menu` | `topMenus` |
| `sentimen` | `sentiment` |

Contoh response untuk periode tanpa transaksi:

```json
{
  "status": "success",
  "message": "Tool 'get_recap' berhasil dijalankan",
  "data": {
    "tool": "get_recap",
    "result": {
      "metric": "ringkasan",
      "filter": {
        "period": "custom",
        "startDate": "2026-11-01",
        "endDate": "2026-11-30"
      },
      "balance": {
        "pemasukan": 0,
        "pengeluaran": 0,
        "selisih": 0
      },
      "highlights": {
        "totalNota": 0,
        "averageOrderValue": 0,
        "maxDailyNota": 0,
        "busiestDates": []
      }
    }
  }
}
```

#### Aturan Perhitungan Keuangan

- Pemasukan dihitung dari total transaksi penjualan.
- Total satu nota dihitung satu kali, bukan berulang
  berdasarkan jumlah detail item.
- Pengeluaran dihitung dari total catatan pengeluaran.
- Selisih merupakan pemasukan dikurangi pengeluaran.
- Seluruh nominal dihitung oleh Backend.

#### Statistik Nota

| Field | Keterangan |
|---|---|
| `totalNota` | Jumlah nota penjualan |
| `averageOrderValue` | Rata-rata nominal per nota, dibulatkan |
| `maxDailyNota` | Jumlah nota harian tertinggi |
| `busiestDates` | Daftar tanggal dengan jumlah nota harian tertinggi |

Jika beberapa tanggal memiliki jumlah nota tertinggi
yang sama, seluruh tanggal tersebut dapat ditampilkan.

#### Struktur Menu Terlaris

Setiap elemen `topMenus` memiliki:

| Field | Keterangan |
|---|---|
| `rank` | Peringkat menu |
| `name` | Nama menu |
| `sold` | Jumlah porsi terjual |
| `revenue` | Total pendapatan menu |

Pengurutan mengikuti helper Dashboard: jumlah terjual
menurun, pendapatan menurun, kemudian nama menu menaik.

Jika tidak ada penjualan, hasil berupa array kosong.

#### Struktur Sentimen

Objek `sentiment` mengikuti hasil summary builder Dashboard.

| Field | Keterangan |
|---|---|
| `total` | Jumlah ulasan |
| `positif` | Jumlah ulasan positif |
| `netral` | Jumlah ulasan netral |
| `negatif` | Jumlah ulasan negatif |
| `belumDianalisis` | Jumlah ulasan belum dianalisis |
| `positifPct` | Persentase positif |
| `netralPct` | Persentase netral |
| `negatifPct` | Persentase negatif |

Tool membaca hasil sentimen yang tersedia pada database.
Tool tidak menjalankan analisis sentimen baru.

Field `dominantSentiment` dan `averageRating` pada
rancangan get_sentiment_summary bukan bagian dari
kontrak aktual get_recap.

### 8.7 Alur Pemrosesan Rekap

```mermaid
sequenceDiagram
    actor User as Pengguna
    participant BE as Backend
    participant AI as AI Service
    participant LLM as Gemini
    participant DB as PostgreSQL

    User->>BE: POST /api/chat
    BE->>BE: Autentikasi dan otorisasi
    BE->>AI: text, referenceDate, userRole
    AI->>AI: Intent classification dan recap guard
    AI->>AI: Deterministic parser

    opt Pola tidak dikenali parser
        AI->>LLM: Ekstraksi parameter rekap
        LLM-->>AI: Parameter rekap
    end

    AI->>AI: Validasi parameter

    alt Parameter membutuhkan klarifikasi
        AI-->>BE: Clarification reply
        BE-->>User: Reply, confirmation null
    else Parameter valid
        AI->>BE: POST /api/chat/tools/execute
        BE->>BE: Validasi API key dan argumen
        BE->>DB: Query read-only
        DB-->>BE: Data aktual
        BE->>BE: Dashboard summary builder
        BE-->>AI: Hasil get_recap
        AI->>AI: Deterministic formatter
        AI-->>BE: type reply
        BE-->>User: Reply, confirmation null
    end
```

Gemini digunakan sebagai fallback ekstraksi parameter.
Nominal keuangan tidak dihitung oleh Gemini.

Hasil get_recap tidak dikirim kembali ke Gemini untuk
menyusun jawaban akhir.

Permintaan yang membutuhkan klarifikasi tidak memanggil
get_recap dan tidak membuat draft konfirmasi.

### 8.8 Status Tool Manifest

Manifest aktual pada branch pengembangan fitur rekap:

| Tool | Type | Requires Confirmation | Allowed Roles |
|---|---|---|---|
| `get_menus` | read | false | owner, staff |
| `get_recap` | read | false | owner, staff |
| `create_penjualan` | write | true | owner, staff |
| `create_pengeluaran` | write | true | owner, staff |

Total: empat tools, terdiri dari dua READ dan dua WRITE.

Manifest dapat diambil melalui:

```http
GET /api/chat/tools
X-API-Key: <AI_INTERNAL_API_KEY>
```

Daftar 12 tools pada Bagian 6 merupakan rancangan awal
dan bukan manifest runtime aktual pada branch ini.

Tool get_recap tidak menggantikan seluruh cakupan
get_transactions maupun get_sentiment_summary yang
terdapat pada rancangan awal.

### 8.9 Keamanan dan Otorisasi

- Endpoint ChatBot pengguna memerlukan autentikasi.
- Role pengguna berasal dari JWT yang diverifikasi Backend.
- Akses ChatBot dibatasi untuk owner dan staff.
- Endpoint tool internal dilindungi X-API-Key.
- Endpoint eksekusi internal hanya menerima READ tool.
- Role internal untuk eksekusi READ menggunakan staff.
- Tool get_recap mengizinkan role owner dan staff.
- Argumen tool divalidasi sebelum pengambilan data.
- Tool get_recap tidak membuat confirmation draft.
- Tool get_recap tidak menambah, mengubah, atau
  menghapus transaksi.
- Tool WRITE tetap membutuhkan konfirmasi pengguna.
- Tidak ada perubahan schema database.

Role internal READ bukan pengganti autentikasi dan
otorisasi pengguna pada endpoint ChatBot publik.

### 8.10 Penanganan Error

| HTTP Status | Kondisi |
|---|---|
| `200` | READ tool berhasil dijalankan |
| `400` | Metric, period, atau tanggal tidak valid |
| `401` | X-API-Key tidak ada atau tidak sesuai |
| `403` | WRITE tool dipanggil melalui endpoint READ |
| `404` | Nama tool tidak terdaftar |
| `500` | Kesalahan internal yang tidak tertangani |
| `503` | Gangguan layanan atau konfigurasi internal tidak tersedia |

Tabel tersebut menjelaskan kondisi umum endpoint internal.

Untuk permintaan ChatBot dengan parameter rekap yang
ambigu atau tidak valid, AI Service dapat mengembalikan
jawaban klarifikasi tanpa mengeksekusi READ tool.

Respons klarifikasi yang berhasil diproses oleh endpoint
ChatBot dapat memiliki HTTP 200 dan confirmation null.

### 8.11 Contoh Integrasi Frontend

Request:

```http
POST /api/chat
Content-Type: application/json
```

```json
{
  "text": "Rekap pemasukan bulan November 2026"
}
```

Contoh response untuk periode tanpa pemasukan:

```json
{
  "status": "success",
  "message": "Pesan berhasil diproses",
  "data": {
    "reply": "Total pemasukan warung periode 1 November 2026 sampai 30 November 2026 adalah Rp0.",
    "confirmation": null
  }
}
```

Frontend tidak perlu membuat confirmation card untuk
jawaban rekap.

Nominal pada contoh response bergantung pada kondisi
database dan periode yang diminta pengguna.

### 8.12 Hasil Pengujian Lokal

| Pengujian | Hasil |
|---|---|
| Registrasi dan eksekusi READ tool | 11/11 PASS |
| Backend security dan validation | 10/10 PASS |
| Backend period testing | 7/7 PASS |
| Custom date range backend | 9/9 PASS |
| Live recap API retesting | 12/12 PASS |
| Final data integrity | 14/14 PASS |
| Authorized regression cleanup | 3/3 transaksi |
| Post-cleanup verification | 16/16 PASS |
| Final regression sign-off | 24/24 PASS |

Pengujian regression juga mencakup:

- Pembuatan draft pemasukan dan pengeluaran.
- Pembatalan draft tanpa perubahan transaksi.
- Persistensi transaksi setelah konfirmasi.
- Penolakan konfirmasi berulang secara berurutan.
- Penanganan pertanyaan di luar konteks.
- Integritas Catatan dan Dashboard.

Tiga transaksi dummy regression telah dihapus melalui
endpoint transaksi yang sesuai setelah mendapatkan
persetujuan penghapusan.

Snapshot Catatan dan Dashboard kembali sesuai dengan
baseline sebelum regression testing.

### 8.13 Keterbatasan yang Diketahui

- Cakupan permintaan rekap bergantung pada intent
  classification, recap guard, parser, dan fallback Gemini.
- Tidak seluruh variasi bahasa pengguna telah diuji.
- Pengujian sentimen end-to-end menggunakan kondisi
  ulasan kosong.
- Saat pengujian awal rekap, riwayat dan draft belum disimpan di database. Uji ulang dengan penyimpanan `chat_logs` diperlukan untuk memeriksa integrasi.
- Pengujian duplicate confirmation dilakukan secara
  berurutan, bukan pengujian concurrency atau restart.

Regression testing menemukan dua keterbatasan pada
routing transaksi ambigu:

| ID | Input | Status |
|---|---|---|
| AMB03 | Catat pengeluaran | FAIL |
| AMB04 | Catat pemasukan | PARTIAL |

Kedua kasus tidak menghasilkan draft konfirmasi dan
tidak mengubah data transaksi.

Berdasarkan perbandingan source code, keterbatasan
tersebut diduga berasal dari routing transaksi yang
sudah tersedia sebelumnya. Runtime branch main belum
diverifikasi langsung.

Perbaikan ditunda untuk pekerjaan routing transaksi
terpisah dan tidak menjadi blocker fitur rekap.

### 8.14 Referensi Implementasi

- [Recap Service](../utils/recapService.js)
- [Tool Registry](../utils/toolRegistry.js)
- [Tool Executor](../utils/toolExecutor.js)
- [ChatBot Controller](../controller/chatBotController.js)
- [AI Worker Documentation](../../../../../ai-service/docs/AI_WORKER.md)
- [Recap Testing Report](../../../../../ai-service/docs/RECAP_TEST_REPORT.md)
