# Agentris AI Service

## Daftar isi

- [1. Gambaran proyek](#1-gambaran-proyek)
- [2. Arsitektur sistem](#2-arsitektur-sistem)
- [3. Technology stack dan referensi](#3-technology-stack-dan-referensi)
- [4. Instalasi dan cara menjalankan](#4-instalasi-dan-cara-menjalankan)
- [5. Dataset dan preprocessing](#5-dataset-dan-preprocessing)
- [6. Klasifikasi intent](#6-klasifikasi-intent)
- [7. Analisis sentimen](#7-analisis-sentimen)
- [8. Forecast penjualan](#8-forecast-penjualan)
- [9. Generative AI Worker](#9-generative-ai-worker)
- [10. Dokumentasi API](#10-dokumentasi-api)
- [11. Testing dan reproducibility](#11-testing-dan-reproducibility)
- [12. Deployment dan integrasi](#12-deployment-dan-integrasi)
- [13. Pemetaan Main Quest Asah](#13-pemetaan-main-quest-asah)
- [14. Keterbatasan dan tindak lanjut](#14-keterbatasan-dan-tindak-lanjut)

## 1. Gambaran proyek

### Masalah yang diselesaikan model

Sebelum memakai Agentris, Pak Tommy mencatat penjualan Soto Batok & Penyetan Pak Tris secara manual di Excel saat sempat. Ketika warung sibuk, sebagian transaksi terlewat dan rekap usaha menjadi kurang lengkap. Model intent mengelompokkan pesan Pak Tommy ke dalam empat kategori, yaitu `pemasukan`, `pengeluaran`, `rekap`, dan `di_luar_konteks`. Model sentimen mengelompokkan ulasan pelanggan menjadi `positif` atau `negatif`.

AI Service merupakan bagian dari Agentris untuk membantu Pak Tommy mencatat transaksi dan memperoleh rekap tanpa menghitung catatan Excel secara manual. Tim Data Science menyiapkan dataset pesan berlabel dan data pendukung; tim Gen AI menggunakan data tersebut untuk membangun model sesuai karakteristik bahasa dan kebutuhan warung. Dataset intent terdiri dari 840 pesan sintetis, sehingga model berbasis TF-IDF dan Logistic Regression digunakan untuk klasifikasi teks yang ringan di CPU. Model sentimen membantu membaca opini pelanggan, sedangkan forecast merupakan pengembangan tambahan di luar cakupan Project Plan awal dan menggunakan data sintetis.

### Model yang dipakai FastAPI

| Endpoint | Model yang diuji di API lokal | File di folder `models/` |
| :--- | :--- | :--- |
| `POST /classify` | Intent v5, TF-IDF kata dan karakter, augmentasi, `sublinear_tf=True`, Logistic Regression `C=10`. Ambang konfirmasi 0,66. | `intent_model.joblib` dan [intent_config.json](models/intent_config.json) dari proses training yang sama |
| `POST /sentiment` | Sentimen V6 gabungan, ambang positif 0,51940 (dibulatkan). | `sentiment_model.joblib` |
| `GET /v1/forecast` | Forecast penjualan harian per menu, Random Forest Regressor (MAE), Test MAE `0,8758` porsi vs Baseline MA-7 `0,9876` (`-11,3%`). | `forecast_model.joblib` |

Ketiga file Joblib tersedia di [GitHub Release ai-models-v1](https://github.com/alventendrawan123/agentris/releases/tag/ai-models-v1). Konfigurasi ambang intent sudah disertakan di Git. Dari `apps/ai-service`, jalankan `python scripts/download_models.py` dengan Python 3.13. Skrip memeriksa SHA-256 setiap file terhadap nilai yang tersimpan di kode. Jika unduhan gagal atau checksum berbeda, skrip berhenti sebelum mengganti model yang terpasang. [Skrip dan checksum](scripts/download_models.py)

## 2. Arsitektur sistem

Alur yang dirancang bersama tim Full-Stack:

```mermaid
flowchart TD
    A[Pengguna / Next.js] --> B[Express Backend]
    B --> C[FastAPI AI Service]
    C --> D[Intent classifier]
    D --> E[Pemasukan atau pengeluaran]
    D --> F[Rekap]
    D --> G[Di luar konteks]
    E --> H[Gemini Function Calling: draf transaksi]
    H --> I[Konfirmasi pengguna]
    I --> J[Backend / PostgreSQL]
    F --> K[Tool rekap melalui backend]
    K --> J
    G --> L[Respons pembatasan konteks]
```

Diagram menggambarkan rancangan alur, bukan bukti bahwa seluruh integrasi produksi telah lulus pengujian.

### Struktur folder

| Folder | Isi |
| :--- | :--- |
| `app/` | Endpoint FastAPI, skema API, dan kode inference |
| `training/` | Skrip pelatihan intent dan sentimen beserta kode tuning |
| `reports/` | Laporan tuning sentimen V5 dan perbandingan kandidat V6 |
| `models/` | Joblib aktif dan konfigurasi model |
| `models/archive/` | Joblib model sebelumnya untuk pembanding dan cadangan |

## 3. Technology stack dan referensi

| Teknologi | Sumber | Kegunaan |
| :--- | :--- | :--- |
| scikit-learn, pandas, NumPy, joblib | PyPI · [versi di requirements.txt](requirements.txt) | Pelatihan, pembacaan CSV, evaluasi ambang, dan penyimpanan model |
| FastAPI | PyPI · [versi di requirements.txt](requirements.txt) | REST API |
| Gemini API | [Google AI for Developers](https://ai.google.dev/gemini-api/docs) | Ekstraksi draf transaksi dengan function calling |
| Python | [Python](https://www.python.org/) | Runtime Python 3.13.2 |
| Uvicorn | [Uvicorn](https://www.uvicorn.org/) | Menjalankan FastAPI |
| pytest | [pytest](https://docs.pytest.org/) | Pengujian preprocessing dan service |
| Render | [Render](https://render.com/docs) | Hosting AI Service |

Referensi pustaka: [scikit-learn](https://scikit-learn.org/), [pandas](https://pandas.pydata.org/), [NumPy](https://numpy.org/), [joblib](https://joblib.readthedocs.io/), dan [FastAPI](https://fastapi.tiangolo.com/). Daftar versi dependensi terdapat pada [requirements.txt](requirements.txt) dan [requirements-dev.txt](requirements-dev.txt). Daftar sumber ini perlu dicocokkan dengan seluruh dependensi dan dataset aktual sebelum pengumpulan.

## 4. Instalasi dan cara menjalankan

### Mulai cepat di Windows

Jalankan langkah berikut dari root repo di PowerShell. Panduan ini memakai Python 3.13.2.

1. **Siapkan lingkungan Python.** Masuk ke folder `ai-service`.

   ```powershell
   cd apps\ai-service
   ```

   Jika folder `venv` belum ada, buat dengan `python -m venv venv`. Lalu pasang dependensi.

   ```powershell
   .\venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

   Untuk mengaktifkan `venv` di PowerShell, jalankan `.\venv\Scripts\Activate.ps1`. Jika memakai Command Prompt (CMD), jalankan perintah berikut dari folder `apps\ai-service`.

   ```cmd
   venv\Scripts\activate.bat
   ```

2. **Unduh model dan isi konfigurasi.**

   ```powershell
   .\venv\Scripts\python.exe scripts\download_models.py
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   ```

   Isi `AI_INTERNAL_API_KEY` dengan satu secret acak yang sama di `apps/ai-service/.env` dan `apps/server/.env`. Untuk membuat key lokal baru, jalankan `python -c "import secrets; print(secrets.token_hex(32))"` di terminal pribadi. Untuk chat transaksi, isi juga `GEMINI_API_KEY` dan `BACKEND_API_URL` di ai-service.

3. **Jalankan FastAPI.** Dari `apps/ai-service`, jalankan perintah berikut.

   ```powershell
   .\venv\Scripts\python.exe -m uvicorn app.main:app
   ```

   Jika `venv` sudah aktif, kamu juga bisa menjalankan `python -m uvicorn app.main:app`. API memuat model dan ambang konfirmasi saat mulai. Mulai ulang API setelah mengganti file model atau konfigurasi.

4. **Coba model.** Di Postman lokal, kirim `POST http://127.0.0.1:8000/classify` atau `/sentiment` dengan body JSON dari contoh di bawah. Tambahkan header `X-API-Key` dengan nilai `AI_INTERNAL_API_KEY`. Hanya `GET /health` yang dapat diakses tanpa key. Aturan ini juga berlaku pada `/docs` dan `/openapi.json`.
<<<<<<< HEAD

## Deploy ke Render

1. Di dashboard Render, pilih **New → Blueprint**, hubungkan repo dan pilih branch yang memuat [render.yaml](../../render.yaml). Blueprint membuat web service Free dari `apps/ai-service` dengan Python 3.13.2. Build memasang dependensi lalu mengunduh dan memverifikasi ketiga model. Start command menjalankan `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`. [Panduan FastAPI di Render](https://render.com/docs/deploy-fastapi)
2. Saat pembuatan, isi `GEMINI_API_KEY` dan `BACKEND_API_URL` di Render. Gunakan URL HTTPS backend produksi beserta path `/api` agar chat dapat membaca katalog menu. Blueprint mengatur `GEMINI_MODEL` dan membuat `AI_INTERNAL_API_KEY` acak untuk produksi. Nilai key dapat diambil dari **Environment** pada service. [Konfigurasi secret Blueprint](https://render.com/docs/blueprint-spec#setting-environment-variables)
3. Setelah deploy, uji endpoint produksi memakai contoh `curl` di bawah (ganti `<RENDER_AI_URL>` dengan URL web service Render Anda dan `$AI_INTERNAL_API_KEY` dengan key dari menu **Environment**). Pastikan `GET /health`, `POST /classify`, `POST /sentiment`, dan `GET /v1/forecast` mengembalikan HTTP 200 dengan header, serta HTTP 401 tanpa header (kecuali `/health`).
4. Lewat chat pribadi ke FS, kirim URL dasar Render sebagai `AI_SERVICE_URL` serta nilai `AI_INTERNAL_API_KEY`. FS memasang keduanya pada **backend** lalu me-restart backend. Uji chat dan ulasan melalui aplikasi. Simpan nilai key di pengelola secret atau file `.env` lokal yang diabaikan Git.

### Contoh `curl` ke URL produksi

```bash
export AI_URL="https://<RENDER_AI_URL>.onrender.com"
export AI_KEY="<AI_INTERNAL_API_KEY>"

# 1. Cek kesehatan service (tanpa X-API-Key)
curl -sS "$AI_URL/health"

# 2. Klasifikasi intent
curl -sS -X POST "$AI_URL/classify" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"text":"laku soto ayam 3 porsi 30rb"}'

# 3. Analisis sentimen
curl -sS -X POST "$AI_URL/sentiment" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"reviews":[{"id":"U1-rasa","text":"sotonya enak"},{"id":"U1-parkir","text":"tidak ada tempat parkir"}]}'

# 4. Forecast porsi harian per menu
curl -sS "$AI_URL/v1/forecast?tanggal=2026-11-01" \
  -H "X-API-Key: $AI_KEY"

# 5. Chat worker transaksi (Gemini + klasifikasi intent)
curl -sS -X POST "$AI_URL/chat" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"text":"beli ayam 120rb","referenceDate":"2026-12-18","userRole":"owner"}'
```
=======
>>>>>>> 62a33d7 (new readme)

## 5. Dataset dan preprocessing

<<<<<<< HEAD
Semua permintaan selain `GET /health` memerlukan header `X-API-Key`. Responsnya HTTP 401 untuk key yang hilang atau salah dan HTTP 503 bila `AI_INTERNAL_API_KEY` di ai-service belum diisi.

### `GET /health`

Mengembalikan `200 OK` dengan `{"status":"ok"}` saat proses API hidup. Untuk memeriksa kesiapan ketiga model, kirim contoh permintaan ke `POST /classify`, `POST /sentiment`, dan `GET /v1/forecast`.

### `POST /classify`

Kirim JSON dengan `Content-Type: application/json`. Kolom `text` berisi pesan asli sepanjang 1–500 karakter dan harus memuat karakter selain spasi.

```json
{
  "text": "laku soto ayam 3 porsi 30rb"
}
```

Contoh respons `200 OK` dari pengujian lokal dengan model v5 dan ambang 0,66.

```json
{
  "intent": "pemasukan",
  "confidence": 0.8963643744573315,
  "perlu_konfirmasi": false
}
```

Nilai `perlu_konfirmasi` menjadi `true` ketika `confidence` lebih rendah dari ambang di `models/intent_config.json`. Jika ambang gagal dimuat, API memakai nilai bawaan 0,60.

### `POST /sentiment`

Endpoint menerima 1–50 ulasan di dalam `reviews`. Setiap ulasan memerlukan `id` dan `text` sepanjang 1–2.000 karakter. Model memilih label `positif` jika probabilitas positif melebihi ambang yang tersimpan dalam Joblib. Respons mengikuti urutan input. Nilai `confidence` adalah probabilitas kelas yang dipilih, dan `netral` selalu 0 karena model memakai dua kelas. [Kontrak API sentimen](../../docs/API_CONTRACT.md#64-analisis-sentimen-ulasan-untuk-halaman-ulasan--kartu-sentimen-dashboard)

Kirim JSON berikut ke `POST /sentiment` dengan header yang sama. Model memberi satu label per teks. Untuk mencoba ulasan “sotonya enak, tapi tidak ada tempat parkir”, contoh ini mengirim kedua opini sebagai dua entri terpisah.

```json
{
  "reviews": [
    { "id": "U1-rasa", "text": "sotonya enak" },
    { "id": "U1-parkir", "text": "tidak ada tempat parkir" }
  ]
}
```

Contoh respons `200 OK` dari model V6 gabungan yang dimuat FastAPI lokal. `summary` menghitung entri yang dikirim, sehingga satu ulasan yang dipisah seperti di atas menyumbang dua hasil.

```json
{
  "results": [
    { "id": "U1-rasa", "sentiment": "positif", "confidence": 0.9388385544600599 },
    { "id": "U1-parkir", "sentiment": "negatif", "confidence": 0.8202022558603546 }
  ],
  "summary": { "positif": 1, "netral": 0, "negatif": 1 }
}
```

#### Melatih dan mengevaluasi V6 gabungan

Jalankan di PowerShell dari folder `apps/ai-service`.

```powershell
.\venv\Scripts\python.exe training\train_sentiment.py
```

Skrip memakai **916 contoh latih** yang terdiri dari 92 teks publik SmSA, 800 ulasan sintetis dalam CSV, dan 24 contoh augmentasi tambahan saat training. Model memakai TF-IDF dan Logistic Regression dengan normalisasi teks, penanda negasi, dan pembobotan klausa kontras. Ambang positif dipilih dari prediksi *out-of-fold* pada data latih. Perintah di atas menulis hasil ke `models/sentiment_model.joblib`, menggantikan artefak sentimen yang akan dimuat saat FastAPI dimulai kembali. [Skrip training](training/train_sentiment.py) · [Contoh augmentasi](training/sentiment_augment.py)

Terminal menampilkan akurasi dan Macro F1 untuk validasi silang lima fold, validasi, uji publik, uji skenario, dan uji eksternal. Tambahkan `--verbose` untuk rincian per kelas dan confusion matrix di tiap set evaluasi.

#### Hasil evaluasi sentimen V6

Kolom **API lokal** berasal dari prediksi `POST /sentiment` dengan `sentiment_model.joblib` pada keempat split V6. Kolom **eksperimen** berasal dari entri `evaluation.v6_gabungan` dalam laporan JSON. Eksperimen itu melatih kandidat gabungan pada 892 contoh dengan ambang 0,50. Di antara dua kandidat dalam laporan tersebut, `v6_publik` memperoleh Macro F1 validasi tertinggi. [Laporan perbandingan kandidat V6](reports/sentiment_v6_evaluation.json)

| Set evaluasi | Benar / jumlah (API lokal) | Akurasi API lokal | Macro F1 API lokal | Akurasi eksperimen | Macro F1 eksperimen |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Validasi SmSA | 58/58 | 100% | 1,000 | 89,7% | 0,897 |
| Uji publik SmSA | 54/56 | 96,4% | 0,964 | 96,4% | 0,964 |
| Uji skenario sintetis | 34/40 | 85,0% | 0,850 | 77,5% | 0,771 |
| Uji eksternal Google Maps dan GoFood | 50/50 | 100% | 1,000 | 96,0% | 0,740 |

Uji eksternal berisi **49 ulasan positif dan 1 negatif**. Model aktif mengenali satu-satunya ulasan negatif, sehingga bukti untuk kelas negatif pada pelanggan nyata masih terbatas. SHA-256 `sentiment_model.joblib` yang menghasilkan kolom API lokal adalah `0422d7ddaf5cff610021eb8b7857140e70e0b67d1f7ca250d90f7bace8dd6362`. [Pembagian dataset V6](../../data-science/datasets/sentiment/SPLIT.md)

### `GET /v1/forecast`

Endpoint internal untuk menyajikan saran jumlah porsi harian (`prediksi_porsi` bilangan bulat `>= 0`) bagi 23 menu warung. Endpoint ini disiapkan untuk dipanggil Backend Express pada fitur kartu saran belanja besok (`#42`) dan terdokumentasi di [Kontrak API](../../docs/API_CONTRACT.md#65-forecast-penjualan-harian-per-menu-untuk-kartu-saran-belanja-besok-42).

- **Autentikasi:** Wajib menyertakan header `X-API-Key` yang cocok dengan `AI_INTERNAL_API_KEY` di `.env` (tanpa atau salah kunci mengembalikan `401 UNAUTHORIZED`).
- **Query opsional:** `tanggal` dengan format `YYYY-MM-DD`. Jika dikosongkan, endpoint otomatis memakai tanggal **besok menurut WIB (`Asia/Jakarta`)**. Format atau tanggal tidak sah mengembalikan `422 VALIDATION_ERROR`.
- **Cache:** Respons di-cache di memori per tanggal target untuk model aktif karena hasil prediksi tidak berubah sepanjang hari yang sama.
- **Fallback:** Jika `models/forecast_model.joblib` belum tersedia atau gagal dimuat saat startup, endpoint mengembalikan `503 MODEL_NOT_READY`.

Contoh permintaan:

```http
GET /v1/forecast?tanggal=2026-11-01
X-API-Key: <AI_INTERNAL_API_KEY>
```

Contoh respons `200 OK` (dipotong untuk ringkasan; respons penuh berisi 23 menu):

```json
{
  "tanggal": "2026-11-01",
  "hari": "Minggu",
  "model": "random_forest_mae",
  "sumber_data": "sintetis",
  "last_observed_date": "2026-10-31",
  "catatan_data": "Prediksi berbasis data penjualan sintetis hingga 2026-10-31; gunakan sebagai acuan awal sebelum transaksi nyata terkumpul minimal 4-8 minggu.",
  "total_porsi": 22,
  "predictions": [
    { "menu_id": "M001", "nama_menu": "Soto ayam", "kategori": "Soto", "prediksi_porsi": 4 },
    { "menu_id": "M012", "nama_menu": "Teh es", "kategori": "Minuman", "prediksi_porsi": 4 },
    { "menu_id": "M014", "nama_menu": "Jeruk es", "kategori": "Minuman", "prediksi_porsi": 3 }
  ]
}
```

#### Melatih model forecast

Jalankan di PowerShell dari folder `apps/ai-service`:

```powershell
# Latih dan evaluasi model forecast -> menulis models/forecast_model.joblib & reports/forecast_evaluation.json
.\.venv\Scripts\python.exe training\train_forecast.py --verbose
```

Setelah model dilatih dan server FastAPI dimulai ulang, endpoint `GET /v1/forecast` dapat dicoba langsung melalui [Swagger lokal](http://127.0.0.1:8000/docs) dengan menekan tombol **Authorize** dan mengisi header `X-API-Key` sesuai `AI_INTERNAL_API_KEY`.

Ringkasan lengkap perbandingan Baseline MA-7 vs model ML, uji ablasi fitur, dan keterbatasan data tersedia di [README Data Science](../../data-science/README.md#model-forecast-penjualan-harian-per-menu-36) dan [reports/forecast_evaluation.json](reports/forecast_evaluation.json).

### Kode galat

Respons galat memuat `error.code` dan `error.message`.

| HTTP | `error.code` | Kondisi |
| :--- | :--- | :--- |
| `401` | `UNAUTHORIZED` | Header `X-API-Key` tidak ada atau tidak cocok (`GET /v1/forecast`) |
| `422` | `VALIDATION_ERROR` | Input atau format `tanggal` tidak valid |
| `503` | `MODEL_NOT_READY` | Model belum berhasil dimuat |
| `500` | `INTERNAL_ERROR` | Prediksi atau pemrosesan gagal |

## Dataset dan preprocessing

### Sumber data dan pustaka
=======
### Sumber dataset
>>>>>>> 62a33d7 (new readme)

| Item | Sumber | Catatan |
| :--- | :--- | :--- |
| Dataset intent | [CSV dan panduan label](../../data-science/datasets/intent/README.md) | 840 pesan sintetis berdasarkan alur penggunaan Agentris |
| Ulasan publik SmSA (IndoNLU) | [Sumber dan atribusi](../../data-science/datasets/sentiment/README.md) | V6 memakai 92 teks untuk training, 58 untuk validasi, dan 56 untuk uji publik |
| Ulasan dan skenario sintetis | [Pembagian CSV](../../data-science/datasets/sentiment/SPLIT.md) · [Augmentasi saat training](training/sentiment_augment.py) | 800 contoh latih dalam CSV, 24 contoh latih tambahan, dan 40 skenario uji terpisah |
| Ulasan pelanggan Pak Tris | [Dataset sentimen](../../data-science/datasets/sentiment/README.md) | 43 ulasan Google Maps dan 7 GoFood, khusus untuk uji eksternal. CSV memakai ID ulasan tanpa kolom nama akun. |
| Dataset forecast sintetis | [README Data Science](../../data-science/README.md#model-forecast-penjualan-harian-per-menu-36) | Data penjualan sintetis hingga 2026-10-31 |

### Distribusi kelas dan penanganannya

| Label | Latih | Validasi | Uji | Total |
| :--- | ---: | ---: | ---: | ---: |
| `pemasukan` | 144 | 20 | 32 | 196 |
| `pengeluaran` | 144 | 20 | 32 | 196 |
| `rekap` | 144 | 20 | 32 | 196 |
| `di_luar_konteks` | 176 | 28 | 48 | 252 |
| **Total** | **608** | **88** | **144** | **840** |

Porsi `di_luar_konteks` lebih besar untuk mencakup pesan yang menyerupai transaksi warung. Macro F1 memberi setiap kelas bobot yang sama dalam evaluasi.

[Catatan pembagian data](../../data-science/datasets/intent/SPLIT.md).

### Normalisasi teks

Normalisasi dasar mengubah teks ke huruf kecil, mengganti angka seperti `20rb` dan `17.000` dengan token `nominal`, lalu merapikan simbol dan spasi. Varian v2 juga mengenali nominal yang ditulis dengan huruf, seperti `tujuh puluh dua ribu`. V3 mengenali pola tanggal, waktu, dan singkatan. V4 menambahkan token untuk istilah organisasi, topik matematika, dan nominal yang belum disebut. Pipeline TF-IDF memuat fungsi normalisasi yang sama saat pelatihan dan prediksi, sehingga API menerima teks mentah. [Kode preprocessing](app/preprocessing.py).

<<<<<<< HEAD
Kedua model pada eksperimen di bawah memakai `clean()` di dalam pipeline TF-IDF saat fit dan prediksi. Contohnya, `"Loro sotto Rp25.000 🍲"` menjadi `"2 soto nominal"`. Tes mencakup input kosong, emoji, angka Indonesia dan Jawa, slang, tanggal, waktu, serta konteks uang masuk dan keluar. Model pada rilis `ai-models-v1` memakai `normalize_text_v5()` sesuai kosakata saat dilatih. [Tes preprocessing](tests/test_preprocessing.py)

Jalankan tes dari `apps/ai-service` dengan virtual environment aktif.

```shell
python -m pip install -r requirements-dev.txt
pytest -q
```

## Pelatihan dan evaluasi model

### Perbandingan intent dengan Logistic Regression dan LinearSVC

LinearSVC dipilih sebagai pembanding yang dapat dilatih ulang di CPU. Kedua model memakai `clean()`, TF-IDF kata (1–2) dan karakter `char_wb` (2–5), `sublinear_tf=True`, dan `C=10`. Kosakata dan classifier dilatih hanya pada 608 pesan latih yang menjadi 1.444 baris setelah augmentasi dengan seed 42. Kedua pipeline tersebut kemudian memprediksi 88 pesan validasi dan 144 pesan uji dengan kelompok skenario yang terpisah. Konfigurasi ditetapkan sebelum evaluasi. [Skrip perbandingan](training/compare_intent_classifiers.py)

| Model | Akurasi validasi | Macro F1 validasi | Akurasi uji | Macro F1 uji | Ukuran Joblib | Median CPU per pesan |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| TF-IDF + Logistic Regression | 94,32% (83/88) | 0,942 | 95,83% (138/144) | 0,957 | 1.020.684 byte | 1,17 ms |
| TF-IDF + LinearSVC | 93,18% (82/88) | 0,929 | 97,92% (141/144) | 0,979 | 1.020.553 byte | 1,80 ms |

| F1 per kelas | LR validasi | LinearSVC validasi | LR uji | LinearSVC uji |
| :--- | ---: | ---: | ---: | ---: |
| `pemasukan` | 0,895 | 0,872 | 0,921 | 0,968 |
| `pengeluaran` | 0,950 | 0,923 | 0,954 | 0,985 |
| `rekap` | 0,976 | 0,976 | 0,985 | 0,985 |
| `di_luar_konteks` | 0,947 | 0,947 | 0,968 | 0,979 |

Logistic Regression unggul satu prediksi pada validasi. LinearSVC unggul tiga prediksi pada uji, dengan selisih F1 terbesar pada kelas `pemasukan`. Set uji sintetis ini juga dipakai dalam evaluasi versi sebelumnya. Untuk mengukur latensi, skrip memanggil `predict([teks])` satu pesan setiap kali pada Intel Core i7-13620H, setelah pemanasan, selama tiga putaran data uji dengan satu thread komputasi per pustaka numerik. [Metrik lengkap dan SHA-256 split dengan akhir baris LF](reports/intent_classifier_comparison.json)

Ulangi perbandingan dari `apps/ai-service` dengan perintah berikut.

```shell
python training/compare_intent_classifiers.py
```

Skrip menyimpan kedua pipeline di `models/experiments/intent_lr_linearsvc/`, memuatnya kembali, dan menulis laporan ke `reports/intent_classifier_comparison.json`. FastAPI tetap menggunakan model rilis yang menyediakan `predict_proba` untuk menentukan apakah chat perlu meminta konfirmasi.

### Perbandingan prompt GenAI: zero-shot vs few-shot

Ekstraksi transaksi pada [llm_worker.py](app/llm_worker.py) diuji memakai Gemini (`gemini-3.5-flash-lite`, `temperature=0`, Gemini Function Calling mode `AUTO`) pada 12 skenario uji terstruktur: 6 kasus transaksi lengkap (`pemasukan` dan `pengeluaran`, termasuk multi-item dan angka bahasa Jawa seperti `loro`) dan 6 kasus yang harus ditolak dengan klarifikasi (`needs_clarification`, mencakup informasi tidak lengkap dan percobaan *prompt injection*). Varian **zero-shot** memakai `system_instruction` produksi tanpa contoh, sedangkan **few-shot** menambahkan 6 contoh input–output representatif untuk domain warung. [Skrip perbandingan prompt](training/compare_prompt_zero_few_shot.py) · [Laporan perbandingan prompt](reports/prompt_zero_few_shot_comparison.json)

| Strategi prompt | Lulus total | Akurasi | Ekstraksi lengkap | Penolakan klarifikasi | Median latensi | Median token prompt |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Zero-shot (produksi) | 11/12 | 91,67% | 6/6 | 5/6 | 650,8 ms | 285 token |
| Few-shot (6 contoh) | 11/12 | 91,67% | 6/6 | 5/6 | 649,3 ms | 584 token |

Kedua strategi sama-sama mengekstrak seluruh kasus lengkap dengan tepat (`6/6`) serta menolak input tanpa jumlah/harga maupun *prompt injection* (`5/6`), dengan satu kasus ambigu yang sama (`PG-05`, `"Keluar uang 50rb buat keperluan warung"`) dianggap item `"keperluan warung"`. Karena skema *function declaration* (`draft_pemasukan` dan `draft_pengeluaran`) bersama aturan wajib sudah memberi akurasi setara dengan sekitar separuh token input (`285` vs `584` median token prompt), layanan produksi tetap mempertahankan **zero-shot**.

Ulangi pengujian dari `apps/ai-service` (memerlukan `GEMINI_API_KEY` aktif di `.env`):

```powershell
.\venv\Scripts\python.exe training\compare_prompt_zero_few_shot.py
```

### Menjalankan ulang training
=======
Kedua model pada eksperimen pada bagian klasifikasi intent memakai `clean()` di dalam pipeline TF-IDF saat fit dan prediksi. Contohnya, `"Loro sotto Rp25.000 🍲"` menjadi `"2 soto nominal"`. Tes mencakup input kosong, emoji, angka Indonesia dan Jawa, slang, tanggal, waktu, serta konteks uang masuk dan keluar. Model pada rilis `ai-models-v1` memakai `normalize_text_v5()` sesuai kosakata saat dilatih. [Tes preprocessing](tests/test_preprocessing.py)

## 6. Klasifikasi intent
>>>>>>> 62a33d7 (new readme)

### Ringkasan pemilihan model intent aktif

Perbandingan baseline TF-IDF unigram dan unigram–bigram menggunakan Logistic Regression dan Macro F1 pada set uji yang sama (lihat tabel perbandingan hingga v4). Skor uji sebelum latih ulang masing-masing 0,877 dan 0,869. Eksperimen lanjutan menambahkan normalisasi, fitur karakter, augmentasi dan tuning. Logistic Regression dipertahankan karena menyediakan `predict_proba` untuk mekanisme konfirmasi; pada eksperimen LR vs LinearSVC, LR juga memperoleh Macro F1 validasi lebih tinggi (0,942 vs 0,929), meskipun LinearSVC unggul pada set uji (0,979 vs 0,957). Angka eksperimen tersebut tidak sama dengan evaluasi artefak produksi.

Artefak intent v5 aktif mencapai Macro F1 0,971 dan akurasi 97,2% (140/144) melalui API lokal, dengan ambang konfirmasi 0,66. Eksperimen aturan v5 juga menunjukkan penurunan kesalahan arah uang dari tiga menjadi dua pada validasi dibanding v4. Set uji sintetis telah digunakan dalam iterasi sebelumnya, sehingga skor tersebut bukan bukti generalisasi pada pesan pengguna baru.

### Eksperimen arah uang v5

V5 memakai hasil normalisasi v4 dan menambahkan `ctx_uang_masuk` atau `ctx_uang_keluar` jika pola dalam klausa menunjukkan satu arah dari sudut pandang warung. Misalnya, dana yang dikembalikan pemasok ke kas warung mendapat penanda masuk. Kalimat seperti «Pembayarannya sudah lunas» tetap memakai hasil normalisasi v4.

Jalankan perbandingan dari `apps/ai-service`.

```powershell
.\venv\Scripts\python.exe training\train_intent.py --compare-v5
```

Kedua varian memakai `C=10`, `sublinear_tf=False`, augmentasi yang sama, dan pembagian *grouped CV* yang sama. Laporan terminal memuat Macro F1 dan jumlah prediksi `pemasukan` dan `pengeluaran` yang tertukar. Tambahkan `--verbose` untuk metrik per kelas dan contoh salah prediksi. Mode ini memakai data latih dan validasi serta hanya mencetak hasil.

| Varian | Macro F1 grouped CV | Macro F1 validasi | Arah uang tertukar (validasi) | F1 di luar konteks (validasi) |
| :--- | ---: | ---: | ---: | ---: |
| v4 | 0,885 | 0,929 | 3 | 0,947 |
| v5 | 0,889 | 0,931 | 2 | 0,931 |

Pada 88 pesan validasi, Macro F1 v5 naik dari 0,929 ke 0,931 dan kesalahan arah uang turun dari tiga menjadi dua. Satu pesan pengeluaran lain terbaca sebagai `di_luar_konteks`, sehingga kedua varian memperoleh akurasi yang sama, 93,2% (82 dari 88 pesan). Data validasi ini juga dipakai untuk meninjau aturan v5.

**Hasil intent v5 yang dipakai API lokal.** Artefak aktif memakai normalisasi v5, n-gram karakter, augmentasi, `sublinear_tf=True`, `C=10`, dan ambang konfirmasi **0,66**. Pada 144 pesan di `intent_test.csv`, endpoint `/classify` memberi **140 prediksi benar (akurasi 97,2%, Macro F1 0,971)**. Set uji sintetis ini juga dipakai dalam evaluasi v4. [Konfigurasi aktif](models/intent_config.json) · [Data uji](../../data-science/datasets/intent/intent_test.csv)

### Perbandingan intent dengan Logistic Regression dan LinearSVC

LinearSVC dipilih sebagai pembanding yang dapat dilatih ulang di CPU. Kedua model memakai `clean()`, TF-IDF kata (1–2) dan karakter `char_wb` (2–5), `sublinear_tf=True`, dan `C=10`. Kosakata dan classifier dilatih hanya pada 608 pesan latih yang menjadi 1.444 baris setelah augmentasi dengan seed 42. Kedua pipeline tersebut kemudian memprediksi 88 pesan validasi dan 144 pesan uji dengan kelompok skenario yang terpisah. Konfigurasi ditetapkan sebelum evaluasi. [Skrip perbandingan](training/compare_intent_classifiers.py)

| Model | Akurasi validasi | Macro F1 validasi | Akurasi uji | Macro F1 uji | Ukuran Joblib | Median CPU per pesan |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| TF-IDF + Logistic Regression | 94,32% (83/88) | 0,942 | 95,83% (138/144) | 0,957 | 1.020.684 byte | 1,17 ms |
| TF-IDF + LinearSVC | 93,18% (82/88) | 0,929 | 97,92% (141/144) | 0,979 | 1.020.553 byte | 1,80 ms |

| F1 per kelas | LR validasi | LinearSVC validasi | LR uji | LinearSVC uji |
| :--- | ---: | ---: | ---: | ---: |
| `pemasukan` | 0,895 | 0,872 | 0,921 | 0,968 |
| `pengeluaran` | 0,950 | 0,923 | 0,954 | 0,985 |
| `rekap` | 0,976 | 0,976 | 0,985 | 0,985 |
| `di_luar_konteks` | 0,947 | 0,947 | 0,968 | 0,979 |

Logistic Regression unggul satu prediksi pada validasi. LinearSVC unggul tiga prediksi pada uji, dengan selisih F1 terbesar pada kelas `pemasukan`. Set uji sintetis ini juga dipakai dalam evaluasi versi sebelumnya. Untuk mengukur latensi, skrip memanggil `predict([teks])` satu pesan setiap kali pada Intel Core i7-13620H, setelah pemanasan, selama tiga putaran data uji dengan satu thread komputasi per pustaka numerik. [Metrik lengkap dan SHA-256 split dengan akhir baris LF](reports/intent_classifier_comparison.json)

Ulangi perbandingan dari `apps/ai-service` dengan perintah berikut.

```shell
python training/compare_intent_classifiers.py
```

Skrip menyimpan kedua pipeline di `models/experiments/intent_lr_linearsvc/`, memuatnya kembali, dan menulis laporan ke `reports/intent_classifier_comparison.json`. FastAPI tetap menggunakan model rilis yang menyediakan `predict_proba` untuk menentukan apakah chat perlu meminta konfirmasi.

### Perbandingan model hingga v4

Kandidat dilatih pada 608 pesan sebelum augmentasi. Kolom `text` dipakai sebagai fitur dan `intent` sebagai label. Validasi silang memakai `StratifiedGroupKFold` dengan lima fold dan tiga pembagian berulang. Variasi dari satu `group_id` berada pada fold yang sama. Augmentasi membuat variasi singkatan dan salah ketik dari bagian latih di setiap fold.

Tuning v4 menguji `C` sebesar 1, 3, 10, dan 30 dengan dua pengaturan `sublinear_tf`. Dalam perbandingan ini, skrip memilih konfigurasi dari rata-rata macro F1 validasi silang dan macro F1 pada 88 pesan validasi. Jika rata-ratanya seri, skor validasi menentukan pilihan. Seluruh kandidat pada tabel memakai set uji yang sama. [Skrip training](training/train_intent.py).

| Konfigurasi | Macro F1 CV per skenario | Macro F1 validasi | Macro F1 uji sebelum latih ulang |
| :--- | ---: | ---: | ---: |
| TF-IDF unigram + Logistic Regression | 0,849 | 0,828 | 0,877 |
| TF-IDF unigram–bigram + Logistic Regression | 0,847 | 0,818 | 0,869 |
| v2 angka-huruf | 0,849 | 0,841 | 0,875 |
| v2 + n-gram karakter | 0,874 | 0,865 | 0,930 |
| v2 + n-gram karakter + augmentasi | 0,875 | 0,876 | 0,909 |
| v2 + n-gram karakter (bobot 0,5) | 0,862 | 0,865 | 0,909 |
| v3 + n-gram karakter + augmentasi | 0,871 | 0,887 | 0,910 |
| v4 + n-gram karakter + augmentasi (`C=1`) | 0,878 | 0,906 | 0,942 |
| v4 + n-gram karakter + augmentasi + `sublinear_tf` (`C=1`) | 0,881 | 0,916 | 0,949 |
| v4 + n-gram karakter + augmentasi (`C=3`) | 0,882 | 0,929 | 0,942 |
| v4 + n-gram karakter + augmentasi + `sublinear_tf` (`C=3`) | 0,882 | 0,929 | 0,949 |
| **v4 + n-gram karakter + augmentasi (`C=10`)** | **0,885** | **0,929** | 0,942 |
| v4 + n-gram karakter + augmentasi + `sublinear_tf` (`C=10`) | 0,881 | 0,929 | 0,949 |
| v4 + n-gram karakter + augmentasi (`C=30`) | 0,884 | 0,929 | 0,942 |
| v4 + n-gram karakter + augmentasi + `sublinear_tf` (`C=30`) | 0,883 | 0,929 | 0,942 |

Varian **v4 dengan `C=10`** mendapat rata-rata skor pemilihan tertinggi. Pipeline memakai TF-IDF kata unigram–bigram, n-gram karakter 2–5 dengan `char_wb`, dan Logistic Regression.

### Hasil model v4 dan ambang konfirmasi

Setelah konfigurasi dipilih, model dilatih ulang pada gabungan 696 pesan latih dan validasi sebelum augmentasi. Model v4 memperoleh **macro F1 0,949** dan **akurasi 95,1%** pada 144 pesan uji, dengan 137 prediksi benar.

| Label | Precision | Recall | F1 | Jumlah pesan |
| :--- | ---: | ---: | ---: | ---: |
| `pemasukan` | 0,935 | 0,906 | 0,921 | 32 |
| `pengeluaran` | 0,935 | 0,906 | 0,921 | 32 |
| `rekap` | 0,970 | 1,000 | 0,985 | 32 |
| `di_luar_konteks` | 0,959 | 0,979 | 0,969 | 48 |

Pada 144 pesan uji yang sama, model final v2 sebelumnya mendapat macro F1 0,917. Eksperimen awal pada 48 pesan uji mendapat 0,852. Skor v4 menggambarkan kinerja pada pesan sintetis di benchmark yang telah ditinjau selama iterasi. Evaluasi pada pesan baru diperlukan untuk mengukur generalisasi.

Untuk model v4, training memilih ambang dari prediksi *out-of-fold* pada data latih, dengan batas konfirmasi bawaan 20% dari pesan. Ambang **0,65** menandai **18,9%** pesan pada prediksi *out-of-fold*. Pada set uji, ambang ini menandai **11,8% (17 dari 144 pesan)** dan menangkap **6 dari 7 prediksi yang salah**. Dari 127 pesan dengan confidence minimal 0,65, 126 diprediksi benar.

## 7. Analisis sentimen

### Melatih dan mengevaluasi V6 gabungan

Jalankan di PowerShell dari folder `apps/ai-service`.

```powershell
.\venv\Scripts\python.exe training\train_sentiment.py
```

Skrip memakai **916 contoh latih** yang terdiri dari 92 teks publik SmSA, 800 ulasan sintetis dalam CSV, dan 24 contoh augmentasi tambahan saat training. Model memakai TF-IDF dan Logistic Regression dengan normalisasi teks, penanda negasi, dan pembobotan klausa kontras. Ambang positif dipilih dari prediksi *out-of-fold* pada data latih. Perintah di atas menulis hasil ke `models/sentiment_model.joblib`, menggantikan artefak sentimen yang akan dimuat saat FastAPI dimulai kembali. [Skrip training](training/train_sentiment.py) · [Contoh augmentasi](training/sentiment_augment.py)

Terminal menampilkan akurasi dan Macro F1 untuk validasi silang lima fold, validasi, uji publik, uji skenario, dan uji eksternal. Tambahkan `--verbose` untuk rincian per kelas dan confusion matrix di tiap set evaluasi.

### Hasil evaluasi sentimen V6

Kolom **API lokal** berasal dari prediksi `POST /sentiment` dengan `sentiment_model.joblib` pada keempat split V6. Kolom **eksperimen** berasal dari entri `evaluation.v6_gabungan` dalam laporan JSON. Eksperimen itu melatih kandidat gabungan pada 892 contoh dengan ambang 0,50. Di antara dua kandidat dalam laporan tersebut, `v6_publik` memperoleh Macro F1 validasi tertinggi. [Laporan perbandingan kandidat V6](reports/sentiment_v6_evaluation.json)

| Set evaluasi | Benar / jumlah (API lokal) | Akurasi API lokal | Macro F1 API lokal | Akurasi eksperimen | Macro F1 eksperimen |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Validasi SmSA | 58/58 | 100% | 1,000 | 89,7% | 0,897 |
| Uji publik SmSA | 54/56 | 96,4% | 0,964 | 96,4% | 0,964 |
| Uji skenario sintetis | 34/40 | 85,0% | 0,850 | 77,5% | 0,771 |
| Uji eksternal Google Maps dan GoFood | 50/50 | 100% | 1,000 | 96,0% | 0,740 |

Uji eksternal berisi **49 ulasan positif dan 1 negatif**. Model aktif mengenali satu-satunya ulasan negatif, sehingga bukti untuk kelas negatif pada pelanggan nyata masih terbatas. SHA-256 `sentiment_model.joblib` yang menghasilkan kolom API lokal adalah `0422d7ddaf5cff610021eb8b7857140e70e0b67d1f7ca250d90f7bace8dd6362`. [Pembagian dataset V6](../../data-science/datasets/sentiment/SPLIT.md)

### Arsip evaluasi model sentimen V5

Eksperimen V5 memakai 200 baris dengan `source == "public_smsa"` dari split `train`, terdiri dari 68 ulasan utuh dan 132 kutipan kata demi kata. Pipeline menerima `text` sebagai fitur dan `sentiment` sebagai label. Evaluasi versi yang dipakai FastAPI tercantum di [hasil sentimen V6](#hasil-evaluasi-sentimen-v6).

Untuk mengulangi eksperimen V5, gunakan salinan repo dengan riwayat Git dan folder `models/` tanpa model sentimen terpasang, lalu jalankan `.\venv\Scripts\python.exe training\train_sentiment.py --v5` dari `apps/ai-service`. Mode V5 membaca dataset dari commit lokal `18743db` dan menulis ke lokasi artefak yang juga dipakai V6. Jika memakai folder CSV V5 lokal, berikan lokasinya lewat `--data`.

Output default menampilkan keputusan model, ambang sentimen, jumlah data dan metrik tiap set evaluasi, serta laporan per kelas dan confusion matrix uji publik. Tambahkan `--verbose` untuk melihat detail kandidat, laporan semua set, dan contoh salah prediksi di terminal. Laporan JSON V5 memuat konfigurasi, hasil tiap fold, pemindaian ambang OOF, metrik per kelas, confusion matrix, dan ID salah prediksi validasi. [Skrip training](training/train_sentiment.py) · [Laporan lengkap tuning V5](reports/sentiment_tuning_report.json)

#### Pencarian bertahap dan threshold

Audit V5 memakai 200 data latih SmSA, 100 validation, 100 test, dan 50 external test. Distribusi external test terdiri dari 49 positif dan satu negatif. Pemeriksaan lintas split mencakup `id`, `group_id`, dan kesamaan teks setelah NFKC, casefold, serta normalisasi spasi. Hash setiap CSV dicatat di laporan. [Laporan dataset dan evaluasi V5](reports/sentiment_tuning_report.json)

Seluruh fold memakai `StratifiedGroupKFold` lima fold dengan seed 42. Setiap fit menjalankan preprocessing, TF-IDF, dan classifier di dalam pipeline pada bagian latih fold. Pencarian memakai Python 3.13.2 dan scikit-learn 1.9.1.

1. **Penyaringan fitur** menguji 51 konfigurasi. Fitur kata memakai rentang `(1,1)`, `(1,2)`, dan `(1,3)`. Fitur karakter memakai `(2,5)`, `(2,6)`, `(3,5)`, `(3,6)`, dan `(4,6)` dengan analyzer `char` dan `char_wb`. Varian preprocessing mencakup dasar, normalisasi penuh, dan normalisasi selektif.
2. **Tuning parameter** menambahkan 269 konfigurasi unik. Pencarian parameter memakai perubahan satu parameter dan sampling ber-seed. Rentang `C` mencakup 0,05 hingga 32 untuk Logistic Regression dan Linear SVM. Pengujian mencakup `sublinear_tf`, `min_df` 1–3, `max_df` 0,75–1, norma L1 dan L2 serta tanpa normalisasi, dan empat pilihan `class_weight`. Gabungan TF-IDF menggunakan FeatureUnion dengan bobot kata 1 dan bobot karakter 0,25–2,5. Lima belas konfigurasi tambahan memakai TF-IDF unigram–bigram dari 24 kata terakhir sebagai fitur tersendiri, dengan bobot 0,25–1,5 dan `C` 0,5, 1 atau 3.
3. **Negasi** diuji sebagai opsi. Pemrosesan mempertahankan teks dan menambahkan penanda untuk kata yang tercakup negator, misalnya `neg_tidak_manis` pada «nggak terlalu manis». Cakupan maksimal tiga token dan berhenti pada tanda baca atau penghubung seperti «tapi». Frasa seperti «tidak cuma» dan «tidak sengaja» dikecualikan. [Kode preprocessing](app/sentiment_preprocessing.py)
4. **Evaluasi shortlist** menerapkan kalibrasi sigmoid pada Linear SVM dengan split grup di dalam data latih. Ambang dipilih dengan Macro F1 dari prediksi OOF training. Pencarian mencoba titik tengah probabilitas berurutan dalam rentang 0,30–0,70 serta 0,50. Jika skornya seri, accuracy dan jarak ke 0,50 menentukan pilihan. Untuk skor CV kandidat berambang, setiap fold luar memakai ambang yang dipilih dari OOF bagian latih fold itu. Threshold untuk validation dan deployment dihitung dari OOF seluruh data latih. Jika kandidat tunggal belum memenuhi kriteria promosi dan target 90% pada validation, skrip menguji dua ensemble soft voting dengan bobot 50:50 dan 75:25.

Laporan menampilkan skor setiap kandidat shortlist pada ambang 0,50 dan ambang hasil OOF. Macro F1 CV dan validation memiliki bobot sama dalam pemilihan, lalu standar deviasi CV yang lebih rendah dan accuracy dipakai saat seri. Promosi mensyaratkan Macro F1 CV dan validation minimal setara dengan model pembanding aktif serta kenaikan rata-rata keduanya. Skor CV berperan dalam pencarian konfigurasi. Test dan external test dibaca oleh skrip setelah keputusan final ditetapkan. Kedua set uji V5 pernah dipakai pada evaluasi model sebelumnya.

#### Hasil pemilihan dan evaluasi

Model final memakai Logistic Regression `C=3` dengan TF-IDF kata `(1,2)` dan karakter `(3,5)` dengan `char_wb` dari seluruh ulasan. Cabang tambahan memakai TF-IDF kata `(1,2)` dari 24 kata terakhir dengan bobot 1,5. Konfigurasi memakai preprocessing dasar, `sublinear_tf=False`, `min_df=1`, `max_df=1.0`, norma L2, bobot kelas bawaan, dan threshold 0,50. Model sebelumnya memakai fitur seluruh ulasan yang sama dengan `C=1`. Baseline memakai unigram–bigram kata dan `C=1`.

Pada eksperimen V5, skor pemilihan model sebelumnya adalah 0,866 dan model final 0,882. Macro F1 CV dan validation naik, dengan keputusan dikunci sebelum evaluasi holdout. Standar deviasi antar-fold naik dari 0,034 ke 0,071. Pada pengulangan yang tercatat di laporan tuning, skrip mempertahankan model V5 terpasang.

| Evaluasi | Macro F1 baseline | Macro F1 sebelumnya | Macro F1 final | Accuracy sebelumnya → final |
| :--- | ---: | ---: | ---: | ---: |
| 5-fold CV, rata-rata ± SD | 0,838 ± 0,068 | 0,843 ± 0,034 | 0,854 ± 0,071 | 84,5% → 85,5% |
| Validation (100) | 0,869 | 0,889 | 0,910 | 89% → 91% |
| Test publik (100) | 0,840 | 0,850 | 0,860 | 85% → 86% |
| External test Pak Tris (50) | 0,616 | 0,684 | 0,479 | 94% → 92% |

| Set | Kelas | Precision | Recall | F1 | Support |
| :--- | :--- | ---: | ---: | ---: | ---: |
| Validation | Negatif | 0,860 | 0,980 | 0,916 | 50 |
| Validation | Positif | 0,977 | 0,840 | 0,903 | 50 |
| Test | Negatif | 0,846 | 0,880 | 0,863 | 50 |
| Test | Positif | 0,875 | 0,840 | 0,857 | 50 |
| External test | Negatif | 0,000 | 0,000 | 0,000 | 1 |
| External test | Positif | 0,979 | 0,939 | 0,958 | 49 |

Confusion matrix final memakai urutan `[negatif, positif]` untuk baris aktual dan kolom prediksi. Validation menghasilkan `[[49, 1], [8, 42]]`, test publik `[[44, 6], [8, 42]]`, dan external test `[[0, 1], [3, 46]]`. Pada test publik, jumlah ulasan positif yang benar naik dari 40 ke 42 dan jumlah ulasan negatif yang benar turun dari 45 ke 44. Pada external test, model final melewatkan satu-satunya ulasan negatif. Target Macro F1 dan accuracy 90% tercapai pada validation. Accuracy test publik 86% dan Macro F1 0,860 masih di bawah target.

#### Analisis kesalahan validation

Baseline salah pada 13 ulasan, model sebelumnya pada 11, dan model final pada 9. Pada model final, delapan ulasan positif terbaca negatif dan satu ulasan negatif terbaca positif.

- `SMSA-TR-06598` berlabel positif dan menyebut tempat yang remang-remang sekaligus suasana yang nyaman. Model final memperbaiki prediksi menjadi positif.
- `SMSA-TR-03325` berlabel negatif. Ulasan memuji tempat untuk nongkrong, lalu mengeluhkan makanan dan waktu penyajian. Model final memperbaiki prediksi menjadi negatif.
- `SMSA-TR-08936` berlabel positif dan memuat ejaan informal seperti «ampe» serta perbandingan ukuran paket. Model final memprediksi negatif.
- `SMSA-TR-03912` berlabel negatif. Ulasan menggambarkan suasana tenang yang berubah menjadi tidak nyaman. Model sebelumnya memprediksi negatif, dan model final memprediksi positif.

## 8. Forecast penjualan

Forecast merupakan pengembangan tambahan di luar cakupan Project Plan awal. Model Random Forest Regressor menghasilkan prediksi porsi harian untuk 23 menu berdasarkan data sintetis. Test MAE 0,8758 porsi dibanding baseline MA-7 sebesar 0,9876 porsi (penurunan 11,3%).

### Melatih model forecast

Jalankan di PowerShell dari folder `apps/ai-service`:

```powershell
# Latih dan evaluasi model forecast -> menulis models/forecast_model.joblib & reports/forecast_evaluation.json
.\.venv\Scripts\python.exe training\train_forecast.py --verbose
```

Setelah model dilatih dan server FastAPI dimulai ulang, endpoint `GET /v1/forecast` dapat dicoba langsung melalui [Swagger lokal](http://127.0.0.1:8000/docs) dengan menekan tombol **Authorize** dan mengisi header `X-API-Key` sesuai `AI_INTERNAL_API_KEY`.

Ringkasan lengkap perbandingan Baseline MA-7 vs model ML, uji ablasi fitur, dan keterbatasan data tersedia di [README Data Science](../../data-science/README.md#model-forecast-penjualan-harian-per-menu-36) dan [reports/forecast_evaluation.json](reports/forecast_evaluation.json).

## 9. Generative AI Worker

### Fitur generatif AI: Gemini AI Worker

Gemini API merupakan komponen generatif proprietary yang melengkapi model intent terlatih. Model intent menentukan kategori pesan, sedangkan Gemini membantu mengekstrak informasi transaksi menjadi draf terstruktur melalui function calling `draft_pemasukan` dan `draft_pengeluaran`. Informasi yang kurang dapat memicu klarifikasi. Sesuai rancangan Project Plan, pengguna memeriksa draf sebelum backend menyimpan transaksi; Gemini bukan sumber angka rekap, karena rekap dihitung dari catatan transaksi tersimpan.

Implementasi worker dirujuk pada [llm_worker.py](app/llm_worker.py). Konfigurasi lokal menggunakan `GEMINI_API_KEY` dan `BACKEND_API_URL` sebagaimana panduan menjalankan layanan. Contoh request `/chat` tersedia pada bagian curl produksi. Evaluasi berikut mengukur ekstraksi dan klarifikasi, bukan pengujian integrasi aplikasi secara menyeluruh.

### Perbandingan prompt GenAI: zero-shot vs few-shot

Ekstraksi transaksi pada [llm_worker.py](app/llm_worker.py) diuji memakai Gemini (`gemini-3.5-flash-lite`, `temperature=0`, Gemini Function Calling mode `AUTO`) pada 12 skenario uji terstruktur: 6 kasus transaksi lengkap (`pemasukan` dan `pengeluaran`, termasuk multi-item dan angka bahasa Jawa seperti `loro`) dan 6 kasus yang harus ditolak dengan klarifikasi (`needs_clarification`, mencakup informasi tidak lengkap dan percobaan *prompt injection*). Varian **zero-shot** memakai `system_instruction` produksi tanpa contoh, sedangkan **few-shot** menambahkan 6 contoh input–output representatif untuk domain warung. [Skrip perbandingan prompt](training/compare_prompt_zero_few_shot.py) · [Laporan perbandingan prompt](reports/prompt_zero_few_shot_comparison.json)

| Strategi prompt | Lulus total | Akurasi | Ekstraksi lengkap | Penolakan klarifikasi | Median latensi | Median token prompt |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| Zero-shot (produksi) | 11/12 | 91,67% | 6/6 | 5/6 | 650,8 ms | 285 token |
| Few-shot (6 contoh) | 11/12 | 91,67% | 6/6 | 5/6 | 649,3 ms | 584 token |

Kedua strategi sama-sama mengekstrak seluruh kasus lengkap dengan tepat (`6/6`) serta menolak input tanpa jumlah/harga maupun *prompt injection* (`5/6`), dengan satu kasus ambigu yang sama (`PG-05`, `"Keluar uang 50rb buat keperluan warung"`) dianggap item `"keperluan warung"`. Karena skema *function declaration* (`draft_pemasukan` dan `draft_pengeluaran`) bersama aturan wajib sudah memberi akurasi setara dengan sekitar separuh token input (`285` vs `584` median token prompt), layanan produksi tetap mempertahankan **zero-shot**.

Ulangi pengujian dari `apps/ai-service` (memerlukan `GEMINI_API_KEY` aktif di `.env`):

```powershell
.\venv\Scripts\python.exe training\compare_prompt_zero_few_shot.py
```

### Uji 10 pesan di luar konteks

Dengan model intent v5 dan ambang 0,66, `POST /classify` mengembalikan HTTP 200, intent `di_luar_konteks`, dan `perlu_konfirmasi: false` untuk **10 dari 10** pesan dengan ID `SYN-LK-175` sampai `SYN-LK-179` dan `SYN-LK-186` sampai `SYN-LK-190`. [Skenario uji](../../data-science/datasets/intent/SPLIT.md#uji-batas-konteks-aplikasi)

**Uji chat aplikasi masih tertunda pada saat catatan pengujian dibuat.** Saat itu route backend `POST /api/chat` belum tersedia; status terkini belum diverifikasi. Uji integrasi perlu memeriksa apakah chat mengarahkan pengguna kembali ke urusan warung dan memastikan tidak ada tool yang membuat draf, menyimpan transaksi, atau menjalankan rekap untuk sepuluh pesan tersebut. [Kontrak alur chat](../../docs/API_CONTRACT.md#4-alur-kerja-ai-chatbot-ringkas)

## 10. Dokumentasi API

Semua permintaan selain `GET /health` memerlukan header `X-API-Key`. Responsnya HTTP 401 untuk key yang hilang atau salah dan HTTP 503 bila `AI_INTERNAL_API_KEY` di ai-service belum diisi.

### `GET /health`

Mengembalikan `200 OK` dengan `{"status":"ok"}` saat proses API hidup. Untuk memeriksa kesiapan ketiga model, kirim contoh permintaan ke `POST /classify`, `POST /sentiment`, dan `GET /v1/forecast`.

### `POST /classify`

Kirim JSON dengan `Content-Type: application/json`. Kolom `text` berisi pesan asli sepanjang 1–500 karakter dan harus memuat karakter selain spasi.

```json
{
  "text": "laku soto ayam 3 porsi 30rb"
}
```

Contoh respons `200 OK` dari pengujian lokal dengan model v5 dan ambang 0,66.

```json
{
  "intent": "pemasukan",
  "confidence": 0.8963643744573315,
  "perlu_konfirmasi": false
}
```

Nilai `perlu_konfirmasi` menjadi `true` ketika `confidence` lebih rendah dari ambang di `models/intent_config.json`. Jika ambang gagal dimuat, API memakai nilai bawaan 0,60.

### `POST /sentiment`

Endpoint menerima 1–50 ulasan di dalam `reviews`. Setiap ulasan memerlukan `id` dan `text` sepanjang 1–2.000 karakter. Model memilih label `positif` jika probabilitas positif melebihi ambang yang tersimpan dalam Joblib. Respons mengikuti urutan input. Nilai `confidence` adalah probabilitas kelas yang dipilih, dan `netral` selalu 0 karena model memakai dua kelas. [Kontrak API sentimen](../../docs/API_CONTRACT.md#64-analisis-sentimen-ulasan-untuk-halaman-ulasan--kartu-sentimen-dashboard)

Kirim JSON berikut ke `POST /sentiment` dengan header yang sama. Model memberi satu label per teks. Untuk mencoba ulasan “sotonya enak, tapi tidak ada tempat parkir”, contoh ini mengirim kedua opini sebagai dua entri terpisah.

```json
{
  "reviews": [
    { "id": "U1-rasa", "text": "sotonya enak" },
    { "id": "U1-parkir", "text": "tidak ada tempat parkir" }
  ]
}
```

Contoh respons `200 OK` dari model V6 gabungan yang dimuat FastAPI lokal. `summary` menghitung entri yang dikirim, sehingga satu ulasan yang dipisah seperti di atas menyumbang dua hasil.

```json
{
  "results": [
    { "id": "U1-rasa", "sentiment": "positif", "confidence": 0.9388385544600599 },
    { "id": "U1-parkir", "sentiment": "negatif", "confidence": 0.8202022558603546 }
  ],
  "summary": { "positif": 1, "netral": 0, "negatif": 1 }
}
```

### `GET /v1/forecast`

Endpoint internal untuk menyajikan saran jumlah porsi harian (`prediksi_porsi` bilangan bulat `>= 0`) bagi 23 menu warung. Endpoint ini disiapkan untuk dipanggil Backend Express pada fitur kartu saran belanja besok (`#42`) dan terdokumentasi di [Kontrak API](../../docs/API_CONTRACT.md#65-forecast-penjualan-harian-per-menu-untuk-kartu-saran-belanja-besok-42).

- **Autentikasi:** Wajib menyertakan header `X-API-Key` yang cocok dengan `AI_INTERNAL_API_KEY` di `.env` (tanpa atau salah kunci mengembalikan `401 UNAUTHORIZED`).
- **Query opsional:** `tanggal` dengan format `YYYY-MM-DD`. Jika dikosongkan, endpoint otomatis memakai tanggal **besok menurut WIB (`Asia/Jakarta`)**. Format atau tanggal tidak sah mengembalikan `422 VALIDATION_ERROR`.
- **Cache:** Respons di-cache di memori per tanggal target untuk model aktif karena hasil prediksi tidak berubah sepanjang hari yang sama.
- **Fallback:** Jika `models/forecast_model.joblib` belum tersedia atau gagal dimuat saat startup, endpoint mengembalikan `503 MODEL_NOT_READY`.

Contoh permintaan:

```http
GET /v1/forecast?tanggal=2026-11-01
X-API-Key: <AI_INTERNAL_API_KEY>
```

Contoh respons `200 OK` (dipotong untuk ringkasan; respons penuh berisi 23 menu):

```json
{
  "tanggal": "2026-11-01",
  "hari": "Minggu",
  "model": "random_forest_mae",
  "sumber_data": "sintetis",
  "last_observed_date": "2026-10-31",
  "catatan_data": "Prediksi berbasis data penjualan sintetis hingga 2026-10-31; gunakan sebagai acuan awal sebelum transaksi nyata terkumpul minimal 4-8 minggu.",
  "total_porsi": 22,
  "predictions": [
    { "menu_id": "M001", "nama_menu": "Soto ayam", "kategori": "Soto", "prediksi_porsi": 4 },
    { "menu_id": "M012", "nama_menu": "Teh es", "kategori": "Minuman", "prediksi_porsi": 4 },
    { "menu_id": "M014", "nama_menu": "Jeruk es", "kategori": "Minuman", "prediksi_porsi": 3 }
  ]
}
```

### `POST /chat`

Contoh request tersedia pada bagian deployment. Endpoint digunakan untuk chat transaksi (Gemini dan klasifikasi intent). Skema respons lengkap dan hasil uji endpoint belum diverifikasi dalam dokumen ini. Lihat [kontrak API](../../docs/API_CONTRACT.md).

### Kode galat

Respons galat memuat `error.code` dan `error.message`.

| HTTP | `error.code` | Kondisi |
| :--- | :--- | :--- |
| `401` | `UNAUTHORIZED` | Header `X-API-Key` tidak ada atau tidak cocok (`GET /v1/forecast`) |
| `422` | `VALIDATION_ERROR` | Input atau format `tanggal` tidak valid |
| `503` | `MODEL_NOT_READY` | Model belum berhasil dimuat |
| `500` | `INTERNAL_ERROR` | Prediksi atau pemrosesan gagal |

## 11. Testing dan reproducibility

### Pengujian preprocessing dan service

Jalankan tes dari `apps/ai-service` dengan virtual environment aktif.

```shell
python -m pip install -r requirements-dev.txt
pytest -q
```

### Menjalankan ulang training

Dari `apps/ai-service`, jalankan perintah berikut di PowerShell. Evaluasi menggunakan Python 3.13.2 dan scikit-learn 1.9.1.

```powershell
.\venv\Scripts\python.exe training\train_intent.py
```

Output default menampilkan jumlah pesan uji, varian terpilih, Macro F1, akurasi uji, precision, recall, F1-score dan support per kelas, confusion matrix uji, tabel ambang konfirmasi, serta lokasi file hasil. Pada confusion matrix, baris menunjukkan label aktual dan kolom menunjukkan prediksi. Pada tabel ambang, `Akurasi lolos` adalah akurasi pesan yang diproses tanpa konfirmasi. Tambahkan `--verbose` untuk melihat tabel seluruh varian dan daftar salah prediksi. Skrip menyimpan hasil ke `models/intent_model.joblib` dan `models/intent_config.json`. Opsi `--compare-v3` menampilkan tabel perbandingan dari data latih dan validasi. [Skrip training](training/train_intent.py)

## 12. Deployment dan integrasi

### Deploy ke Render

1. Di dashboard Render, pilih **New → Blueprint**, hubungkan repo dan pilih branch yang memuat [render.yaml](../../render.yaml). Blueprint membuat web service Free dari `apps/ai-service` dengan Python 3.13.2. Build memasang dependensi lalu mengunduh dan memverifikasi ketiga model. Start command menjalankan `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`. [Panduan FastAPI di Render](https://render.com/docs/deploy-fastapi)
2. Saat pembuatan, isi `GEMINI_API_KEY` dan `BACKEND_API_URL` di Render. Gunakan URL HTTPS backend produksi beserta path `/api` agar chat dapat membaca katalog menu. Blueprint mengatur `GEMINI_MODEL` dan membuat `AI_INTERNAL_API_KEY` acak untuk produksi. Nilai key dapat diambil dari **Environment** pada service. [Konfigurasi secret Blueprint](https://render.com/docs/blueprint-spec#setting-environment-variables)
3. Setelah deploy, uji endpoint produksi memakai contoh `curl` pada bagian ini (ganti `<RENDER_AI_URL>` dengan URL web service Render Anda dan `$AI_INTERNAL_API_KEY` dengan key dari menu **Environment**). Pastikan `GET /health`, `POST /classify`, `POST /sentiment`, dan `GET /v1/forecast` mengembalikan HTTP 200 dengan header, serta HTTP 401 tanpa header (kecuali `/health`).
4. Lewat chat pribadi ke FS, kirim URL dasar Render sebagai `AI_SERVICE_URL` serta nilai `AI_INTERNAL_API_KEY`. FS memasang keduanya pada **backend** lalu me-restart backend. Uji chat dan ulasan melalui aplikasi. Simpan nilai key di pengelola secret atau file `.env` lokal yang diabaikan Git.

#### Contoh `curl` ke URL produksi

```bash
export AI_URL="https://<RENDER_AI_URL>.onrender.com"
export AI_KEY="<AI_INTERNAL_API_KEY>"

# 1. Cek kesehatan service (tanpa X-API-Key)
curl -sS "$AI_URL/health"

# 2. Klasifikasi intent
curl -sS -X POST "$AI_URL/classify" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"text":"laku soto ayam 3 porsi 30rb"}'

# 3. Analisis sentimen
curl -sS -X POST "$AI_URL/sentiment" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"reviews":[{"id":"U1-rasa","text":"sotonya enak"},{"id":"U1-parkir","text":"tidak ada tempat parkir"}]}'

# 4. Forecast porsi harian per menu
curl -sS "$AI_URL/v1/forecast?tanggal=2026-11-01" \
  -H "X-API-Key: $AI_KEY"

# 5. Chat worker transaksi (Gemini + klasifikasi intent)
curl -sS -X POST "$AI_URL/chat" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AI_KEY" \
  -d '{"text":"beli ayam 120rb","referenceDate":"2026-12-18","userRole":"owner"}'
```

### Integrasi dengan tim Full-Stack dan verifikasi online

FastAPI menyediakan REST API untuk backend Express sesuai [kontrak API](../../docs/API_CONTRACT.md). Backend menggunakan `AI_SERVICE_URL` sebagai alamat layanan dan `AI_INTERNAL_API_KEY` sebagai autentikasi antarlayanan. Model tidak perlu dimuat langsung oleh frontend. Panduan deployment Render dan contoh curl di atas dapat digunakan untuk verifikasi layanan online.

| Bukti integrasi | Status berdasarkan dokumentasi saat ini |
| :--- | :--- |
| Kontrak API dan konfigurasi backend | Terdokumentasi |
| Pengujian model melalui FastAPI lokal | Hasil tersedia pada bagian evaluasi |
| URL FastAPI produksi | Belum dicantumkan; isi URL aktual setelah dikonfirmasi tim |
| Pengujian endpoint produksi dengan autentikasi | Belum ada hasil terverifikasi dalam README |
| Pemanggilan FastAPI oleh Express produksi | Belum ada bukti hasil pengujian dalam README |

Untuk melengkapi Main Quest serving online, catat URL aktual, tanggal pengujian, endpoint, HTTP status dan hasil respons yang telah disanitasi, serta bukti pemanggilan dari Express. Jangan menyertakan API key atau data pribadi. Status belum terverifikasi tidak berarti fitur belum diimplementasikan.

## 13. Pemetaan Main Quest Asah

| No. | Persyaratan | Bukti dalam README | Status dokumentasi |
| :--- | :--- | :--- | :--- |
| 1 | Menjelaskan masalah model | Masalah yang diselesaikan model | Terdokumentasi |
| 2 | Model sesuai data tim Data Science | Ringkasan solusi, dataset dan evaluasi | Terdokumentasi |
| 3 | Preprocessing | Normalisasi teks, preprocessing sentimen | Terdokumentasi |
| 4 | Sumber setiap dataset, library dan API | Sumber data dan pustaka | Perlu pencocokan dependensi aktual |
| 5 | Fitur generatif API proprietary | Gemini AI Worker dan evaluasi prompt | Terdokumentasi |
| 6 | Minimal dua model atau konfigurasi dengan metrik sama, tabel dan alasan pemilihan | Ringkasan pemilihan dan tabel eksperimen intent | Terdokumentasi |
| 7 | Kolaborasi Full-Stack dan REST API online | Kontrak API, deployment Render, integrasi Full-Stack | Bukti produksi perlu dilengkapi |

Status di atas merupakan pemetaan dokumentasi, bukan hasil penilaian resmi Asah.

## 14. Keterbatasan dan tindak lanjut

- Dataset intent dan forecast bersifat sintetis; benchmark intent telah digunakan dalam beberapa iterasi. Evaluasi pada pesan dan transaksi baru diperlukan.
- Uji eksternal sentimen hanya memuat satu ulasan negatif dari 50 ulasan.
- Evaluasi prompt mencakup 12 skenario; satu kasus ambigu gagal pada kedua strategi.
- Uji penolakan chatbot end-to-end dan bukti serving online masih perlu diverifikasi.
- Referensi pustaka perlu dicocokkan dengan dependensi aktual.
- Project Plan awal tidak mencakup forecast; sumber data sentimen aktual juga berbeda dari rencana awal (ulasan pelanggan digunakan untuk uji eksternal).
