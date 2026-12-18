# Design System & Spesifikasi Desain — Agentris

Dokumen ini adalah acuan tunggal (*single source of truth*) untuk **sistem desain visual**, **tata letak layar**, serta **rancangan fitur dan alur interaksi** aplikasi **Agentris** — asisten pencatatan keuangan, rekap usaha, dan analisis ulasan untuk **Soto Batok & Penyetan Pak Tris** (UMKM kuliner).

Dokumen ini disusun berdasarkan kondisi *mockup* frontend saat ini (`apps/client`), kontrak API (`docs/API_CONTRACT.md`), dan skema database (`docs/DATABASE_SCHEMA.md`), serta keputusan desain terbaru mencakup **Halaman Kelola Menu khusus Owner (`/menu`)**, **kontrol akses berbasis role (`owner` vs `staff`)**, **mode Riwayat Per Nota / Per Item**, **Edit & Hapus Transaksi**, **Halaman Ulasan**, dan **Chatbot AI**.

---

## 1. Visual Theme & Atmosphere

- **Tema & Metafora Fisik**: **Warm Ledger Minimalism** — terinspirasi dari buku kas warung yang rapi di atas kertas hangat (*Warm Alabaster*), dipadukan dengan kartu putih bersih berbatas tegas dan angka finansial berkontras tinggi.
- **Atmosfer**: Terang (*light-first*), tenang, ramah operasional harian, dan bebas dekorasi berlebihan (*no clutter, no floating bloat*). Menghindari kesan dasbor SaaS korporat yang dingin dan sempit.
- **Konteks Penggunaan**: Dipakai langsung oleh pemilik warung (**Pak Tommy**) dan staf di lingkungan kuliner yang sibuk (jam makan siang dan malam) lewat ponsel, tablet kasir, maupun laptop saat rekap tutup warung. Oleh karena itu, keterbacaan angka Rupiah, ukuran teks utama (`16px`), kontras warna semantik, dan area sentuh tombol (`>= 44px`) menjadi prioritas utama.
- **Kepadatan Tata Letak**: Sedang-lega (*comfortable density*) — cukup ringkas untuk memantau KPI dan grafik tanpa banyak *scroll*, namun tetap memberi ruang napas (`20px–24px` padding kartu) agar tidak melelahkan mata.

---

## 2. Color Palette & Roles

Seluruh token diselaraskan dengan konfigurasi Tailwind CSS v4 dan variabel `:root` di `apps/client/src/index.css`.

### 2.1 Primary Foundation (Permukaan & Struktur)

| Nama Warna | Hex | Token CSS | Peran Fungsional |
| :--- | :---: | :--- | :--- |
| **Warm Alabaster** | `#F3F2F0` | `--background` | Kanvas utama aplikasi; hangat dan mengurangi silau layar putih penuh. |
| **Porcelain White** | `#FFFFFF` | `--card`, `--popover` | Permukaan utama kartu KPI, panel data, form, modal, dan jendela chatbot. |
| **Warm Stone** | `#E9E6E1` | `--secondary`, `--muted`, `--border`, `--input` | Garis batas struktural `1px`, wadah `PillBar` navigasi, tombol sekunder, dan latar input/chip. |
| **Espresso Ink** | `#1F1A17` | `--foreground` | Teks utama, latar pill aktif pada navigasi, avatar pengguna, dan bar progres menu terlaris. |
| **Roast Bark** | `#4A2A1A` | `--sidebar-primary`, `--chart-3` | Aksen identitas kuliner warung (nuansa kuah soto batok / kayu hangat) untuk elemen *branding* atau seri data tambahan. |

### 2.2 Accent & Interactive (Aksi & Aturan Ketat Penggunaan Biru)

| Nama Warna | Hex | Token CSS | Peran Fungsional |
| :--- | :---: | :--- | :--- |
| **Cobalt Action** | `#2563EB` | `--primary`, `--ring`, `--chart-1` | **Aksen sorotan langka (*highlight-only*)**: 1 tombol CTA utama per halaman/modal (*Masuk*, *Daftar*, *Konfirmasi Pesanan*, *Konfirmasi Pengeluaran*, *Simpan Perubahan*, *+ Tambah Menu*, *+ Tambah Ulasan*, *Konfirmasi* di Chatbot), tombol FAB Chatbot, tautan aksi teks kunci (*Lihat semua*), dan seri utama grafik Pemasukan. |
| **Cobalt Hover** | `#1D4ED8` | `bg-primary/90` | State *hover* untuk tombol primer dan FAB Chatbot. |
| **Sky Secondary** | `#93C5FD` | `--chart-2` | Seri grafik sekunder (*Pengeluaran* pada Bar/Area Chart). |

> **Aturan Disiplin Warna Biru (*Sparing Blue Discipline*):**
> Palet warna **dipertahankan persis seperti mockup saat ini** (termasuk pasangan biru `#2563EB` & `#93C5FD` pada grafik `RevenueChart`). Penggunaan **Cobalt Action (`#2563EB`) wajib sangat jarang (maksimal ~5% dari luas layar)** dan **hanya** untuk elemen yang benar-benar butuh sorotan aksi utama:
> - **Boleh memakai biru:** 1 tombol Primary CTA utama pada layar/modal aktif, FAB Chatbot, tautan navigasi teks aksi singkat (*Lihat semua*, *Daftar/Masuk*), dan seri grafik `--chart-1`.
> - **Dilarang memakai biru:** Tab/navigasi aktif (`PillBar` tetap memakai `#1F1A17`), chip filter/mode aktif (`Per Nota` / `Per Item`, filter kategori, filter sentimen tetap memakai `#1F1A17`), tombol sekunder (*Tambah Item*, *Filter*, *Edit*, *Batal*), badge kategori/sumber, border kartu normal, badge jumlah keranjang di kartu menu, dan progress bar *Top 5 Terlaris* (tetap memakai `#1F1A17/80`).

### 2.3 Typography & Text Hierarchy

| Nama Warna | Hex | Token CSS | Peran Fungsional |
| :--- | :---: | :--- | :--- |
| **Espresso Ink** | `#1F1A17` | `--foreground` | Judul halaman, judul panel, nama menu, angka KPI netral, dan teks isi utama. |
| **Warm Taupe** | `#5B524B` | `--muted-foreground` | Label deskriptif, metadata tanggal/jam, header kolom tabel, teks *placeholder*, dan item navigasi nonaktif. |
| **Soft Taupe** | `#8C837B` | `muted-foreground/70` | *Placeholder* input, teks petunjuk (*hint*), dan ikon *empty state*. |

### 2.4 Functional Status States (Semantik Bisnis & AI)

| Status | Teks / Ikon | Latar Lembut | Batas | Peran Fungsional |
| :--- | :---: | :---: | :---: | :--- |
| **Pemasukan / Positif / Sukses** | `#047857` (`emerald-700`) / `#059669` | `#ECFDF5` (`emerald-50`) | `#A7F3D0` (`emerald-200`) | Nilai pemasukan, badge `Masuk`, sentimen `Positif`, status konfirmasi disetujui, toast sukses. |
| **Pengeluaran / Negatif / Destruktif** | `#E11D48` (`rose-600`) / `#DC2626` | `#FFF1F2` (`rose-50`) | `#FECDD3` (`rose-200`) | Nilai pengeluaran, untung minus, badge `Keluar`, sentimen `Negatif`, error validasi, aksi hapus. |
| **Rating Bintang / Peringatan / Pending** | `#D97706` (`amber-600`) / `#F59E0B` | `#FFFBEB` (`amber-50`) | `#FDE68A` (`amber-200`) | Ikon bintang rating ulasan (`1–5`), badge status `Menunggu Konfirmasi` pada Chatbot, dan peringatan non-fatal. |
| **Netral / Nonaktif** | `#5B524B` (`muted-foreground`) | `#E9E6E1` (`secondary`) | `#D6D1CA` | Menu berstatus nonaktif (`Habis`), badge sumber platform, dan status tanpa rating. |

