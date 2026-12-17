# Kesepakatan angka dasbor Agentris

Untuk melihat hasil September, pilih **Custom** dari 1 sampai 30 September. Pada data simulasi, kartu harus menampilkan pemasukan Rp8.795.500, pengeluaran Rp3.051.500, dan **Sisa Pemasukan** Rp5.744.000. Jika saat ini September, pilihan **Bulan Ini** menghasilkan rentang yang sama.

Dokumen ini menjadi acuan Data Science (DS) dan Full-Stack (FS) untuk [lima pertanyaan bisnis](../data-science/README.md). DS memeriksa sumber data, rumus, dan hasil pembanding. FS menerapkan definisi yang sama pada API, kartu, grafik, dan filter. Jika angkanya berbeda, telusuri tanggal dan ID transaksi sebelum memakai angka tersebut dalam laporan.

## Sumber dan satuan

[Dasbor web](../apps/client/src/hooks/useDashboard.js) membaca rincian dari `GET /api/catatan`. [API dasbor](../apps/server/src/services/Dashboard/docs/README.md) menghitung ringkasan dari PostgreSQL. Keduanya harus cocok untuk periode dan isi database yang sama. CSV hanya dipakai sebagai pembanding saat pengujian.

Hitung dalam rupiah bulat. Hanya transaksi yang sudah tersimpan yang masuk ke rekap. Draf chat belum masuk. Setelah koreksi, gunakan nilai terakhir yang tersimpan. Transaksi yang sudah dihapus tidak ikut dihitung.

| Angka | Aturan |
| --- | --- |
| Pemasukan (PB-01) | Jumlahkan subtotal tiap rincian penjualan. Subtotal adalah jumlah unit dikali harga satuan saat transaksi. Di API dasbor, jumlahkan `totalTransaksi` sekali per nota. Kedua cara harus memberikan nilai yang sama. |
| Pengeluaran (PB-02) | Jumlahkan `total` setiap catatan pengeluaran sekali. Dua belanja dengan nominal sama dan ID berbeda tetap dihitung dua kali. |
| Sisa Pemasukan (PB-03) | Kurangi pemasukan dengan pengeluaran yang tercatat pada periode yang sama. Dasbor dan Riwayat menampilkan nilai `balance.selisih` dari perhitungan ini. Angka negatif berarti pengeluaran melebihi pemasukan. Saldo awal, persediaan, dan biaya yang belum dicatat tidak masuk dalam hitungan. |
| Total dan rata-rata nota | Hitung ID nota penjualan unik. Bagi pemasukan dengan jumlah nota, lalu bulatkan ke rupiah terdekat. Nilai setengah rupiah dibulatkan ke atas. Tanpa nota, keduanya bernilai nol. |
| Hari teramai (PB-04) | Hitung nota penjualan unik per tanggal. Sertakan semua tanggal dengan jumlah tertinggi. Jika lebih dari tiga, tampilan meringkas sisanya. Tanpa penjualan, daftar tanggal kosong. |
| Menu terlaris (PB-05) | Kelompokkan berdasarkan nama menu yang tersimpan. Jumlahkan unit terjual, lalu urutkan dari terbanyak. Jika sama, dahulukan omzet menu yang lebih tinggi, lalu nama secara alfabetis. Ambil maksimal lima menu. |

**Contoh satu nota.** Dua soto ayam seharga Rp10.000 per porsi dan satu teh es seharga Rp3.000 menghasilkan satu nota Rp23.000. Jika belanja hari itu Rp30.000, kartu **Sisa Pemasukan** menampilkan -Rp7.000. Artinya, pengeluaran hari itu melebihi pemasukan sebesar Rp7.000. Menghitung total nota pada kedua baris akan menggandakan pemasukan.

## Periode dan grafik

Gunakan tanggal transaksi (`tanggal`) dengan kedua batas ikut dihitung. Hari ini mengikuti WIB (Asia/Jakarta). Untuk rentang kustom, kirim dua tanggal kalender yang valid dalam format `YYYY-MM-DD`. API dasbor menolak tanggal awal setelah tanggal akhir.

| Pilihan | Rentang | Grafik pemasukan dan pengeluaran |
| --- | --- | --- |
| Hari Ini | Hari ini | Batang per waktu pencatatan |
| 7 Hari Terakhir | Enam hari lalu sampai hari ini | Batang per hari |
| Bulan Ini | Tanggal 1 sampai hari terakhir bulan berjalan dalam WIB | Area per hari, 28 sampai 31 titik |
| Tahun Ini | 1 Januari sampai hari ini | Batang per bulan |
| Custom | Tanggal awal sampai akhir | Satu hari per waktu pencatatan, 2-14 hari batang harian, 15-62 hari area harian, mulai 63 hari batang bulanan |

