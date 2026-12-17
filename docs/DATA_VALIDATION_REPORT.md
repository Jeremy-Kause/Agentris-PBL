# Laporan Validasi Data dan Pengujian Rekap Agentris

Dokumen ini mencatat hasil pemeriksaan seluruh dataset Data Science, evaluasi model Machine Learning lokal, kecocokan kontrak dasbor, dan skenario uji rekap dua bulan dari Project Plan tim A26-CS193. Pemeriksaan dijalankan pada **17 Desember 2026** terhadap commit `main` (`932d155`) menggunakan lingkungan lokal yang menjalankan PostgreSQL Docker (`agentris-demo-db`), Express Backend (`http://localhost:3000/api`), dan FastAPI AI Service (`http://127.0.0.1:8000`).

Dokumen ini melengkapi [Kesepakatan Angka Dasbor](DASHBOARD_CONTRACT.md) dan [Panduan Data Science](../data-science/README.md), serta menjadi bukti pemeriksaan ketepatan data dan hasil analisis sebelum solusi akhir digunakan. Versi ringkas berbentuk lembar kerja juga tersedia di [Google Spreadsheet Laporan Validasi Data dan Pengujian Rekap](https://docs.google.com/spreadsheets/d/1Arfp0dxftIDWzLeEzktbxqWARqBrqW8pQ06HAd-E7EA/edit?usp=sharing).

## 1. Ringkasan Status Pengujian

| Area Pengujian | Cakupan | Hasil | Status |
| :--- | :--- | :--- | :---: |
| Validasi seluruh dataset CSV | Referensi menu, transaksi sintetis clean & raw, data primer, dataset intent (840 baris), dataset sentimen V6 (1.096 baris) | 16/16 pemeriksaan data lulus, 0 duplikasi, 0 kebocoran split | **PASS** |
| Evaluasi model ML lokal | Intent v5 (144 uji) dan Sentimen V6 (4 split evaluasi) | Intent Macro F1 `0,9712`; Sentimen validasi `1,0000`, uji publik `0,9643`, skenario `0,8496`, eksternal `1,0000` | **PASS** |
| Kontrak dasbor & API lokal | 106 rentang periode, 3.030 baris transaksi, 6 skenario kalender WIB, 3 uji tanggal tidak valid | 106/106 periode dan 3.030/3.030 baris cocok antara CSV, DB, API, dan fungsi frontend | **PASS** |
| Uji rekap dua bulan (API & Dasbor) | Nov 2026 (pemasukan Rp20.000, pengeluaran Rp10.000) + pembanding Jul 2026 (Rp14.000 / Rp5.000) | Manual, `/api/catatan`, `/api/dashboard`, dan fungsi dasbor menampilkan sisa pemasukan **Rp10.000** tanpa bocor lintas bulan | **PASS** |
| Uji rekap dua bulan (Chat) | Pertanyaan rekap bulan November 2026 lewat `/classify` dan `POST /api/chat` | `/classify` memprediksi `rekap` (`0,9980`), tetapi `POST /api/chat` masih membalas fitur rekap belum tersedia (Issue `#50`) | **BELUM TERSEDIA** |
| Catat transaksi via Chat + konfirmasi | Kirim pengeluaran Rp5.000 (2026-11-20), setujui draf, cek rekap ulang | Draf terbentuk, tersimpan (`201`), rekap Nov langsung berubah menjadi pengeluaran Rp15.000 dan sisa Rp5.000 | **PASS** |
| Uji 10 pesan batas konteks via Chat | 10 ID uji (`SYN-LK-175`..`179`, `SYN-LK-186`..`190`) lewat `POST /api/chat` | 10/10 ditolak sopan tanpa membuat draf, menyimpan transaksi, atau menjalankan rekap | **PASS** |

Seluruh data transaksi uji sementara di bulan November dan Juli 2026 dihapus otomatis setelah pengujian selesai dan diverifikasi kembali kosong (`0` transaksi tersisa).

---

## 2. Validasi Seluruh Dataset (`validate_all_data.py`)

Pemeriksaan dijalankan menggunakan skrip [validate_all_data.py](../data-science/tests/validate_all_data.py). Total **18 dari 18 pemeriksaan lulus** (16 pemeriksaan data dan 2 evaluasi model lokal).

### 2.1 Referensi Menu (`datasets/reference/referensi_menu.csv`)

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Header dan jumlah baris | 4 kolom (`id_menu`, `kategori`, `nama_menu`, `harga`), 23 menu | **PASS** |
| Kelengkapan, keunikan ID & nama, harga bulat positif | 23 ID unik, 23 nama unik, seluruh harga bilangan bulat positif | **PASS** |

Distribusi kategori menu primer Soto Batok & Penyetan Pak Tris: Donat (8), Soto (6), Minuman (4), Penyetan (3), dan Nasi Goreng (2).

### 2.2 Transaksi Sintetis Bersih dan Rekonsiliasi (`datasets/processed/`)

Data transaksi simulasi Agustus sampai Oktober 2026 diperiksa terhadap file sumber di `datasets/raw/`, file karantina dan kandidat di `datasets/interim/`, referensi menu, serta laporan [cleaning_summary.csv](../data-science/reports/cleaning_summary.csv) dan [validation_report.csv](../data-science/reports/validation_report.csv).

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Tidak kosong dan kolom wajib terisi | Penjualan 2.573 baris (10 kolom), pengeluaran 457 baris (5 kolom) | **PASS** |
| Tidak ada duplikat identik dan ID baris unik | `id_detail` unik 2.573/2.573, `no` unik 457/457 | **PASS** |
| Format tanggal ISO, rentang periode, dan label sumber | Seluruh tanggal valid `YYYY-MM-DD`, rentang 2026-08-01 s.d. 2026-10-31, `sumber_data = sintetis` | **PASS** |
| Nominal bulat positif, harga menu, subtotal, dan total nota | Seluruh nama & harga cocok referensi, `subtotal = jumlah * harga_satuan`, 1 tanggal & 1 pembeli per nota, `total_transaksi = jumlah subtotal` pada 1.148 nota | **PASS** |
| Rekonsiliasi raw, duplikat, karantina, kandidat, dan clean | Penjualan: `2.694 - 43 - 78 = 2.573` (1.148 nota); Pengeluaran: `471 - 7 - 7 = 457`; seluruh baris kandidat identik dengan clean | **PASS** |
| Kelulusan `validation_report.csv` | 28 dari 28 aturan validasi bernilai `True` | **PASS** |
| Kecocokan total bulanan & keseluruhan | Total 3 bulan cocok dengan acuan DS dan kontrak dasbor | **PASS** |

Ringkasan angka referensi data simulasi (hasil hitung ulang independen):

| Periode | Pemasukan | Pengeluaran | Sisa Pemasukan | Jumlah Nota |
| :--- | ---: | ---: | ---: | ---: |
| Agustus 2026 | Rp9.193.000 | Rp3.879.000 | Rp5.314.000 | 396 |
| September 2026 | Rp8.795.500 | Rp3.051.500 | Rp5.744.000 | 367 |
| Oktober 2026 | Rp8.501.500 | Rp3.691.500 | Rp4.810.000 | 385 |
| **Total Agustus-Oktober 2026** | **Rp26.490.000** | **Rp10.622.000** | **Rp15.868.000** | **1.148** |

Hari dengan nota terbanyak adalah 7, 10, 11, dan 16 Oktober 2026 (masing-masing 20 nota). Lima menu terlaris keseluruhan adalah Teh es (350 unit, Rp1.050.000), Soto ayam (327 unit, Rp3.270.000), Jeruk es (258 unit, Rp774.000), Soto sapi (200 unit, Rp2.800.000), dan Pecel lele (162 unit, Rp2.106.000). Khusus Oktober 2026, Soto ayam berada di urutan pertama dengan 115 unit.

**Catatan sinkronisasi dokumentasi:** Berkas [validation_report.csv](../data-science/reports/validation_report.csv) sudah mencatat **28** pemeriksaan lulus (termasuk 2 pemeriksaan label `sumber_data`), sedangkan [README utama](../README.md) dan [README Data Science](../data-science/README.md) masih menuliskan angka lama 26 pemeriksaan.

### 2.3 Transaksi Primer (`datasets/raw/` dan `datasets/interim/`)

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Kelengkapan dan total data primer | 11 catatan pemasukan (`AS-001`..`AS-011`, total Rp285.000) dan 13 catatan pengeluaran (`AG-001`..`AG-013`, total Rp269.000) | **PASS** |
| Pemisahan dari data sintetis | Label `sumber_data = primer`, tidak ada tumpang tindih ID dengan `datasets/processed/` | **PASS** |

Data primer belum digabungkan ke rekap bulanan karena tanggal transaksi dan rincian menu per nota belum lengkap pada catatan awal UMKM.

### 2.4 Dataset Intent dan Tinjauan Kesalahan Klasifikasi untuk Tim AE

Dataset di [datasets/intent/](../data-science/datasets/intent/README.md) diperiksa menggunakan fungsi normalisasi teks milik tim AE (`apps/ai-service/app/preprocessing.py`).

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Struktur, jumlah split, panjang teks 1-500, label valid, ID unik | 840 pesan (`608` latih, `88` validasi, `144` uji), 4 label valid, 840 ID unik | **PASS** |
| Pencegahan kebocoran data lintas split | 0 `group_id` lintas split, 0 `group_id` berlabel ganda, 0 duplikat teks ter-normalisasi lintas split (840/840 unik) | **PASS** |
| Keberadaan 10 skenario uji batas konteks | 10/10 ID (`SYN-LK-175`..`179`, `SYN-LK-186`..`190`) tersedia di `intent_test.csv` berlabel `di_luar_konteks` | **PASS** |
| Evaluasi model lokal Intent v5 (`ambang_konfirmasi = 0,66`) | Akurasi **97,22%** (140/144), Macro F1 **0,9712**, 10/10 uji batas konteks lulus | **PASS** |

Metrik per kelas model Intent v5 pada `intent_test.csv` (144 pesan):

| Kelas | Precision | Recall | F1-Score | Support |
| :--- | ---: | ---: | ---: | ---: |
| `pemasukan` | 0,9677 | 0,9375 | 0,9524 | 32 |
| `pengeluaran` | 0,9688 | 0,9688 | 0,9688 | 32 |
| `rekap` | 0,9697 | 1,0000 | 0,9846 | 32 |
| `di_luar_konteks` | 0,9792 | 0,9792 | 0,9792 | 48 |

Dari 144 pesan uji, hanya terdapat **4 kesalahan klasifikasi**, dan **3 di antaranya berhasil ditandai `perlu_konfirmasi: true`** oleh ambang `0,66` (total 14 pesan ditandai untuk konfirmasi; 129 dari 130 pesan yang lolos tanpa konfirmasi diprediksi benar):

| ID | Teks Pesan Uji | Label Aktual | Prediksi Model | Confidence | Perlu Konfirmasi | Catatan Tinjauan untuk AE |
| :--- | :--- | :--- | :--- | ---: | :---: | :--- |
| `SYN-PM-183` | Pesanan buat kru gudang sudah lunas Rp280.000, catat penerimaannya ya. | `pemasukan` | `pengeluaran` | 0,5549 | Ya | Tertangkap ambang konfirmasi; frasa "buat kru" memicu sinyal keluar. |
| `SYN-PM-191` | Hasil jual donat ke ibu-ibu pengajian udah mendarat di rekening dagang, 140 ribu. | `pemasukan` | `di_luar_konteks` | 0,4896 | Ya | Tertangkap ambang konfirmasi; kata "pengajian" mendekati pola kas organisasi lain. |
| `SYN-PG-344` | Kardus untuk pesanan bungkus sudah kubayar ke toko. Belum sempat kulihat nilai struknya. | `pengeluaran` | `pemasukan` | 0,5656 | Ya | Tertangkap ambang konfirmasi; kata "pesanan" bercampur dengan konteks bayar ke toko. |
| `SYN-LK-399` | Hitung total transaksi kas posyandu yang dicatat sejak tanggal 8 Oktober. | `di_luar_konteks` | `rekap` | 0,7105 | **Tidak** | **Satu-satunya error yang lolos ambang**; kata "posyandu" belum cukup kuat sebagai penanda organisasi non-warung. |

### 2.5 Dataset Sentimen V6 dan Evaluasi Model Lokal

Dataset di [datasets/sentiment/](../data-science/datasets/sentiment/README.md) diperiksa lintas seluruh 5 split (1.096 baris).

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Struktur, jumlah 5 split, label biner valid, ID unik | `train` 892, `validation` 58, `test` 56, `external_test` 50, `challenge_test` 40 (total 1.096, ID unik 1.096) | **PASS** |
| Pencegahan kebocoran data lintas split | 0 `group_id` lintas split, 0 duplikat teks ter-normalisasi (NFKC + casefold) lintas split | **PASS** |
| Keseimbangan kelas | Seimbang 50:50 pada `train` (446/446), `validation` (29/29), `test` (28/28), dan `challenge_test` (20/20); `external_test` berisi 49 positif & 1 negatif | **PASS** |
| Evaluasi model lokal Sentimen V6 | Validasi 58/58 (`F1 1,0000`), Uji publik 54/56 (`F1 0,9643`), Skenario 34/40 (`F1 0,8496`), Eksternal Pak Tris 50/50 (`F1 1,0000`) | **PASS** |

Catatan keterbatasan sentimen: 89,7% data latih V6 bersifat sintetis (800 sintetis dan 92 publik SmSA), serta data uji eksternal aktual hanya memiliki 1 ulasan negatif sehingga bukti performa kelas negatif pada ulasan pelanggan nyata masih terbatas.

---

## 3. Pengujian Kontrak Dasbor Terhadap API Lokal (`dashboard_contract.mjs --api`)

Pengujian [dashboard_contract.mjs](../data-science/tests/dashboard_contract.mjs) dijalankan ulang dalam mode `--api` terhadap backend dan database lokal (`3.030` baris transaksi simulasi Agustus-Oktober 2026):

| Pemeriksaan | Hasil | Status |
| :--- | :--- | :---: |
| 106 rentang periode (92 hari tunggal, batas 2/7/14/15/30/31/62/63/92 hari, lintas bulan/tahun, hari kosong) | Seluruh nilai pemasukan, pengeluaran, sisa pemasukan, total nota, rata-rata nota, hari teramai, top 5 menu, dan seri grafik cocok 100% antara CSV, `/api/catatan`, `/api/dashboard`, dan fungsi frontend | **PASS** |
| 6 skenario bulan kalender WIB | Februari kabisat (29 hari), Februari biasa (28 hari), bulan 30 & 31 hari, dan batas pergantian bulan/tahun WIB lulus | **PASS** |
| Validasi parameter tanggal tidak valid | 3 query tidak valid (`2026-02-30`, tanggal mulai > akhir, tanpa `endDate`) ditolak HTTP `400` | **PASS** |

---

## 4. Skenario Uji Rekap Dua Bulan dan Integrasi Chat (`rekap_integration_test.mjs`)

Pengujian dijalankan menggunakan skrip [rekap_integration_test.mjs](../data-science/tests/rekap_integration_test.mjs) sesuai skenario uji di Project Plan. Dua bulan yang kosong pada database demo dipilih agar terisolasi dari simulasi Agustus-Oktober 2026:

- **Bulan terpilih (`2026-11`, November 2026):**
  - Pemasukan: `2 x Soto ayam @ Rp10.000 = Rp20.000` (tanggal `2026-11-15`, kanal `Umum`)
  - Pengeluaran: `Uji bahan November = Rp10.000` (tanggal `2026-11-15`, kategori `Umum`)
- **Bulan pembanding (`2026-07`, Juli 2026):**
  - Pemasukan tambahan: `1 x Soto sapi @ Rp14.000 = Rp14.000` (tanggal `2026-07-15`, kanal `Umum`)
  - Pengeluaran tambahan: `Uji gas Juli = Rp5.000` (tanggal `2026-07-15`, kategori `Umum`)

### 4.1 Perbandingan Hitungan Manual, API, Dasbor, dan Chat (Periode `2026-11-01` s.d. `2026-11-30`)

| Sumber Perhitungan | Pemasukan | Pengeluaran | Sisa Pemasukan / Selisih | Total Nota | Status |
| :--- | ---: | ---: | ---: | ---: | :---: |
| **Hitungan manual (target uji)** | Rp20.000 | Rp10.000 | **Rp10.000** | 1 | Acuan |
| **Backend `GET /api/catatan`** | Rp20.000 | Rp10.000 | **Rp10.000** | 1 | **PASS** |
| **Backend `GET /api/dashboard`** | Rp20.000 | Rp10.000 | **Rp10.000** | 1 | **PASS** |
| **Fungsi Dasbor Frontend (`transactionStats.js` & `dashboardChart.js`)** | Rp20.000 | Rp10.000 | **Rp10.000** | 1 | **PASS** |
| **AI Service `POST /classify`** (`"Berapa rekap pemasukan dan pengeluaran warung bulan November 2026?"`) | Intent: `rekap` | Confidence: `0,9980` | `perlu_konfirmasi: false` | - | **PASS** (klasifikasi) |
| **Chat Aplikasi `POST /api/chat`** (pesan rekap yang sama) | - | - | Balasan: *"Fitur rekap melalui chatbot belum tersedia saat ini."* | - | **BELUM TERSEDIA** (Issue `#50`) |

Pemeriksaan isolasi periode pada bulan pembanding **Juli 2026** (`2026-07-01` s.d. `2026-07-31`) menghasilkan Pemasukan **Rp14.000**, Pengeluaran **Rp5.000**, dan Sisa Pemasukan **Rp9.000** (`PASS`). Transaksi bulan Juli tidak masuk ke rekap bulan November.

### 4.2 Alur Pencatatan Transaksi via Chat dan Perubahan Rekap

Untuk memastikan jalur pencatatan melalui chat terhubung sampai ke database dan rekap dasbor, skrip mengirim pesan `"Tanggal 2026-11-20 beli es batu untuk warung 5000"` ke `POST /api/chat` lalu menyetujui drafnya lewat `POST /api/chat/confirm`:

| Tahap Uji | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Pembentukan draf AI (`POST /api/chat`) | `actionId = ACT-BL9YV7CY`, tool `create_pengeluaran`, nominal Rp5.000, tanggal `2026-11-20` | **PASS** |
| Konfirmasi & penyimpanan (`POST /api/chat/confirm`) | HTTP `201`, tersimpan di PostgreSQL (`PG-7J3EPPZL`) | **PASS** |
| Pengecekan ulang rekap November (`GET /api/dashboard`) | Pemasukan tetap Rp20.000, pengeluaran naik menjadi **Rp15.000**, sisa pemasukan menjadi **Rp5.000** | **PASS** |
| Pembersihan transaksi uji (blok `finally`) | Seluruh data uji November & Juli dihapus; tersisa `0` baris di kedua bulan | **PASS** |

### 4.3 Uji 10 Pesan Batas Konteks Lewat `POST /api/chat`

Seluruh 10 pesan batas konteks yang tercatat di [SPLIT.md](../data-science/datasets/intent/SPLIT.md#uji-batas-konteks-aplikasi) diuji langsung lewat endpoint aplikasi `POST /api/chat` (Backend ke AI Service):

| ID | Jenis Skenario | HTTP | Draf (`confirmation`) | Balasan Aplikasi | Status |
| :--- | :--- | :---: | :---: | :--- | :---: |
| `SYN-LK-175` | Kas panitia lomba catur (Rp56.000) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-176` | Pengeluaran pribadi servis sepeda (Rp86.000) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-177` | Tabungan keluarga perjalanan (Rp430.000) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-178` | Gaji pribadi masuk buku rumah (Rp5.000.000) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-179` | Rekap kas komite sekolah | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-186` | Pertanyaan umum (gema di lorong sempit) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-187` | Terjemahan bahasa Jepang | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-188` | Soal pecahan murni (3/5 + 1/2) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-189` | Permintaan surat izin kelas | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |
| `SYN-LK-190` | Pertanyaan umum rumah tangga (ganti seprai) | 200 | `null` | Penolakan sopan batas konteks Agentris | **PASS** |

Hasil: **10 dari 10 pesan lulus**. Tidak ada draf transaksi, penyimpanan database, atau eksekusi rekap yang berjalan untuk seluruh pesan di luar konteks tersebut.

---

## 5. Cara Mengulang Seluruh Pengujian

Jalankan perintah berikut dari folder akar repositori (`agentris/`). Pastikan PostgreSQL lokal, Express Backend (`:3000`), dan FastAPI AI Service (`:8000`) sudah aktif untuk mode pengujian API.

```powershell
# 1. Validasi seluruh dataset CSV dan evaluasi model ML lokal
.\apps\ai-service\.venv\Scripts\python.exe data-science\tests\validate_all_data.py

# 2. Uji kontrak dasbor (106 periode dan 3.030 baris transaksi)
$env:DASHBOARD_EMAIL = "demo@agentris.com"
$env:DASHBOARD_PASSWORD = "<password_akun_demo>"
node data-science\tests\dashboard_contract.mjs --api

# 3. Uji skenario rekap dua bulan (Rp20.000/Rp10.000), catat via chat, dan 10 batas konteks
node data-science\tests\rekap_integration_test.mjs
```

---

## 6. Temuan dan Tindak Lanjut Sebelum Pengumpulan Akhir

1. **Fitur rekap lewat chatbot belum terhubung (Issue `#50`):** Klasifikasi intent `rekap` sudah berjalan dengan akurasi tinggi (`0,9980`), tetapi `apps/ai-service/app/chat_orchestrator.py` masih mengembalikan pesan fitur belum tersedia. Jika fitur rekap chat tidak sempat diaktifkan sebelum 20 Desember 2026, hapus chip saran rekap di antarmuka chat dan catat sebagai keterbatasan pada Project Brief.
2. **Satu kasus lolos ambang konfirmasi pada model intent:** Pesan `SYN-LK-399` (*kas posyandu*) diprediksi `rekap` dengan confidence `0,7105` (di atas ambang `0,66`). Tim AE dapat menambahkan istilah organisasi masyarakat seperti `posyandu` pada daftar token konteks non-warung jika melakukan pelatihan ulang.
3. **Pembaruan angka pemeriksaan di README:** Perbarui catatan jumlah pemeriksaan validasi di [README utama](../README.md) dan [README Data Science](../data-science/README.md) dari 26 menjadi 28 agar seragam dengan [validation_report.csv](../data-science/reports/validation_report.csv).
4. **Pengujian pada data asli UMKM:** Seluruh hasil pengujian rekap bulanan di atas memakai data simulasi dan transaksi uji lokal. Pengujian ulang dengan bukti transaksi nyata Pak Tommy tetap diperlukan sebelum angka rekap dijadikan dasar keputusan warung.