---

## 3. Typography Rules

Aplikasi menggunakan kombinasi dua keluarga huruf dari Google Fonts (`apps/client/index.html`):

1. **Plus Jakarta Sans** (`--font-brand`, bobot `700`, `800`)
   - Karakter: Geometris, ramah, modern, dan kuat untuk identitas merek.
   - Penggunaan: Wordmark `AGENTRIS` di header & halaman autentikasi, serta judul `Asisten Agentris` di jendela chatbot.
2. **Inter** (`--font-sans`, bobot `400`, `500`, `600`, `700`)
   - Karakter: Sangat jelas pada ukuran kecil hingga besar, optimal untuk antarmuka data dan daftar transaksi.
   - Penggunaan: Seluruh judul halaman, subjudul, tombol, input form, tabel, dan percakapan chatbot.
3. **Tabular Numerals (`tabular-nums`)**
   - Wajib diterapkan pada **seluruh nominal Rupiah, jumlah porsi, persentase sentimen, rating bintang, dan label sumbu grafik** agar angka sejajar rapi secara vertikal saat dibandingkan.

### Skala Tipografi

| Level | Ukuran / Line-Height | Bobot | Tracking | Penggunaan |
| :--- | :--- | :---: | :---: | :--- |
| **Brand Wordmark** | `30px/36px` (Auth) / `24px/32px` (Nav) | `800` | `-0.025em` | Logo teks `AGENTRIS`. |
| **Page Heading (`h1`)** | `24px/32px` mobile → `30px/36px` desktop | `700` | `-0.025em` | `Halo, Pak Tommy`, `Catatan`, `Riwayat`, `Kelola Menu`, `Ulasan`. |
| **KPI Readout** | `24px/32px` (`text-2xl`) | `800` | `-0.025em` | Nominal saldo di `BalanceCard`, persentase di `ReviewSentiment`, total belanjaan. |
| **Panel Heading (`h2`)** | `20px/28px` (`text-xl`) | `700` | `-0.01em` | Judul setiap `Panel` (*Pemasukan & Pengeluaran*, *Top 5 Terlaris*, *Riwayat Transaksi*, *Pesanan*). |
| **Card / Menu Title (`h3`)** | `16px/22px` → `18px/24px` | `700` | `0` | Nama menu di grid kasir, judul kartu ulasan. |
| **Body & Form Controls** | `16px/24px` (`text-base`) | `400` / `600` | `0` | Teks input, tombol CTA, nama item transaksi, isi ulasan (mencegah *auto-zoom* di iOS). |
| **Supporting & Table Header** | `14px/20px` (`text-sm`) | `500` / `600` | `0` (`+0.05em` uppercase) | Deskripsi kartu KPI, label filter, header kolom tabel (`TANGGAL`, `NAMA ITEM`, `JUMLAH`, `TOTAL`), teks chat. |
| **Micro Caption / Hint** | `12px/16px` (`text-xs`) | `400` / `500` | `0` | Petunjuk password, *timestamp* chat, tingkat keyakinan AI (*confidence*). |

---

## 4. Component Stylings

### 4.1 Core Primitives

- **Navigation Header & PillBar (`Navigation.jsx`, `PillBar.jsx`)**
  - Top bar 3 kolom di `md+` (`1fr auto 1fr`): Wordmark `AGENTRIS` di kiri, `PillBar` di tengah (`rounded-full bg-[#E9E6E1] p-1.5`), dan di kanan tombol **Panduan** (ikon tanda tanya, berbatas `#E9E6E1`; di `sm+` ikut bertulisan "Panduan"; `#1F1A17` saat halaman Panduan aktif) lalu `AccountActions` (avatar inisial bulat `40×40px` `#1F1A17` + tombol keluar bulat `40×40px` `#FFFFFF` berbatas `#E9E6E1`). Panduan sengaja tidak masuk `PillBar` karena 6 tab pemilik tidak muat di layar `320px`.
  - Item navigasi bersifat **kondisional berdasarkan role**: `owner` melihat 5 tab (`Dasbor`, `Catat`, `Riwayat`, `Menu`, `Ulasan`), sedangkan `staff` melihat 4 tab (`Dasbor`, `Catat`, `Riwayat`, `Ulasan`). Pada layar mobile (`< 640px`), `PillBar` memakai padding ringkas (`px-3.5 py-2`) dan `overflow-x-auto no-scrollbar` agar 5 tab tetap sejajar satu baris rapi.
  - Item aktif `PillBar`: `bg-[#1F1A17] text-[#F3F2F0] rounded-full px-5 py-2.5` *(tidak memakai biru)*.
  - Item nonaktif: `text-[#5B524B]` dengan *hover* `text-[#1F1A17]`.
- **Buttons**
  - *Primary CTA (Highlight-Only)*: Latar `#2563EB`, teks `#FFFFFF`, radius `12px` (`rounded-xl`), tinggi minimal `48px` (`py-3 px-6/8`), `font-semibold`, *disabled* `opacity-40`–`60`. Gunakan maksimal **1 Primary CTA biru** per tampilan/form.
  - *Secondary Solid*: Latar `#E9E6E1`, teks `#1F1A17`, *hover* berbalik menjadi `#1F1A17` teks `#F3F2F0`, radius `12px`.
  - *Secondary Outline*: Latar `#FFFFFF`, batas `1px solid #E9E6E1`, teks `#5B524B`, radius `12px`.
  - *Destructive Outline / Ghost*: *Hover* `border-rose-200 bg-rose-50 text-rose-600`; tombol konfirmasi hapus dalam dialog memakai latar solid `#DC2626` teks `#FFFFFF`.
- **Cards & Panels (`Panel.jsx`, `BalanceCard.jsx`)**
  - Latar `#FFFFFF`, batas `1px solid #E9E6E1`, radius `16px` (`rounded-2xl`), bayangan halus `shadow-xs`, padding `20px` mobile → `24px` desktop (`p-5 sm:p-6`).
  - Header panel dipisahkan dengan garis bawah `1px solid #E9E6E1` (`pb-4`), diikuti konten (`mt-4`).
- **Inputs, Selects & Date Pickers (`TextInput.jsx`, `Search.jsx`, `DateInput.jsx`, `DropdownSelect.jsx`)**
  - Latar `#FFFFFF`, batas `1px solid #E9E6E1`, radius `12px` (`rounded-xl`), padding `12px 16px`, teks `16px`.
  - *Focus*: batas menegas menjadi `border-[#1F1A17]/50`.
  - *Error*: batas menjadi merah (`border-destructive`) disertai pesan error `14px` tepat di bawah field.
- **Segmented Toggle & Chips (`QuickChips.jsx`, View Switcher, Status Pill)**
  - Bentuk pil penuh (`rounded-full`) atau *segmented control* (`rounded-xl bg-[#E9E6E1] p-1` dengan opsi aktif `bg-[#1F1A17] text-[#F3F2F0]` atau `bg-[#FFFFFF] text-[#1F1A17] shadow-xs`) untuk pemilih mode seperti **`Per Nota` | `Per Item`** dan filter kategori/sentimen.
