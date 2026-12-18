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
- app/llm_worker.py: integrasi Gemini dan Function Calling.
- app/chat_orchestrator.py: pengaturan alur pemrosesan pesan.
- app/backend_client.py: komunikasi internal dengan backend.
- app/menu_matcher.py: pencocokan nama menu dengan database.
- app/recap_worker.py: orkestrasi ekstraksi dan validasi parameter rekap.
- app/recap_intent_guard.py: fallback routing terbatas untuk permintaan rekap eksplisit.
- app/recap_parser.py: ekstraksi deterministik jenis rekap dan periode kalender.
- app/recap_formatter.py: penyusunan jawaban berdasarkan hasil aktual dari backend.
- models/: artefak model Machine Learning.
- requirements.txt: dependency Python.
- .env.example: template konfigurasi environment.

### Backend ChatBot Service

- controller/chatBotController.js
- repositories/chatBotRepository.js
- routes/index.js
- validation/schema.js
- utils/aiChatClient.js
- repositories/chatBotRepository.js
- utils/recapService.js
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

Intent rekap diproses melalui Recap Worker dan internal
READ tool get_recap. Nominal rekap dihitung oleh backend
menggunakan data aktual dari modul Dashboard.

Recap Intent Guard digunakan sebagai fallback terbatas
untuk pola permintaan rekap yang eksplisit tanpa mengubah
model klasifikasi maupun confidence threshold global.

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
| get_recap | Read | No |
| create_penjualan | Write | Yes |
| create_pengeluaran | Write | Yes |

Manifest aktif memuat dua tool READ dan dua tool WRITE.

7 WRITE tool lainnya (`create_menu`, `update_menu`, `delete_menu`, `update_penjualan`, `delete_penjualan`, `update_pengeluaran`, `delete_pengeluaran`) berada di luar scope implementasi ini.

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

- Cakupan WRITE tool saat ini terbatas pada pembuatan pemasukan dan pengeluaran.
- Fitur READ rekap telah diimplementasikan dan diuji secara lokal.
- Tool lainnya di luar cakupan pencatatan dan rekap belum seluruhnya diimplementasikan.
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

---


## Ekstensi Fitur Rekap ChatBot

Status: telah diimplementasikan dan diuji secara lokal pada branch
`feature/jalil-ai-recap`. Lihat [laporan pengujian](RECAP_TEST_REPORT.md).

### Cakupan Implementasi

Fitur rekap memungkinkan pengguna memperoleh informasi usaha
melalui chatbot tanpa membuat atau mengubah transaksi.

| Metric | Kegunaan |
|---|---|
| `ringkasan` | Ringkasan pemasukan, pengeluaran, sisa pemasukan, dan statistik penjualan |
| `pemasukan` | Total pemasukan |
| `pengeluaran` | Total pengeluaran |
| `untung_kotor` | Sisa pemasukan |
| `top_menu` | Daftar menu terlaris |
| `sentimen` | Ringkasan sentimen pelanggan |

Metric `untung_kotor` merupakan nama internal untuk selisih
total pemasukan dan pengeluaran, bukan laba kotor akuntansi.

Seluruh nominal dan statistik dihitung oleh backend menggunakan
data aktual serta helper dari modul Dashboard.

### Arsitektur Rekap

```mermaid
flowchart TD
    A[Pesan Pengguna] --> B[Intent Classifier]
    B --> C[Recap Intent Guard dan Routing]
    C -->|Rekap| D[Recap Worker]
    C -->|Bukan rekap| X[Alur ChatBot Existing]
    D --> E[Deterministic Parser]
    E --> F{Pola Dikenali?}
    F -->|Ya| G[Parameter Python]
    F -->|Tidak| H[Gemini Extraction]
    G --> I[Pydantic Validation]
    H --> I
    I --> J{Perlu Klarifikasi?}
    J -->|Ya| K[Clarification Reply]
    J -->|Tidak| L[Backend get_recap]
    L --> M[(PostgreSQL)]
    M --> N[Backend Summary]
    N --> O[Recap Formatter]
    O --> P[Chat Reply]
```

### Intent Routing

Intent classifier tetap menggunakan model dan confidence threshold
yang sudah tersedia.

Recap Intent Guard berfungsi sebagai fallback terbatas untuk
mengenali permintaan rekap eksplisit yang berpotensi salah
diarahkan oleh classifier.

Guard tidak menggantikan model klasifikasi dan tidak mengubah
confidence threshold secara global.

Intent pencatatan transaksi tetap mengikuti alur transaksi
yang sudah tersedia. Override terhadap intent transaksi ambigu
dibatasi pada pola analytics eksplisit yang dikenali guard.

Permintaan rekap keuangan dengan rentang tanggal eksplisit
dapat dikenali meskipun confidence intent rekap rendah.

### Hybrid Parameter Extraction

Ekstraksi parameter menggunakan pendekatan hybrid:

