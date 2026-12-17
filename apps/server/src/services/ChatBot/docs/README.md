# Dokumentasi API ChatBot (`services/ChatBot`)

Spesifikasi API modul **Asisten AI ChatBot (`ChatBot`)** berbasis **LLM Tool Calling** pada `apps/server/src/services/ChatBot`. Dokumen ini adalah **acuan utama** modul bagi tim Backend, Frontend, dan Tim AI; implementasi kode wajib mengikuti isinya. Konvensi umum dan peta seluruh endpoint ada di [Dokumentasi API Agentris (`docs/API_CONTRACT.md`)](../../../../../../docs/API_CONTRACT.md), sedangkan skema tabel ada di [Skema Database (`docs/DATABASE_SCHEMA.md`)](../../../../../../docs/DATABASE_SCHEMA.md).

> **Status: `Aktif` (3 Tools Aktif, Tanpa Riwayat DB).** Endpoint `/api/chat`, `/api/chat/confirm`, `/api/chat/tools`, dan `/api/chat/tools/execute` sudah **aktif** dan terdaftar di [src/routes/index.js](../../../routes/index.js) dengan 3 tool terimplementasi (`get_menus`, `create_penjualan`, `create_pengeluaran`), sedangkan `GET /api/chat/history` tetap berstatus `Ditunda`. Frontend ([chatApi.js](../../../../../client/src/apis/chatApi.js), [useChatBot.js](../../../../../client/src/hooks/useChatBot.js)) sudah terintegrasi memanggil `POST /api/chat` dan `POST /api/chat/confirm`. Riwayat percakapan berjalan 1 sesi di state Frontend (hilang saat refresh) tanpa menyimpan ke database, sedangkan draft konfirmasi aksi (`actionId`) disimpan sementara di memori server (`Map` + TTL 15 menit).

---

## 1. Ringkasan Modul & Arsitektur

- **Base URL (Development):** `http://localhost:3000/api`
- **Prefix Route:** `/chat` (terdaftar aktif di [src/routes/index.js](../../../routes/index.js))
- **Peran Backend:** Gerbang aman Frontend ↔ AI Service, **penyedia katalog & eksekutor *READ tools*** bagi tim AI, validator otoritas data (role, harga resmi, ID `nanoid`), serta eksekutor akhir *WRITE tools* setelah konfirmasi pengguna.
- **Penyimpanan Draft Sementara (Masa Testing):** `Map` di memori server dengan ID `nanoid` berformat `ACT-XXXXXXXX` (8 karakter alfanumerik aman) dan masa berlaku **15 menit** (otomatis terhapus saat kedaluwarsa atau server restart). Pada tahap berikutnya saat riwayat persisten diaktifkan, penyimpanan ini dapat dipindahkan ke tabel `chat_logs` di [prisma/schema.prisma](../../../../prisma/schema.prisma).
- **Integrasi AI Service:** Backend meneruskan pesan ke `POST ${AI_SERVICE_URL}/chat`, sedangkan AI Service mengambil daftar tool dari `GET /api/chat/tools` dan mengeksekusi *READ tools* melalui `POST /api/chat/tools/execute`.

### Struktur Lapisan
| Lapisan | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Routes** | [routes/index.js](../routes/index.js) | Definisi endpoint user (`/chat`, `/chat/confirm`) ber-`authenticateToken` dan endpoint tool internal (`/chat/tools`, `/chat/tools/execute`) ber-`X-API-Key`. |
| **Validation** | [validation/schema.js](../validation/schema.js) | Skema Joi `chatMessageSchema`, `chatConfirmSchema`, dan `toolExecuteSchema`. |
| **Controller** | [controller/chatBotController.js](../controller/chatBotController.js) | Orkestrasi pesan user (`sendMessage`, `confirmAction`) serta penyedia tool (`getToolsManifest`, `executeReadTool`). |
| **Utils** | [utils/toolRegistry.js](../utils/toolRegistry.js), [utils/toolExecutor.js](../utils/toolExecutor.js), [utils/draftStore.js](../utils/draftStore.js), [utils/aiChatClient.js](../utils/aiChatClient.js), [utils/internalAuth.js](../utils/internalAuth.js) | Definisi tools aktif dalam JSON Schema (3 tools aktif dari rancangan 12 tools), eksekutor read/write ke repository modul terkait, penyimpanan draft sementara (`Map` + TTL 15 menit), klien HTTP ke AI Service (`X-API-Key`, timeout 60 detik), dan middleware autentikasi internal `X-API-Key`. |
| **Repository** | [repositories/chatBotRepository.js](../repositories/chatBotRepository.js) | Adapter akses lintas repository (`Menus`, `Catatan`, `Ulasan`) serta persiapan persistensi `chat_logs` pada tahap berikutnya. |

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