- **Modal & Slide-Over Drawer *(Komponen Baru yang Direkomendasikan)***
  - *Overlay*: `bg-[#1F1A17]/40 backdrop-blur-[2px]`.
  - *Slide-Over Drawer* (desktop kanan lebar `440px–520px`, mobile *bottom sheet* `rounded-t-2xl`): dipakai untuk **Detail/Edit Transaksi**, **Form Tambah/Edit Menu**, dan **Form Tambah Ulasan** agar konteks halaman belakang tetap terasa.
  - *Confirmation Dialog* (tengah layar, `max-w-md`, `rounded-2xl`, padding `24px`): khusus aksi destruktif (**Hapus Transaksi**, **Hapus Ulasan**).
  - *Strict Danger Dialog (Type-to-Confirm)*: khusus **Hapus Menu Permanen** — menampilkan alternatif aman *"Nonaktifkan saja"*, penjelasan dampak, serta input ketik ulang nama menu sebelum tombol `Hapus Permanen` aktif agar menu tidak dapat terhapus secara tidak sengaja.
- **Toast / Alert (`Alert.jsx`)**
  - Mengambang di bawah tengah layar (`fixed bottom-6 left-1/2 -translate-x-1/2 z-50`), radius `12px`, batas & latar semantik (`emerald` / `rose`), dilengkapi ikon status dan tombol tutup.

### 4.2 Domain Components

- **Balance KPI Card (`BalanceCard.jsx`)**: Ikon terbungkus kotak `40×40px` `rounded-xl` di kanan atas; label `16px` di kiri atas; nilai Rupiah `24px extrabold tabular-nums` di tengah; deskripsi singkat `14px` di bawah. Pada mobile (`< 768px`), **Pemasukan** dan **Pengeluaran** bersebelahan (mode `compact`: tanpa ikon, nilai `18px`) dan **Untung Kotor** selebar penuh di bawahnya.
- **POS Menu Tile (`Menu.jsx`)**: Kartu klik penuh `rounded-2xl`, opsional rasio gambar `4:3`, judul menu maksimal 2 baris (`line-clamp-2`), harga `extrabold`. Saat item sudah ada di keranjang, tampilkan **lencana jumlah (`2x`)** berwarna **Espresso Ink (`#1F1A17`)** teks terang di pojok kanan atas dan garis batas `border-[#1F1A17]/40` *(tetap netral tanpa warna biru)* agar kasir langsung tahu item terpilih.
- **AI Confirmation Card (`ChatConfirmation.jsx`)**: Kartu human-in-the-loop di dalam gelembung asisten (`rounded-xl border border-border bg-card`). Saat `pending`, menampilkan ikon catatan, judul aksi, ringkasan detail, serta tombol `Batal` (outline) dan `Konfirmasi` (primary `#2563EB`). Setelah diputuskan, menciut rapi menjadi satu baris `Trace` berstatus hijau (`Dikonfirmasi: ...`) atau merah (`Dibatalkan: ...`).

---

## 5. Layout Principles

- **Max Container Width**: `1280px` (`max-w-7xl`), terpusat horizontal (`mx-auto`).
- **Spacing Baseline**: Grid kelipatan `4px` / `8px`.
  - Padding horizontal halaman: `16px` mobile (`px-4`), `24px` tablet (`sm:px-6`), `32px` desktop (`lg:px-8`).
  - Jarak vertikal antar blok utama & gutter grid: `24px` (`gap-6`).
  - Jarak internal kartu: `16px–24px` (`p-4` hingga `p-6`).
- **Dua Mode Halaman (`PageLayout.jsx`)**:
  1. **Scrollable Analytics & Management Page** (`Dashboard`, `Kelola Menu`, `Ulasan`): `min-h-screen`, padding bawah `96px` (`pb-24`) sebagai zona aman agar konten terbawah tidak tertutup tombol `Catat lewat chat` di kanan bawah.
  2. **Full-Height Operational Workspace** (`Catatan`, `Riwayat`): di desktop (`lg:h-dvh lg:overflow-hidden`), header tetap diam dan panel daftar/keranjang memiliki *scroll* internal sendiri sehingga kasir tidak kehilangan tombol konfirmasi.
- **Responsive Breakpoints**:
  - **Mobile (`< 640px`)**: Semua grid 3 kolom kolaps menjadi 1 kolom; grid menu POS menjadi 2 kolom; baris riwayat transaksi bertumpuk rapi seperti kartu mini; jendela Chatbot melebar penuh (`calc(100vw - 24px)` atau *full-screen sheet*).
  - **Tablet (`640px–1023px`)**: Grid menu 3 kolom; `Balance` 3 kolom mulai `768px` (`md:grid-cols-3`); header berpindah ke 3 kolom sejajar.
  - **Desktop (`>= 1024px`)**: Split layout `2:1` (`lg:grid-cols-3`) aktif di Dashboard (Grafik + Terlaris, Transaksi Terbaru + Sentimen) dan Catatan Pemasukan (Grid Menu + Keranjang Pesanan).
- **Target Sentuh & Aksesibilitas**: Seluruh kontrol interaktif utama berukuran minimal `44×44px` (`h-11` / `py-3`), *focus ring* jelas, label form terhubung lewat `htmlFor`/`aria-describedby`.

---

## 6. Design System Notes for Stitch Generation

Gunakan panduan ini saat menghasilkan atau menyempurnakan layar Agentris di Stitch Canvas:

- **Atmosphere Keywords**: Warm ledger minimalism, Indonesian culinary warung POS & financial dashboard, crisp light theme, high-legibility tabular rupiah figures, restrained neutral surfaces, **sparing highlight-only Cobalt Blue (`#2563EB`)**, calm functional clarity, generous touch targets.
- **Canonical Color Tokens**:
  - Canvas: Warm Alabaster `#F3F2F0`
  - Card Surface: Porcelain White `#FFFFFF`
  - Structural Border & Muted Fill: Warm Stone `#E9E6E1`
  - Primary Text, Active Tabs & Active Chips: Espresso Ink `#1F1A17`
  - Secondary Text: Warm Taupe `#5B524B`
  - Sparing Primary Highlight & Chart Income: Cobalt Action `#2563EB` *(strictly limited to 1 primary CTA, FAB, chart series, and key text links — never on tabs, filter pills, secondary buttons, or card borders)*
  - Chart Expense Secondary: Sky Secondary `#93C5FD`
  - Income / Positive: Emerald `#047857` on `#ECFDF5`
  - Expense / Negative: Rose `#E11D48` on `#FFF1F2`
  - Star Rating / Pending: Amber `#F59E0B` on `#FFFBEB`
- **Component Prompt Patterns**:
  - *Top Shell*: "`1280px` centered header on `#F3F2F0` canvas with bold Plus Jakarta Sans wordmark `AGENTRIS` on left, floating `#E9E6E1` rounded-full pill navigation bar (`Dasbor`, `Catat`, `Riwayat`, `Menu` [owner-only], `Ulasan`) with `#1F1A17` active pill in center, and an outline help (`?`) button labelled `Panduan` from `sm`, circular initial avatar, and outline logout icon button on right."
  - *Metric & Data Panels*: "White `#FFFFFF` cards with `16px` radius, `1px` `#E9E6E1` border, subtle `shadow-xs`, `24px` padding, bold Inter headings, `24px` extrabold `tabular-nums` Rupiah figures with soft tinted icon tiles (`#ECFDF5` emerald / `#FFF1F2` rose), and monochrome Cobalt `#2563EB` / Sky `#93C5FD` adaptive charts."
  - *Operational Drawer & Floating AI*: "Right-side `480px` slide-over drawer in `#FFFFFF` over translucent dark backdrop for editing transactions or managing menu items, keeping surfaces neutral stone/espresso with only a single `#2563EB` primary save button, paired with a bottom-right `56px` circular `#2563EB` AI Assistant FAB."

