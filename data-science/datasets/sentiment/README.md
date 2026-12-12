# Dataset sentimen Agentris — V6 (polaritas jelas)

Dataset klasifikasi sentimen biner (`positif`, `negatif`) untuk Soto Batok & Penyetan Pak Tris. Menu sasaran: soto, penyetan, nasi goreng, roti, donat/donut, serta teh dan jeruk. Aspek pengalaman makan meliputi rasa, harga, porsi, pelayanan, tempat, dan pesan antar.

## Isi dan komposisi dataset

| Split | Positif | Negatif | Publik | Sintetis | Aktual | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| train | 446 | 446 | 92 | 800 | 0 | 892 |
| validation | 29 | 29 | 58 | 0 | 0 | 58 |
| test | 28 | 28 | 56 | 0 | 0 | 56 |
| external_test | 49 | 1 | 0 | 0 | 50 | 50 |
| challenge_test | 20 | 20 | 0 | 40 | 0 | 40 |
| **Total** | 572 | 524 | 206 | 840 | 50 | 1096 |

Jumlah pengembangan model: 1006; total termasuk external dan challenge: 1096. Jumlah menurun dibanding V5 (1.290). Kelas pada tiga split pengembangan tetap seimbang. Tidak ada penambahan ulasan sintetis pada validation/test. Training memiliki 800 sintetis dan 92 publik (89,7% sintetis); proporsi tinggi ini merupakan keterbatasan penting, bukan indikasi performa yang lebih tinggi.

## Skema dan file

`id,text,sentiment,source,rating,group_id,split` (CSV UTF-8). Gunakan `text` sebagai fitur dan `sentiment` sebagai target. `id` unik; `group_id` menandai keluarga skenario dan tidak boleh tersebar antarsplit. `rating` hanya metadata dan dapat kosong. Sumber: `public_smsa`, `synthetic`, `google_maps`, `gofood`, `synthetic_challenge`.

- `sentiment_train.csv`, `sentiment_validation.csv`, `sentiment_test.csv`: subset polaritas jelas V6.
- `sentiment_external_test.csv`, `sentiment_challenge_test.csv`, `excluded_actual_reviews.csv`: dipertahankan dari input, termasuk ulasan campuran dengan sentimen dominan pada pengujian realistis.
- `public_provenance.csv`: sumber lengkap dan label asli baris publik yang digunakan. Bukan fitur atau data tambahan.
- `label_review_log.csv`: catatan penghapusan/penggantian ulasan dan revisi sintetis; bukan dataset modeling. Jangan melatih model dengan file ini (termasuk teks evaluasi lama).
- `SPLIT.md`, `validation_report.json`: pembagian serta hasil validasi aktual.

## Kebijakan label dan metode revisi

1. Prioritaskan pujian atau keluhan yang jelas. Contoh positif: “Sotonya gurih, porsinya mengenyangkan.” Contoh negatif: “Nasi gorengnya hambar dan terlalu berminyak.” Contoh campuran: “Makanannya enak, tapi pelayanan lambat.” Contoh ambigu: “Biasa saja.” Dua contoh terakhir tidak dipaksakan masuk ke salah satu kelas pada subset polaritas jelas.
2. Seleksi konservatif dari tiga CSV V5, termasuk penyisihan ulasan campuran/ambigu, ketidakcocokan label, konteks kurang relevan, dan penyeimbangan kelas. 202 baris publik V5 tidak dipertahankan. Tambahan 8 ulasan publik utuh negatif berasal dari kandidat SmSA yang belum tercatat pada provenance V5. Label publik tidak diubah.
3. Training mempertahankan 19 ulasan publik utuh dan 73 kutipan verbatim yang telah ada pada input V5; validation/test merupakan ulasan utuh. 17 teks sintetis direvisi agar polaritasnya lebih jelas; label serta group ID dipertahankan. Negasi yang jelas tidak dihapus, misalnya “tidak pernah kecewa” (positif).
4. Pemeriksaan bersifat seleksi dan penyuntingan terarah, bukan anotasi independen oleh dua penilai untuk semua baris. Tinjau ulang sebelum training final. Tidak ada perpindahan data evaluasi V5 ke training.
5. External test tetap ulasan aktual; challenge test tetap menguji negasi, bahasa informal, dan sentimen campuran. Jangan mengubah ulasan nyata menjadi pujian/keluhan palsu.

## Sumber dan atribusi

- SmSA/IndoNLU: https://github.com/IndoNLP/indonlu/tree/master/dataset/smsa_doc-sentiment-prosa ; lisensi yang tercantum pada https://huggingface.co/datasets/SEACrowd/smsa/blob/main/README.md adalah CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Atribusi: Purwarianti & Crisdayanti (2019), DOI 10.1109/ICAICTA.2019.8904199; Wilie et al. (2020), https://aclanthology.org/2020.aacl-main.85/ . Perubahan: subset, kutipan latih, deduplikasi, pembagian ulang, pemetaan label. Bagian SmSA dan adaptasinya mengikuti lisensi yang berlaku. Lisensi/hak pihak ketiga belum diverifikasi ulang pada revisi ini.
- Kandidat 1.800: https://docs.google.com/spreadsheets/d/12vLnyIb2k7JKGIFmNNQNA0ms-YhI1W5af1zC8vWKaeg/edit ; beberapa rekaman berasal dari CSV publik versi sebelumnya. Laporan mencatat pemeriksaan kesamaan terhadap file sumber lokal, bukan unduh ulang korpus.
- Ulasan Google Maps/GoFood dikumpulkan pengguna pada versi sebelumnya; izin redistribusi perlu dipastikan. Jangan publikasikan data aktual tanpa hak yang sesuai. Ulasan sintetis dan SmSA tidak dipakai untuk statistik kepuasan pelanggan Pak Tris.


