# Agentris Frontend (`apps/client`)

Frontend web untuk aplikasi **Agentris** (pencatatan keuangan warung), dibangun dengan **React 19**, **Vite 8**, **Tailwind CSS v4**, **shadcn/ui**, **React Router v7**, **Axios**, dan **Recharts**. Seluruh data diambil secara langsung dari Backend (`apps/server`) menggunakan autentikasi cookie `HttpOnly` (tidak memakai data dummy).

---

## 1. Prasyarat & Minimum Requirements

Pastikan tools berikut sudah terpasang sebelum menjalankan project:

| Tool / Komponen | Minimum Requirement | Keterangan | Cara Cek |
| :--- | :--- | :--- | :--- |
| **Git** | Versi terbaru | Untuk meng-clone repository project. | `git --version` |
| **Node.js** | `>= 20.19.0` atau `>= 22.13.0` / `>= 24.0.0` *(disarankan LTS terbaru)* | Wajib untuk menjalankan **Vite 8** (`^20.19.0 \|\| >=22.12.0`) dan **ESLint 10** (`^20.19.0 \|\| ^22.13.0 \|\| >=24`). | `node -v` |
| **npm** | `>= 10` | Package manager bawaan Node.js untuk menginstal dependensi dan menjalankan script. | `npm -v` |
| **Browser Modern** | Chrome / Edge / Firefox / Safari versi terbaru | Untuk membuka dan menguji antarmuka aplikasi. | — |
| **Backend Server (`apps/server`)** | Aktif di `http://localhost:3000` | Wajib berjalan agar fitur login dan seluruh halaman data berfungsi. Lihat panduan di [apps/server/README.md](../server/README.md). | Buka `http://localhost:3000/` |