---

## 7. Arsitektur Informasi & Peta Navigasi

### Struktur Rute

| Rute | Halaman | Akses | Status Saat Ini |
| :--- | :--- | :--- | :--- |
| `/login` | Masuk Akun | Publik (`GuestRoute`) | Aktif (terhubung API auth) |
| `/register` | Daftar Akun | Publik (`GuestRoute`) | Aktif (terhubung API auth) |
| `/` | Dasbor | Login (`owner` & `staff`) | Aktif (data dari `/api/catatan` & `/api/ulasan`) |
| `/catat` | Catat Pemasukan & Pengeluaran | Login (`owner` & `staff`) | Aktif (`/api/menus`, `/api/penjualan`, `/api/pengeluaran`) |
| `/riwayat` | Riwayat Transaksi (Per Nota / Per Item) | Login (`owner` & `staff`) | Aktif (`/api/catatan` + edit/hapus nota & pengeluaran, filter pembeli) |
| `/menu` | **Kelola Menu Warung** | **Khusus `owner` (`OwnerRoute`)** | Aktif (`/api/menus`, mutasi khusus `owner`) |
| `/ulasan` | Ulasan Pelanggan & Sentimen AI | Login (`owner` & `staff`) | Aktif (`/api/ulasan`; sentimen menunggu AI `/sentiment`) |
| *(Global)* | Floating Chatbot AI | Login (`owner` & `staff`) | FE terhubung ke `/api/chat` (BE masih rencana) |

### Matriks Hak Akses (*Role-Based Access Control*)

Aplikasi membagi pengguna menjadi dua role: **`owner` (Pemilik / Admin — mis. Pak Tommy)** dan **`staff` (Kasir / Karyawan)**.

| Fitur / Aksi | `owner` (Admin) | `staff` (Kasir) | Catatan Implementasi |
| :--- | :---: | :---: | :--- |
| Lihat Dasbor & Statistik | Ya | Ya | Semua user login |
| Catat Pemasukan & Pengeluaran (`/catat`) | Ya | Ya | Operasional kasir harian |
| Lihat Riwayat (`Per Nota` & `Per Item`) | Ya | Ya | Semua user login |
| **Edit & Hapus Transaksi** (`/riwayat`) | **Ya** | **Ya** | Boleh diedit siapa saja agar kesalahan input kasir cepat dikoreksi; tampilkan info *dicatat oleh* untuk transparansi |
| **Akses Halaman `/menu`** | **Ya** | **Tidak** | Tab `Menu` disembunyikan untuk `staff`; guard `OwnerRoute` di FE + middleware `authorizeRole('owner')` di BE |
| **Tambah / Edit / Nonaktifkan Menu** | **Ya** | **Tidak** | Khusus `owner` (`POST/PUT /api/menus`) |
| **Hapus Permanen Menu** | **Ya *(Konfirmasi Ketat)*** | **Tidak** | Tersembunyi di *Danger Zone* + wajib ketik ulang nama menu; dianjurkan cukup nonaktifkan (`aktif: false`) |
| Lihat & Tambah Ulasan (`/ulasan`) | Ya | Ya | Semua user login |
| **Hapus Ulasan** | **Ya** | **Tidak** | Khusus `owner` (`DELETE /api/ulasan/:id`) |
| Fitur Administratif Lainnya *(Pengaturan/Kelola Staf)* | **Ya** | **Tidak** | Khusus `owner` |
| Chatbot AI (Catat & Rekap) | Ya | Ya | Wajib konfirmasi human-in-the-loop untuk mutasi |

> **Catatan Backend (`apps/server/src/middlewares/auth.js`):** Saat ini baru tersedia `authenticateToken`. Perlu ditambahkan middleware `authorizeRole(...allowedRoles)` (mengembalikan `403 Forbidden` jika `req.user.role` tidak sesuai) lalu dipasang pada `POST /api/menus`, `PUT /api/menus/:id`, `DELETE /api/menus/:id`, dan `DELETE /api/ulasan/:id`. Sementara `GET /api/menus` tetap terbuka untuk `owner` & `staff` agar kasir bisa memilih menu di `/catat`.

---

## 8. Spesifikasi Halaman, Fitur & Rancangan Penyempurnaan

---

### 8.1 Login & Register (`/login`, `/register`)

#### Struktur Saat Ini
- Kartu tunggal terpusat (`max-w-md`, `rounded-2xl`, `bg-card`, `p-6 sm:p-8`) di atas kanvas `#F3F2F0`.
- Wordmark `AGENTRIS` (`text-3xl font-extrabold`) di atas kartu.
- **Login**: Field `Email`, `Password` (dengan tombol ikon mata *show/hide*), tombol full-width `Masuk` (dengan spinner `Loader2`), banner `Alert` untuk error atau notice sukses registrasi, tautan bawah ke `/register`.
- **Register**: Field `Nama`, `Email`, `Password` (hint: *Minimal 8 karakter*), `Ulangi password`, tombol `Daftar`, tautan bawah ke `/login`.

#### Rancangan Penyempurnaan (Tahap Lanjut)
1. **Identitas Warung yang Hangat**: Tambahkan subjudul halus di bawah wordmark, misal *"Catatan & Asisten Usaha — Soto Batok & Penyetan Pak Tris"*, atau ilustrasi/ringkasan nilai produk tipis di sisi kiri pada layar desktop (*split-screen optional*), namun tetap mempertahankan formulir yang sangat fokus.
2. **Feedback Sesi & Validasi**: Tampilkan *inline banner* jelas saat sesi kedaluwarsa (*"Sesi kamu berakhir, silakan masuk kembali."*) serta umpan balik kecocokan password secara lembut.
3. **Aksi Tambahan Masa Depan**: Tautan *"Lupa password?"* (jika nanti fitur reset via email ditambahkan) dan informasi role akun pada dropdown profil di header.

---

### 8.2 Halaman Dashboard (`/`)

#### Tujuan
Memberi gambaran kesehatan usaha warung secara instan dalam 5 detik pertama setelah login, sekaligus menjawab 5 pertanyaan bisnis tim Data Science (`PB-01` s.d. `PB-05`).

#### Struktur Layout Saat Ini
1. **Header**: Sapaan personal (`Halo, Pak Tommy`).
2. **Kotak Catat (`ChatQuickEntry`)**: Mencatat lewat chat adalah fitur utama, jadi selalu menjadi blok pertama di bawah sapaan, sebelum laporan apa pun.
   - Judul `Mau catat apa hari ini?` + kolom mirip input yang langsung membuka jendela chat dengan kursor siap mengetik.
   - Tombol `Catat penjualan` dan `Catat belanja` membuka chat berisi contoh kalimat; bagian yang perlu diganti sudah terpilih sehingga bisa langsung ditimpa. Contoh tidak terkirim otomatis.
3. **Row 1 — Ringkasan Saldo (`Balance`, 3 kolom)**: Judul `Ringkasan` + `DropdownSelect` filter periode (`Hari Ini`, `Minggu Ini`, `Bulan Ini`, `Tahun Ini`, `Custom` → memunculkan `DateRangeFilter`), lalu:
   - **Pemasukan** (Emerald, ikon `TrendingUp`, `PB-01`)
   - **Pengeluaran** (Rose, ikon `TrendingDown`, `PB-02`)
   - **Untung Kotor** (Netral/Rose jika minus, ikon `Wallet`, `PB-03`)
