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
| Draft Storage | In-memory Map |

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
    C -->|Validated Tool Call| B
    B --> G[Draft Store]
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

- `app/main.py`: endpoint FastAPI (`/health`, `/classify`, `/sentiment`, `/chat`) dan verifikasi timing-safe header `X-API-Key` pada `POST /chat`.
- `app/schemas.py`: request dan response schema Pydantic.
- `app/tool_manifest.py`: Dynamic Tool Manifest loader (`GET /api/chat/tools`), TTL cache (`60` detik), normalisasi argumen, dan validator ketat JSON Schema payload terhadap template backend.
- `app/llm_worker.py`: integrasi Gemini SDK (`google-genai`), single unified prompt, dan Agentic Read-Tool Loop (maks. `MAX_TOOL_ROUNDS = 4`).
- `app/chat_orchestrator.py`: pengaturan alur pemrosesan pesan dengan ML guardrails (`di_luar_konteks >= 0.85`, `rekap >= 0.80` dinamis terhadap manifest).
- `app/backend_client.py`: komunikasi internal HTTP dengan backend menggunakan header `X-API-Key` (`GET /api/chat/tools`, `POST /api/chat/tools/execute`).
- `models/`: artefak model Machine Learning (`intent_model.joblib`, `intent_config.json`, dan opsional `sentiment_model.joblib`).
- `requirements.txt`: dependency Python.
- `.env.example`: template konfigurasi environment.

### Backend ChatBot Service

- controller/chatBotController.js
- repositories/chatBotRepository.js
- routes/index.js
- validation/schema.js
- utils/aiChatClient.js
- utils/draftStore.js
- utils/internalAuth.js
- utils/toolExecutor.js
- utils/toolRegistry.js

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
| DATABASE_URL_PRISMA | Koneksi PostgreSQL |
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
| FastAPI Documentation | http://127.0.0.1:8000/docs |
| AI Health Check | http://127.0.0.1:8000/health |

## 7. Intent Classification & ML Guardrails

AI Worker menggunakan model klasifikasi intent yang telah
dikembangkan oleh tim Data Science.

Intent yang tersedia:

- `pemasukan`
- `pengeluaran`
- `rekap`
- `di_luar_konteks`

Pada endpoint `POST /classify`, ambang konfirmasi dibaca dari
`models/intent_config.json` (`ambang_konfirmasi`, default fallback `0.60`)
untuk menentukan flag `perlu_konfirmasi`.

Pada alur orkestrasi `POST /chat` (`app/chat_orchestrator.py`), hasil
klasifikasi digunakan sebagai **ML Guardrails** cepat sebelum memanggil Gemini:

- **Guardrail `di_luar_konteks` (`confidence >= 0.85`):** ditolak langsung
  sebelum mengambil manifest backend atau memanggil Gemini
  (`OUT_OF_CONTEXT_BLOCK_THRESHOLD = 0.85`). Pesan ambigu atau pertanyaan
  informasi menu/harga dengan confidence di bawah `0.85` tetap diteruskan
  ke LLM agar dapat dilayani lewat READ tool.
- **Guardrail `rekap` dinamis (`confidence >= 0.80`):** diperiksa terhadap
  ketersediaan READ tool rekap (`get_transactions` atau `get_sentiment_summary`)
  pada Dynamic Tool Manifest dari backend (`REKAP_BLOCK_THRESHOLD = 0.80`).
  Karena `get_transactions` dan `get_sentiment_summary` kini aktif di manifest
  backend, permintaan rekap transaksi dan sentimen otomatis diteruskan ke Agentic
  Read-Tool Loop untuk dirangkum oleh Gemini. Jika manifest tidak menyediakannya,
  AI Service membalas bahwa fitur rekap belum tersedia.
- Pesan lain (termasuk transaksi yang belum lengkap) diteruskan ke Gemini
  dengan single unified prompt untuk diproses atau diminta klarifikasinya.

## 8. Transaction Flow

1. Pengguna mengirim pesan melalui chatbot.
2. Backend memvalidasi autentikasi JWT (`owner`/`staff`) dan input.
3. Backend meneruskan pesan ke AI Service (`POST /chat`) dengan header `X-API-Key`.
4. AI Service memverifikasi `X-API-Key` secara timing-safe, lalu menjalankan ML intent classifier & guardrail awal (`di_luar_konteks >= 0.85`).
5. AI Service memuat Dynamic Tool Manifest dari `GET /api/chat/tools` (TTL cache `60` detik di `app/tool_manifest.py`), memfilter tool sesuai `userRole`, lalu memeriksa guardrail dinamis `rekap >= 0.80` terhadap manifest.
6. AI Service menjalankan **single unified prompt** + **Agentic Read-Tool Loop** (`MAX_TOOL_ROUNDS = 4`) pada Gemini LLM:
   - **Pengeluaran (1x LLM call):** Gemini langsung menghasilkan function call `create_pengeluaran` (tanggal relatif, `kategori`, item, harga, keterangan opsional) dalam 1 panggilan LLM.
   - **Pemasukan (`get_menus` -> `create_penjualan`):** Gemini memanggil READ tool `get_menus` -> AI Service mengeksekusi `POST /api/chat/tools/execute` ke backend -> daftar menu resmi dikembalikan sebagai `function_response` -> Gemini menyusun function call `create_penjualan` memakai `menuId` resmi dan `sumberPesanan` (`Umum`, `GoFood`, `ShopeeFood`).
   - **Pertanyaan menu (READ-only):** Gemini memanggil `get_menus` dan langsung merangkai jawaban natural (`type: "reply"`).