Catatan V6: kesesuaian teks dan label diverifikasi terhadap provenance yang disertakan dan kandidat lokal; lisensi/hak pihak ketiga tidak diverifikasi ulang. Teks asli publik yang dipakai tidak ditulis ulang. Simpan versi V5 sebagai arsip terpisah.

## Cara penggunaan dataset

Panduan ini bersifat framework-agnostic. AI Engineer dapat memilih metode dan framework modeling sesuai kebutuhan proyek.

### 1. Instalasi library

```bash
python -m pip install pandas
```

### 2. Memuat dataset

Jalankan kode dari folder dataset `sentiment/`, atau sesuaikan `DATA_DIR` dengan lokasi folder tersebut.

```python
from pathlib import Path
import pandas as pd

DATA_DIR = Path(".")

train = pd.read_csv(DATA_DIR / "sentiment_train.csv", encoding="utf-8")
val = pd.read_csv(DATA_DIR / "sentiment_validation.csv", encoding="utf-8")
test = pd.read_csv(DATA_DIR / "sentiment_test.csv", encoding="utf-8")
external_test = pd.read_csv(DATA_DIR / "sentiment_external_test.csv", encoding="utf-8")
challenge_test = pd.read_csv(DATA_DIR / "sentiment_challenge_test.csv", encoding="utf-8")
```

### 3. Menentukan fitur dan target

```python
X_train, y_train = train["text"], train["sentiment"]
X_val, y_val = val["text"], val["sentiment"]
X_test, y_test = test["text"], test["sentiment"]
X_external, y_external = external_test["text"], external_test["sentiment"]
X_challenge, y_challenge = challenge_test["text"], challenge_test["sentiment"]
```

Gunakan hanya `text` sebagai fitur model dan `sentiment` sebagai target klasifikasi. Kolom metadata tidak digunakan sebagai fitur; `source` dapat digunakan untuk analisis performa berdasarkan sumber atau eksperimen baseline, dan `group_id` untuk menjaga pemisahan kelompok jika melakukan cross-validation pada train.

### 4. Encoding label (opsional)

Jika framework membutuhkan label numerik, gunakan pemetaan yang konsisten pada semua split:

```python
label_mapping = {"negatif": 0, "positif": 1}

y_train_num = y_train.map(label_mapping)
y_val_num = y_val.map(label_mapping)
y_test_num = y_test.map(label_mapping)
y_external_num = y_external.map(label_mapping)
y_challenge_num = y_challenge.map(label_mapping)
```

Pemetaan ini dapat digunakan kembali saat inference: `0` berarti negatif dan `1` berarti positif.

### 5. Alur penggunaan dataset

1. Tinjau label dan kutipan latih sebelum pelatihan final; gunakan V6 untuk eksperimen polaritas jelas. Gunakan training set untuk melatih model. Untuk baseline publik saja, pilih baris `source == "public_smsa"` dari training set.
2. Gunakan validation set untuk pemilihan model dan hyperparameter.
3. Gunakan test set untuk evaluasi setelah konfigurasi model ditetapkan.
4. Gunakan external test untuk pengujian terhadap ulasan aktual pelanggan Pak Tris.
5. Gunakan challenge test untuk pengujian skenario sintetis independen, termasuk bahasa informal, negasi, dan sentimen campuran.

Lakukan fitting preprocessing yang mempelajari parameter dari data (misalnya vocabulary, TF-IDF, atau tokenizer yang dilatih sendiri) hanya pada training set. Terapkan transformasi yang sama ke seluruh split evaluasi dan inference. Jangan memasukkan validation, test, external test, atau challenge test ke pelatihan maupun augmentasi. Jika melakukan cross-validation dalam training set, gunakan pembagian berbasis `group_id` dan lakukan fitting preprocessing pada bagian latih setiap fold.

## Evaluasi dan keterbatasan

Fit preprocessing dan model pada train saja; pilih konfigurasi dengan validation. Test digunakan setelah konfigurasi dibekukan. Laporkan accuracy, macro F1, precision/recall per kelas, support, dan confusion matrix pada test, external test, dan challenge test secara terpisah. External test timpang (49 positif, 1 negatif); prediksi selalu positif mendapat akurasi 98% tetapi recall negatif 0.

V6 mengecualikan contoh sulit dan mengurangi ukuran evaluasi. Akurasi V6 tidak dapat dibandingkan langsung dengan V5 apabila test set berbeda. Gunakan satu benchmark yang sama untuk membandingkan model, dan siapkan holdout independen baru apabila evaluasi V5/V6 telah memengaruhi pemilihan model. Dataset V6 bukan jaminan akurasi lebih tinggi pada pelanggan nyata. Proporsi sintetis meningkat; bandingkan baseline publik saja dan gabungan, gunakan GroupKFold bila cross-validation, serta kumpulkan ulasan aktual yang sah (terutama negatif). Jangan gunakan hasil sintetis untuk statistik kepuasan pelanggan.
