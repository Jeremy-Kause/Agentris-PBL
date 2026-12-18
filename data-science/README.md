# Agentris · Data Science (A26-CS193)

Analisis pencatatan transaksi Soto Batok & Penyetan Pak Tris.

[Dashboard Analisis Penjualan (Streamlit)](dashboard/README.md) berjalan secara terpisah sebagai aplikasi analitik tim Data Science untuk mengeksplorasi data simulasi maupun berkas unggahan CSV/Excel.

[Kesepakatan angka dasbor dan hasil pengujian](../docs/DASHBOARD_CONTRACT.md) membahas rumus, filter periode, grafik, dan cara mencocokkan angka dengan API lokal.

## Rumusan masalah dan pertanyaan bisnis

Catatan uang masuk dan belanja Pak Tommy tersebar di beberapa catatan sehingga rekap periode tertentu perlu dihitung kembali. Tim menyusun lima pertanyaan untuk membantu Pak Tommy melihat kondisi pencatatan warung. [Agentris - Rumusan Masalah dan Pertanyaan Bisnis](https://docs.google.com/spreadsheets/d/1r84YzGIF4A3hbOdy_7r8MqazMyDEKU-fbrjmSFbH-Ps/edit#gid=970777601).

| ID | Pertanyaan | Cara menghitung |
| :--- | :--- | :--- |
| PB-01 | Berapa pemasukan yang tercatat setiap bulan? | Jumlahkan subtotal tiap baris penjualan dalam bulan tersebut. |
| PB-02 | Berapa pengeluaran yang tercatat setiap bulan? | Jumlahkan nominal catatan pengeluaran pada bulan yang sama. |
| PB-03 | Berapa sisa pemasukan setiap bulan? | Kurangi pengeluaran dari pemasukan dalam periode yang sama. |
| PB-04 | Kapan jumlah transaksi penjualan tertinggi? | Hitung ID nota unik per tanggal dan tampilkan semua tanggal yang berbagi nilai tertinggi. |
| PB-05 | Menu apa yang paling banyak terjual pada periode pilihan? | Jumlahkan unit terjual per menu pada bulan yang dipilih. |

## Sumber dan hasil pembersihan data

Data raw dan daftar referensi 23 menu berasal dari `Dataset_Agentris_RAW_Lengkap.zip`. Mufid membersihkan data simulasi penjualan dan pengeluaran untuk Agustus–Oktober 2026. Satu nota penjualan bisa berisi beberapa menu, sehingga jumlah baris penjualan berbeda dari jumlah nota.

| Dataset sintetis | Baris awal | Duplikat dihapus | Baris dikarantina | Baris bersih |
| :--- | ---: | ---: | ---: | ---: |
| Penjualan | 2.694 | 43 | 78 | 2.573 |
| Pengeluaran | 471 | 7 | 7 | 457 |

Data bersih mencakup 1.148 nota penjualan dan 457 catatan pengeluaran. Laporan mencatat 28 pemeriksaan yang lulus, termasuk format tanggal, ID unik, kecocokan harga menu, dan kesesuaian subtotal dengan total nota. [Ringkasan cleaning](reports/cleaning_summary.csv) · [Laporan validasi](reports/validation_report.csv).

Sumber primer terdiri dari 11 entri pemasukan dan 13 entri pengeluaran dari catatan WhatsApp, dengan total acuan masing-masing Rp285.000 dan Rp269.000. Tanggal lengkap dan rincian menu per penjualan belum cukup untuk rekap aktual pada periode yang sama. Data primer disimpan terpisah dari CSV simulasi.

## Exploratory Data Analysis

Notebook 04 memeriksa struktur data, cakupan tanggal, distribusi, dan hubungan antarvariabel. Aturan IQR menandai 55 nota penjualan dan 11 pengeluaran simulasi. Nilai tersebut ditinjau berdasarkan jumlah unit dan jenis belanja, lalu tetap dipakai dalam rekap. [Notebook EDA](notebooks/04_exploratory_data_analysis.ipynb).

## Analisis dan rekomendasi untuk warung

[Ringkasan satu halaman untuk Pak Tommy](reports/temuan.md) berisi saran pencatatan dan persiapan bahan berdasarkan data simulasi.

Tabel berikut merangkum hasil simulasi. Sisa Pemasukan dihitung dari total pemasukan dikurangi total pengeluaran yang tercatat.

| Bulan | Pemasukan | Pengeluaran | Sisa Pemasukan |
| :--- | ---: | ---: | ---: |
| Agustus 2026 | Rp9.193.000 | Rp3.879.000 | Rp5.314.000 |
| September 2026 | Rp8.795.500 | Rp3.051.500 | Rp5.744.000 |
| Oktober 2026 | Rp8.501.500 | Rp3.691.500 | Rp4.810.000 |

Pada data uji, jumlah tertinggi adalah 20 nota sehari pada 7, 10, 11, dan 16 Oktober 2026. Pada bulan yang sama, soto ayam menempati posisi pertama dengan 115 unit terjual. Angka ini menjelaskan cara membaca rekap. Hasil penjualan warung perlu dihitung dari transaksi nyata yang lengkap.

Saran untuk Pak Tommy adalah mencatat tanggal dan nominal pemasukan serta belanja secara rutin, menyimpan nama menu dan jumlahnya pada setiap nota, dan mencatat hari tutup. Setelah catatan nyata cukup lengkap, rekap menu dapat membantu menyiapkan stok bahan, sedangkan jumlah nota per hari bisa membantu menyusun jadwal persiapan. [Notebook analisis dan rekomendasi](notebooks/05_analisis_dan_rekomendasi.ipynb).

## Model forecast penjualan harian per menu (#36)

Untuk membantu Pak Tommy memperkirakan porsi yang perlu disiapkan besok, tim menyusun model prediksi jumlah porsi harian untuk seluruh 23 menu warung berdasarkan data bersih Agustus–Oktober 2026 (`2.116` baris panel tanggal × menu). Seluruh prediksi dibulatkan ke bilangan bulat minimal `0`.

### Pembagian data dan pencegahan kebocoran waktu

Data tidak pernah dibagi secara acak. Setelah 7 hari pemanasan untuk fitur lag (`1–7 Agustus 2026`), data dibagi secara kronologis ketat (`max(train_date) < min(test_date)`):

- **Data latih:** `2026-08-08` sampai `2026-10-03` (`57` hari / `1.311` baris menu-hari). Pemilihan kandidat ML dilakukan memakai **5-fold expanding-window `TimeSeriesSplit`** berdasarkan tanggal unik di dalam periode latih saja.
- **Data uji holdout:** `2026-10-04` sampai `2026-10-31` (`28` hari / 4 minggu penuh terakhir / `644` baris menu-hari), dikunci selama pelatihan.
- Seluruh fitur lag (`lag_1`, `lag_7`) dan statistik berjalan (`rolling_mean_7/14/28`, `rolling_median_14/28`, `rolling_std_14`, `expanding_mean`, `expanding_median`, `dow_exp_mean`) dihitung dengan `.shift(1)` agar penjualan hari target tidak bocor ke fitur.

### Perbandingan model (Baseline MA-7 vs Model ML)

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

**Alasan pemilihan model:** `Random Forest Regressor (MAE)` (`n_estimators=120`, `max_depth=4`, `min_samples_leaf=15`, `criterion="absolute_error"`) meraih CV MAE terendah di antara seluruh kandidat (`0,9420` porsi) sekaligus mengalahkan Baseline MA-7 pada uji holdout 28 hari (`0,8758` vs `0,9876`, turun **11,3%**; RMSE turun dari `1,3357` ke `1,2846`; WAPE turun dari `78,9%` ke `70,0%`). Pada evaluasi per menu, model ini menurunkan MAE di **18 dari 23 menu** dibanding Baseline MA-7.

> **Catatan metrik:** MAPE penuh tidak dipakai sebagai metrik utama karena banyak menu volume rendah (seperti varian donat) memiliki hari dengan `0` terjual sehingga pembagi menjadi nol. Evaluasi memakai **MAE** (satuan porsi, makin kecil makin baik), **RMSE**, **WAPE**, serta proporsi prediksi yang berada dalam selisih `±1` dan `±2` porsi (`94,1%` prediksi berada dalam rentang `±2` porsi dari aktual).

### Pengaruh feature engineering (uji ablasi)

Uji ablasi pada arsitektur `Random Forest Regressor (MAE)` mengukur dampak penambahan kelompok fitur secara bertahap:

| Tahap fitur | Jumlah fitur | CV MAE | Test MAE (porsi) | RMSE | Akurasi ±2 porsi |
| :--- | ---: | ---: | ---: | ---: | ---: |
| 1. Menu & harga saja (tanpa fitur waktu) | 3 | 0,9507 | 0,8727 | 1,3224 | 93,2% |
| 2. + Kalender & akhir pekan (`dow`, sin/cos, akhir pekan, Jumat, awal bulan) | 10 | 0,9807 | 0,8665 | 1,3141 | 93,3% |
| 3. + Flag libur nasional & libur kampus | 12 | 0,9778 | 0,8649 | 1,3132 | 93,3% |
| 4. + Lag 1 & 7 hari | 14 | 0,9778 | 0,8727 | 1,3169 | 93,2% |
| 5. + Rolling & expanding (fitur lengkap) | 23 | **0,9420** | 0,8758 | **1,2846** | **94,1%** |

Temuan ablasi: fitur kalender dan penanda libur kampus menurunkan Test MAE dan RMSE dibanding fitur menu saja. Sebaliknya, penambahan lag harian mentah (`lag_1`, `lag_7`) sedikit menaikkan noise karena fluktuasi acak harian pada menu bervolume kecil (rata-rata < 1 porsi/hari). Penambahan fitur rolling dan expanding meredam noise tersebut sehingga menghasilkan **CV MAE terbaik (`0,9420`)**, **RMSE terbaik (`1,2846`)**, dan **akurasi `±2` porsi tertinggi (`94,1%`)**.

### Keterbatasan dan jadwal latih ulang

- **Berbasis data simulasi:** Skor evaluasi mencerminkan pola data penjualan sintetis Agustus–Oktober 2026 (`92` hari), bukan penjualan aktual warung, karena catatan primer UMKM dengan rincian menu belum mencakup rentang harian penuh.
- **Riwayat pendek:** Data `92` hari belum mencakup musiman tahunan penuh seperti bulan Ramadan, libur Lebaran, atau transisi semester panjang.
- **Kejadian khusus di luar data:** Model belum menangkap faktor eksternal mendadak seperti hujan deras, pesanan katering rombongan, atau hari tutup mendadak.
- **Kapan model perlu dilatih ulang:** Latih ulang model ketika catatan transaksi nyata di database Agentris sudah terkumpul rutin minimal **4–8 minggu penuh**, ketika ada penambahan atau perubahan harga menu baru, atau ketika pemantauan MAE aktual mingguan naik melewati `1,5` porsi.

### Menjalankan pelatihan dan pengujian forecast

```powershell
# Latih ulang model, ekspor apps/ai-service/models/forecast_model.joblib dan laporan JSON
apps\ai-service\.venv\Scripts\python.exe apps\ai-service\training\train_forecast.py --verbose

# Uji validasi split waktu, hitungan manual MA-7, dan kewajaran prediksi
apps\ai-service\.venv\Scripts\python.exe -m unittest data-science/tests/test_forecast.py -v
```

Artefak laporan evaluasi tersimpan di [reports/forecast_evaluation.json](reports/forecast_evaluation.json) dan antarmuka untuk pemilik warung tersedia di tab **Saran persiapan porsi** pada [Dashboard Streamlit](dashboard/README.md), sedangkan penyajian API untuk integrasi Full-Stack tersedia di `GET /v1/forecast` pada [Agentris AI Service](../apps/ai-service/README.md#get-v1forecast).

## Cara menjalankan

Dari folder akar repo, aktifkan lingkungan Python dan pasang dependensi.

```bash
python -m pip install -r data-science/requirements.txt
```

Buka folder `data-science/notebooks` di VS Code atau Jupyter. Pakai kernel dari lingkungan Python yang sama, lalu pilih Run All pada notebook 04 atau 05. Keduanya membaca langsung CSV bersih di `datasets/processed`. Di notebook 05, `BULAN` menentukan bulan untuk peringkat menu.

| Notebook | Isi |
| :--- | :--- |
| [01 · Pengumpulan dan pemeriksaan awal](notebooks/01_data_collection_assessment.ipynb) | Sumber, struktur, dan keterbatasan data. |
| [02 · Pembersihan dan transformasi](notebooks/02_data_cleaning_transformation.ipynb) | Normalisasi, penanganan duplikasi, dan ekspor kandidat. |
| [03 · Validasi data](notebooks/03_data_validation.ipynb) | Pemeriksaan kandidat dan ekspor CSV yang lulus setelah verifikasi log perubahan dan karantina. |
| [04 · Exploratory Data Analysis](notebooks/04_exploratory_data_analysis.ipynb) | Profil data, distribusi, IQR, dan pola penjualan harian. |
| [05 · Analisis dan rekomendasi](notebooks/05_analisis_dan_rekomendasi.ipynb) | Lima pertanyaan bisnis, tiga grafik Seaborn, uji rekap, dan saran untuk warung. |

Jalankan 01–03 berurutan jika ingin mengulang proses pengolahan data. Setelah mengubah data atau aturan pembersihan, periksa ulang laporan validasi sebelum memakai CSV hasilnya di notebook 04 dan 05.

## Direktori dan acuan

- `datasets/raw` menyimpan catatan yang diterima dan data simulasi sebelum dibersihkan.
- `datasets/reference` menyimpan daftar menu warung.
- `datasets/interim` menyimpan kandidat, karantina, dan log perubahan.
- `datasets/processed` menyimpan dua CSV simulasi yang telah lulus validasi.
- `reports` menyimpan ringkasan pemeriksaan awal, pembersihan, dan validasi.

## Memuat data dengan pandas

[Kamus data](../docs/DATA_DICTIONARY.md) memuat tautan setiap berkas, jumlah baris, asal data, batas penggunaan, dan aturan per kolom. Jalankan contoh ini dari akar repositori atau folder `data-science` dengan dependensi di [requirements.txt](requirements.txt).

```python
from pathlib import Path

import pandas as pd

root = Path("data-science") if Path("data-science").is_dir() else Path(".")
data = root / "datasets"
# Pertahankan ejaan nominal dan tanggal asli saat memeriksa data mentah.
tabel = {
    path.relative_to(root).as_posix(): pd.read_csv(
        path, dtype="string", keep_default_na=False
    )
    for folder in (data, root / "reports")
    for path in sorted(folder.rglob("*.csv"))
}
audit_sentimen = pd.read_json(
    data / "sentiment/validation_report.json", typ="series", convert_dates=False
)

penjualan = tabel["datasets/processed/penjualan_sintetis_clean.csv"].copy()
belanja = tabel["datasets/processed/pengeluaran_sintetis_clean.csv"].copy()
for df in (penjualan, belanja):
    df["tanggal"] = pd.to_datetime(df["tanggal"], format="%Y-%m-%d")

angka = ["jumlah", "harga_satuan", "subtotal", "total_transaksi"]
penjualan[angka] = penjualan[angka].astype("int64")
belanja["total"] = belanja["total"].astype("int64")
intent_latih = tabel["datasets/intent/intent_train.csv"]
sentimen_uji = tabel["datasets/sentiment/sentiment_test.csv"]
print(penjualan["subtotal"].sum(), belanja["total"].sum())
print(*tabel, sep="\n")
```

Gunakan kunci yang dicetak untuk mengambil CSV lain dari `tabel`. Contoh ini membaca semua kolom CSV sebagai teks sebelum mengubah tanggal dan nominal pada salinan data bersih. Untuk simulasi Agustus sampai Oktober 2026, hasilnya Rp26.490.000 dan Rp10.622.000. Hindari menjumlahkan `total_transaksi` per baris karena nilainya berulang pada nota dengan beberapa menu.

[Project Plan](https://docs.google.com/document/d/1UcQiyXj9haOqE3SA-vJlvonQcbb9T-EVeyxwEkJByoE/edit?tab=t.dt3ov0qga5qj) · [Wawancara dan Use Case](https://docs.google.com/document/d/1GBdc-kcfjPI32mygfm4fEtqxjs0U5G0uu0xoefymtIU/edit?tab=t.zd0fojid3xfk) · [Asah Capstone Playbook](https://docs.google.com/document/d/1JeUlc-66WRNdwm8gQ1PQF1VZ8AArca48sI982I1Z00A/edit?tab=t.0)
