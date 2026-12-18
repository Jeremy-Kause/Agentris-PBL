# Analisis penjualan Agentris

Dari akar repo, jalankan dengan Python 3.12 atau 3.13 dalam lingkungan virtual.

```sh
python -m pip install -r data-science/dashboard/requirements.txt
python -m streamlit run data-science/dashboard/app.py
python -m unittest discover -s data-science/dashboard -v
```

## Membaca angka

Dasbor ini membaca [penjualan simulasi](../datasets/processed/penjualan_sintetis_clean.csv) atau satu unggahan. Data tidak tersambung ke akun warung. Untuk Agustus sampai Oktober 2026, 2.573 rincian menghasilkan 1.148 nota, omzet Rp26.490.000 dan rata-rata Rp23.075. Teh es terjual 350 unit. Khusus Oktober, soto ayam memimpin dengan 115 unit dan omzet seluruh menu Rp8.501.500.

Kedua tanggal batas ikut dihitung. Jika menu dipilih, hanya subtotal menu itu yang masuk omzet. Pembaginya adalah jumlah nota berbeda yang memuat menu terpilih. Rata-rata dibulatkan ke rupiah terdekat, dengan setengah dibulatkan ke atas. Peringkat mengikuti [kontrak dasbor](../../docs/DASHBOARD_CONTRACT.md). Porsi menunjukkan persentase omzet setelah filter. Tanpa pilihan, semua kategori ikut.

## Mengganti data

Buka panel samping, unduh CSV simulasi sebagai contoh, lalu unggah CSV UTF-8 berkoma atau XLSX (lembar pertama). Maksimal 5 MB dan 50.000 baris. Gunakan data anonim yang diizinkan untuk diproses di server. Hapus unggahan untuk kembali ke simulasi. Hanya data contoh yang masuk cache bersama.

Gunakan sembilan kolom [penjualan bersih](../docs/data_dictionary.md) selain `sumber_data` yang opsional. Tulis tanggal YYYY-MM-DD. Nominal dalam rupiah bulat tanpa pemisah. Setiap ID detail harus unik dan setiap nota harus lengkap. Masukkan `Umum`, `GoFood`, atau `ShopeeFood` pada `nama_pembeli`. Seperti pada simulasi, penanda lain masuk Umum. Unggah data primer dan sintetis secara terpisah.

Kolom tambahan berikut hanya untuk unggahan. Gunakan nilai yang sama pada semua baris satu nota.

| Kolom | Isi | Contoh | Tampilan |
| --- | --- | --- | --- |
| metode_bayar | Teks sesuai cara bayar yang tercatat | QRIS | Filter dan porsi omzet per metode |
| jam | Jam lokal 0 sampai 23 atau HH:MM | 09:15 | Jumlah nota unik menurut hari dan jam |

Kosongkan pilihan filter untuk menampilkan semua nilai. Jika satu kolom opsional tidak tersedia, hilangkan kolom itu dari berkas. Jangan mengisi nilai perkiraan.
