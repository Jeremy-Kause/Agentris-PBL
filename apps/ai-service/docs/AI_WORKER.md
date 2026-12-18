# Agentris - AI Worker

## 1. Overview

AI Worker merupakan komponen chatbot Agentris yang membantu
pengguna melakukan pencatatan pemasukan dan pengeluaran
menggunakan bahasa alami.

Implementasi ini menggabungkan model Machine Learning sebagai
guardrail klasifikasi intent, Dynamic Tool Manifest dari backend,
dan Gemini LLM dengan satu unified system prompt serta Agentic
Read-Tool Loop menggunakan Function Calling.

AI Worker tidak memiliki akses langsung untuk menulis transaksi
ke database. Seluruh transaksi harus melalui validasi backend
dan konfirmasi pengguna.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, Axios |
| Backend | Node.js, Express |
| AI Service | Python, FastAPI |
| Intent Classification | TF-IDF, Logistic Regression |
| Large Language Model | Gemini |
| Gemini SDK | google-genai |
| Data Validation | Pydantic, Joi |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, Internal API Key |
| Draft Storage | Database backend (tabel `chat_logs`) |

## 3. Architecture

```mermaid
flowchart TD
    A[React Chatbot] --> B[Express Backend]
    B -->|POST /chat + X-API-Key| C[FastAPI AI Service]
    C --> D[Intent Classifier & ML Guardrails]
    C -->|GET /api/chat/tools - TTL 60s| B
    C --> E[Gemini LLM - Unified Prompt & Read-Tool Loop]
    C -->|POST /api/chat/tools/execute| B
    B -->|Read Menu| F[(PostgreSQL)]
    C -->|Tool Call| B
    B --> G[Database chat_logs]
    G --> A
    A -->|Approve or Reject| B
    B -->|Approved Transaction| F
```

### Responsibilities

- Frontend: menerima pesan dan menampilkan konfirmasi.
- Backend: autentikasi JWT & `X-API-Key`, penyedia manifest tool, eksekusi read tool, validasi Joi ketat, draft, dan eksekusi transaksi.
- AI Service: autentikasi `X-API-Key` pada `POST /chat`, ML guardrails berbasis intent classifier, loader & cache Dynamic Tool Manifest (`app/tool_manifest.py`), orkestrasi Agentic Read-Tool Loop, serta validasi ketat JSON Schema payload sebelum mengembalikan `tool_call`.
- Gemini: memproses pesan dengan satu unified prompt, memanggil READ tool bila perlu (mis. `get_menus`), dan menyusun argumen WRITE tool sesuai JSON Schema manifest.
- PostgreSQL: menyimpan transaksi yang telah disetujui.

## 4. Project Structure

### AI Service

- app/main.py: endpoint FastAPI.
- app/schemas.py: request dan response schema.
- app/llm_worker.py: integrasi Gemini dengan unified prompt dan Agentic Read-Tool Loop.
- app/chat_orchestrator.py: ML guardrail dan orkestrasi alur pemrosesan pesan berbasis Dynamic Tool Manifest.
- app/tool_manifest.py: loader, cache (TTL 60 detik), filter role, dan validator JSON Schema Dynamic Tool Manifest.
- app/backend_client.py: komunikasi internal dengan backend (`GET /api/chat/tools`, `POST /api/chat/tools/execute`).
- app/preprocessing.py: prapemrosesan teks untuk klasifikasi intent.
- app/sentiment_model.py: model analisis sentimen ulasan.
- app/sentiment_preprocessing.py: prapemrosesan teks untuk analisis sentimen.
- app/forecast_model.py: model forecast penjualan porsi menu.
- models/: artefak model Machine Learning.
- requirements.txt: dependency Python.
- .env.example: template konfigurasi environment.

### Backend ChatBot Service

- controller/chatMessageController.js
- controller/chatConfirmationController.js
- controller/chatToolsController.js
- repositories/chatBotRepository.js
- routes/index.js
- validation/schema.js
- utils/aiChatClient.js
- utils/chatLogHelper.js
- utils/draftFormatter.js
- utils/readToolExecutor.js
- utils/toolRegistry.js
- utils/writeDraftBuilder.js
- utils/writeToolExecutor.js
- ../../middlewares/internalAuth.js