4. **Row 2 — Performa Utama (Grid 2:1)**:
   - **Kiri (2 kolom) — Grafik `Pemasukan & Pengeluaran` (`RevenueChart`)**: Adaptif otomatis terhadap rentang waktu:
     - 1 hari → Grouped Bar per slot waktu (`Pagi`, `Siang`, `Sore`, `Malam`)
     - 2–14 hari → Grouped Bar harian
     - 15–62 hari → Area Chart harian dengan gradien halus
     - > 62 hari / Tahun Ini → Grouped Bar bulanan (`Jan–Des`)
   - **Kanan (1 kolom) — `Top 5 Terlaris` (`Terlaris`, `PB-05`)**: Daftar peringkat 1–5 menu berdasarkan jumlah porsi terjual dilengkapi progress bar proporsional.
5. **Row 3 — Aktivitas & Pelanggan (Grid 2:1)**:
   - **Kiri (2 kolom) — `Transaksi Terbaru` / `Transaksi Hari Ini` (`RecentTransactions`)**: 5 transaksi terakhir + tautan `Lihat semua` ke `/riwayat`.
   - **Kanan (1 kolom) — `Sentimen Ulasan` (`ReviewSentiment`)**: Bar proporsi 3 warna (Positif/Netral/Negatif), total ulasan, dan 2 sub-kartu persentase `Positif` & `Negatif`.

#### Usulan Penyempurnaan Statistik & UX Dashboard
1. **Perkaya Kartu KPI (`BalanceCard`)**:
   - Tambahkan **badge perubahan periode** dibanding periode sebelumnya (mis. `▲ 12% vs minggu lalu`) agar angka punya konteks.
   - Pada kartu **Untung Kotor**, tampilkan **Margin (%)** (contoh: `Margin 56,6%`) di baris deskripsi.
2. **Strip Wawasan Cepat (*Insight Strip* — Menjawab `PB-04`)**:
   - Tambahkan 1 baris ringkas 3 *mini-stat* (atau kartu kecil) di bawah Balance atau di header grafik:
     - **Total Nota**: mis. `148 nota`
     - **Rata-rata per Nota (AOV)**: mis. `Rp34.500 / nota`
     - **Hari Paling Ramai (`PB-04`)**: mis. `Sabtu, 28 Nov (32 nota)` — membantu Pak Tommy menyiapkan stok bahan sebelum hari puncak!
3. **Interaktivitas Panel**:
   - Tambahkan tautan **`Lihat semua →`** pada header kartu `Sentimen Ulasan` yang langsung mengarah ke `/ulasan` (konsisten dengan `Transaksi Terbaru`).
   - Pada `Top 5 Terlaris`, tambahkan *toggle* kecil **`Unit`** vs **`Omzet`** (atau tampilkan omzet Rupiah kecil di bawah jumlah terjual) karena `GET /api/dashboard` sudah mengembalikan `sold` dan `revenue`.
4. **Quick CTA Mobile & Loading State**:
   - Sediakan tombol sekunder `+ Catat` (gaya netral outline/stone agar tetap menjaga disiplin warna biru) dan *skeleton shimmer* untuk kartu KPI & grafik saat mengambil data dari `GET /api/dashboard`.

---

### 8.3 Halaman Catatan (`/catat`)

Halaman `/catat` difokuskan murni untuk **kecepatan pencatatan transaksi harian** (baik oleh `owner` maupun `staff`), terpisah dari pengelolaan katalog menu agar tampilan kasir selalu ringkas dan bebas gangguan.

#### Struktur Saat Ini
- **Header**: Judul `Catatan` + `PillBar` switcher (`Pemasukan` | `Pengeluaran`), diikuti kotak `Catat lewat chat` (`ChatPromptButton`, panah netral `#1F1A17`) sebagai jalur cepat; form di bawahnya tetap menjadi cara manual.
- **Tab Pemasukan (`IncomeSection`)**:
  - Layout desktop `2:1` terkunci tinggi layar (`fullHeight`).
  - *Kiri*: `DateInput` (tanggal transaksi, dukung *backdate*), `Search` (cari nama menu), dan grid kartu `Menu` (2 kolom mobile, 3 kolom `sm+`, hanya menampilkan menu dengan `aktif: true`).
  - *Kanan*: Panel `Basket` (*Pesanan*) berisi daftar item terpilih dengan stepper `- / +`, tombol `Hapus semua`, total item, total harga, dan tombol primer biru `Konfirmasi Pesanan`.
- **Tab Pengeluaran (`ExpenseForm`)**:
  - Kartu tunggal penuh (`fullHeight`) dengan header (`DateInput`, tombol `Hapus Semua`, tombol `Tambah Item`, dan `QuickChips` 12 item belanja rutin: Ayam, Nila, Lele, Sapi, Telur, Beras, Minyak goreng, Bumbu racik, Tempe, Sayuran, Gas LPG, Parkir).
  - Daftar baris dinamis (`Nama Item` + `Rp Harga` + ikon hapus baris) dan footer tetap (`Jumlah item`, `Total belanjaan`, tombol primer biru `Konfirmasi Pengeluaran`).

#### Rancangan Penyempurnaan Halaman Catatan
1. **Filter Kategori di Grid Kasir Pemasukan**:
   - Baris chip kategori horizontal di bawah `DateInput` & `Search`: `Semua`, `Soto`, `Penyetan`, `Nasi Goreng`, `Minuman`, `Donat` (chip aktif memakai `#1F1A17` teks terang, nonaktif `#FFFFFF` berbatas `#E9E6E1`).
2. **Badge Jumlah di Kartu Menu (`Menu.jsx`)**:
   - Saat menu sudah masuk keranjang, tampilkan pil angka (mis. `2x`) berwarna `#1F1A17` di pojok kanan atas kartu + penegasan border `border-[#1F1A17]/40`.
3. **Nama Pembeli / Kanal di `Basket.jsx`**:
   - Chip/input opsional di atas ringkasan total (`Umum`, `GoFood`, `ShopeeFood`, `Bungkus`) sesuai field `namaPembeli` pada `POST /api/penjualan`.
4. **Catatan Belanja di `ExpenseForm.jsx`**:
   - 1 field opsional `Keterangan belanja` (mis. *"Belanja pasar pagi"*) sesuai kolom `keterangan` di tabel `pengeluaran`.
5. **Empty State Sadar Role**:
   - Jika daftar menu masih kosong, tampilkan tautan `Kelola Menu →` **khusus untuk `owner`** (mengarah ke `/menu`); untuk `staff` tampilkan pesan *"Belum ada menu aktif. Hubungi pemilik warung."*

---

### 8.4 Halaman Kelola Menu (`/menu` — Khusus `owner` / Admin)

Halaman tersendiri untuk mengelola katalog menu warung. **Hanya dapat diakses oleh role `owner`** (dilindungi `OwnerRoute` di frontend dan `authorizeRole('owner')` di backend). API CRUD (`GET/POST/PUT/DELETE /api/menus`) sudah aktif di `apps/server/src/services/Menus/`.

#### Wireframe Struktur Halaman
```text
+-------------------------------------------------------------------------+
|  Kelola Menu                                          [+ Tambah Menu]   |
+-------------------------------------------------------------------------+
|  [Total Menu: 23]      [Aktif di Kasir: 21]      [Nonaktif / Habis: 2]  |
+-------------------------------------------------------------------------+
|  Panel: Daftar Menu                                                     |
|  [Cari nama menu...        ] [Semua|Soto|Penyetan|...] [Status: Semua v]|
|  ---------------------------------------------------------------------  |
|  MENU                  KATEGORI       HARGA        STATUS        AKSI   |
|  [img] Soto Ayam       [Soto]         Rp10.000     [● Aktif]   [Edit]   |
|  [img] Soto Sapi       [Soto]         Rp14.000     [● Aktif]   [Edit]   |
|  [img] Donat Gula      [Donat]        Rp3.000      [○ Habis]   [Edit]   |
+-------------------------------------------------------------------------+
```

