# Laporan Validasi Data dan Pengujian Rekap Agentris

Dokumen ini mencatat hasil pemeriksaan ulang seluruh dataset Data Science, evaluasi model Machine Learning lokal (Intent, Sentimen, dan Forecast penjualan harian per menu), autentikasi dan endpoint AI Service, dasbor Streamlit, kecocokan kontrak dasbor, serta skenario uji rekap dua bulan dari Project Plan tim A26-CS193. Pemeriksaan dijalankan pada **18 Desember 2026** terhadap commit `main` (`38ea9f8`, mencakup PR #94 rekap via chat, PR #100 autentikasi `X-API-Key` & distribusi model, PR #101 kamus data & temuan, PR #102 dasbor Streamlit, dan PR #103 model serta endpoint forecast) pada lingkungan lokal dengan PostgreSQL Docker (`agentris-demo-db`), Express Backend (`http://localhost:3000/api`), FastAPI AI Service (`http://127.0.0.1:8000`), dan Streamlit Dashboard (`http://localhost:8501`).

Dokumen ini melengkapi [Kesepakatan Angka Dasbor](DASHBOARD_CONTRACT.md) dan [Panduan Data Science](../data-science/README.md), serta menjadi bukti pemeriksaan ketepatan data dan hasil analisis sebelum solusi akhir digunakan. Versi ringkas berbentuk lembar kerja juga tersedia di [Google Spreadsheet Laporan Validasi Data dan Pengujian Rekap](https://docs.google.com/spreadsheets/d/1Arfp0dxftIDWzLeEzktbxqWARqBrqW8pQ06HAd-E7EA/edit?usp=sharing).

## 1. Ringkasan Status Pengujian

| Area Pengujian | Cakupan | Hasil | Status |
| :--- | :--- | :--- | :---: |
| Validasi seluruh dataset CSV | Referensi menu (23), transaksi sintetis clean & raw (3.030 baris), data primer (24), dataset intent (840 baris), dataset sentimen V6 (1.096 baris) | 16/16 pemeriksaan data lulus, 0 duplikasi, 0 kebocoran split, 28/28 aturan `validation_report.csv` lulus | **PASS** |
| Evaluasi model ML klasifikasi lokal | Intent v5 (144 uji, ambang `0,66`) dan Sentimen V6 (4 split evaluasi) | Intent Macro F1 `0,9712` (`97,22%`); Sentimen validasi `1,0000`, uji publik `0,9643`, skenario `0,8496`, eksternal `1,0000` | **PASS** |
| Validasi model forecast per menu (`#36`) | Split kronologis tanpa kebocoran (`28` hari uji), perbandingan Baseline MA-7 vs model ML, uji ablasi 5 tahap, dan uji fungsi `predict()` | 6/6 uji lulus; `Random Forest Regressor (MAE)` meraih Test MAE `0,8758` porsi vs MA-7 `0,9876` (`-11,3%`), RMSE `1,2846`, akurasi `±2` porsi `94,1%` | **PASS** |
| Endpoint `/v1/forecast`, `X-API-Key`, & checksum model (`#37`, PR #100) | Verifikasi SHA-256 3 artefak joblib, uji unit AI Service, uji live `GET /v1/forecast` & `POST /classify` (dengan/tanpa kunci & tanggal salah) | 3/3 SHA-256 cocok, 3/3 uji unit AI Service lulus, live `/v1/forecast` & `/classify` lulus (`401`, `422`, `200` eksplisit & bawaan besok WIB) | **PASS** |
| Dasbor Streamlit & tab Saran persiapan porsi (`#40`) | 6 uji unit & `AppTest` UI (`test_dashboard.py`), paritas artefak `.joblib` vs fallback latih cepat, mode `1 hari`/`7 hari`, bebas jargon teknis | 6/6 uji lulus; tampilan ramah pemilik warung aktif di `:8501` tanpa error | **PASS** |
| Kontrak dasbor & API lokal | 106 rentang periode, 3.030 baris transaksi, 6 skenario kalender WIB, 3 uji tanggal tidak valid | 106/106 periode dan 3.030/3.030 baris cocok 100% antara CSV, DB, API, dan fungsi frontend | **PASS** |
| Uji rekap dua bulan (API & Dasbor) | Nov 2026 (pemasukan Rp20.000, pengeluaran Rp10.000) + pembanding Jul 2026 (Rp14.000 / Rp5.000) | Manual, `/api/catatan`, `/api/dashboard`, dan fungsi dasbor menampilkan sisa pemasukan **Rp10.000** (Nov) & **Rp9.000** (Jul) tanpa bocor lintas bulan | **PASS** |
| Uji rekap dua bulan (Chat — `POST /api/chat`) | Pertanyaan rekap November 2026 dan pembanding Juli 2026 langsung lewat `POST /api/chat` (setelah PR #94) | Chat membalas tepat **Rp20.000 / Rp10.000 / sisa Rp10.000** (Nov) dan **Rp14.000 / Rp5.000 / sisa Rp9.000** (Jul) tanpa bocor antarbulan | **PASS** |
| Catat transaksi via Chat + konfirmasi | Kirim pengeluaran Rp5.000 (`2026-11-20`), setujui draf, cek rekap ulang | Draf `ACT-HQ7L3BH5` terbentuk, tersimpan (`201`, `PG-V99RTEL9`), rekap Nov naik ke pengeluaran Rp15.000 & sisa Rp5.000 | **PASS** |
| Uji 10 pesan batas konteks & regresi backend | 10 ID uji (`SYN-LK-175`..`179`, `SYN-LK-186`..`190`) lewat `POST /api/chat` + suite uji unit backend (`npm test`) | 10/10 pesan batas konteks ditolak sopan tanpa draf/simpan/rekap + 31/31 uji unit backend lulus | **PASS** |

Seluruh **10 dari 10 area pengujian lulus** (`0` gagal, `0` belum tersedia). Seluruh data transaksi uji sementara di bulan November dan Juli 2026 dihapus otomatis setelah pengujian selesai dan diverifikasi kembali kosong (`0` transaksi tersisa).

---

## 2. Validasi Seluruh Dataset dan Model Lokal

### 2.1 Referensi Menu (`datasets/reference/referensi_menu.csv`)

Pemeriksaan otomatis lewat [validate_all_data.py](../data-science/tests/validate_all_data.py) lulus **18 dari 18 pemeriksaan** (16 pemeriksaan data dan 2 evaluasi model klasifikasi lokal).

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
| Kelulusan `validation_report.csv` | 28 dari 28 aturan validasi bernilai `True` (sudah sinkron dengan README utama & README DS setelah PR #101) | **PASS** |
| Kecocokan total bulanan & keseluruhan | Total 3 bulan cocok dengan acuan DS dan kontrak dasbor | **PASS** |

Ringkasan angka referensi data simulasi (hasil hitung ulang independen):

| Periode | Pemasukan | Pengeluaran | Sisa Pemasukan | Jumlah Nota |
| :--- | ---: | ---: | ---: | ---: |
| Agustus 2026 | Rp9.193.000 | Rp3.879.000 | Rp5.314.000 | 396 |
| September 2026 | Rp8.795.500 | Rp3.051.500 | Rp5.744.000 | 367 |
| Oktober 2026 | Rp8.501.500 | Rp3.691.500 | Rp4.810.000 | 385 |
| **Total Agustus-Oktober 2026** | **Rp26.490.000** | **Rp10.622.000** | **Rp15.868.000** | **1.148** |

Hari dengan nota terbanyak adalah 7, 10, 11, dan 16 Oktober 2026 (masing-masing 20 nota). Lima menu terlaris keseluruhan adalah Teh es (350 unit, Rp1.050.000), Soto ayam (327 unit, Rp3.270.000), Jeruk es (258 unit, Rp774.000), Soto sapi (200 unit, Rp2.800.000), dan Pecel lele (162 unit, Rp2.106.000). Khusus Oktober 2026, Soto ayam berada di urutan pertama dengan 115 unit.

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

### 2.6 Validasi Model Forecast Penjualan per Menu (`#36`), Endpoint `/v1/forecast` (`#37`), & Dasbor Streamlit

Model forecast harian per menu diuji secara otomatis lewat [test_forecast.py](../data-science/tests/test_forecast.py) (**6/6 PASS**), distribusi checksum SHA-256 lewat [download_models.py](../apps/ai-service/scripts/download_models.py) (**3/3 artefak terverifikasi**), pengujian unit autentikasi AI Service (`apps/ai-service/tests`, **3/3 PASS**), pengujian live endpoint `GET /v1/forecast`, dan suite uji UI Streamlit [test_dashboard.py](../data-science/dashboard/test_dashboard.py) (**6/6 PASS**).

**Hasil validasi model & pembandingan pada holdout 28 hari (`2026-10-04` s.d. `2026-10-31`, `max(train_date) = 2026-10-03 < min(test_date)`):**

| Model | CV MAE (5-fold) | Test MAE (porsi bulat) | Test MAE (mentah) | RMSE | WAPE | Akurasi ±1 porsi | Akurasi ±2 porsi |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline Moving Average 7 Hari (MA-7) | 0,9459 | 0,9876 | 0,9894 | 1,3357 | 78,9% | 77,8% | 94,1% |
| Baseline Moving Average 14 Hari (MA-14) | 0,9700 | 0,9457 | 0,9650 | 1,2897 | 75,6% | 80,4% | 94,3% |
| Baseline Moving Average 28 Hari (MA-28) | 0,9449 | 0,9519 | 0,9628 | 1,2948 | 76,0% | 81,2% | 94,3% |
| Baseline Expanding Mean | 0,9449 | 0,9534 | 0,9516 | 1,2717 | 76,2% | 82,9% | 95,3% |
| Ridge Regression (`alpha=10`) | 0,9700 | 0,9457 | 0,9592 | 1,2880 | 75,6% | 82,0% | 94,9% |
| Poisson Regressor (`alpha=0.1`) | 0,9913 | 0,9891 | 0,9659 | 1,2915 | 79,0% | 83,2% | 94,9% |
| HistGradientBoosting (MAE) | 0,9478 | 0,8991 | 0,9245 | 1,3255 | 71,8% | 82,9% | 93,8% |
| **Random Forest Regressor (MAE)** | **0,9420** | **0,8758** | **0,9143** | **1,2846** | **70,0%** | **83,4%** | **94,1%** |

**Hasil uji ablasi fitur (`Random Forest Regressor (MAE)`):**

| Tahap Fitur | Jumlah Fitur | CV MAE | Test MAE (porsi) | RMSE | Akurasi ±2 porsi |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 1. Menu & harga saja (tanpa fitur waktu) | 3 | 0,9507 | 0,8727 | 1,3224 | 93,2% |
| 2. + Kalender & akhir pekan | 10 | 0,9807 | 0,8665 | 1,3141 | 93,3% |
| 3. + Flag libur nasional & libur kampus | 12 | 0,9778 | 0,8649 | 1,3132 | 93,3% |
| 4. + Lag 1 & 7 hari | 14 | 0,9778 | 0,8727 | 1,3169 | 93,2% |
| 5. + Rolling & expanding (fitur lengkap) | 23 | **0,9420** | 0,8758 | **1,2846** | **94,1%** |

**Pemeriksaan live endpoint `GET /v1/forecast`, autentikasi `X-API-Key`, dan integrasi Streamlit:**

| Pemeriksaan | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Validasi split waktu, rekalkulasi manual MA-7, dan kewajaran `predict()` (`test_forecast.py`) | 6/6 uji lulus; hitungan manual MA-7 cocok 4 desimal (`0,9876` bulat / `0,9894` mentah), tidak ada prediksi negatif, unggul pada 18/23 menu | **PASS** |
| Verifikasi integritas 3 artefak model (`download_models.py`) | `intent_model.joblib`, `sentiment_model.joblib`, dan `forecast_model.joblib` (`sha256: 82f7da8a...`) terverifikasi dari GitHub Release `ai-models-v1` | **PASS** |
| Keamanan `X-API-Key` pada `GET /v1/forecast` dan `POST /classify` | Tanpa/salah `X-API-Key` ditolak `401 UNAUTHORIZED`; `GET /health` tetap `200 OK` publik; `3/3` uji unit `apps/ai-service/tests` lulus | **PASS** |
| Validasi input tanggal `GET /v1/forecast?tanggal=2026-02-30` | Ditolak `422 VALIDATION_ERROR` sesuai skema `ErrorResponse` | **PASS** |
| Respons valid `GET /v1/forecast?tanggal=2026-11-01` & bawaan besok WIB | `2026-11-01` (`Minggu`): `200 OK`, 23 menu, `total_porsi = 22` (cocok 100% dengan `predict()`); tanpa parameter `tanggal`: `200 OK`, otomatis besok WIB `2026-12-19` (`Sabtu`), 23 menu, `total_porsi = 21` | **PASS** |
| Pengujian Dashboard Streamlit (`test_dashboard.py`) | 6/6 uji lulus: KPI penjualan, upload CSV/XLSX, validasi error, paritas `.joblib` vs fallback latih cepat, tab **Saran persiapan porsi** (`1 hari`/`7 hari`), bebas jargon teknis evaluasi | **PASS** |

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

Pengujian dijalankan ulang menggunakan skrip [rekap_integration_test.mjs](../data-science/tests/rekap_integration_test.mjs) ditambah pemeriksaan langsung isolasi rekap chat bulan pembanding dan header `X-API-Key` pada `POST /classify`. Dua bulan yang kosong pada database demo dipilih agar terisolasi dari simulasi Agustus-Oktober 2026:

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
| **AI Service `POST /classify`** (dengan `X-API-Key`, `"Berapa rekap pemasukan dan pengeluaran warung bulan November 2026?"`) | Intent: `rekap` | Confidence: `0,9980` | `perlu_konfirmasi: false` | - | **PASS** |
| **Chat Aplikasi `POST /api/chat`** (pesan rekap November 2026) | Rp20.000 | Rp10.000 | **Rp10.000** | 1 | **PASS** |

Balasan aktual `POST /api/chat` untuk November 2026 (setelah PR #94 aktif di `main`):
> *"Berikut rekap keuangan warung periode 1 November 2026 sampai 30 November 2026: Pemasukan: Rp20.000, Pengeluaran: Rp10.000, Sisa pemasukan: Rp10.000. Total nota penjualan: 1, Rata-rata nilai nota: Rp20.000, Hari penjualan teramai: 15 November 2026."*

Pemeriksaan isolasi periode pada bulan pembanding **Juli 2026** (`2026-07-01` s.d. `2026-07-31`) melalui `GET /api/dashboard` **dan** `POST /api/chat` (`"Berapa rekap pemasukan dan pengeluaran warung bulan Juli 2026?"`) sama-sama menghasilkan Pemasukan **Rp14.000**, Pengeluaran **Rp5.000**, Sisa Pemasukan **Rp9.000**, dan 1 nota (`15 Juli 2026`) (**PASS**). Transaksi bulan Juli tidak masuk ke rekap bulan November maupun sebaliknya.

### 4.2 Alur Pencatatan Transaksi via Chat dan Perubahan Rekap

Untuk memastikan jalur pencatatan melalui chat terhubung sampai ke database dan rekap dasbor, skrip mengirim pesan `"Tanggal 2026-11-20 beli es batu untuk warung 5000"` ke `POST /api/chat` lalu menyetujui drafnya lewat `POST /api/chat/confirm`:

| Tahap Uji | Hasil Aktual | Status |
| :--- | :--- | :---: |
| Pembentukan draf AI (`POST /api/chat`) | `actionId = ACT-HQ7L3BH5`, tool `create_pengeluaran`, nominal Rp5.000, tanggal `2026-11-20` | **PASS** |
| Konfirmasi & penyimpanan (`POST /api/chat/confirm`) | HTTP `201`, tersimpan di PostgreSQL (`PG-V99RTEL9`) | **PASS** |
| Pengecekan ulang rekap November (`GET /api/dashboard`) | Pemasukan tetap Rp20.000, pengeluaran naik menjadi **Rp15.000**, sisa pemasukan menjadi **Rp5.000** | **PASS** |
| Pembersihan transaksi uji (blok `finally`) | Seluruh data uji November & Juli dihapus; tersisa `0` baris di kedua bulan | **PASS** |

### 4.3 Uji 10 Pesan Batas Konteks Lewat `POST /api/chat` dan Regresi Backend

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

Hasil: **10 dari 10 pesan lulus**, tanpa memicu draf, penyimpanan database, atau eksekusi rekap. Pengujian unit backend (`apps/server` `npm test`) juga lulus **31 dari 31 pengujian** (termasuk verifikasi pengiriman `X-API-Key` dari backend ke AI Service).

---

## 5. Cara Mengulang Seluruh Pengujian

Jalankan perintah berikut dari folder akar repositori (`agentris/`). Pastikan PostgreSQL lokal, Express Backend (`:3000`), dan FastAPI AI Service (`:8000`) sudah aktif untuk pengujian integrasi API.

```powershell
# 1. Validasi seluruh dataset CSV dan evaluasi model klasifikasi lokal (18/18)
.\apps\ai-service\.venv\Scripts\python.exe data-science\tests\validate_all_data.py

# 2. Validasi model forecast penjualan per menu (6/6) dan dasbor Streamlit (6/6)
.\apps\ai-service\.venv\Scripts\python.exe -m unittest data-science\tests\test_forecast.py -v
python -m unittest discover -s data-science\dashboard -v

# 3. Verifikasi checksum model & uji unit autentikasi AI Service (3/3) dan backend (31/31)
.\apps\ai-service\.venv\Scripts\python.exe apps\ai-service\scripts\download_models.py
.\apps\ai-service\.venv\Scripts\python.exe -m unittest discover -s apps\ai-service\tests -v
npm --prefix apps\server test

# 4. Uji kontrak dasbor (106 periode dan 3.030 baris transaksi)
$env:DASHBOARD_EMAIL = "demo@agentris.com"
$env:DASHBOARD_PASSWORD = "<password_akun_demo>"
node data-science\tests\dashboard_contract.mjs --api

# 5. Uji skenario rekap dua bulan (Rp20.000/Rp10.000), rekap & catat via chat, dan 10 batas konteks
node data-science\tests\rekap_integration_test.mjs
```

---

## 6. Status Temuan Sebelumnya dan Catatan Tindak Lanjut

1. **Fitur rekap lewat chatbot (Issue `#50`) — SUDAH SELESAI (PASS):** Sebelumnya berstatus `BELUM TERSEDIA`, kini sudah aktif di `main` melalui PR #94 dan lulus uji rekap dua bulan (November Rp20.000/Rp10.000 → sisa Rp10.000; Juli Rp14.000/Rp5.000 → sisa Rp9.000).
2. **Sinkronisasi angka 28 pemeriksaan di README — SUDAH SELESAI:** Kedua dokumen ([README utama](../README.md) dan [README Data Science](../data-science/README.md)) sudah diperbarui ke 28 pemeriksaan melalui PR #101.
3. **Catatan skrip lama `rekap_integration_test.mjs` pasca PR #100:** Setelah PR #100 mewajibkan header `X-API-Key` pada seluruh endpoint AI Service selain `/health`, pemanggilan langsung ke `${AI_BASE}/classify` di dalam skrip lama tanpa header mengembalikan `401 UNAUTHORIZED` (membuktikan proteksi kunci aktif). Jalur aplikasi melalui Backend (`POST /api/chat`) maupun pemanggilan `/classify` dengan `X-API-Key` keduanya lulus `200 OK`.
4. **Satu kasus lolos ambang konfirmasi pada model intent:** Pesan `SYN-LK-399` (*kas posyandu*) masih diprediksi `rekap` dengan confidence `0,7105` (di atas ambang `0,66`). Tim AE dapat menambahkan istilah organisasi masyarakat seperti `posyandu` jika melakukan pelatihan ulang.
5. **Integrasi & deploy akhir yang tersisa:** Kartu tampilan forecast di aplikasi web utama (`#42`, tim FS) dan deploy publik dasbor Streamlit Community Cloud (`#41`) masih menunggu langkah integrasi/deploy akhir.
6. **Pengujian & latih ulang pada data asli UMKM:** Seluruh hasil pengujian rekap bulanan dan pelatihan model forecast masih berbasis data simulasi 92 hari dan transaksi uji lokal. Pengujian ulang rekap dan pelatihan ulang model forecast tetap diperlukan setelah transaksi nyata Pak Tommy tercatat rutin minimal 4–8 minggu penuh.
