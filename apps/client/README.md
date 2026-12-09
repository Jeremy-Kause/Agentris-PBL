# Agentris — Client

Frontend Agentris untuk pencatatan keuangan warung: React 19, Vite 8, Tailwind CSS v4, dan shadcn/ui. Semua data diambil dari Backend (`apps/server`). Client tidak lagi memakai data dummy.

## Menjalankan

```bash
cd apps/client
cp .env.example .env
npm install
npm run dev        # http://localhost:5173
```

Backend harus berjalan di `VITE_API_BASE_URL` (default `http://localhost:3000/api`), dan kamu perlu login. Semua API data mewajibkan cookie sesi.

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | Alamat Backend API |
| `VITE_DISABLE_AUTH_GUARD` | `false` | Jika `true`, halaman bisa dibuka tanpa login, tetapi data tidak akan termuat karena API membalas `401` |

Perintah lain: `npm run lint`, `npm run build`, `npm run preview`.

## Halaman dan sumber data

| Route | Halaman | Endpoint yang dipakai |
| :--- | :--- | :--- |
| `/` | Dashboard | `GET /api/catatan`, `GET /api/ulasan` (agregasi dihitung di client) |
| `/catat` | Catatan pemasukan & pengeluaran | `GET /api/menus`, `POST /api/penjualan`, `POST /api/pengeluaran` |
| `/riwayat` | Riwayat (Per Nota / Per Item) | `GET /api/catatan`, `PUT`/`DELETE /api/penjualan/:id`, `PUT`/`DELETE /api/pengeluaran/:id` |
| `/menu` | Kelola menu (khusus `owner`) | `GET`/`POST /api/menus`, `PUT`/`DELETE /api/menus/:id` |
| `/ulasan` | Ulasan pelanggan | `GET`/`POST /api/ulasan`, `DELETE /api/ulasan/:id` (khusus `owner`) |
| *(global)* | ChatBot | `POST /api/chat`, `POST /api/chat/confirm` (backend masih rencana) |

Peta seluruh endpoint ada di [docs/API_CONTRACT.md](../../docs/API_CONTRACT.md); spesifikasi lengkap tiap endpoint ada di README modul server (`apps/server/src/services/<NamaModul>/docs/README.md`).

## Alur data

- **`src/apis/`** adalah satu-satunya tempat pemanggilan HTTP (Axios), sesuai aturan di [docs/START.md](../../docs/START.md). `axiosClient.js` mengirim cookie (`withCredentials`), memperbarui sesi otomatis saat `401`, dan menerjemahkan error lewat `getErrorMessage`.
- **`hooks/useRemoteData.js`** mengambil data ketika kuncinya berubah, misalnya rentang tanggal. Hook ini mengembalikan `{ data, loading, error, reload }`. `runMutation` membungkus pemanggilan simpan/ubah/hapus menjadi `{ ok, data }` atau `{ ok: false, error }`.
- **Hook data per domain:** `useMenus`, `useCatatanData` (rentang dari `periodFilter`), dan `useUlasanData`. Hook halaman (`useMenuManagement`, `useRiwayat`, `useDashboard`, `useUlasan`) menambahkan filter lokal dan memanggil `reload()` setelah mutasi berhasil.
- **Form** baru direset setelah server berhasil menyimpan. Tombol simpan dinonaktifkan selama request berjalan.

## Konvensi domain

- **Kanal pembeli / kategori pengeluaran:** `Umum`, `GoFood`, `ShopeeFood` (`src/utils/channels.js`). Pemasukan memakai `namaPembeli`, pengeluaran memakai `kategori`. Riwayat bisa difilter per kanal.
- **Sumber ulasan** memakai kode API (`google_maps`, `gofood`, `shopeefood`, `manual`), dengan label tampilan di `src/utils/reviews.js`. Ulasan dengan `sentimen: null` ditampilkan sebagai "Belum dianalisis" (AI Service `/sentiment` belum tersedia).
- **Edit nota:** item lama dikirim dengan `idDetail` agar harga historisnya tetap dipakai. Item baru dikirim dengan `menuId`.
- Jendela tambah/edit (menu, transaksi, ulasan) tampil sebagai modal di tengah layar.

## Struktur `src/`

```text
apis/        authApi, menuApi, catatanApi, ulasanApi, chatApi, axiosClient
components/  auth, catatan, chatbot, common, dashboard, layout, menu, riwayat, ulasan, ui (shadcn)
context/     AuthProvider
hooks/       useRemoteData + hook data & halaman
pages/       Dashboard, Catatan, Riwayat, Menu, Ulasan, Login, Registration, NotFound
utils/       channels, reviews, constants, date, periodFilter, transactionStats, formatRupiah, ...
```