> **Catatan:** Jika belum memiliki Node.js, unduh versi LTS melalui [nodejs.org](https://nodejs.org/) (atau kelola versi lewat `nvm` / `nvm-windows` / `fnm`).

---

## 2. Cara Instalasi & Menjalankan dari Awal

Semua perintah berikut dijalankan dari dalam direktori **`apps/client`**.

### Langkah 1 — Clone repository & masuk ke folder client
Jika belum meng-clone repository:
```bash
git clone <url-repository-agentris>
cd agentris/apps/client
```
Jika sudah berada di root repository `agentris`:
```bash
cd apps/client
```

### Langkah 2 — Install dependencies
Install seluruh library yang terdaftar di `package.json`:
```bash
npm install
```

### Langkah 3 — Siapkan file environment (`.env`)
Salin file template `.env.example` menjadi `.env`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **Windows (Command Prompt / CMD):**
  ```cmd
  copy .env.example .env
  ```
- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Buka `apps/client/.env` dan pastikan isinya sesuai:
```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_DISABLE_AUTH_GUARD=false
```

#### Penjelasan Variabel `.env`

| Variabel | Default | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | Ya | Base URL Backend REST API (`apps/server`). |
| `VITE_DISABLE_AUTH_GUARD` | `false` | Tidak | Biarkan `false` agar guard autentikasi aktif. Jika `true`, halaman bisa dibuka tanpa login, tetapi data tidak akan termuat karena API membalas `401 Unauthorized`. |

> **Penting:**
> - Jangan pernah menaruh API key atau secret di `.env` frontend karena semua variabel berawalan `VITE_` ikut ter-bundle ke browser.
> - Jangan melakukan `commit` file `.env` ke Git (sudah di-ignore di `.gitignore`).

### Langkah 4 — Pastikan Backend (`apps/server`) sudah berjalan
Sebelum membuka frontend, jalankan terlebih dahulu server backend di terminal terpisah (lihat [apps/server/README.md](../server/README.md)) dan pastikan:
1. Backend berjalan di `http://localhost:3000` (sesuai `VITE_API_BASE_URL`).
2. Variabel `CLIENT_URL` di `apps/server/.env` diset ke `http://localhost:5173` (tanpa garis miring `/` di akhir) agar CORS dan pengiriman cookie `HttpOnly` berjalan normal.

### Langkah 5 — Jalankan aplikasi client

- **Mode Development** (dengan Hot Module Replacement / HMR):
  ```bash
  npm run dev
  ```
  Aplikasi akan aktif di **`http://localhost:5173`** (atau port lain yang ditampilkan Vite di terminal).

- **Build & Preview Mode Production** *(opsional, untuk uji hasil build)*:
  ```bash
  npm run build
  npm run preview
  ```

### Langkah 6 — Verifikasi di browser
1. Buka **`http://localhost:5173`** di browser.
2. Kamu akan diarahkan ke halaman `/login`.
3. Masuk dengan akun pemilik yang dibuat lewat `npm run prisma:seed` di `apps/server` (lihat [README server](../server/README.md#langkah-4--buat-akun-pemilik)). Tidak ada halaman daftar: akun staf dibuat pemilik dari halaman **Kelola Akun** (`/akun`), yang dibuka lewat avatar di pojok kanan atas.
4. Setelah login berhasil, kamu akan masuk ke halaman Dashboard (`/`) dan seluruh data akan dimuat dari backend.

---

## 3. Daftar Script (`package.json`)

| Script | Perintah Asli | Kegunaan |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | Menjalankan development server lokal di `http://localhost:5173`. |
| `npm run build` | `vite build` | Membangun bundle produksi ke folder `dist/`. |
| `npm run preview` | `vite preview` | Menjalankan server lokal untuk pratinjau hasil build produksi di `dist/`. |
| `npm run lint` | `eslint .` | Memeriksa kualitas kode dan aturan linting ESLint di seluruh project client. |

---

## 4. Alur Kerja Setelah `git pull`

Setiap kali menarik pembaruan terbaru dari Git:
1. Jika `apps/client/package.json` atau `package-lock.json` berubah, jalankan:
   ```bash
   cd apps/client
   npm install
   ```
2. Jika `apps/client/.env.example` menambahkan variabel baru, salin variabel tersebut ke `apps/client/.env` lokal milikmu.

---

## 5. Troubleshooting Umum

| Masalah | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| Error versi Node.js saat menjalankan `npm run dev` atau `npm run lint` | Versi Node.js di bawah minimum requirement Vite 8 / ESLint 10. | Upgrade Node.js ke versi `>= 20.19.0` atau `>= 22.13.0` / `>= 24.0.0`, lalu jalankan ulang `npm install`. |
| Muncul pesan *"Tidak dapat terhubung ke server"* | Backend (`apps/server`) belum berjalan atau URL salah. | Jalankan `apps/server` terlebih dahulu dan cek nilai `VITE_API_BASE_URL` di `apps/client/.env`. |
| Gagal login / error CORS / selalu kembali ke `/login` (`401`) | `CLIENT_URL` di server tidak cocok, atau mengakses client via `127.0.0.1` sementara backend di `localhost` (cookie tidak terkirim lintas host). | Samakan host menjadi `localhost` di kedua sisi (`http://localhost:5173` dan `http://localhost:3000/api`) dan pastikan `CLIENT_URL=http://localhost:5173` serta `NODE_ENV=development` di `apps/server/.env`. |
| Port `5173` sudah digunakan aplikasi lain | Ada proses Vite / aplikasi lain yang memakai port `5173`. | Tutup proses lama, atau jalankan `npm run dev -- --port 5174` lalu perbarui `CLIENT_URL=http://localhost:5174` di `apps/server/.env`. |
| Halaman kosong dengan error *"Invalid hook call"* di Windows | Perbedaan huruf kapital drive path (`d:\` vs `D:\`). | Sudah ditangani di `vite.config.js` dengan `fs.realpathSync.native`; pastikan menjalankan perintah dari folder `apps/client` dan restart dev server jika masih terjadi. |

---

## 6. Halaman dan Sumber Data

| Route | Halaman | Akses | Endpoint yang Dipakai |
| :--- | :--- | :---: | :--- |
| `/login` | Masuk akun | Guest | `POST /api/auth/login` |
| `/` | Dashboard | Login | `GET /api/catatan`, `GET /api/ulasan` *(agregasi dihitung di client)* |
| `/catat` | Catatan pemasukan & pengeluaran | Login | `GET /api/menus`, `POST /api/penjualan`, `POST /api/pengeluaran` |
| `/riwayat` | Riwayat (Per Nota / Per Item) | Login | `GET /api/catatan`, `PUT`/`DELETE /api/penjualan/:id`, `PUT`/`DELETE /api/pengeluaran/:id` |
| `/menu` | Kelola menu | Khusus `owner` | `GET`/`POST /api/menus`, `PUT`/`DELETE /api/menus/:id` |
| `/akun` | Kelola akun (daftar & tambah akun staf) | Khusus `owner` | `GET`/`POST /api/users` |
| `/ulasan` | Ulasan pelanggan | Login *(hapus: `owner`)* | `GET`/`POST /api/ulasan`, `DELETE /api/ulasan/:id` |
| `/panduan` | Panduan pemakaian *(dibuka dari tombol tanda tanya di header)* | Login *(topik akun karyawan: `owner`)* | - |
| *(global)* | ChatBot | Login | `POST /api/chat`, `POST /api/chat/confirm`, `GET /api/chat/history` |

Peta seluruh endpoint ada di [docs/API_CONTRACT.md](../../docs/API_CONTRACT.md); spesifikasi lengkap tiap endpoint ada di README modul server (`apps/server/src/services/<NamaModul>/docs/README.md`).

---

## 7. Alur Data & Konvensi Domain

### Alur Data
- **`src/apis/`** adalah satu-satunya tempat pemanggilan HTTP (Axios), sesuai aturan di [docs/START.md](../../docs/START.md). `axiosClient.js` mengirim cookie (`withCredentials: true`), memperbarui sesi otomatis saat `401`, dan menerjemahkan error lewat `getErrorMessage`.
- **`hooks/useRemoteData.js`** mengambil data ketika kuncinya berubah (misalnya rentang tanggal). Hook ini mengembalikan `{ data, loading, error, reload }`. `runMutation` membungkus pemanggilan simpan/ubah/hapus menjadi `{ ok, data }` atau `{ ok: false, error }`.
- **Hook data per domain:** `useMenus`, `useCatatanData` (rentang dari `periodFilter`), dan `useUlasanData`. Hook halaman (`useMenuManagement`, `useRiwayat`, `useDashboard`, `useUlasan`) menambahkan filter lokal dan memanggil `reload()` setelah mutasi berhasil.
- **Form** baru direset setelah server berhasil menyimpan. Tombol simpan dinonaktifkan selama request berjalan.

### Konvensi Domain
- **Sumber pesanan / kategori pengeluaran:** `Umum`, `GoFood`, `ShopeeFood` (`src/utils/channels.js`). Pemasukan memakai `sumberPesanan`, pengeluaran memakai `kategori`. Riwayat bisa difilter per kanal.
- **Sumber ulasan** memakai kode API (`google_maps`, `gofood`, `shopeefood`, `manual`), dengan label tampilan di `src/utils/reviews.js`. Ulasan dengan `sentimen: null` ditampilkan sebagai "Belum dianalisis" (AI Service `/sentiment` belum tersedia).
- **Edit nota:** item lama dikirim dengan `idDetail` agar harga historisnya tetap dipakai. Item baru dikirim dengan `menuId`.
- Jendela tambah/edit (menu, transaksi, ulasan) tampil sebagai modal di tengah layar.
- **Chat:** riwayat dimuat dari `GET /api/chat/history` saat jendela chat pertama kali dibuka atau dipakai di sebuah halaman (20 percakapan per halaman, lalu tombol "Lihat pesan sebelumnya"). Draft yang belum lewat 15 menit tetap bisa dikonfirmasi dari riwayat. Draft pemasukan dan pengeluaran tampil sebagai form yang bisa diedit (`ChatDraftForm`, state di `useChatDraft`): pilih menu, ubah jumlah atau harga, tambah/hapus item, ganti tanggal dan pembeli/kategori. Menu yang tidak dikenali AI disorot kuning dan tombol Simpan terkunci sampai menunya dipilih atau dihapus. Isi form dikirim sebagai `payload` di `POST /api/chat/confirm`; jika server membalas `409` karena harga berubah, daftar menu dimuat ulang dan pesan tampil di form. Setelah tersimpan, muncul toast sukses. Jika AI gagal (`data.code` diawali `AI_`, error `5xx`, atau tanpa koneksi), balasan menampilkan tombol "Catat manual" ke `/catat`. Pesan dari riwayat tidak dijadikan `scrollAnchor` dan status riwayat diletakkan di luar daftar pesan, karena `MessageScroller` mengenali pesan baru dari urutan anak di dalam daftar.
- **Panduan & onboarding:** teks panduan, pengenalan 3 langkah, dan bagian "Kalau ada masalah" ada di `src/utils/panduan.js`; contoh kalimat chat di `GUIDE_CHAT_EXAMPLES` (`src/utils/constants.js`). Tulis dengan bahasa sehari-hari, tanpa istilah teknis. Gambar langkah ada di `src/assets/panduan/` (tangkapan layar lebar 390 px, format WebP). Pengenalan tampil sekali per akun per perangkat; statusnya disimpan di localStorage dengan kunci `agentris:onboarding-selesai:<idUser>`. Hapus kunci itu untuk menampilkannya lagi.

---

## 8. Struktur Project (`apps/client`)

```text
apps/client/
├── src/
│   ├── apis/         # SATU-SATUNYA tempat Axios & request HTTP (axiosClient, authApi, userApi, menuApi, catatanApi, ulasanApi, chatApi)
│   ├── assets/       # Gambar yang di-import komponen (panduan/: tangkapan layar halaman Panduan)
│   ├── components/   # akun, auth, catatan, chatbot, common, dashboard, layout, menu, panduan, riwayat, ulasan, ui (shadcn)
│   ├── context/      # AuthProvider
│   ├── hooks/        # useRemoteData + hook data & halaman
│   ├── lib/          # Utilitas teknis ringan (utils / cn, authConfig)
│   ├── pages/        # Dashboard, Catatan, Riwayat, Menu, Akun, Ulasan, Panduan, Login, NotFound
│   ├── utils/        # channels, reviews, constants, panduan, date, periodFilter, transactionStats, formatRupiah, dll.
│   ├── App.jsx       # Definisi route & route guard
│   ├── index.css     # Konfigurasi Tailwind CSS v4 & tema
│   └── main.jsx      # Entry point React
├── .env              # Konfigurasi environment lokal (jangan di-commit)
├── .env.example      # Template variabel environment
├── components.json   # Konfigurasi shadcn/ui
├── eslint.config.js  # Konfigurasi ESLint 10
├── index.html
├── package.json
└── vite.config.js    # Konfigurasi Vite 8 & alias '@'
```
