# Kamus data Agentris

[Contoh memuat semua berkas dengan pandas](../data-science/README.md#memuat-data-dengan-pandas) · [Aturan API](API_CONTRACT.md#13-aturan-integrasi-struktur--keamanan) · [Rumus dasbor](DASHBOARD_CONTRACT.md)

Gunakan CSV di `processed` untuk menghitung rekap simulasi. Jangan gabungkan kembali data mentah, kandidat, atau karantina. Ketiganya memuat transaksi yang juga diperiksa selama pembersihan. Catatan primer Pak Tommy tetap terpisah karena tanggalnya belum lengkap.

**Kanal penjualan.** CSV menyimpan kanal atau penanda pembeli di `nama_pembeli`. API menerima `Umum`, `GoFood`, dan `ShopeeFood` pada `sumberPesanan` untuk penjualan dan `kategori` untuk pengeluaran. Di CSV penjualan bersih, hanya GoFood dan ShopeeFood yang tertulis sebagai kanal. Untuk simulasi API, kelompokkan kode pelanggan dan pembeli tanpa nama ke Umum. Simpan nilai asli untuk audit. CSV pengeluaran tidak memuat kanal. Jangan menebaknya dari barang yang dibeli. Tidak ada kolom `metode_bayar`.

**Cara membaca tabel.** Tanggal pembuatan berkas mengacu pada tanggal pertama kali berkas ditambahkan ke Git. Tanggal pembuatan di luar Git tidak tercatat. Jumlah baris tidak termasuk judul kolom. Tipe menunjukkan cara membaca nilai setelah dimuat. Nilai kosong berarti informasi tidak tersedia. Semua nominal bersih dalam rupiah bulat. Untuk kolom bebas, contoh panjang dipotong. Daftar nilai mentah menggambarkan isi sumber, termasuk kesalahan yang perlu diperiksa.

## Daftar menu

### [referensi_menu.csv](../data-science/datasets/reference/referensi_menu.csv)

Primer dari daftar menu Pak Tommy · 2026-11-27 · 23 baris

Harga acuan untuk simulasi. Daftar ini tidak menunjukkan penjualan atau riwayat perubahan harga.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id_menu` | teks | Kode menu | M001 | M001 sampai M023, unik |
| `kategori` | teks | Kelompok menu | Soto | Donat, Minuman, Nasi Goreng, Penyetan, Soto |
| `nama_menu` | teks | Nama baku di daftar harga | Soto ayam | Nama unik dalam referensi menu |
| `harga` | bilangan bulat | Harga satu unit dalam rupiah | 10000 | Lebih dari nol |

## Transaksi bersih

### [pengeluaran_sintetis_clean.csv](../data-science/datasets/processed/pengeluaran_sintetis_clean.csv)

Sintetis dari simulasi tim · 2026-11-27 · 457 baris

Satu baris per belanja. Hanya biaya yang dicatat masuk rekap.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | PG-00001 | PG diikuti tanda hubung dan angka |
| `tanggal` | tanggal | Tanggal transaksi | 2026-08-01 | YYYY-MM-DD dari 2026-08-01 sampai 2026-10-31 |
| `keterangan` | teks | Barang atau biaya yang dibayar | Bumbu racik | Ayam, Bahan donat, Beras, Bumbu racik, Jeruk, Kemasan, Lele, Minyak goreng, Nila, Parkir, Sapi, Sayuran, Telur, Tempe, Tidak tercatat |
| `total` | bilangan bulat | Nominal satu catatan | 11500 | Lebih dari nol |
| `sumber_data` | teks | Asal transaksi | sintetis | sintetis |

### [penjualan_sintetis_clean.csv](../data-science/datasets/processed/penjualan_sintetis_clean.csv)

Sintetis dari simulasi tim · 2026-11-27 · 2.573 baris

Satu baris per rincian menu. Jumlahkan subtotal atau ambil total sekali per nota. Periode Agustus sampai Oktober 2026 tidak menggambarkan omzet aktual.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id_transaksi` | teks | Nomor nota, dapat berulang untuk menu berbeda | PJ-00001 | PJ- dan lima angka |
| `tanggal` | tanggal | Tanggal transaksi | 2026-08-01 | YYYY-MM-DD dari 2026-08-01 sampai 2026-10-31 |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | ShopeeFood | GoFood, ShopeeFood, Pembeli tanpa nama, atau Pelanggan diikuti tiga angka |
| `jenis_makanan` | teks | Menu pada baris nota | Soto ayam pisah | Salah satu nama di referensi menu |
| `jumlah` | bilangan bulat | Banyaknya unit pada baris ini | 1 | Positif, 1 sampai 4 dalam data ini |
| `harga_satuan` | bilangan bulat | Harga per unit dalam rupiah | 13000 | Positif, sesuai harga menu |
| `subtotal` | bilangan bulat | Nilai satu baris nota | 13000 | Jumlah × harga satuan |
| `id_detail` | teks | Kode baris dalam nota | PJ-00001-01 | ID nota diikuti nomor urut, unik |
| `total_transaksi` | bilangan bulat | Nilai seluruh nota, diulang pada setiap rincian | 13000 | Jumlah subtotal per ID nota |
| `sumber_data` | teks | Asal transaksi | sintetis | sintetis |

## Catatan awal

### [transaksi_pengeluaran_primer_raw.csv](../data-science/datasets/raw/transaksi_pengeluaran_primer_raw.csv)

Primer dari percakapan WhatsApp Pak Tommy dengan Meta AI · 2026-11-27 · 13 baris

Tanggal belanja tidak terlihat. Tim menafsirkan 13.5 sebagai Rp13.500 dan 24,5 sebagai Rp24.500. Satuan ribuan perlu dikonfirmasi.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | AG-001 | AG diikuti tanda hubung dan angka |
| `tanggal` | teks | Tanggal transaksi | (kosong) | Kosong pada seluruh baris |
| `keterangan` | teks | Barang atau biaya yang dibayar | Lele | Teks bebas, tidak kosong |
| `total` | teks | Nominal satu catatan | 28 | Ribuan dengan titik atau koma desimal |

### [transaksi_pengeluaran_sintetis_raw.csv](../data-science/datasets/raw/transaksi_pengeluaran_sintetis_raw.csv)

Sintetis dari simulasi tim · 2026-11-27 · 471 baris

Masukan sebelum pembersihan. Ada duplikat dan nilai tidak lengkap. Jangan langsung dijumlahkan.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | PG-00001 | PG diikuti tanda hubung dan angka (duplikat mungkin ada) |
| `tanggal` | teks | Tanggal transaksi | 2026-08-01 | Format sumber, bisa tidak sah, boleh kosong |
| `keterangan` | teks | Barang atau biaya yang dibayar |  bumbu racik   | Nilai asli sebelum validasi, termasuk kesalahan penulisan, boleh kosong |
| `total` | teks | Nominal satu catatan | 11500 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |

### [transaksi_penjualan_primer_raw.csv](../data-science/datasets/raw/transaksi_penjualan_primer_raw.csv)

Primer dari percakapan WhatsApp Pak Tommy dengan Meta AI · 2026-11-27 · 11 baris

Catatan 7 September tidak menyebut tahun atau rincian menu. Ejaan Shopee tidak membuktikan kanal ShopeeFood.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | AS-001 | AS diikuti tanda hubung dan angka |
| `tanggal` | teks | Tanggal transaksi | Senin 07 sept | Senin 07 sept |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | Shoopee | Nama atau kanal sesuai catatan awal |
| `jenis_makanan` | teks | Menu pada baris nota | (kosong) | Kosong pada seluruh baris |
| `total` | teks | Nominal satu catatan | 10.000 | Rupiah dengan titik pemisah ribuan |

### [transaksi_penjualan_sintetis_raw_gabungan.csv](../data-science/datasets/raw/transaksi_penjualan_sintetis_raw_gabungan.csv)

Sintetis dari simulasi tim · 2026-11-27 · 2.694 baris

Masukan sebelum pembersihan. Ada duplikat dan nilai tidak lengkap. Jangan langsung dijumlahkan.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id_transaksi` | teks | Nomor nota, dapat berulang untuk menu berbeda | PJ-00001 | PJ- dan lima angka |
| `tanggal` | teks | Tanggal transaksi | 2026-08-01 | Format sumber, bisa tidak sah, boleh kosong |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | ShopeeFood | Nilai asli sebelum validasi, termasuk kesalahan penulisan, boleh kosong |
| `jenis_makanan` | teks | Menu pada baris nota | Soto ayam pisah | Nilai asli sebelum validasi, termasuk kesalahan penulisan, boleh kosong |
| `jumlah` | teks | Banyaknya unit pada baris ini | 1 | Angka 0 sampai 4, nol tidak lolos validasi, boleh kosong |
| `harga_satuan` | teks | Harga per unit dalam rupiah | 13000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |
| `subtotal` | teks | Nilai satu baris nota | 13000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |
| `id_detail` | teks | Kode baris dalam nota | PJ-00001-01 | Kode rincian dari sumber, belum tentu unik, boleh kosong |
| `total_transaksi` | teks | Nilai seluruh nota, diulang pada setiap rincian | 13000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |

## Pemeriksaan dan pembersihan

### [change_log.csv](../data-science/datasets/interim/change_log.csv)

Audit data primer dan sintetis · 2026-11-27 · 463 baris

Satu ID dapat mengalami beberapa perubahan. Jumlah perubahan tidak sama dengan jumlah transaksi.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `dataset` | teks | Kelompok data yang diperiksa | penjualan_sintetis | pengeluaran_primer, pengeluaran_sintetis, penjualan_primer, penjualan_sintetis |
| `id` | teks | ID catatan sumber | PJ-00119 | ID yang tercantum pada data asal |
| `kolom` | teks | Nama kolom yang berubah | baris | baris, harga_satuan, jenis_makanan, jumlah, keterangan, nama_pembeli, subtotal, tanggal, total, total_transaksi |
| `sebelum` | teks | Nilai sebelum perubahan | {"id_transaksi":"PJ-00119","tanggal":"2026-0… | Nilai kolom atau isi baris, boleh kosong |
| `sesudah` | teks | Nilai setelah perubahan | 40000 | Nilai kolom atau isi baris, boleh kosong |
| `alasan` | teks | Dasar tindakan | Duplikat identik, satu salinan dipertahankan | Teks bebas, tidak kosong |

### [pengeluaran_primer_review.csv](../data-science/datasets/interim/pengeluaran_primer_review.csv)

Primer dari percakapan WhatsApp Pak Tommy dengan Meta AI · 2026-11-27 · 13 baris

Tanggal belanja tidak terlihat. Tim menafsirkan 13.5 sebagai Rp13.500 dan 24,5 sebagai Rp24.500. Satuan ribuan perlu dikonfirmasi.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | AG-001 | AG diikuti tanda hubung dan angka |
| `tanggal` | teks | Tanggal transaksi | (kosong) | Kosong pada seluruh baris |
| `keterangan` | teks | Barang atau biaya yang dibayar | Lele | Ayam, Cadar, Jeeuk, Lele, Nila, Parkir, Puyuh, Racik, Sapi, Tempe |
| `total` | bilangan bulat | Nominal satu catatan | 28000 | Lebih dari nol |
| `tanggal_asli` | teks | Tulisan tanggal dari sumber | (kosong) | Kosong pada seluruh baris |
| `status_review` | teks | Hal yang perlu dikonfirmasi dengan pemilik | Perlu konfirmasi tanggal dan satuan ribuan | Catatan konfirmasi tanggal, nominal atau ejaan |
| `sumber_data` | teks | Asal transaksi | primer | primer |

### [pengeluaran_sintetis_candidate.csv](../data-science/datasets/interim/pengeluaran_sintetis_candidate.csv)

Sintetis dari simulasi tim · 2026-11-27 · 457 baris

Hasil sementara sebelum validasi. Isinya sama dengan versi bersih pada revisi ini. Gunakan versi bersih untuk analisis.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | PG-00001 | PG diikuti tanda hubung dan angka |
| `tanggal` | tanggal | Tanggal transaksi | 2026-08-01 | YYYY-MM-DD dari 2026-08-01 sampai 2026-10-31 |
| `keterangan` | teks | Barang atau biaya yang dibayar | Bumbu racik | Ayam, Bahan donat, Beras, Bumbu racik, Jeruk, Kemasan, Lele, Minyak goreng, Nila, Parkir, Sapi, Sayuran, Telur, Tempe, Tidak tercatat |
| `total` | bilangan bulat | Nominal satu catatan | 11500 | Lebih dari nol |
| `sumber_data` | teks | Asal transaksi | sintetis | sintetis |

### [pengeluaran_sintetis_karantina.csv](../data-science/datasets/interim/pengeluaran_sintetis_karantina.csv)

Sintetis dari simulasi tim · 2026-11-27 · 7 baris

Baris yang gagal pemeriksaan. Jangan masukkan ke rekap.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | PG-00007 | PG diikuti tanda hubung dan angka (duplikat mungkin ada) |
| `tanggal` | teks | Tanggal transaksi | 2026-08-02 | Format sumber, bisa tidak sah, boleh kosong |
| `keterangan` | teks | Barang atau biaya yang dibayar | Lele | Nilai asli sebelum validasi, termasuk kesalahan penulisan |
| `total` | teks | Nominal satu catatan | -35000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |

### [penjualan_primer_review.csv](../data-science/datasets/interim/penjualan_primer_review.csv)

Primer dari percakapan WhatsApp Pak Tommy dengan Meta AI · 2026-11-27 · 11 baris

Catatan 7 September tidak menyebut tahun atau rincian menu. Ejaan Shopee tidak membuktikan kanal ShopeeFood.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `no` | teks | Nomor catatan | AS-001 | AS diikuti tanda hubung dan angka |
| `tanggal` | teks | Tanggal transaksi | (kosong) | Kosong pada seluruh baris |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | Shopee | Nama atau kanal sesuai catatan awal |
| `jenis_makanan` | teks | Menu pada baris nota | (kosong) | Kosong pada seluruh baris |
| `total` | bilangan bulat | Nominal satu catatan | 10000 | Lebih dari nol |
| `tanggal_asli` | teks | Tulisan tanggal dari sumber | Senin 07 sept | Senin 07 sept |
| `status_review` | teks | Hal yang perlu dikonfirmasi dengan pemilik | Perlu konfirmasi tanggal lengkap dan rincian… | Catatan konfirmasi tanggal, nominal atau ejaan |
| `sumber_data` | teks | Asal transaksi | primer | primer |

### [penjualan_sintetis_candidate.csv](../data-science/datasets/interim/penjualan_sintetis_candidate.csv)

Sintetis dari simulasi tim · 2026-11-27 · 2.573 baris

Hasil sementara sebelum validasi. Isinya sama dengan versi bersih pada revisi ini. Gunakan versi bersih untuk analisis.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id_transaksi` | teks | Nomor nota, dapat berulang untuk menu berbeda | PJ-00001 | PJ- dan lima angka |
| `tanggal` | tanggal | Tanggal transaksi | 2026-08-01 | YYYY-MM-DD dari 2026-08-01 sampai 2026-10-31 |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | ShopeeFood | GoFood, ShopeeFood, Pembeli tanpa nama, atau Pelanggan diikuti tiga angka |
| `jenis_makanan` | teks | Menu pada baris nota | Soto ayam pisah | Salah satu nama di referensi menu |
| `jumlah` | bilangan bulat | Banyaknya unit pada baris ini | 1 | Positif, 1 sampai 4 dalam data ini |
| `harga_satuan` | bilangan bulat | Harga per unit dalam rupiah | 13000 | Positif, sesuai harga menu |
| `subtotal` | bilangan bulat | Nilai satu baris nota | 13000 | Jumlah × harga satuan |
| `id_detail` | teks | Kode baris dalam nota | PJ-00001-01 | ID nota diikuti nomor urut, unik |
| `total_transaksi` | bilangan bulat | Nilai seluruh nota, diulang pada setiap rincian | 13000 | Jumlah subtotal per ID nota |
| `sumber_data` | teks | Asal transaksi | sintetis | sintetis |

### [penjualan_sintetis_karantina.csv](../data-science/datasets/interim/penjualan_sintetis_karantina.csv)

Sintetis dari simulasi tim · 2026-11-27 · 78 baris

Baris yang gagal pemeriksaan. Jangan masukkan ke rekap.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id_transaksi` | teks | Nomor nota, dapat berulang untuk menu berbeda | PJ-00044 | PJ- dan lima angka |
| `tanggal` | teks | Tanggal transaksi | 2026-08-05 | Format sumber, bisa tidak sah, boleh kosong |
| `nama_pembeli` | teks | Penanda pembeli atau kanal pesanan | Pelanggan 100 | Nilai asli sebelum validasi, termasuk kesalahan penulisan |
| `jenis_makanan` | teks | Menu pada baris nota | sotto ayam pisah | Nilai asli sebelum validasi, termasuk kesalahan penulisan, boleh kosong |
| `jumlah` | teks | Banyaknya unit pada baris ini | 1 | Angka 0 sampai 4, nol tidak lolos validasi, boleh kosong |
| `harga_satuan` | teks | Harga per unit dalam rupiah | 13000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |
| `subtotal` | teks | Nilai satu baris nota | 13000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |
| `id_detail` | teks | Kode baris dalam nota | PJ-00044-01 | Kode rincian dari sumber, belum tentu unik, boleh kosong |
| `total_transaksi` | teks | Nilai seluruh nota, diulang pada setiap rincian | 16000 | Nominal mentah, termasuk format Rp, titik atau rb. Periksa sebelum dijumlahkan, boleh kosong |

### [reject_log.csv](../data-science/datasets/interim/reject_log.csv)

Audit transaksi sintetis · 2026-11-27 · 42 baris

Satu baris per ID yang ditolak. Satu nota dapat mencakup beberapa baris karantina.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `dataset` | teks | Kelompok data yang diperiksa | penjualan_sintetis | pengeluaran_sintetis, penjualan_sintetis |
| `id` | teks | ID catatan sumber | PJ-00044 | ID yang tercantum pada data asal |
| `alasan` | teks | Dasar tindakan | Rincian ID/menu hilang atau menu tidak diken… | Nominal kosong atau tidak positif, Rincian ID/menu hilang atau menu tidak dikenali, Tanggal kosong, tidak sah, atau di luar periode, Tanggal tidak dapat dipulihkan atau konflik |

## Pesan untuk klasifikasi intent

Tim menulis 840 pesan sintetis. Gunakan train untuk melatih, validation untuk memilih konfigurasi, dan test untuk evaluasi akhir. Variasi saat pelatihan tidak menambah baris CSV. [Pedoman label](../data-science/datasets/intent/README.md) dan [pembagian skenario](../data-science/datasets/intent/SPLIT.md).

### [intent_test.csv](../data-science/datasets/intent/intent_test.csv)

Pesan sintetis buatan tim · 2026-11-28 · 144 baris

Skenario uji terpisah dari pelatihan. Hasil belum mewakili percakapan nyata.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SYN-PM-175 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Di teras tadi laku empat mangkuk bubur ayam,… | Teks bebas, tidak kosong |
| `intent` | teks | Tujuan pesan | pemasukan | di_luar_konteks, pemasukan, pengeluaran, rekap |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | pm_v2_sesi_teras | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | test | test |

### [intent_train.csv](../data-science/datasets/intent/intent_train.csv)

Pesan sintetis buatan tim · 2026-11-28 · 608 baris

Contoh latih dapat berbagi skenario. Bahasa pengguna dapat berbeda.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SYN-PM-001 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Tadi dua soto ayam dibayar tunai Rp26.000, c… | Teks bebas, tidak kosong |
| `intent` | teks | Tujuan pesan | pemasukan | di_luar_konteks, pemasukan, pengeluaran, rekap |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | pm_soto_tunai | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | train | train |

### [intent_validation.csv](../data-science/datasets/intent/intent_validation.csv)

Pesan sintetis buatan tim · 2026-11-28 · 88 baris

Untuk memilih konfigurasi. Jangan gunakan untuk melaporkan hasil uji akhir.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SYN-PM-041 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Hasil pesanan acara komunitas sudah masuk 31… | Teks bebas, tidak kosong |
| `intent` | teks | Tujuan pesan | pemasukan | di_luar_konteks, pemasukan, pengeluaran, rekap |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | pm_pesanan_komunitas | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | validation | validation |

## Ulasan dan peninjauan label

Lima CSV sentimen berisi 1.096 baris. Skrip pelatihan v6 menambahkan 24 contoh sintetis ke 892 contoh latih saat dijalankan. Berkas audit tidak dihitung ulang sebagai data latih. Lihat [asal ulasan dan ketentuan penggunaan](../data-science/datasets/sentiment/README.md#sumber-dan-atribusi).

### [excluded_actual_reviews.csv](../data-science/datasets/sentiment/excluded_actual_reviews.csv)

Publik dari Google Maps · 2026-12-06 · 1 baris

Pengulas belum mencoba makanan. Contoh ini tidak masuk pengujian.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | GM-022 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Bintang lima walau aku blm coba | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | exclude | exclude |
| `source` | teks | Asal ulasan | google_maps | google_maps |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | 5 | 1 sampai 5 atau kosong |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | GM-022 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | external_test | external_test |
| `reason` | teks | Alasan keputusan peninjau | Pengulas menyatakan belum mencoba makanan, b… | Teks bebas, tidak kosong |

### [label_review_log.csv](../data-science/datasets/sentiment/label_review_log.csv)

Audit ulasan sintetis dan publik SmSA · 2026-12-11 · 227 baris

Hanya mencatat keputusan peninjauan. Jangan gunakan sebagai kumpulan ulasan tambahan.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SYN-0026 | Kode unik dalam berkas |
| `split` | teks | Bagian data | train | test, train, validation |
| `action` | teks | Tindakan saat meninjau label | revise_synthetic | add_public, exclude_public, revise_synthetic |
| `reason` | teks | Alasan keputusan peninjau | Memperjelas polaritas tanpa mengubah label | Teks bebas, tidak kosong |
| `old_text` | teks | Teks sebelum peninjauan | Tempat kecil, tapi bersih dan tidak pengap. | Teks bebas, tidak kosong |
| `new_text` | teks | Teks setelah peninjauan | Tempatnya bersih dan tidak pengap, nyaman bu… | Teks bebas, tidak kosong |

### [public_provenance.csv](../data-science/datasets/sentiment/public_provenance.csv)

Publik dari SmSA, IndoNLU · 2026-12-06 · 400 baris

Riwayat sumber mencakup kandidat yang tidak terpilih. Cocokkan ID dengan CSV akhir.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SMSA-TR-03724 | Kode unik dalam berkas |
| `source_id` | teks | Kode baris dalam sumber publik | T3724 | Kode unik dalam berkas |
| `split` | teks | Bagian data | validation | test, train, validation |
| `text_type` | teks | Cakupan kutipan | full | excerpt, full |
| `original_label` | teks | Label bahasa Inggris dari sumber | positive | negative, positive |
| `original_text` | teks | Teks lengkap dari sumber | aneka makanan lezat yang menggugah selera di… | Teks bebas, tidak kosong |

### [sentiment_challenge_test.csv](../data-science/datasets/sentiment/sentiment_challenge_test.csv)

Sintetis buatan tim · 2026-12-06 · 40 baris

Uji negasi dan bahasa informal. Proporsi kelas sengaja seimbang.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | CHL-031 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Dagingnya seret banget sampai susah dikunyah… | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | negatif | negatif, positif |
| `source` | teks | Asal ulasan | synthetic_challenge | synthetic_challenge |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | (kosong) | Kosong pada seluruh baris |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | CHL-031 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | challenge_test | challenge_test |

### [sentiment_external_test.csv](../data-science/datasets/sentiment/sentiment_external_test.csv)

Publik dari Google Maps (43) dan GoFood (7) · 2026-12-06 · 50 baris

Uji terpisah dengan satu ulasan negatif. Hasil untuk keluhan masih terbatas.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | GF-005 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Mantab,enakbgt ternyata,mau pesan lagi ah bs… | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | positif | negatif, positif |
| `source` | teks | Asal ulasan | gofood | gofood, google_maps |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | 5 | 1 sampai 5 atau kosong |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | GF-005 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | external_test | external_test |

### [sentiment_test.csv](../data-science/datasets/sentiment/sentiment_test.csv)

Publik dari SmSA, IndoNLU · 2026-12-06 · 56 baris

Uji akhir pada ulasan berlabel jelas. Tidak mengukur kepuasan pelanggan warung.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SMSA-TR-06465 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | makanan nya enak , suasana nya juga lumayan … | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | positif | negatif, positif |
| `source` | teks | Asal ulasan | public_smsa | public_smsa |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | (kosong) | Kosong pada seluruh baris |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | SMSA-TR-06465 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | test | test |

### [sentiment_train.csv](../data-science/datasets/sentiment/sentiment_train.csv)

800 ulasan sintetis tim dan 92 ulasan publik SmSA · 2026-12-06 · 892 baris

Contoh sintetis mendominasi pelatihan.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SYN5-SOTO-02-3-P | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | Isi soto ayam pisah lebih banyak dari yang k… | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | positif | negatif, positif |
| `source` | teks | Asal ulasan | synthetic | public_smsa, synthetic |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | (kosong) | Kosong pada seluruh baris |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | SYN5-SOTO-02 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | train | train |

### [sentiment_validation.csv](../data-science/datasets/sentiment/sentiment_validation.csv)

Publik dari SmSA, IndoNLU · 2026-12-06 · 58 baris

Untuk memilih konfigurasi pada dua kelas sentimen. Tidak mencakup kelas netral.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `id` | teks | Kode contoh | SMSA-TR-09872 | Kode unik dalam berkas |
| `text` | teks | Isi pesan atau ulasan | pelayanan jelek . makanan tidak enak . harga… | Teks bebas, tidak kosong |
| `sentiment` | teks | Penilaian terhadap pengalaman pelanggan | negatif | negatif, positif |
| `source` | teks | Asal ulasan | public_smsa | public_smsa |
| `rating` | bilangan bulat opsional | Bintang dari platform jika tersedia | (kosong) | Kosong pada seluruh baris |
| `group_id` | teks | Kelompok contoh serupa yang harus tetap dalam satu bagian data | SMSA-TR-09872 | Kode kelompok, boleh berulang |
| `split` | teks | Bagian data | validation | validation |

## Laporan pengolahan transaksi

### [assessment_summary.csv](../data-science/reports/assessment_summary.csv)

Pemeriksaan catatan primer, menu dan transaksi sintetis · 2026-11-27 · 5 baris

Ringkasan awal per berkas, sebelum perbaikan.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `dataset` | teks | Kelompok data yang diperiksa | penjualan_sintetis | menu, pengeluaran_primer, pengeluaran_sintetis, penjualan_primer, penjualan_sintetis |
| `baris` | bilangan bulat | Jumlah baris awal | 2694 | Nol atau lebih |
| `kolom` | bilangan bulat | Jumlah kolom sumber | 9 | Nol atau lebih |
| `sel_kosong` | bilangan bulat | Jumlah sel tanpa nilai | 62 | Nol atau lebih |
| `duplikat_identik` | bilangan bulat | Jumlah salinan identik di luar baris pertama | 43 | Nol atau lebih |

### [cleaning_summary.csv](../data-science/reports/cleaning_summary.csv)

Pembersihan transaksi sintetis · 2026-11-27 · 2 baris

Hitung baris dan ID secara terpisah karena satu nota dapat berisi beberapa menu.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `dataset` | teks | Kelompok data yang diperiksa | Penjualan sintetis | Pengeluaran sintetis, Penjualan sintetis |
| `baris_raw` | bilangan bulat | Baris sebelum pembersihan | 2694 | Nol atau lebih |
| `duplikat_dihapus` | bilangan bulat | Salinan identik yang dibuang | 43 | Nol atau lebih |
| `baris_karantina` | bilangan bulat | Baris yang dipisahkan untuk ditinjau | 78 | Nol atau lebih |
| `baris_clean` | bilangan bulat | Baris yang lolos pembersihan | 2573 | Nol atau lebih |
| `id_raw` | bilangan bulat | Jumlah ID berbeda pada data awal | 1183 | Nol atau lebih |
| `id_clean` | bilangan bulat | Jumlah ID berbeda pada data bersih | 1148 | Nol atau lebih |

### [validation_report.csv](../data-science/reports/validation_report.csv)

Validasi transaksi sintetis terhadap referensi menu · 2026-11-27 · 28 baris

Satu baris per aturan. Cakupannya berbeda dari pengujian API dan model.

| Kolom | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `pemeriksaan` | teks | Aturan yang diuji | Penjualan: tidak kosong | Teks bebas, tidak kosong |
| `lulus` | boolean | Apakah data memenuhi aturan | True | True atau False |

## [validation_report.json](../data-science/datasets/sentiment/validation_report.json)

Audit ulasan publik dan sintetis · 2026-12-06 · Satu objek yang merangkum 1.096 ulasan. Pemeriksaan otomatis tidak menjamin semua label benar.

| Kunci | Tipe | Arti | Contoh | Nilai yang diizinkan |
| --- | --- | --- | --- | --- |
| `version` | teks | Versi data | "V6-clear-polarity" | Nama versi |
| `total_rows` | bilangan bulat | Jumlah ulasan | 1096 | Nol atau lebih |
| `development_rows` | bilangan bulat | Jumlah latih, validasi dan uji utama | 1006 | Nol atau lebih |
| `splits` | objek | Statistik per bagian data | {"train": {"rows": 892, "labels":… | Nama kelompok dan rincian hitungan |
| `duplicate_id` | bilangan bulat | ID berulang | 0 | Nol atau lebih |
| `duplicate_normalized_text` | bilangan bulat | Teks berulang setelah normalisasi | 0 | Nol atau lebih |
| `group_ids_crossing_splits` | bilangan bulat | Kelompok lintas bagian | 0 | Nol atau lebih |
| `missing_text` | bilangan bulat | Teks kosong | 0 | Nol atau lebih |
| `valid_labels` | boolean | Keabsahan label | true | true atau false |
| `schema_consistent` | boolean | Kesamaan struktur kolom | true | true atau false |
| `public_provenance_consistent` | boolean | Kecocokan sumber publik | true | true atau false |
| `public_provenance_counts` | objek | Jumlah menurut asal teks | {"train": {"excerpt": 73, "full":… | Nama kelompok dan rincian hitungan |
| `similarity` | objek | Kemiripan teks lintas bagian | {"method": "TF-IDF character ngra… | Metode, ambang dan skor 0 sampai 1, hasil uji dan pasangan |
| `review_actions` | objek | Jumlah tindakan peninjau | {"revise_synthetic": 17, "exclude… | Nama kelompok dan rincian hitungan |
| `input_sha256` | objek | Sidik berkas masukan | {"sentiment_train.csv": "c559f7be… | Nama berkas dan hash 64 digit heksadesimal |
| `output_sha256` | objek | Sidik berkas keluaran | {"sentiment_train.csv": "ec814aec… | Nama berkas dan hash 64 digit heksadesimal |
| `limitations` | daftar | Batas penafsiran hasil | ["Conservative selection and targ… | Nol atau lebih entri |