1. **Alur READ (Pertanyaan informasi menu, catatan/riwayat, atau kondisi sentimen):**
   - AI Service mengambil daftar tool dari `GET /api/chat/tools`.
   - Saat user bertanya di `POST /api/chat`, AI Service menentukan *read tool* yang sesuai lalu memanggil `POST /api/chat/tools/execute` ke Backend.
   - Backend mengembalikan data ringkas JSON → AI Service memberikannya ke LLM untuk dirangkai menjadi jawaban natural → AI Service mengembalikan `{ type: "reply", reply }` → Backend mengembalikan `{ status: "success", message, data: { reply, confirmation: null } }` ke Frontend.
2. **Alur WRITE (Perintah tambah/ubah/hapus menu atau catatan transaksi):**
   - Bila butuh mencari ID menu atau ID transaksi terlebih dahulu, AI Service boleh memanggil *read tool* (`get_menus` / `get_transactions`) lewat `POST /api/chat/tools/execute`.
   - Setelah menyusun payload sesuai standar kontrak API, AI Service **berhenti** dan mengembalikan `{ type: "tool_call", reply, tool: { name, arguments } }` ke Backend.
   - Backend mengecek role, memvalidasi payload & database, menghitung ulang nominal resmi, menyimpan draft di memori (`ACT-XXXXXXXX`, TTL 15 menit), lalu mengirim `{ status: "success", message, data: { reply, confirmation } }` ke Frontend untuk ditampilkan di `ChatConfirmation.jsx`.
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
    BE-->>AI: Manifest tools aktif (saat ini 3 tools) & JSON Schema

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
        BE->>BE: Simpan draft sementara di Map (actionId: ACT-XXXXXXXX, TTL 15m)
        BE-->>User: 200 { status: "success", message, data: { reply, confirmation } }
        User->>BE: POST /api/chat/confirm { actionId, decision } (Cookie accessToken)
        alt decision = approved
            BE->>DB: Eksekusi mutasi ke Menus / Penjualan / Pengeluaran
            BE-->>User: 201 / 200 { status: "success", message, data: { actionId, tool, status: "approved", reply, result } }
        else decision = rejected
            BE->>BE: Tandai draft rejected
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
| `400` | `fail` | Validasi Joi gagal (`text` kosong/>500 karakter, `decision` di luar `approved`/`rejected`, argumen tool tidak valid, atau rentang tanggal terbalik). |
| `401` | `fail` | Cookie `accessToken` tidak valid/kedaluwarsa (jalur User), atau header `X-API-Key` tidak ada/salah (jalur Tool Internal). |
| `403` | `fail` | Pengguna non-`owner` mencoba mengeksekusi aksi menu, pengguna mencoba mengonfirmasi draft milik pengguna lain, atau AI Service mencoba memanggil *write tool* di `/api/chat/tools/execute`. |
| `404` | `fail` | `actionId` tidak ditemukan atau sudah kedaluwarsa (>15 menit), nama tool tidak terdaftar, atau ID menu/transaksi target tidak ditemukan. |
| `409` | `fail` | `actionId` sudah pernah diproses sebelumnya, atau nama menu bentrok (*duplicate*) saat eksekusi `create_menu`/`update_menu`. |
| `500` | `error` | Kesalahan internal server / database yang tidak tertangani. |
| `503` | `error` | AI Service tidak dapat dihubungi, timeout, atau mengembalikan gangguan layanan. |

---

## 4. Ringkasan Fitur & Endpoint ChatBot