1. Deterministic parser mencoba mengenali pola permintaan rekap.
2. Jika pola dikenali, parameter dibentuk menggunakan Python.
3. Jika pola tidak dikenali, Gemini digunakan sebagai fallback.
4. Parameter divalidasi menggunakan Pydantic.
5. Jika parameter membutuhkan klarifikasi, AI Service
   mengembalikan jawaban tanpa memanggil backend get_recap.
6. Parameter valid diteruskan ke internal READ tool get_recap.
7. Hasil backend disusun menggunakan deterministic formatter.

Deterministic parser menangani pola yang dikenali untuk
mengurangi ketergantungan pada interpretasi Gemini.

Gemini tidak digunakan untuk menghitung nominal transaksi
atau menyusun ulang hasil nominal dari backend.

Permintaan gabungan pemasukan dan pengeluaran dipetakan
ke metric `ringkasan`.

### Parameter Rekap

| Parameter internal | Keterangan |
|---|---|
| `metric` | Jenis rekap |
| `period` | Jenis periode |
| `start_date` | Tanggal awal periode custom |
| `end_date` | Tanggal akhir periode custom |
| `needs_clarification` | Penanda kebutuhan klarifikasi |
| `clarification_reason` | Alasan klarifikasi |

Parameter tanggal internal menggunakan snake_case.

Saat diteruskan ke backend, parameter tanggal dikonversi
menjadi `startDate` dan `endDate`.

Parameter klarifikasi tidak diteruskan sebagai argumen
internal READ tool.

### Aturan Periode

Periode mengikuti kontrak Dashboard dan zona waktu
Asia/Jakarta (WIB).

| Period | Cakupan |
|---|---|
| `hari` | Hari ini |
| `minggu` | Tujuh hari terakhir termasuk hari ini |
| `bulan` | Seluruh bulan kalender berjalan |
| `tahun` | 1 Januari hingga hari ini |
| `custom` | Rentang tanggal awal dan akhir yang ditentukan |

Periode kemarin, bulan lalu, serta bulan dan tahun eksplisit
dapat dikonversi menjadi periode custom.

Tanggal relatif menggunakan `referenceDate` yang diteruskan
oleh backend sebagai acuan.

Tanggal custom menggunakan format `YYYY-MM-DD` dan
bersifat inklusif.

Tanggal awal tidak boleh melebihi tanggal akhir.

### Validasi dan Klarifikasi

Deterministic parser memvalidasi tanggal kalender pada
pola rentang tanggal eksplisit yang dikenali.

Contoh rentang valid:

- Rekap keuangan dari 1 Desember 2026 sampai 18 Desember 2026.
- Rekap pemasukan dari 15 November 2026 hingga 15 Desember 2026.

Contoh rentang tidak valid:

- Rekap keuangan dari 18 Desember 2026 sampai 1 Desember 2026.
- Rekap keuangan dari 30 Februari 2026 sampai 1 Maret 2026.
- Rekap pemasukan dari 1 Februari 2026 sampai 29 Februari 2026.

Rentang terbalik menghasilkan klarifikasi:

> Tanggal awal rekap tidak boleh melebihi tanggal akhir.
> Mohon periksa kembali rentang tanggal yang dimasukkan.

Tanggal kalender yang tidak valid menghasilkan klarifikasi:

> Tanggal awal atau tanggal akhir tidak valid.
> Mohon periksa kembali tanggal yang dimasukkan.

Permintaan yang belum memiliki parameter cukup dapat
menghasilkan klarifikasi umum mengenai jenis dan periode rekap.

Alasan klarifikasi spesifik dari deterministic parser dapat
ditampilkan kepada pengguna. Klarifikasi dari fallback Gemini
menggunakan pesan umum yang telah ditentukan aplikasi.

Tidak ada pemanggilan get_recap untuk parameter yang
membutuhkan klarifikasi.

### Integrasi Backend

AI Service menggunakan `backend_client.py` untuk memanggil:

- Method: `POST`
- Endpoint: `/api/chat/tools/execute`
- Authentication: `X-API-Key`
- Tool: `get_recap`
- Type: `read`
- Requires confirmation: `false`

Contoh payload:

```json
{
  "tool": "get_recap",
  "arguments": {
    "metric": "ringkasan",
    "period": "custom",
    "startDate": "2026-12-01",
    "endDate": "2026-12-18"
  }
}
```

Backend bertanggung jawab memvalidasi argumen, mengambil
data aktual, dan menghitung hasil rekap.

AI Service memvalidasi struktur respons backend sebelum
meneruskannya ke Recap Formatter.

### Deterministic Response Formatting

`recap_formatter.py` menyusun jawaban berdasarkan metric
dan data hasil backend.

Formatter menangani:

- Format nominal Rupiah.
- Format tanggal bahasa Indonesia.
- Ringkasan pemasukan dan pengeluaran.
- Sisa pemasukan positif, negatif, atau nol.
- Statistik nota penjualan.
- Daftar menu terlaris.
- Jumlah dan persentase sentimen.
- Periode tanpa transaksi atau ulasan.

Hasil rekap tidak dikirim kembali ke Gemini untuk
menghasilkan nominal atau jawaban akhir.