### Frontend

- src/apis/chatApi.js

## 5. Environment Configuration

Salin file .env.example menjadi .env pada masing-masing service
dan sesuaikan nilainya dengan environment lokal.

### AI Service

| Variable | Description |
|---|---|
| GEMINI_API_KEY | API Key dari Google AI Studio |
| GEMINI_MODEL | Model Gemini yang digunakan |
| BACKEND_API_URL | Base URL backend |
| AI_INTERNAL_API_KEY | Secret autentikasi internal |

Model yang digunakan saat pengujian adalah gemini-3.5-flash-lite.

### Backend

| Variable | Description |
|---|---|
| AI_SERVICE_URL | Base URL FastAPI |
| AI_INTERNAL_API_KEY | Secret autentikasi internal |
| DATABASE_URL | Koneksi PostgreSQL |
| ACCESS_TOKEN_KEY | Secret access token |
| REFRESH_TOKEN_KEY | Secret refresh token |

AI_INTERNAL_API_KEY harus memiliki nilai yang sama pada
AI Service dan Backend.

Gunakan secret acak yang kuat. Jangan menggunakan placeholder
dari .env.example sebagai secret pada deployment.

File .env tidak boleh di-commit ke repository.

## 6. Installation and Running

Pastikan PostgreSQL tersedia, konfigurasi environment telah
diisi, dan model intent tersedia pada folder models.

Jalankan perintah berikut dari root repository.

### Terminal 1 - AI Service