**Bulan Ini** mengikuti kalender pada dasbor, riwayat, dan ulasan. Misalnya, pada 15 Februari 2024 rentangnya 1-29 Februari. Pada 15 Februari 2026 rentangnya 1-28 Februari. Tanggal di bulan sebelumnya dan sesudahnya tidak ikut dihitung. Tanggal mendatang dalam bulan berjalan tetap masuk dalam rentang. Jika belum ada catatan, grafik menampilkan nol untuk tanggal tersebut. Untuk membatasi rekap sampai hari ini, gunakan **Custom**.

Untuk satu hari, kelompokkan jam pencatatan (`createdAt`) dalam WIB. Pagi mencakup 00.00-10.59, siang 11.00-14.59, sore 15.00-17.59, dan malam 18.00-23.59. CSV tidak menyimpan jam penjualan. Jam impor tidak dapat menunjukkan jam ramai warung.

Jumlah semua titik tiap seri harus sama dengan kartu masing-masing, termasuk untuk bulan pertama dan terakhir yang hanya terpilih sebagian. Hari atau bulan tanpa transaksi bernilai nol. Untuk satu hari tanpa transaksi, grafik kosong. Angka ringkas di sumbu hanya membantu membaca skala. Lihat nominal lengkap pada detail titik.

Pada grafik menu, batang terpanjang mewakili menu terlaris. Panjang batang lain dihitung dari unit menu dibagi unit tertinggi, dikali 100 lalu dibulatkan. Misalnya, 327 soto ayam dibandingkan 350 teh es menghasilkan batang 93%. Angka ini menunjukkan perbandingan dengan teh es, bukan pangsa seluruh penjualan.

## Bukti pengujian lokal

Sumber uji berupa [penjualan](../data-science/datasets/processed/penjualan_sintetis_clean.csv), [pengeluaran](../data-science/datasets/processed/pengeluaran_sintetis_clean.csv), dan [referensi menu](../data-science/datasets/reference/referensi_menu.csv). Data transaksi Agustus-Oktober 2026 bersifat **sintetis**. Hasil berikut hanya berlaku untuk simulasi ini.

| Periode | Pemasukan | Pengeluaran | Sisa Pemasukan | Nota | Rata-rata per nota |
| --- | ---: | ---: | ---: | ---: | ---: |
| Agustus | Rp9.193.000 | Rp3.879.000 | Rp5.314.000 | 396 | Rp23.215 |
| September | Rp8.795.500 | Rp3.051.500 | Rp5.744.000 | 367 | Rp23.966 |
| Oktober | Rp8.501.500 | Rp3.691.500 | Rp4.810.000 | 385 | Rp22.082 |
| **Seluruh periode** | **Rp26.490.000** | **Rp10.622.000** | **Rp15.868.000** | **1.148** | **Rp23.075** |

Pada 7, 10, 11, dan 16 Oktober masing-masing tercatat 20 nota. Lima menu teratas selama tiga bulan adalah Teh es (350), Soto ayam (327), Jeruk es (258), Soto sapi (200), dan Pecel lele (162). Jika filter diubah ke Oktober saja, Soto ayam menempati urutan pertama dengan 115 unit.

### Cara mengulang pemeriksaan

Dari akar repositori, gunakan Node.js 22 atau lebih baru dan Python 3.10 atau lebih baru dengan perintah `python`. [Skrip Python](../data-science/tests/dashboard_reference.py) memeriksa ID, tanggal, harga simulasi, jumlah unit, subtotal, dan konsistensi nota. [Pengujian JavaScript](../data-science/tests/dashboard_contract.mjs) membandingkan hasilnya dengan fungsi yang dipakai aplikasi.

```sh
node data-science/tests/dashboard_contract.mjs
```

Untuk menguji integrasi, jalankan server dari branch yang sama dengan database demo terpisah yang berisi salinan CSV beserta ID aslinya. Atur `DASHBOARD_EMAIL` dan `DASHBOARD_PASSWORD` di lingkungan terminal untuk akun demo. Port bawaan 3000 dapat diganti lewat `DASHBOARD_PORT`. Jangan simpan kredensial di repositori.

```sh
node data-science/tests/dashboard_contract.mjs --api
```

Hasil uji lokal pada 17 Desember 2026 mencakup 106 rentang, termasuk setiap hari selama 92 hari, pergantian bulan, batas 14/15 dan 62/63 hari, rentang 27 bulan, serta satu hari kosong. Seluruh rentang cocok. Mode API mencocokkan 2.573 rincian penjualan dan 457 pengeluaran per ID serta memeriksa tiga permintaan tanggal yang harus ditolak. Enam skenario tambahan memeriksa batas bulan dan jumlah titik grafik untuk Februari biasa, Februari kabisat, bulan 30 dan 31 hari, serta pergantian bulan dan tahun dalam WIB. Uji terpisah memeriksa pergantian tahun WIB, batas jam, sisa pemasukan negatif, dan pembulatan.

Pengujian ini membaca transaksi yang sudah tersimpan. Alur membuat, mengubah, dan menghapus transaksi lewat chat atau formulir masih perlu diuji saat integrasi akhir. Ulangi pemeriksaan dengan bukti transaksi asli sebelum memakai rekap untuk keputusan warung.
