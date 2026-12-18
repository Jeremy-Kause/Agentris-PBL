# API Contract Agentris

Gambaran umum API dan alur komunikasi antara **Client** (`apps/client`), **Server** (`apps/server`), dan **AI Service** (`apps/ai-service`).
Request, response, dan error tiap endpoint ada di README modul. Tautannya ada di [Bagian 5](#5-peta-endpoint).

> README modul (`apps/server/src/services/<Modul>/docs/README.md`) adalah acuan detail endpoint. Bila endpoint berubah, perbarui README-nya lebih dulu, lalu peta di dokumen ini.

## 1. Pengantar

### 1.1 Peta Dokumentasi Modul

| Modul | Endpoint | Dokumentasi |
| :--- | :--- | :--- |
| Authentication | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | [README](../apps/server/src/services/Authentication/docs/README.md) |
| Users | `/api/users`, `/api/auth/me` | [README](../apps/server/src/services/Users/docs/README.md) |
| Menus | `/api/menus` | [README](../apps/server/src/services/Menus/docs/README.md) |
| Catatan | `/api/catatan`, `/api/penjualan`, `/api/pengeluaran` | [README](../apps/server/src/services/Catatan/docs/README.md) |
| Dashboard | `/api/dashboard` | [README](../apps/server/src/services/Dashboard/docs/README.md) · [angka dasbor](DASHBOARD_CONTRACT.md) |
| Ulasan | `/api/ulasan` | [README](../apps/server/src/services/Ulasan/docs/README.md) |
| ChatBot | `/api/chat`, `/api/chat/confirm`, `/api/chat/history`, `/api/chat/tools*` | [README](../apps/server/src/services/ChatBot/docs/README.md) |
| AI Service | `/health`, `/classify`, `/sentiment`, `/chat`, `/v1/forecast` | [README](../apps/ai-service/README.md#dokumentasi-api) |

Skema database ada di [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md). Struktur folder dan setup lokal ada di [START.md](START.md).

### 1.2 Level Akses

| Level | Arti |
| :--- | :--- |
| Publik | Tanpa login |
| Login | Cookie `accessToken` valid (`authenticateToken`), semua role |
| Login + `owner` | Cookie `accessToken` dengan role `owner` (`authorizeRole`). Role lain mendapat `403` |
| Cookie `refreshToken` | Khusus `/api/auth/refresh` dan `/api/auth/logout` |
| `X-API-Key` | Komunikasi antar-server dengan `AI_INTERNAL_API_KEY` yang sama di Server dan AI Service |

### 1.3 Aturan Integrasi, Struktur & Keamanan

1. **Satu pintu lewat Server.** Client tidak memanggil AI Service. AI Service hanya dipanggil Server, dan memanggil balik Server lewat `/api/chat/tools*`.
2. **Penempatan kode.** Client: fungsi HTTP ada di `apps/client/src/apis/`. Server: tiap modul di `apps/server/src/services/<Modul>/` (`routes`, `validation`, `controller`, `repositories`, `docs`) dan didaftarkan di `src/routes/index.js`.
3. **Data sensitif ditentukan Server.** `sumberData` (`aplikasi` atau `chat`), harga menu, `subtotal`, dan `total` tidak pernah dipercaya dari Client.
4. **Aksi tulis lewat chat wajib konfirmasi.** `POST /api/chat` hanya membuat draft. Transaksi tersimpan setelah `POST /api/chat/confirm`. `/api/chat/tools/execute` hanya untuk tool baca.
5. **Token dikelola Server.** JWT ada di cookie `HttpOnly`. Client tidak menyimpan atau membaca token.
6. **Kanal resmi.** `sumberPesanan` (pemasukan) dan `kategori` (pengeluaran) hanya `Umum` (default), `GoFood`, atau `ShopeeFood`. Nilai lain ditolak `400`.

## 2. Arsitektur & Alur

### 2.1 Topologi

```mermaid
flowchart LR
    C["Client<br/>Vite :5173"] -->|"HTTP + cookie"| S["Server<br/>Express :3000/api"]
    S --> DB[("PostgreSQL<br/>Prisma")]
    S <-->|"X-API-Key"| A["AI Service<br/>FastAPI :8000"]
```

Alamat di atas untuk development. Variabel `.env` ada di [START.md](START.md#4-prasyarat--standar-environment-variable-env).

### 2.2 Login dan sesi

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: POST /api/auth/login
    S-->>C: cookie accessToken + refreshToken, profil user
    C->>S: request data (cookie ikut otomatis)
    S-->>C: 401 saat accessToken habis
    C->>S: POST /api/auth/refresh
    S-->>C: accessToken baru
    C->>S: POST /api/auth/logout
    S-->>C: sesi dicabut, cookie dihapus
```

Tidak ada pendaftaran untuk umum. Akun pemilik dibuat lewat seed, akun staf dibuat pemilik lewat `POST /api/users`.

### 2.3 Catat manual dan lihat hasilnya

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    C->>S: GET /api/menus
    C->>S: POST /api/penjualan atau /api/pengeluaran
    S->>S: hitung harga dan total, simpan
    S-->>C: transaksi tersimpan
    C->>S: GET /api/dashboard (ringkasan)
    C->>S: GET /api/catatan (riwayat dan saldo)
```

### 2.4 Catat lewat chat

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    participant A as AI Service
    C->>S: POST /api/chat
    S->>A: POST /chat
    alt Tanya (menu, rekap, sentimen)
        A->>S: POST /api/chat/tools/execute
        S-->>A: data ringkas
        A-->>S: reply
        S-->>C: balasan
    else Catat transaksi
        A-->>S: tool_call
        S->>S: validasi dan simpan draft (15 menit)
        S-->>C: kartu konfirmasi
        C->>S: POST /api/chat/confirm
        S-->>C: transaksi tersimpan
    end
```

Detail tool, draft, dan error AI ada di [README ChatBot](../apps/server/src/services/ChatBot/docs/README.md).

### 2.5 Ulasan dan sentimen

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    participant A as AI Service
    C->>S: POST /api/ulasan
    S->>A: POST /sentiment
    A-->>S: label sentimen
    S-->>C: ulasan tersimpan
```

Bila AI Service tidak menjawab, ulasan tetap tersimpan tanpa sentimen.

## 3. Konvensi Umum Request & Response

Berlaku untuk semua endpoint Server dan tidak diulang di README modul.

### 3.1 Header dan autentikasi

```http
Content-Type: application/json
```

Client memakai `withCredentials: true` supaya cookie `HttpOnly` ikut terkirim. Untuk Postman atau cURL, header `Authorization: Bearer <accessToken>` juga diterima.

### 3.2 Format data

| Data | Format | Contoh |
| :--- | :--- | :--- |
| Tanggal | `YYYY-MM-DD` (WIB) | `"2026-12-18"` |
| Jam | `HH:mm` (WIB) | `"12:20"` |
| Timestamp | ISO 8601 UTC | `"2026-12-18T05:20:00.000Z"` |
| Rupiah | bilangan bulat tanpa desimal | `15000` |
| Nama field JSON | `camelCase` | `sumberPesanan` |

### 3.3 Format respons

Semua respons Server memakai salah satu bentuk ini (`src/utils/response.js`):

```json
{ "status": "success", "message": "Daftar catatan berhasil diambil", "data": { } }
```

```json
{ "status": "success", "message": "Logout berhasil" }
```

```json
{ "status": "fail", "message": "Pesan kesalahan" }
```

- `status`: `success` (2xx), `fail` (4xx), `error` (5xx).
- Body dan query divalidasi Joi. Field di luar skema dibuang, dan pelanggaran aturan menghasilkan `400` dengan pesan detail pertama.
- Error AI pada `POST /api/chat` membawa kode di `data.code` (`AI_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `AI_UNAVAILABLE`).

## 4. Status Code

| Status | Arti |
| :---: | :--- |
| `200` | Berhasil (ambil, ubah, hapus, logout, draft chat ditolak) |
| `201` | Data baru dibuat (akun staf, menu, nota, pengeluaran, ulasan, draft chat disetujui) |
| `400` | Input tidak valid, rentang tanggal terbalik, atau kanal di luar daftar |
| `401` | Belum login, token habis, atau `X-API-Key` salah |
| `403` | Role tidak cukup, atau tool tulis dipanggil lewat `/api/chat/tools/execute` |
| `404` | Data atau draft tidak ditemukan, atau draft sudah kedaluwarsa |
| `409` | Konflik: email atau nama menu sudah ada, draft sudah diproses |
| `429` | Terlalu banyak login gagal (maks. 5 per 15 menit per IP) |
| `500` | Kesalahan server |
| `503` / `504` | AI Service tidak tersedia, kuota habis, atau tidak menjawab tepat waktu |

Penyebab spesifik per modul ada di README modul.

## 5. Peta Endpoint

Klik endpoint untuk membuka spesifikasinya.

| Modul | Method | Endpoint | Akses |
| :--- | :---: | :--- | :--- |
| Server | `GET` | [`/`](../apps/server/README.md#langkah-6--cek-server-aktif) | Publik |
| Authentication | `POST` | [`/api/auth/login`](../apps/server/src/services/Authentication/docs/README.md#post-apiauthlogin) | Publik |
| Authentication | `POST` | [`/api/auth/refresh`](../apps/server/src/services/Authentication/docs/README.md#post-apiauthrefresh) | Cookie `refreshToken` |
| Authentication | `POST` | [`/api/auth/logout`](../apps/server/src/services/Authentication/docs/README.md#post-apiauthlogout) | Cookie `refreshToken` (opsional) |
| Users | `GET` | [`/api/auth/me`](../apps/server/src/services/Users/docs/README.md#get-apiauthme) | Login |
| Users | `GET` | [`/api/users`](../apps/server/src/services/Users/docs/README.md#get-apiusers) | Login + `owner` |
| Users | `POST` | [`/api/users`](../apps/server/src/services/Users/docs/README.md#post-apiusers) | Login + `owner` |
| Menus | `POST` | [`/api/menus`](../apps/server/src/services/Menus/docs/README.md#post-apimenus) | Login + `owner` |
| Menus | `GET` | [`/api/menus`](../apps/server/src/services/Menus/docs/README.md#get-apimenus) | Login |
| Menus | `GET` | [`/api/menus/name/:name`](../apps/server/src/services/Menus/docs/README.md#get-apimenusnamename) | Login |
| Menus | `GET` | [`/api/menus/:id`](../apps/server/src/services/Menus/docs/README.md#get-apimenusid) | Login |
| Menus | `PUT` | [`/api/menus/:id`](../apps/server/src/services/Menus/docs/README.md#put-apimenusid) | Login + `owner` |
| Menus | `DELETE` | [`/api/menus/:id`](../apps/server/src/services/Menus/docs/README.md#delete-apimenusid) | Login + `owner` |
| Catatan | `GET` | [`/api/catatan`](../apps/server/src/services/Catatan/docs/README.md#get-apicatatan) | Login |
| Catatan | `GET` | [`/api/penjualan`](../apps/server/src/services/Catatan/docs/README.md#get-apipenjualan) | Login |
| Catatan | `POST` | [`/api/penjualan`](../apps/server/src/services/Catatan/docs/README.md#post-apipenjualan) | Login |
| Catatan | `GET` | [`/api/penjualan/:id`](../apps/server/src/services/Catatan/docs/README.md#get-apipenjualanid) | Login |
| Catatan | `PUT` | [`/api/penjualan/:id`](../apps/server/src/services/Catatan/docs/README.md#put-apipenjualanid) | Login |
| Catatan | `DELETE` | [`/api/penjualan/:id`](../apps/server/src/services/Catatan/docs/README.md#delete-apipenjualanid) | Login |
| Catatan | `GET` | [`/api/pengeluaran`](../apps/server/src/services/Catatan/docs/README.md#get-apipengeluaran) | Login |
| Catatan | `POST` | [`/api/pengeluaran`](../apps/server/src/services/Catatan/docs/README.md#post-apipengeluaran) | Login |
| Catatan | `PUT` | [`/api/pengeluaran/:id`](../apps/server/src/services/Catatan/docs/README.md#put-apipengeluaranid) | Login |
| Catatan | `DELETE` | [`/api/pengeluaran/:id`](../apps/server/src/services/Catatan/docs/README.md#delete-apipengeluaranid) | Login |
| Dashboard | `GET` | [`/api/dashboard`](../apps/server/src/services/Dashboard/docs/README.md#get-apidashboard) | Login |
| Ulasan | `GET` | [`/api/ulasan`](../apps/server/src/services/Ulasan/docs/README.md#get-apiulasan) | Login |
| Ulasan | `POST` | [`/api/ulasan`](../apps/server/src/services/Ulasan/docs/README.md#post-apiulasan) | Login |
| Ulasan | `DELETE` | [`/api/ulasan/:id`](../apps/server/src/services/Ulasan/docs/README.md#delete-apiulasanid) | Login + `owner` |
| ChatBot | `POST` | [`/api/chat`](../apps/server/src/services/ChatBot/docs/README.md#post-apichat) | Login |
| ChatBot | `POST` | [`/api/chat/confirm`](../apps/server/src/services/ChatBot/docs/README.md#post-apichatconfirm) | Login |
| ChatBot | `GET` | [`/api/chat/history`](../apps/server/src/services/ChatBot/docs/README.md#get-apichathistory) | Login |
| ChatBot | `GET` | [`/api/chat/tools`](../apps/server/src/services/ChatBot/docs/README.md#get-apichattools) | `X-API-Key` |
| ChatBot | `POST` | [`/api/chat/tools/execute`](../apps/server/src/services/ChatBot/docs/README.md#post-apichattoolsexecute) | `X-API-Key` |

## 6. AI Service (Internal)

Hanya `GET /health` yang publik. Endpoint lain butuh header `X-API-Key` (`401` bila salah). Alamat development: `http://localhost:8000`.

| Method | Endpoint | Dipakai oleh | Dokumentasi |
| :---: | :--- | :--- | :--- |
| `GET` | `/health` | Pemeriksaan hosting | [AI Service](../apps/ai-service/README.md#get-health) |
| `POST` | `/chat` | Server (`POST /api/chat`) | [ChatBot](../apps/server/src/services/ChatBot/docs/README.md#kontrak-server-ke-ai-service) |
| `POST` | `/sentiment` | Server (`POST /api/ulasan`) | [Ulasan](../apps/server/src/services/Ulasan/docs/README.md#kontrak-server-ke-ai-service) · [AI Service](../apps/ai-service/README.md#post-sentiment) |
| `POST` | `/classify` | Internal AI Service | [AI Service](../apps/ai-service/README.md#post-classify) |
| `GET` | `/v1/forecast` | Belum dipakai Server | [AI Service](../apps/ai-service/README.md#get-v1forecast) |

Error AI Service: `401` `UNAUTHORIZED`, `422` `VALIDATION_ERROR`, `429` `QUOTA_EXCEEDED`, `503` `MODEL_NOT_READY` atau `SERVICE_UNAVAILABLE`, `500` `INTERNAL_ERROR`. Server menerjemahkannya ke format respons di Bagian 3.3.