```powershell
cd apps/ai-service
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe scripts\download_models.py
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Terminal 2 - Backend

```powershell
cd apps/server
npm.cmd ci
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npm.cmd run dev
```

Jalankan migrasi hanya pada database development yang telah
disiapkan dan dipastikan benar.

### Terminal 3 - Frontend

```powershell
cd apps/client
npm.cmd ci
npm.cmd run dev
```

### Service URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:3000/api |
| AI Service | http://127.0.0.1:8000 |
| FastAPI Documentation (perlu header `X-API-Key`) | http://127.0.0.1:8000/docs |
| AI Health Check | http://127.0.0.1:8000/health |

## 7. Intent Classification & ML Guardrails

AI Worker menggunakan model klasifikasi intent yang telah
dikembangkan oleh tim Data Science.

Intent yang tersedia:

- pemasukan
- pengeluaran
- rekap
- di_luar_konteks

Confidence threshold yang digunakan adalah 0.66.

Pesan dengan confidence rendah akan diarahkan untuk klarifikasi.
Pesan di luar konteks akan mendapatkan balasan pembatasan konteks.

Intent `rekap` maupun pertanyaan informasi usaha diproses melalui Agentic Read-Tool Loop di `app/llm_worker.py` menggunakan Dynamic Tool Manifest (`get_menus`, `get_transactions`, `get_sentiment_summary`). Pada `app/chat_orchestrator.py`, guardrail `route_with_manifest` memastikan permintaan rekap ber-confidence tinggi hanya diteruskan ke LLM apabila manifest backend menyediakan READ tool terkait (`get_transactions` atau `get_sentiment_summary`). Nominal transaksi dan ringkasan dihitung oleh backend dari database aktual.

## 8. Transaction Flow

1. Pengguna mengirim pesan melalui chatbot.
2. Backend memvalidasi autentikasi dan input.
3. Backend meneruskan pesan ke AI Service.
4. Model Machine Learning mengklasifikasikan intent.
5. Gemini menjalankan Agentic Read-Tool Loop menggunakan Dynamic Tool Manifest.
6. Untuk pemasukan, Gemini wajib memeriksa daftar menu resmi melalui READ tool `get_menus` sebelum menyusun `create_penjualan` (jika menu tidak ditemukan/ambigu, Gemini meminta klarifikasi; Backend dan Frontend juga tetap mendukung `unmatchedItems` opsional bila dikirim).
7. AI Service menormalisasi dan memvalidasi payload terhadap JSON Schema manifest sebelum mengembalikan `tool_call`.
8. Backend memvalidasi data dan menghitung total transaksi.
9. Backend membuat draft dengan status pending.
10. Frontend menampilkan draft kepada pengguna.
11. Pengguna memeriksa dan boleh mengubah draft, lalu memilih Simpan atau Batal.
    Menu di `unmatchedItems` wajib dipilih ulang atau dihapus sebelum Simpan.
12. Backend menyimpan transaksi hanya setelah persetujuan.

### Example: Income

Input:

Hari ini terjual 3 Nasi Goreng

Expected behavior:

- Intent: pemasukan.
- Menu dicocokkan dengan database.
- Harga menggunakan harga resmi dari database.
- Backend membuat draft pemasukan.
- Transaksi disimpan setelah konfirmasi.

### Example: Expense

Input:

Beli beras 50000

Expected behavior:

- Intent: pengeluaran.
- Nama item: beras.
- Total pengeluaran: Rp50.000.
- Backend membuat draft pengeluaran.
- Transaksi disimpan setelah konfirmasi.

### Incomplete Input

Input:

Beli beras

AI meminta pengguna melengkapi nominal pengeluaran.
Tidak ada transaksi yang disimpan.

### Out of Context

Input:

Siapa presiden Amerika?

AI memberikan balasan pembatasan konteks Agentris.

## 9. API Endpoints

### AI Service

Hanya `GET /health` yang publik. Endpoint lain memerlukan header `X-API-Key` berisi `AI_INTERNAL_API_KEY`.

| Method | Endpoint | Description |
|---|---|---|
| GET | /health | Health check |
| POST | /classify | Intent classification |
| POST | /chat | AI chat orchestration (Dynamic Tool Manifest) |
| POST | /sentiment | Sentiment analysis |
| GET | /v1/forecast | Sales portion forecast |

### Backend

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/chat | Memproses pesan dan membuat draft |
| POST | /api/chat/confirm | Konfirmasi atau pembatalan |
| GET | /api/chat/history | Riwayat percakapan pengguna |
| GET | /api/chat/tools | Internal tool manifest |
| POST | /api/chat/tools/execute | Internal read tool execution |

Endpoint chat pengguna membutuhkan JWT dan role `owner` atau `staff`.

Komunikasi internal dua arah — baik **Backend → AI Service (`POST /chat`)**
maupun **AI Service → Backend (`GET /api/chat/tools`, `POST /api/chat/tools/execute`)** —
wajib menyertakan header `X-API-Key` yang sesuai dengan `AI_INTERNAL_API_KEY`.
Pada AI Service `POST /chat`, key diverifikasi secara *timing-safe*
(`hmac.compare_digest`) dan mengembalikan HTTP `401` (`UNAUTHORIZED`) jika
tidak ada/tidak cocok, atau HTTP `503` (`SERVICE_UNAVAILABLE`) jika
`AI_INTERNAL_API_KEY` belum dikonfigurasi.

### Send Chat Request

```json
{
  "text": "Beli beras 50000"
}
```

### Confirm Action Request

```json
{
  "actionId": "ACT-XXXXXXXX",
  "decision": "approved"
}
```

Nilai decision yang tersedia adalah approved dan rejected.

### AI Service Chat Request (`POST /chat`)

Header wajib: `X-API-Key: <AI_INTERNAL_API_KEY>`

```json
{
  "text": "Beli beras 50000",
  "referenceDate": "2026-12-15",
  "userRole": "owner"
}
```

referenceDate diberikan oleh backend berdasarkan tanggal WIB.

### AI Service Tool Response

```json
{
  "type": "tool_call",
  "reply": "Mohon konfirmasi catatan pengeluaran berikut.",
  "intent": "pengeluaran",
  "confidence": 0.92,
  "tool": {
    "name": "create_pengeluaran",
    "arguments": {
      "tanggal": "2026-12-15",
      "kategori": "Umum",
      "items": [
        {
          "item": "beras",
          "harga": 50000
        }
      ]
    }
  }
}
```

Tool call merupakan usulan transaksi, bukan bukti bahwa
transaksi sudah disimpan.

Respons `reply` dan `tool_call` menyertakan `intent` dan `confidence`
hasil klasifikasi. Backend menyimpannya di tabel `chat_logs`.

## 10. Implemented Tools

| Tool | Type | Confirmation |
|---|---|---|
| get_menus | Read | No |
| get_transactions | Read | No |
| get_sentiment_summary | Read | No |
| create_penjualan | Write | Yes |
| create_pengeluaran | Write | Yes |

Manifest aktif memuat lima tool: tiga tool READ (`get_menus`, `get_transactions`, `get_sentiment_summary`) dan dua tool WRITE (`create_penjualan`, `create_pengeluaran`).

7 WRITE tool lainnya (`create_menu`, `update_menu`, `delete_menu`, `update_penjualan`, `delete_penjualan`, `update_pengeluaran`, `delete_pengeluaran`) berada di luar scope implementasi aktif saat ini.

## 11. Draft Management

Draft disimpan di tabel `chat_logs` milik backend, sehingga tetap ada
setelah backend direstart.

- Action ID menggunakan prefix ACT.
- Draft memiliki masa berlaku 15 menit.
- Draft terikat dengan identitas pengguna.
- Draft hanya dapat dieksekusi ketika statusnya pending.
- Draft dikunci menjadi processing sebelum eksekusi.
- Konfirmasi berulang ditolak.
- Pembatalan tidak menyimpan transaksi.
- Pengguna dapat mengedit draft sebelum menyimpan; backend menghitung
  ulang total dan menyimpan draft asli AI sebagai `originalPayload`.

Status draft:

- pending
- processing
- approved
- rejected
- failed

## 12. Security

Mekanisme keamanan yang diterapkan:

- JWT authentication.
- Role authorization.
- Internal API Key authentication dua arah (`X-API-Key` pada `POST /chat` AI Service maupun `GET /api/chat/tools` & `POST /api/chat/tools/execute` Backend).
- Validasi request menggunakan Joi (`allowUnknown: false`, `convert: false`) dan Pydantic, ditambah validasi ketat JSON Schema payload terhadap Dynamic Tool Manifest di `app/tool_manifest.py`.
- Pemeriksaan kepemilikan draft.
- Pemisahan read tool dan write tool.
- Konfirmasi pengguna sebelum penulisan database.
- Pencegahan eksekusi ulang draft dalam satu proses backend.
- Validasi harga menu berdasarkan database.
- Environment variables untuk menyimpan secret.

Endpoint internal tool execution hanya mengizinkan read tool.
Write tool ditolak pada endpoint tersebut.

Gemini tidak diberikan akses langsung ke database.

Gunakan data pengujian fiktif. Pengiriman data bisnis nyata
ke layanan LLM eksternal perlu mengikuti persetujuan dan
kebijakan pengelolaan data tim.

## 13. Error Handling

| Configuration | Value |
|---|---|
| Gemini request timeout | 25 seconds (`timeout=25000` ms) |
| Gemini maximum attempts | 2 |
| Backend AI request timeout | 30 seconds (`AI_SERVICE_TIMEOUT_MS`) |
| Frontend send chat timeout | 45 seconds |

Retry Gemini diterapkan pada HTTP `429`, `500`, `502`, `503`, dan `504`.

Jika Gemini membalas HTTP 429 (kuota habis), `/chat` mengembalikan
HTTP 429 dengan kode `QUOTA_EXCEEDED`. Backend meneruskannya sebagai
HTTP 503 `AI_QUOTA_EXCEEDED`. AI Service yang tidak tersedia menjadi
HTTP 503 `AI_UNAVAILABLE`, dan timeout menjadi HTTP 504 `AI_TIMEOUT`.
Di semua kasus itu pengguna diarahkan ke pencatatan manual.

Timeout frontend khusus pengiriman pesan chatbot tidak mengubah
timeout global Axios maupun request konfirmasi.

## 14. Testing Results

Pengujian dilakukan pada environment development lokal
menggunakan data transaksi fiktif.

| Test Case | Result |
|---|---|
| AI Service health check | PASS |
| Intent classification integration | PASS |
| Gemini expense extraction | PASS |
| Gemini income extraction | PASS |
| Missing transaction information | PASS |
| Out-of-context handling | PASS |
| Internal API Key authentication | PASS |
| JWT authentication | PASS |
| Role authorization | PASS |
| Read tool execution | PASS |
| Write tool rejection on internal endpoint | PASS |
| Income draft creation | PASS |
| Expense draft creation | PASS |
| Income confirmation and database persistence | PASS |
| Expense confirmation and database persistence | PASS |
| Transaction cancellation | PASS |
| Duplicate confirmation prevention | PASS |
| Draft ownership validation | PASS |
| Frontend chatbot integration | PASS |
| Gemini retry recovery - simulated | PASS |
| Gemini retry exhaustion - simulated | PASS |
| FastAPI error handling - simulated | PASS |
| Express error handling - simulated | PASS |
| AI Service unavailable - integration test | PASS |

PASS menunjukkan skenario pengujian yang dilakukan berhasil,
bukan jaminan bahwa seluruh kemungkinan input telah diuji.

## 15. Dependency Security Audit

Audit dilakukan pada 15 Desember 2026.

| Service | Critical | High | Moderate | Low |
|---|---:|---:|---:|---:|
| AI Service | 0 | 0 | 0 | 0 |
| Backend | 0 | 3 | 2 | 0 |
| Frontend | 1 | 0 | 0 | 1 |

Python pip check:

No broken requirements found.

Python pip-audit:

No known vulnerabilities found.

Backend findings:

- effect
- @prisma/config
- prisma
- minimatch
- nodemon

Frontend findings:

- cross-spawn
- minimatch

Perbaikan dependency Node.js belum dilakukan karena perlu
koordinasi dengan tim, terutama perubahan versi Prisma.

Temuan critical pada frontend perlu diprioritaskan.

Hasil audit dependency bukan jaminan keamanan seluruh aplikasi.

## 16. Known Limitations

- Cakupan WRITE tool saat ini terbatas pada pembuatan pemasukan dan pengeluaran (`create_penjualan`, `create_pengeluaran`).
- Fitur READ dilayani melalui Dynamic Tool Manifest (`get_menus`, `get_transactions`, `get_sentiment_summary`).
- Tool lainnya pada rancangan 12 tools belum seluruhnya diimplementasikan.
- Draft processing yang macet belum memiliki recovery otomatis.
- Pengguna harus mengirim ulang pesan lengkap setelah klarifikasi.
- Pencocokan menu membutuhkan nama yang dikenali dari katalog `get_menus`; menu yang
  tidak cocok dipilih manual oleh pengguna di form draft.
- Confidence classifier masih memerlukan evaluasi lanjutan.
- Latensi bergantung pada ketersediaan Gemini dan jumlah putaran Read-Tool Loop.
- Cakupan data dashboard antar akun perlu dikonfirmasi bersama tim.
- Model sentiment belum tersedia pada environment pengujian lokal.
- Pemeriksaan ulang harga menu belum atomik dengan penulisan database.
- Vulnerability dependency Node.js belum diselesaikan.

## 17. Contract Adjustments

Penyesuaian yang perlu dikomunikasikan kepada tim:

- Penggunaan field `sumberPesanan` pada tool `create_penjualan` untuk kanal
  `Umum`, `GoFood`, dan `ShopeeFood` (default `Umum`), selaras dengan kontrak `Catatan`.
- Struktur result konfirmasi pengeluaran menggunakan
  idPengeluaran, batchId, tanggal, dan totalPengeluaran.

Dokumentasi kontrak API utama tetap menjadi referensi tim.
Penyesuaian tersebut perlu disepakati sebelum deployment.

## 18. Implementation Status

Branch: feature/jalil-ai-worker

Scope:

- AI Worker transaction recording.
- Gemini Function Calling integration.
- Intent classification integration.
- Backend and frontend chatbot integration.
- Transaction confirmation and cancellation.
- Local integration testing.
- Security and error handling.

Status: functional implementation tested in local development.

Implementasi belum dinyatakan production-ready.

## 19. References

- ../../../docs/API_CONTRACT.md
- ../../../docs/DATABASE_SCHEMA.md
- ../../../docs/START.md
- ../README.md
- ../../server/src/services/ChatBot/docs/README.md

