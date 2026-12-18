# Agentris - AI Worker

## 1. Overview

AI Worker merupakan komponen chatbot Agentris yang membantu
pengguna melakukan pencatatan pemasukan dan pengeluaran
menggunakan bahasa alami.

Implementasi ini menggabungkan model Machine Learning untuk
klasifikasi intent dan Gemini LLM untuk ekstraksi informasi
transaksi menggunakan Function Calling.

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
    B --> C[FastAPI AI Service]
    C --> D[Intent Classifier]
    C --> E[Gemini LLM]
    C -->|Read Tool| B
    B -->|Read Menu| F[(PostgreSQL)]
    C -->|Tool Call| B
    B --> G[Draft Store]
    G --> A
    A -->|Approve or Reject| B
    B -->|Approved Transaction| F
```

### Responsibilities

- Frontend: menerima pesan dan menampilkan konfirmasi.
- Backend: autentikasi, validasi, draft, dan eksekusi transaksi.
- AI Service: klasifikasi intent dan ekstraksi informasi.
- Gemini: menghasilkan data terstruktur berdasarkan pesan.
- PostgreSQL: menyimpan transaksi yang telah disetujui.

## 4. Project Structure

### AI Service

- app/main.py: endpoint FastAPI.
- app/schemas.py: request dan response schema.
- app/llm_worker.py: integrasi Gemini dan Function Calling.
- app/chat_orchestrator.py: pengaturan alur pemrosesan pesan.
- app/backend_client.py: komunikasi internal dengan backend.
- app/menu_matcher.py: pencocokan nama menu dengan database.
- models/: artefak model Machine Learning.
- requirements.txt: dependency Python.
- .env.example: template konfigurasi environment.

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

## 7. Intent Classification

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

Intent rekap dikenali oleh classifier, tetapi pemrosesan rekap
melalui chatbot belum diimplementasikan pada scope ini.

## 8. Transaction Flow

1. Pengguna mengirim pesan melalui chatbot.
2. Backend memvalidasi autentikasi dan input.
3. Backend meneruskan pesan ke AI Service.
4. Model Machine Learning mengklasifikasikan intent.
5. Gemini mengekstrak informasi transaksi.
6. Gemini mengekstrak tanggal dan kanal transaksi.
7. Untuk pemasukan, AI Service mencocokkan menu melalui backend.
   Menu yang tidak cocok dikirim di `unmatchedItems`.
8. AI Service mengembalikan tool call.
9. Backend memvalidasi data dan menghitung total transaksi.
10. Backend membuat draft dengan status pending.
11. Frontend menampilkan draft kepada pengguna.
12. Pengguna memeriksa dan boleh mengubah draft, lalu memilih Simpan atau Batal.
    Menu di `unmatchedItems` wajib dipilih ulang atau dihapus sebelum Simpan.
13. Backend menyimpan transaksi hanya setelah persetujuan.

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
| POST | /extract | Transaction extraction |
| POST | /chat | AI chat orchestration |
| POST | /sentiment | Existing sentiment endpoint |

### Backend

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/chat | Memproses pesan dan membuat draft |
| POST | /api/chat/confirm | Konfirmasi atau pembatalan |
| GET | /api/chat/tools | Internal tool manifest |
| POST | /api/chat/tools/execute | Internal read tool execution |

Endpoint chat pengguna membutuhkan JWT dan role owner atau staff.

Endpoint internal membutuhkan header X-API-Key yang sesuai
dengan AI_INTERNAL_API_KEY.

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

### AI Service Chat Request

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
| create_penjualan | Write | Yes |
| create_pengeluaran | Write | Yes |

Implementasi mencakup 3 dari 12 tool pada rancangan ChatBot.

Tool lainnya berada di luar scope implementasi ini.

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
- Internal API Key authentication.
- Validasi request menggunakan Joi dan Pydantic.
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
| Gemini request timeout | 10 seconds |
| Gemini maximum attempts | 2 |
| Backend AI request timeout | 30 seconds (`AI_SERVICE_TIMEOUT_MS`) |
| Frontend send chat timeout | 45 seconds |

Retry Gemini diterapkan pada HTTP 500, 502, 503, dan 504.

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

- Hanya mendukung pembuatan pemasukan dan pengeluaran.
- Rekap chatbot dan tool lainnya belum tersedia.
- Draft processing yang macet belum memiliki recovery otomatis.
- Pengguna harus mengirim ulang pesan lengkap setelah klarifikasi.
- Pencocokan menu membutuhkan nama menu yang sama persis; menu yang
  tidak cocok dipilih manual oleh pengguna di form draft.
- Confidence classifier masih memerlukan evaluasi lanjutan.
- Ekstraksi transaksi dan metadata menggunakan dua panggilan LLM.
- Latensi bergantung pada ketersediaan Gemini.
- Cakupan data dashboard antar akun perlu dikonfirmasi bersama tim.
- Model sentiment belum tersedia pada environment pengujian lokal.
- Pencegahan duplikasi belum bersifat persistent lintas proses.
- Pemeriksaan ulang harga menu belum atomik dengan penulisan database.
- Vulnerability dependency Node.js belum diselesaikan.

## 17. Contract Adjustments

Penyesuaian yang perlu dikomunikasikan kepada tim:

- Penambahan namaPembeli pada tool create_penjualan untuk kanal
  Umum, GoFood, dan ShopeeFood.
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