| Jalur | Fitur | Method | Endpoint | Auth / Role | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| **User** | [Kirim Pesan](#51-kirim-pesan) | `POST` | `/api/chat` | Cookie `accessToken` | `Aktif` |
| **User** | [Konfirmasi Eksekusi Aksi](#52-konfirmasi-eksekusi-aksi) | `POST` | `/api/chat/confirm` | Cookie `accessToken` *(+ `owner` untuk menu)* | `Aktif` |
| **Internal AI** | [Katalog & Skema Tools](#53-katalog--skema-tools) | `GET` | `/api/chat/tools` | Header `X-API-Key` | `Aktif` |
| **Internal AI** | [Eksekusi Read Tool](#54-eksekusi-read-tool) | `POST` | `/api/chat/tools/execute` | Header `X-API-Key` *(khusus `read`)* | `Aktif` |
| **Tahap Berikutnya** | [Riwayat Chat](#55-riwayat-chat-ditunda--tahap-berikutnya) | `GET` | `/api/chat/history` | Cookie `accessToken` | `Ditunda` |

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
- **Error Umum:**
  - `400 Bad Request`: `text` kosong atau lebih dari 500 karakter.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `503 Service Unavailable`: `{ "status": "error", "message": "Layanan AI sedang tidak tersedia, silakan gunakan pencatatan manual" }`.

---

### 5.2 Konfirmasi Eksekusi Aksi

Menjalankan atau membatalkan draft aksi berdasarkan `actionId` yang tersimpan di memori sementara Backend. Endpoint ini berjalan **sepenuhnya di Backend** tanpa memanggil AI Service lagi.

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
- **Aturan Validasi (`chatConfirmSchema`):**
  | Field | Wajib | Tipe & Batasan | Keterangan |
  | :--- | :---: | :--- | :--- |
  | `actionId` | Ya | `string`, trimmed, 1–36 karakter | ID draft dari `data.confirmation.actionId` pada `POST /api/chat`. |
  | `decision` | Ya | `approved` \| `rejected` | Keputusan pengguna atas draft aksi. |

- **Response `201 Created` (`decision: "approved"` untuk aksi `create_*`):**
  ```json
  {
    "status": "success",
    "message": "Aksi dari chat berhasil dijalankan",
    "data": {
      "actionId": "ACT-7K3P9X2A",
      "tool": "create_penjualan",
      "status": "approved",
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
  - `400 Bad Request`: `actionId` kosong atau `decision` bukan `approved`/`rejected`.
  - `401 Unauthorized`: belum login / token tidak valid.
  - `403 Forbidden`: draft milik user lain atau role bukan `owner` untuk aksi menu.
  - `404 Not Found`: `{ "status": "fail", "message": "Draft konfirmasi tidak ditemukan atau sudah kedaluwarsa" }`.
  - `409 Conflict`: `{ "status": "fail", "message": "Konfirmasi aksi ini sudah pernah diproses sebelumnya" }` atau nama menu bentrok saat eksekusi.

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
  *(Saat ini `GET /api/chat/tools` mengembalikan **3 tools aktif** — `get_menus`, `create_penjualan`, `create_pengeluaran` — dari rancangan 12 tools yang dirinci beserta statusnya di [§6](#6-katalog-lengkap-tools-acuan-tim-ai).)*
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

### 5.5 Riwayat Chat *(Ditunda — Tahap Berikutnya)*

- **Method & Endpoint:** `GET /api/chat/history` *(Auth: Cookie `accessToken`)*
- **Status:** **Belum diimplementasikan pada tahap testing.** Riwayat percakapan saat ini bersifat sementara 1 sesi di state Frontend (`useChatBot.js`). Spesifikasi penuh akan diaktifkan ketika persistensi tabel `chat_logs` mulai diterapkan.

---

## 6. Katalog Lengkap Tools (Acuan Tim AI)

Rancangan penuh mencakup **12 tools** (3 `read` + 9 `write`). Saat ini **5 tools sudah diimplementasikan dan aktif** di [`utils/toolRegistry.js`](../utils/toolRegistry.js) dan dikembalikan oleh `GET /api/chat/tools`:
- **Aktif (5 tools):** seluruh 3 READ tools (`get_menus`, `get_transactions`, `get_sentiment_summary`) dan 2 WRITE tools (`create_penjualan`, `create_pengeluaran`).
- **Rencana (7 tools):** `create_menu`, `update_menu`, `delete_menu`, `update_penjualan`, `delete_penjualan`, `update_pengeluaran`, `delete_pengeluaran`.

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

- **Header Wajib:**
  - `Content-Type: application/json`
  - **`X-API-Key: <AI_INTERNAL_API_KEY>`** *(diverifikasi secara timing-safe di AI Service; request tanpa key atau key tidak cocok ditolak `401 Unauthorized`, dan jika key server belum dikonfigurasi mengembalikan `503 Service Unavailable`).*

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
  "reply": "Berikut daftar menu soto yang tersedia: Soto Ayam (Rp10.000)."
}
```

**2. `type: "tool_call"` (Alur WRITE — LLM sudah memilih tool aktif & menyusun payload sesuai [§6.2](#62-write-tools-type-write-requiresconfirmation-true)):**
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
- Timeout panggilan Backend → AI Service di [`utils/aiChatClient.js`](../utils/aiChatClient.js) ditetapkan **`60` detik** (`REQUEST_TIMEOUT = 60000` ms) untuk mengakomodasi putaran *Agentic Read-Tool Loop* dan retry Gemini.
- Error dari AI Service (`401`, `422`, `500`, `503`, respons tidak sesuai skema, atau timeout jaringan) selalu dinormalisasi Backend menjadi `{ "status": "error", "message": "Layanan AI sedang tidak tersedia, silakan gunakan pencatatan manual" }` dengan HTTP `503`.