#### Detail Komponen & Alur Interaksi
1. **PageHeader**:
   - Judul `Kelola Menu` + 1 tombol Primary CTA biru **`+ Tambah Menu`**.
2. **Ringkasan Katalog (3 Mini KPI Strip)**:
   - `Total Menu`, `Aktif di Kasir` (aksen Emerald halus), dan `Nonaktif / Habis` (netral Warm Taupe) — memakai gaya kartu `#FFFFFF` berbatas `#E9E6E1`.
3. **Toolbar & Daftar Menu (`Panel`)**:
   - Pencarian nama menu (`Search`), chip filter kategori (`Semua`, `Soto`, `Penyetan`, `Nasi Goreng`, `Minuman`, `Donat` — aktif `#1F1A17`), dan dropdown filter status (`Semua`, `Aktif`, `Nonaktif`).
   - Kolom tabel (desktop) / kartu ringkas (mobile):
     - Thumbnail foto `48×48px` `rounded-xl` (fallback ikon `UtensilsCrossed`) + Nama Menu (`font-semibold`) + kode `idMenu` kecil (`M001`).
     - Badge Kategori netral (`bg-secondary text-foreground`).
     - Harga (`tabular-nums font-bold`).
     - **Toggle Switch `Aktif / Habis`**: 1 klik untuk menyalakan/mematikan ketersediaan menu di kasir (`PUT /api/menus/:id` `{ aktif: !aktif }`). **Aksi hapus TIDAK ditaruh di baris tabel** agar tidak pernah tertekan secara tidak sengaja!
     - Tombol sekunder **`Edit`** (outline `#FFFFFF` berbatas `#E9E6E1`) untuk membuka Slide-Over Drawer Edit Menu.
4. **Slide-Over Drawer — Tambah & Edit Menu**:
   - **Nama Menu** *(wajib, 1–100 karakter, unik)*
   - **Kategori** *(wajib, pilih kategori yang ada atau ketik kategori baru)*
   - **Harga (Rp)** *(wajib, integer `>= 0`)*
   - **Foto Menu (Opsional)** *(input URL gambar dengan pratinjau rasio `4:3`)*
   - **Status Tersedia di Kasir** *(toggle `aktif`, default `true`)*
   - Tombol footer: `Batal` (outline) dan `Simpan Menu` (1 tombol biru `#2563EB`).
5. **Proteksi Hapus Menu Ketat (*Anti-Accidental Delete*)**:
   - Menu tidak dapat dihapus sembarangan. Bagian **Zona Berbahaya (*Danger Zone*)** hanya muncul di bagian paling bawah Drawer **Mode Edit** (terpisah oleh garis batas dan label peringatan).
   - Menekan `Hapus Menu Permanen` membuka **Strict Danger Dialog**:
     - Menyajikan alternatif utama yang lebih aman: tombol sekunder **`Nonaktifkan Saja (Tandai Habis)`** agar menu hilang dari kasir tanpa menghapus datanya.
     - Menjelaskan bahwa riwayat transaksi lama tetap aman (karena *snapshot* `nama_menu` & `harga_satuan`), namun ID menu akan dihapus permanen dari katalog.
     - **Wajib mengetik ulang nama menu persis** (mis. ketik `Soto Ayam`) sebelum tombol merah **`Hapus Permanen`** aktif.

---

### 8.5 Halaman Riwayat (`/riwayat`) — Mode Per Nota / Per Item & Edit / Hapus Transaksi

#### Struktur Saat Ini
- **Header**: Judul `Riwayat` + Filter Periode (`Hari Ini` s.d. `Custom`).
- **Row 1**: 3 KPI Cards `Balance` yang otomatis mengikuti periode terpilih.
- **Row 2**: Panel `Riwayat Transaksi` (`fullHeight`, scroll internal) dengan dropdown filter tipe (`Semua`, `Pemasukan`, `Pengeluaran`) dan tabel 4 kolom (`Tanggal`, `Badge Masuk/Keluar + Nama Item`, `Jumlah`, `Total`).

#### Opsi Mode Tampilan: `Per Nota` vs `Per Item`
Di header Panel `Riwayat Transaksi`, tambahkan **Segmented Switcher** (`bg-secondary p-1 rounded-xl`, pilihan aktif `bg-foreground text-background`) untuk beralih cepat antara dua sudut pandang data:

| Mode | Cara Penyajian | Paling Cocok Untuk |
| :--- | :--- | :--- |
| **`Per Nota`** *(Default direkomendasikan saat audit / edit)* | **Pemasukan** dikelompokkan per `idTransaksi` (`PJ-01148 • 2 item: Soto Ayam, Teh Es • Rp26.000`) dengan panah *expand* untuk mengintip rincian item tanpa membuka drawer. **Pengeluaran** ditampilkan per item (`PG-00457`) atau berkelompok per `batchId` belanja jika lebih dari 1 item. | Mengecek nota pelanggan secara utuh, menghitung jumlah transaksi, serta mengedit atau menghapus 1 nota lengkap. |
| **`Per Item`** *(Sesuai tampilan mockup awal)* | Setiap baris mewakili 1 item menu terjual (`PJ-01148-01 • Soto Ayam • 3x • +Rp30.000`) atau 1 item pengeluaran (`PG-00457 • Ayam 4 kg • 1x • -Rp148.000`). Kolom tanggal hanya menampilkan tanggal (tanpa ID transaksi & jam); kanal pembeli/kategori tampil di bawah nama item. | Melihat rincian pergerakan porsi menu dan bahan belanja secara cepat baris demi baris. |

#### Rancangan Fitur Edit & Hapus Transaksi (Boleh Diakses `owner` & `staff`)
Seluruh pengguna yang login (`owner` maupun `staff`) dapat mengedit dan menghapus transaksi agar kesalahan input kasir bisa segera diperbaiki di tempat.

1. **Toolbar Riwayat**:
   - Urutan kontrol di header Panel: `Search` (cari nama item / nomor nota `PJ-...`/`PG-...`), Segmented Toggle **`Per Nota` | `Per Item`**, dan `DropdownSelect` Tipe (`Semua`, `Pemasukan`, `Pengeluaran`).
   - Opsional badge kecil `Chat` (ikon bot netral) di samping item jika `sumberData === 'chat'`.
2. **Interaksi Baris (`TransaksiItem.jsx`)**:
   - **Klik baris** atau ikon aksi **`⋮` / `Pencil`** di ujung kanan baris membuka **Slide-Over Drawer Detail & Edit Transaksi** (menghindari edit *inline* di tabel yang rawan salah sentuh di HP).
   - Jika diklik dari mode `Per Item` pada baris pemasukan, Drawer menampilkan **nota induknya (`PJ-...`)** dan menyorot item yang baru diklik agar pengguna langsung melihat konteks penuh nota sekaligus bisa mengedit item tersebut.