7. Sebelum mengembalikan `type: "tool_call"`, `app/tool_manifest.py` menormalisasi argumen dan menjalankan **validasi ketat JSON Schema** terhadap template tool pada manifest (menolak field tidak dikenal jika `additionalProperties: false`, tipe tidak sesuai, enum di luar daftar, atau field wajib kosong).
8. AI Service mengembalikan `tool_call` tervalidasi ke backend.
9. Backend memvalidasi ulang payload memakai Joi (`allowUnknown: false`, `convert: false`), mengecek harga resmi menu di database, dan menghitung total transaksi.
10. Backend membuat draft dengan status `pending` (TTL 15 menit).
11. Frontend menampilkan draft kepada pengguna.
12. Pengguna memilih Konfirmasi atau Batal.
13. Backend menyimpan transaksi (`sumberData: "chat"`) hanya setelah persetujuan.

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

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/classify` | Internal | Intent classification |
| POST | `/chat` | Header `X-API-Key` | AI chat orchestration (ML Guardrails + Agentic Read-Tool Loop) |
| POST | `/sentiment` | Internal | Existing sentiment endpoint |

### Backend

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | Memproses pesan dan membuat draft |
| POST | `/api/chat/confirm` | Konfirmasi atau pembatalan |
| GET | `/api/chat/tools` | Internal tool manifest |
| POST | `/api/chat/tools/execute` | Internal read tool execution |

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

## 10. Implemented Tools

| Tool | Type | Confirmation |
|---|---|---|
| get_menus | Read | No |
| get_transactions | Read | No |
| get_sentiment_summary | Read | No |
| create_penjualan | Write | Yes |
| create_pengeluaran | Write | Yes |

Implementasi mencakup 5 dari 12 tool pada rancangan ChatBot (seluruh 3 READ tool dan 2 WRITE tool pencatatan transaksi).

7 WRITE tool lainnya (`create_menu`, `update_menu`, `delete_menu`, `update_penjualan`, `delete_penjualan`, `update_pengeluaran`, `delete_pengeluaran`) berada di luar scope implementasi ini.

## 11. Draft Management

Draft disimpan sementara menggunakan in-memory Map.

- Action ID menggunakan prefix ACT.
- Draft memiliki masa berlaku 15 menit.
- Draft terikat dengan identitas pengguna.
- Draft hanya dapat dieksekusi ketika statusnya pending.
- Draft dikunci menjadi processing sebelum eksekusi.
- Konfirmasi berulang ditolak.
- Pembatalan tidak menyimpan transaksi.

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
| AI Service -> Backend tool timeout | 10 seconds |
| Dynamic Tool Manifest cache TTL | 60 seconds |
| Backend -> AI Service timeout | 60 seconds (`aiChatClient.js`) |
| Frontend send chat timeout | 65 seconds |

Retry Gemini diterapkan pada HTTP `429`, `500`, `502`, `503`, dan `504`.

Ketika AI Service tidak tersedia, backend mengembalikan HTTP 503
dan pengguna diarahkan menggunakan pencatatan manual.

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

- Hanya mendukung pencatatan transaksi (pemasukan & pengeluaran) serta rekap ringkasan transaksi, menu, dan sentimen ulasan (belum mendukung ubah/hapus transaksi atau kelola menu via chat).
- 7 WRITE tool lainnya belum tersedia di backend.
- Draft belum menggunakan persistent storage.
- Draft hilang apabila backend direstart.
- Draft processing yang macet belum memiliki recovery otomatis.
- Chat history belum disimpan ke database.
- Pengguna harus mengirim ulang pesan lengkap setelah klarifikasi.
- Pencocokan menu bergantung pada daftar menu aktif yang dikembalikan tool `get_menus` dan kejelasan nama menu pada pesan pengguna.
- Confidence classifier dan ambang guardrail (`di_luar_konteks >= 0.85`, `rekap >= 0.80`) masih memerlukan evaluasi berkala seiring bertambahnya data.
- Alur pemasukan membutuhkan putaran Agentic Read-Tool Loop (`get_menus` -> `create_penjualan`, umumnya 2 panggilan LLM; batas maks. `MAX_TOOL_ROUNDS = 4`), sementara pengeluaran hanya membutuhkan 1 panggilan LLM.
- Latensi bergantung pada ketersediaan Gemini.
- Dashboard belum otomatis refresh setelah transaksi chatbot.
- Cakupan data dashboard antar akun perlu dikonfirmasi bersama tim.
- Model sentiment belum tersedia pada environment pengujian lokal.
- Pencegahan duplikasi belum bersifat persistent lintas proses.
- Pemeriksaan ulang harga menu belum atomik dengan penulisan database.
- Vulnerability dependency Node.js belum diselesaikan.

## 17. Contract Adjustments

Penyesuaian yang perlu dikomunikasikan kepada tim:

- Penggunaan field `sumberPesanan` pada tool `create_penjualan` untuk kanal
  `Umum`, `GoFood`, dan `ShopeeFood` (default `Umum`), selaras dengan kontrak `Catatan`.
- Struktur result konfirmasi pengeluaran menggunakan
  idPengeluaran, batchId, tanggal, dan totalPengeluaran.
- Timeout backend AI menjadi 60 detik.
- Timeout frontend khusus pengiriman chat menjadi 65 detik.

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