Contoh respons AI Service:

```json
{
  "type": "reply",
  "reply": "Total pemasukan warung periode 1 November 2026 sampai 30 November 2026 adalah Rp0."
}
```

Backend meneruskan jawaban kepada frontend dengan
`confirmation: null`.

### Contoh Permintaan Pengguna

| Permintaan | Metric |
|---|---|
| Rekap pemasukan hari ini | `pemasukan` |
| Rekap pengeluaran kemarin | `pengeluaran` |
| Rekap keuangan minggu ini | `ringkasan` |
| Rekap pemasukan dan pengeluaran bulan ini | `ringkasan` |
| Rekap pemasukan bulan November 2026 | `pemasukan` |
| Rekap keuangan dari 1 Desember 2026 sampai 18 Desember 2026 | `ringkasan` |
| Rekap sisa pemasukan bulan ini | `untung_kotor` |
| Menu terlaris bulan ini | `top_menu` |
| Rekap sentimen bulan ini | `sentimen` |

### Keamanan dan Integritas Data

- Rekap merupakan operasi read-only.
- Rekap tidak membuat confirmation draft.
- Rekap tidak menambah, mengubah, atau menghapus transaksi.
- Nominal dihitung oleh backend, bukan Gemini.
- Akses pengguna mengikuti autentikasi dan otorisasi ChatBot.
- Endpoint internal dilindungi X-API-Key.
- Tool write tidak dapat dieksekusi melalui endpoint READ tool.
- Alur pencatatan transaksi tetap membutuhkan konfirmasi pengguna.
- Tidak ada perubahan schema database.
- Tidak ada perubahan model klasifikasi atau confidence threshold.

### Hasil Pengujian Lokal

Pengujian awal menemukan ketidakkonsistenan Gemini dalam
menentukan metric untuk permintaan gabungan pemasukan dan
pengeluaran.

Pendekatan hybrid diimplementasikan untuk menangani pola
eksplisit secara deterministik dan mempertahankan Gemini
sebagai fallback.

Pengujian setelah implementasi mencakup:

| Pengujian | Hasil |
|---|---|
| Intent classification regression | 12/12 PASS |
| Recap intent guard | 20/20 PASS |
| Date range parser | 30/30 PASS |
| Clarification unit testing | 12/12 PASS |
| Live recap API retesting | 12/12 PASS |
| Final data integrity | 14/14 PASS |
| Post-cleanup verification | 16/16 PASS |
| Final regression sign-off | 24/24 PASS |

Pengujian juga mencakup alur draft pemasukan, draft
pengeluaran, pembatalan, konfirmasi, persistensi transaksi,
dan penolakan konfirmasi berulang secara berurutan.

Tiga transaksi dummy regression berhasil dihapus setelah
mendapatkan persetujuan penghapusan.

Snapshot Catatan dan Dashboard setelah cleanup sesuai
dengan baseline sebelum regression testing.

Hasil tersebut merupakan pengujian lokal dan tidak
menjamin seluruh variasi bahasa atau kondisi production.

### Keterbatasan yang Diketahui

- Deterministic parser hanya menangani pola yang dikenali.
- Permintaan lainnya bergantung pada interpretasi Gemini.
- Cakupan parser dan intent guard tidak sepenuhnya identik.
- Rentang tanggal analytics yang dikenali parser belum
  seluruhnya dijamin dapat melewati intent routing.
- High-confidence misclassification masih dapat menyebabkan
  permintaan diarahkan ke intent yang tidak sesuai.
- Klarifikasi tidak menggunakan riwayat percakapan persisten.
  Pengguna perlu mengirim kembali pertanyaan secara lengkap.
- Pengujian sentimen end-to-end menggunakan kondisi data
  ulasan kosong; variasi data sentimen non-kosong masih
  memerlukan pengujian tambahan.

Regression testing juga menemukan dua keterbatasan
pada routing transaksi ambigu:

| ID | Input | Status | Keterangan |
|---|---|---|---|
| AMB03 | Catat pengeluaran | FAIL | Respons di luar konteks, bukan klarifikasi transaksi |
| AMB04 | Catat pemasukan | PARTIAL | Klarifikasi intent terlalu umum |

Kedua kasus tidak menghasilkan confirmation draft dan
tidak mengubah data transaksi.

Berdasarkan perbandingan source code, keterbatasan tersebut
diduga berasal dari alur routing transaksi yang sudah ada.
Perilaku runtime branch main belum diverifikasi langsung.

Perbaikannya ditunda untuk pekerjaan routing transaksi
terpisah dan tidak menjadi blocker fitur rekap.

### Referensi Implementasi

- `app/recap_intent_guard.py`
- `app/recap_parser.py`
- `app/recap_worker.py`
- `app/recap_formatter.py`
- `app/backend_client.py`
- `app/chat_orchestrator.py`
- [Dokumentasi Backend ChatBot](../../server/src/services/ChatBot/docs/README.md)
- [Recap Testing Report](RECAP_TEST_REPORT.md)