3. **Slide-Over Drawer — Edit Pemasukan (Berbasis Nota `PJ-...`)**:
   - Header: Nomor Nota (`PJ-01148`), Badge `Masuk` (Emerald), Badge Sumber (`Aplikasi` / `Chat AI`), serta info audit ringan (*Dicatat oleh: Nama User • 12:20*).
   - Form: `DateInput` Tanggal, input `Nama Pembeli / Kanal`.
   - Daftar Item Nota (`items[]` dari `GET /api/penjualan/:id`):
     - Tiap item punya stepper `- / +` kuantitas, subtotal (`tabular-nums`), info harga satuan historis, dan tombol hapus item.
     - Tombol sekunder `+ Tambah Menu ke Nota` (dropdown menu aktif) jika ada pesanan tertinggal.
   - Footer: Ringkasan `Total Nota Baru` + tombol *destructive outline* `Hapus Nota` di kiri, serta tombol primer biru **`Simpan Perubahan`** di kanan.
4. **Slide-Over Drawer — Edit Pengeluaran (Per Item `PG-...`)**:
   - Header: Nomor (`PG-00457`), Badge `Keluar` (Rose), Badge Sumber, dan info pencatat.
   - Form: `DateInput` Tanggal, input `Nama Item`, input `Nominal (Rp)`, dan textarea opsional `Keterangan`.
   - Jika bagian dari `batch_id`, tampilkan catatan informatif *"Bagian dari belanja bersama (N item)"* — edit/hapus tetap per item tersebut agar aman.
   - Footer: Tombol `Hapus Pengeluaran` dan tombol primer biru **`Simpan Perubahan`**.
5. **Dialog Konfirmasi Hapus (*Safe Deletion*)**:
   - Wajib muncul sebelum transaksi dihapus: menampilkan nomor nota/pengeluaran, rincian item, nominal Rupiah, dan peringatan bahwa saldo & statistik dasbor akan otomatis diperbarui.
   - Setelah sukses edit/hapus: tampilkan Toast `Alert` + *refresh* otomatis daftar riwayat dan kartu `Balance`.
6. **Pagination**: Bar navigasi halaman (`Menampilkan 1–50 dari 142 transaksi` + tombol `Sebelumnya` / `Berikutnya`) sesuai kontrak `GET /api/riwayat`.

> **Kebutuhan Backend Tambahan (Belum Ada di `docs/API_CONTRACT.md`):**
> Endpoint baru yang perlu ditambahkan di `apps/server/src/services/Catatan/` (terbuka untuk `owner` & `staff` yang terautentikasi):
> - `GET /api/penjualan/:id` — ambil detail 1 nota lengkap beserta seluruh `items[]`
> - `PUT /api/penjualan/:id` — perbarui `tanggal`, `namaPembeli`, dan `items[]` lalu hitung ulang `total_transaksi` dalam `prisma.$transaction`
> - `DELETE /api/penjualan/:id` — hapus nota (otomatis *cascade* `penjualan_detail`)
> - `PUT /api/pengeluaran/:id` — perbarui `tanggal`, `kategori`, `item`, `harga`, `keterangan`
> - `DELETE /api/pengeluaran/:id` — hapus item pengeluaran
> - Opsional parameter `view=nota|item` pada `GET /api/riwayat` (atau pengelompokan di backend agar pagination mode `Per Nota` akurat).

---

### 8.6 Halaman Ulasan (`/ulasan`) — Selaras dengan Dataset Sentimen V5 Data Science

Berdasarkan analisis `data-science/datasets/sentiment/` (Dataset V5), model klasifikasi sentimen Agentris bersifat **biner (`positif` | `negatif`, tanpa kelas `netral`)**, sumber ulasan aktual berasal dari **`Google Maps`** dan **`GoFood`** (ditambah **`Manual`** untuk input langsung warung), `namaPelanggan` & `rating` bersifat **opsional** (*nullable*), serta mencakup **6 aspek pengalaman makan**: *Rasa, Harga, Porsi, Pelayanan, Tempat, Pesan Antar*.

#### Wireframe Struktur Halaman
```text
+-------------------------------------------------------------------------+
|  Ulasan                         [Periode: Bulan Ini v] [+ Tambah Ulasan]|
+-------------------------------------------------------------------------+
|  +---------------------------+   +------------------------------------+ |
|  | Rating Pelanggan          |   | Statistik Sentimen                 | |
|  | 4,5 / 5  ★★★★★            |   | [========= Positif =====|=== Neg ] | |
|  | Dari 12 ber-rating · 1 NA |   | +---------------+ +--------------+ | |
|  | ★★★★★ ████████ 8 (67%)    |   | | Positif  77%  | | Negatif  23% | | |
|  | ★★★★☆ ██       1  ...     |   | +---------------+ +--------------+ | |
|  +---------------------------+   +------------------------------------+ |
|                                                                         |
|  [Semua (13)] [Positif (10)] [Negatif (3)]                              |
|  [Cari ulasan atau kata kunci...       ]  [Sumber: Semua Sumber v]      |
|                                                                         |
|  +---------------------------------+  +-------------------------------+ |
|  | PG Pengulas Google Maps         |  | PG Pengulas GoFood            | |
|  |    7 Des 2026 [GMaps][Pos·96%]  |  |    6 Des 2026 [GoFood][Neg]   | |
|  |    ★★★★★ (5/5)                  |  |    ★☆☆☆☆ (1/5)                | |
|  |    "Kuah soto ayam batoknya..." |  |    "Pesan ayam yg datang..."  | |
|  +---------------------------------+  +-------------------------------+ |
+-------------------------------------------------------------------------+
```

#### Detail Komponen Halaman Ulasan
1. **PageHeader**:
   - Judul `Ulasan`, filter periode (`DropdownSelect` + `DateRangeFilter`), dan 1 tombol primer biru **`+ Tambah Ulasan`**.
2. **Summary Grid (2 kolom desktop: `lg:grid-cols-12`, rasio `5:7`)**:
   - **Kartu Rating Pelanggan (`RatingSummary`, 5 kolom)**: Skor rata-rata besar dihitung **hanya dari ulasan ber-rating** (dengan catatan jumlah ulasan tanpa rating bila ada), deretan 5 bintang Amber (`#F59E0B`), dan bar distribusi bintang `5` sampai `1` yang bisa diklik untuk filter.
   - **Kartu Statistik Sentimen (`ReviewStats`, 7 kolom)**:
     - Stacked bar 2 warna biner (Emerald `Positif` vs Rose `Negatif`) + 2 kartu metrik klik-untuk-filter (`Positif` & `Negatif`).
3. **Filter & Search Bar (`ReviewList`)**:
   - Baris pil sentimen biner (`Semua`, `Positif`, `Negatif`) dengan angka counter (aktif `#1F1A17`), plus `Search` dan `DropdownSelect` Sumber (`Google Maps`, `GoFood`, `Manual`).
   - Chip filter aktif untuk `Rating` lengkap dengan tombol `Reset filter`.
4. **Kartu Ulasan (`ReviewCard`, grid 2 kolom di `md+`)**:
   - Latar `#FFFFFF`, batas `#E9E6E1` (ulasan `negatif` diberi garis kiri tipis `3px` Rose `#F43F5E`).
   - Header kartu: Avatar inisial, Nama Pelanggan (fallback otomatis `Pengulas <Sumber>` jika anonim), Tanggal, badge Sumber platform, dan badge Sentimen AI biner (`Positif` / `Negatif`) + skor *confidence* (`96%`).
   - Baris rating: 5 bintang atau label halus `Tanpa rating bintang` jika `rating` bernilai `null`.
   - Footer kartu: Tombol hapus halus khusus role `owner` dengan dialog konfirmasi (`DeleteReviewDialog`).
