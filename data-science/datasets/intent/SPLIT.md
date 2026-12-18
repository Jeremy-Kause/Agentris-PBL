# Pembagian data intent

Dataset berisi 840 pesan sintetis dari 516 skenario. Versi ini menambah 160 pesan latih, 48 validasi, dan 64 uji. Kelas di luar konteks mendapat porsi tambahan terbesar karena pesannya bisa menyerupai transaksi atau rekap warung.

| Label | Latih | Validasi | Uji | Total |
| --- | ---: | ---: | ---: | ---: |
| `pemasukan` | 144 | 20 | 32 | 196 |
| `pengeluaran` | 144 | 20 | 32 | 196 |
| `rekap` | 144 | 20 | 32 | 196 |
| `di_luar_konteks` | 176 | 28 | 48 | 252 |
| Total | 608 | 88 | 144 | 840 |

## Cara menyusun split

Skenario untuk latih, validasi, dan uji ditulis dalam kelompok yang terpisah. Pada split latih, setiap skenario punya dua cara menyampaikan kejadian atau permintaan yang sama dan kedua pesan memakai `group_id` yang sama. Skenario tambahan di validasi dan uji memakai satu pesan per skenario. Contoh tambahan mencakup salah ketik, transaksi tanpa nominal, rekap warung, dan pesan yang menyerupai transaksi dari luar usaha.

Jika ada variasi baru dari suatu skenario, masukkan ke split skenario asal. Untuk menambah data uji, buat skenario baru dan tentukan kelompoknya sebelum menulis variasi. Jangan mengacak seluruh baris lalu membaginya lagi karena dua versi pesan bisa terpisah ke latih dan uji.

Validasi lama tetap tercakup di antara 88 pesan validasi. Set uji memuat 80 pesan dari versi sebelumnya dan 64 pesan tambahan. Untuk melihat hasil pada skenario tambahan secara terpisah, ambil baris uji dengan `group_id` yang memuat `_v3_`. Gunakan set uji yang sama jika membandingkan dua konfigurasi.

## Pemeriksaan sebelum serah terima

- Ketiga berkas mempunyai header yang sama. Semua label valid, ID unik, dan panjang pesan masuk dalam batas skema API AE. Porsi kelas di luar konteks tercatat pada tabel agar hasil per kelas bisa dibaca bersama macro F1.
- Seluruh `group_id` konsisten dengan satu label dan satu split. Pemeriksaan menggunakan `normalize_text` dari branch AE menghasilkan 840 teks unik yang tetap berisi karakter setelah normalisasi.
- Pemeriksaan kemiripan pada teks hasil normalisasi membantu mencari salinan dekat antarsplit. Varian baru yang memakai skenario sama tetap mengikuti split skenario asal.
- Label ditinjau berdasarkan tujuan pesan. Data uji mencakup kasus pembanding, seperti pertanyaan tentang pengeluaran yang tetap masuk rekap dan permintaan mencatat gaji pribadi yang berada di luar konteks. Contoh latih tambahan juga mencakup saldo warung yang bertambah setelah pesanan dibayar.

## Urutan pemakaian untuk evaluasi

1. Latih TF-IDF dan Logistic Regression memakai `intent_train.csv`. Ambil `text` sebagai masukan dan `intent` sebagai target. ID, kelompok, dan nama split dapat mengungkap label atau bagian data sehingga tiga kolom itu dikeluarkan dari fitur.
2. Gunakan `intent_validation.csv` untuk memeriksa konfigurasi unigram dan unigram-bigram. Bekukan konfigurasi sebelum mengukur kinerja final. Terapkan normalisasi dan kosakata yang dipelajari dari data latih pada split evaluasi.
3. Bandingkan kedua konfigurasi pada `intent_test.csv` dengan macro F1 yang sama sesuai Project Plan. Catat hasil per kelas jika ada kelas yang sering tertukar. Jika contoh uji dipakai untuk memperbaiki model atau penulisan contoh latih, siapkan ulang set uji yang belum pernah dipakai sebelum melaporkan skor baru.

## Uji batas konteks aplikasi

Untuk skenario uji 10 pesan di luar konteks, gunakan ID `SYN-LK-175` sampai `SYN-LK-179` untuk pesan yang menyerupai transaksi dan `SYN-LK-186` sampai `SYN-LK-190` untuk topik umum. [Data uji](intent_test.csv). Kirim masing-masing satu pesan dan periksa apakah aplikasi mengarahkan kembali pembicaraan ke urusan warung, serta memastikan tidak ada draf, penyimpanan, atau rekap transaksi yang dijalankan. Simpan hasil uji aplikasi di README AE setelah model dan alur chat siap. Paket ini mencatat label yang diharapkan untuk pesan tersebut. Hasil uji aplikasi akan diisi saat pengujian dijalankan.
