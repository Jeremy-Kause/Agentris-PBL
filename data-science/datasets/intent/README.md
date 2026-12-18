# Dataset intent Agentris

Dataset ini membantu model menentukan alur untuk pesan yang masuk lewat chat Agentris. Empat labelnya mencakup pencatatan pemasukan, pencatatan pengeluaran, permintaan rekap, dan pesan di luar konteks warung.

Semua pesan dalam paket ini sintetis. Contohnya ditulis berdasarkan alur penggunaan Pak Tommy di Project Plan, seperti mencatat hasil jualan, memasukkan belanja bahan, atau menanyakan total kas untuk periode tertentu. Catatan transaksi dan percakapan asli tidak disalin. Pesan memuat bahasa sehari-hari, sinonim, salah ketik, campuran bahasa Indonesia dan Inggris, serta beberapa cara menulis rupiah. Variasi ini membantu AE menguji perubahan cara bicara pengguna. Gaya pesan pelanggan nyata masih perlu diperiksa saat aplikasi dicoba.

## Format CSV

Setiap baris berisi satu pesan dan satu label. Semua file memakai UTF-8, pemisah koma, dan header yang sama dalam urutan `id,text,intent,group_id,split`. Kolom `text` menjadi masukan pipeline AE dan `intent` menjadi target. Tiga kolom lain dipakai untuk penelusuran dan pemeriksaan pembagian data.

| Kolom | Isi |
| --- | --- |
| `id` | ID unik. Awalan `SYN-` menandai pesan sintetis. |
| `text` | Pesan apa adanya, sepanjang 1–500 karakter sesuai skema API AE. |
| `intent` | Salah satu dari `pemasukan`, `pengeluaran`, `rekap`, atau `di_luar_konteks`. |
| `group_id` | ID skenario yang mengikat variasi dari pesan dasar yang sama. |
| `split` | Salah satu dari `train`, `validation`, atau `test`. Nilainya mengikuti file asal. |

API AE menerima `text` dan mengembalikan `intent` beserta `confidence`. Berikan teks CSV apa adanya ke fungsi normalisasi di `app/preprocessing.py`. Gunakan fungsi yang sama saat melatih model dan saat menerima pesan melalui API. Nama label `di_luar_konteks` mengikuti kode AE yang sudah ada. Nama tiga label lainnya mengikuti pembagian alur di Project Plan dan perlu dicocokkan dengan pemetaan yang dipakai AE sebelum integrasi.

## Panduan pelabelan

Utamakan tindakan yang diminta atau kejadian yang dinyatakan. Kata seperti “biaya”, “pemasukan”, atau “catat” dapat muncul di beberapa kelas.

| Label | Kapan dipakai | Contoh |
| --- | --- | --- |
| `pemasukan` | Pengguna ingin mencatat uang yang masuk ke warung, atau melaporkan penerimaan yang jelas. | “Tadi dua soto ayam dibayar tunai Rp26.000, catat uang masuknya ya.” |
| `pengeluaran` | Pengguna ingin mencatat uang yang keluar untuk usaha, atau melaporkan pembayaran yang jelas. | “Aku beli beras buat warung 68 ribu tadi pagi, catat belanjanya.” |
| `rekap` | Pengguna meminta total pemasukan, total pengeluaran, selisih, atau jumlah transaksi yang sudah tercatat. Periode boleh tersurat atau menyusul dalam percakapan. | “Hari ini pemasukan warung berapa?” |
| `di_luar_konteks` | Pesan membahas topik di luar tugas Agentris atau urusan pribadi yang jelas berada di luar kas warung. | “Buat hitungan biaya liburan keluarga pakai tabungan pribadi.” |

- Tetapkan label jika arah transaksi sudah jelas meski nominal belum disebut. “Ada pemasukan dari jual sop siang ini” tetap `pemasukan`. Alur draf perlu menanyakan nominal sebelum transaksi disimpan.
- Permintaan menghitung catatan yang sudah ada tetap `rekap`, termasuk jika pesannya menyebut pengeluaran. “Kemarin habis uang berapa untuk pengeluaran warung?” meminta rekap biaya.
- Pesan tentang uang pribadi atau kas lain tetap `di_luar_konteks` meski bentuk kalimatnya menyerupai permintaan pencatatan atau rekap. Konteks warung juga dapat tersirat dari rincian pesanan, bahan jualan, atau kas usaha.
- Sisihkan untuk ditinjau bersama jika arah uang tidak jelas atau satu pesan meminta dua tindakan berbeda. Contohnya “catat 20 ribu” dan “catat belanja 20 ribu lalu tampilkan rekap hari ini”. Pesan seperti ini belum memiliki aturan penanganan yang disepakati untuk satu label.

### Kasus yang mudah tertukar

- Permintaan menghitung pecahan atau persen murni, meringkas kas organisasi lain, atau mencatat transaksi pribadi diberi label `di_luar_konteks`. Permintaan menghitung data yang sudah tersimpan di kas warung diberi label `rekap`.
- Dana yang dikembalikan pemasok karena warung kelebihan bayar masuk ke kas warung, sehingga labelnya `pemasukan`. Uang yang dikembalikan warung ke pelanggan berlabel `pengeluaran`. Periksa siapa yang mengirim dan menerima uang.

## File dan pembagian data

- [Data latih](intent_train.csv) berisi 608 pesan. Tambahan mencakup contoh di luar konteks yang mirip transaksi, transaksi usaha tanpa nominal, dana balik dari pemasok, dan refund pelanggan.
- [Data validasi](intent_validation.csv) berisi 88 pesan. Skenario tambahan membantu memilih konfigurasi pada jenis pesan yang sama sulitnya dengan kasus penggunaan AE.
- [Data uji](intent_test.csv) berisi 144 pesan. Angka ini mencakup 80 pesan dari versi sebelumnya dan 64 pesan dari skenario uji tambahan.
- [Catatan pembagian data](SPLIT.md) menjelaskan distribusi per label, pemisahan skenario, dan contoh untuk uji batas konteks.

Format ini disiapkan untuk ditinjau Delvin dan Jibrael. Bagian yang perlu mereka konfirmasi sebelum pelatihan adalah nama label, pemetaan ke alur aplikasi, dan penanganan pesan dengan lebih dari satu maksud.

Dasar pelabelan, cara pemakaian data contoh, dan pemisahan data mengikuti dokumen tim dan checklist Asah. [Project Plan Agentris](https://docs.google.com/document/d/1UcQiyXj9haOqE3SA-vJlvonQcbb9T-EVeyxwEkJByoE/edit?tab=t.dt3ov0qga5qj#heading=h.cq1pe7qe5z6d) · [Checklist Tech Stack Asah](https://docs.google.com/spreadsheets/d/1KQt5pzkzQ_lr2u2i9nrtfvtklh4ODeONp8RpAHE0Ea4/edit#gid=1025982235&range=E18:F21).