5. **Slide-Over Drawer "Tambah Ulasan" (`AddReviewModal`)**:
   - Field: Dropdown `Sumber` (`Google Maps`, `GoFood`, `Manual`), `Nama Pelanggan` (opsional / anonim), pemilih `Rating Bintang 1–5` (opsional, ada tombol `Kosongkan`), `DateInput` Tanggal, dan `Textarea` Isi Ulasan.
   - Saat disimpan: mengklasifikasikan sentimen ke `Positif` atau `Negatif` (sementara lokal di mockup; siap dihubungkan ke `POST /api/ulasan` + AI `POST /sentiment`).

---

### 8.7 Fitur Chatbot Asisten AI (`ChatBot.jsx`)

#### Struktur Saat Ini
- **Entry Point** (semuanya membuka percakapan yang sama lewat `ChatProvider`):
  - *Kotak Catat* di Dasbor (`ChatQuickEntry`) dan di halaman Catat (`ChatPromptButton`).
  - *Tombol melayang* (`ChatToggleButton`, tinggi `56px`, `#2563EB`, `rounded-full`) di kanan bawah layar (`z-40`) dengan teks yang selalu terlihat `Catat lewat chat`; jangan hanya ikon, karena mudah dikira tombol bantuan. Tombol menciut menjadi ikon di layar pendek (HP posisi *landscape*) dan saat bar pesanan tampil di mobile/tablet, serta disembunyikan di halaman Catat versi desktop agar tidak menutupi `Konfirmasi Pesanan`.
- **Sambutan (`ChatWelcome`)**: Selama percakapan masih kosong, tampil sapaan singkat `Mau catat apa hari ini?` beserta penjelasan bahwa catatan dicek dulu sebelum disimpan.
- **ChatWindow**: Panel melayang `560×720px` (desktop), `max-h-[calc(100dvh-7rem)]`, header `Asisten Agentris`, daftar pesan dengan `MessageScroller` auto-scroll, `ChatSuggestions` (chip perintah cepat geser horizontal), dan `ChatInput` (Enter untuk kirim, Shift+Enter baris baru).
- **Alur Human-in-the-Loop (`ChatConfirmation.jsx`)**:
  - *Task Mutasi* (`pemasukan` / `pengeluaran`): AI menampilkan ringkasan draft → pengguna wajib menekan `Konfirmasi` atau `Batal` → berubah menjadi baris jejak (`Trace`) hijau/merah.
  - *Pertanyaan / Rekap*: AI menjawab langsung dari data aktual database (tanpa kartu konfirmasi).

#### Rancangan Penyempurnaan UX Chatbot
1. **Welcome / Empty State yang Jelas**:
   - Ketika riwayat chat masih kosong, tampilkan kartu sambutan ramah di tengah jendela chat (bukan area putih kosong):
     - Sapaan: *"Halo Pak Tommy! Mau catat transaksi atau cek rekap warung hari ini?"*
     - 3 kartu/pil contoh terkelompok: **Catat Pemasukan** (*"Terjual 3 soto ayam & 2 teh es"*), **Catat Pengeluaran** (*"Belanja ayam 2 kg 74rb"*), **Tanya Rekap** (*"Menu terlaris minggu ini"*).
2. **Kartu Konfirmasi Lebih Terstruktur & Bisa Dikoreksi**:
   - Di dalam `ChatConfirmation`, tampilkan daftar rincian item dalam format terstruktur (bukan hanya 1 paragraf datar): Tanggal, daftar item + subtotal (`tabular-nums`), dan baris **Total** tebal.
   - Tambahkan opsi **`Ubah`** (opsional tahap lanjut) di samping `Batal` & `Konfirmasi` untuk langsung mengoreksi kuantitas/nominal jika AI salah mengekstrak teks, daripada harus mengetik ulang dari awal.
3. **Indikator Status, Loading & Error Recovery**:
   - Animasi *typing / thinking* (*"Agentris sedang membaca pesan..."*) saat menunggu respons `POST /api/chat`.
   - **Badge Notifikasi Pending di FAB**: Jika pengguna menutup jendela chat padahal masih ada kartu konfirmasi berstatus `pending`, tampilkan titik penanda Amber (`#F59E0B`) di pojok tombol FAB agar tidak terlupa.
   - State error jaringan/AI (`503`) menampilkan pesan ramah beserta tombol **`Coba lagi`**.
4. **Sinkronisasi Otomatis & Deep-Link**:
   - Setelah konfirmasi transaksi disetujui (`POST /api/chat/confirm`), tampilkan tautan kecil **`Lihat di Riwayat →`** di bawah balasan sukses, dan picu *refetch* data Dashboard/Riwayat yang sedang aktif agar saldo langsung ikut berubah!
5. **Input Suara (*Voice-to-Text*, Ide Bernilai Tinggi untuk UMKM)**:
   - Tambahkan tombol ikon **Mikrofon** di `ChatInput` memanfaatkan Web Speech API (`lang = 'id-ID'`). Sangat membantu saat tangan Pak Tommy/staf sedang sibuk melayani pembeli — cukup ucapkan *"Terjual dua soto ayam sama dua es teh"*, teks masuk ke input, kirim, lalu tinggal tekan `Konfirmasi`.
6. **Responsivitas Mobile**:
   - Di layar `< 640px`, saat dibuka jendela chat sebaiknya berubah menjadi *nearly full-screen sheet* (dengan header tetap dan area input menempel rapi di atas keyboard virtual) agar mudah dibaca dan diketik.

---

## 9. Matriks Status & Roadmap Penyempurnaan

Ringkasan status setelah integrasi API (7 Des 2026). Seluruh data dummy di Frontend (`dummyData.js`, `mockStore.js`, `chatDemo.js`) sudah dihapus:

| Area / Fitur | Status Frontend (`apps/client`) | Status Backend (`apps/server`) | Prioritas Desain & Implementasi |
| :--- | :--- | :--- | :--- |
| **Login, Register & RBAC** | Aktif (`ProtectedRoute`, `OwnerRoute`, navigasi kondisional) | Aktif (`/api/auth/*`, `authorizeRole('owner')` di mutasi menu & hapus ulasan) | — |
| **Dashboard** | Aktif (agregasi di client dari `/api/catatan` & `/api/ulasan`) | Rencana (`/api/dashboard`) | Pindahkan agregasi ke BE bila data membesar + delta KPI & margin %. |
| **Catat Pemasukan & Pengeluaran** | Aktif (pilihan pembeli & kategori pengeluaran Umum/GoFood/ShopeeFood) | Aktif (`/api/penjualan`, `/api/pengeluaran`) | Badge qty di kartu menu. |
| **Halaman Kelola Menu (`/menu`, Khusus `owner`)** | Aktif (CRUD, toggle `Aktif/Habis`, modal tengah, kategori dropdown + Lainnya) | Aktif (`/api/menus`, `authorizeRole('owner')`) | — |
| **Riwayat Transaksi (`Per Nota` / `Per Item`)** | Aktif (`/api/catatan`, filter pembeli, tanpa ID/jam) | Aktif via `/api/catatan`; `/api/riwayat` + pagination masih rencana | Pagination saat data besar. |
| **Edit & Hapus Transaksi (`owner` & `staff`)** | Aktif (modal edit + dialog hapus) | Aktif (`PUT`/`DELETE /api/penjualan/:id` & `/api/pengeluaran/:id`) | — |
| **Halaman Ulasan (`/ulasan`)** | Aktif (rating, sentimen, tambah/hapus) | Aktif (`/api/ulasan`) | AI Service `/sentiment` agar sentimen terisi otomatis. |
| **Chatbot AI** | Terhubung ke `/api/chat` & `/api/chat/confirm` (respons demo dihapus) | Rencana (`/api/chat/*`, butuh AI `/extract`) | Implementasi `services/ChatBot` + AI `/extract`. |
