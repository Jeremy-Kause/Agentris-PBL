# Pembagian dataset sentimen Agentris V6 — polaritas jelas

| Split | Positif | Negatif | Publik | Sintetis | Aktual | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| train | 446 | 446 | 92 | 800 | 0 | 892 |
| validation | 29 | 29 | 58 | 0 | 0 | 58 |
| test | 28 | 28 | 56 | 0 | 0 | 56 |
| external_test | 49 | 1 | 0 | 0 | 50 | 50 |
| challenge_test | 20 | 20 | 0 | 40 | 0 | 40 |
| **Total** | 572 | 524 | 206 | 840 | 50 | 1096 |


## Metode

1. Training: 19 ulasan publik utuh, 73 kutipan asli dari V5, 800 sintetis. Seleksi polaritas jelas dan 17 revisi teks sintetis. Group ID keluarga skenario tetap dipertahankan.
2. Validation dan test: hanya ulasan publik utuh. Seleksi konservatif dari V5 serta penambahan 8 ulasan negatif publik dari kandidat lokal yang belum tercatat dalam provenance V5. Tidak menggunakan sintetis. Penyeimbangan kelas dan prioritas menu sasaran; jumlah tidak dipaksakan menjadi 100 per split.
3. External dan challenge tetap identik dengan input. Tidak ada pemindahan rekaman V5 validation/test ke training. Data yang dikeluarkan dicatat di `label_review_log.csv` dan tidak digunakan untuk fitting. Urutan pengembangan diacak dengan seed 42.
4. Simpan V5 sebagai arsip untuk pembanding; jangan mencampur V5 dan V6 secara otomatis. Penggunaan test sebelumnya untuk pemilihan model memerlukan holdout baru.

## Validasi

- ID ganda: 0; teks normalisasi ganda: 0; group ID antarsplit: 0; teks kosong: 0.
- Cosine similarity maksimum antarsplit: 0.5214, ambang 0,88. TF-IDF char n-gram 2–5, sublinear_tf=True, normalisasi NFKC, lowercase dan penggantian karakter non-word dengan spasi.
- Kesesuaian provenance: True. Kutipan dan label dicocokkan terhadap sumber yang disertakan, bukan keseluruhan korpus daring.
- Validasi otomatis bukan bukti bahwa semua label sempurna atau tidak ada kemiripan semantik. Ukuran evaluasi lebih kecil dan distribusi sintetis training meningkat. Model belum dilatih.
