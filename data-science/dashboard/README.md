# Dashboard Analisis & Forecast Penjualan Agentris (Streamlit)

Dasbor analitik berbasis **Streamlit** milik tim Data Science untuk memantau performa penjualan sekaligus melihat prediksi kebutuhan porsi harian per menu Soto Batok & Penyetan Pak Tris. Aplikasi ini berjalan terpisah dari aplikasi web utama Agentris (`apps/client` dan `apps/server`) sehingga bisa dijalankan lokal secara langsung maupun di-deploy ke Streamlit Community Cloud tanpa mengubah kode Full-Stack.

## Menjalankan secara lokal

Dari akar repo, jalankan perintah berikut dengan Python 3.12 atau lebih baru:

```sh
python -m pip install -r data-science/dashboard/requirements.txt
python -m streamlit run data-science/dashboard/app.py
python -m unittest discover -s data-science/dashboard -v
```

Secara bawaan, dasbor Streamlit akan aktif di `http://localhost:8501`.

## Membaca data simulasi

Secara default, dasbor ini membaca [penjualan simulasi](../datasets/processed/penjualan_sintetis_clean.csv) untuk periode Agustus sampai Oktober 2026:

- 2.573 rincian penjualan dari 1.148 nota unik
- Total omzet Rp26.490.000 dengan rata-rata Rp23.075 per nota
- Menu terlaris keseluruhan: Teh es (350 unit)
- Khusus Oktober 2026: total omzet Rp8.501.500 dengan menu terlaris Soto ayam (115 unit)

Kedua tanggal batas ikut dihitung. Jika filter menu dipilih, hanya subtotal menu tersebut yang masuk ke omzet, dengan pembagi jumlah nota berbeda yang memuat menu terpilih. Pembulatan rata-rata memakai rupiah terdekat (setengah dibulatkan ke atas), dan urutan peringkat mengikuti [kontrak dasbor](../../docs/DASHBOARD_CONTRACT.md).

## Saran persiapan porsi harian per menu

Tab **Saran persiapan porsi** menampilkan perkiraan jumlah porsi bulat (`>= 0`) untuk membantu pemilik warung memperkirakan persiapan harian maupun rencana 7 hari ke depan dengan bahasa sederhana (tanpa istilah teknis evaluasi model). Tersedia filter kategori menu, opsi menyembunyikan/menampilkan menu dengan saran `0` porsi, grafik berlabel angka, serta tombol unduh CSV. Dokumentasi teknis evaluasi model (`Baseline MA-7` vs model ML dan uji ablasi) disimpan terpisah di [README Data Science](../README.md#model-forecast-penjualan-harian-per-menu-36) dan [laporan evaluasi](../reports/forecast_evaluation.json).

- Secara lokal, dasbor memuat artefak `apps/ai-service/models/forecast_model.joblib` jika sudah tersedia.
- Saat dijalankan di lingkungan tanpa file `.joblib` (seperti Streamlit Community Cloud karena `*.joblib` tidak di-commit ke Git), dasbor melatih model terpilih (`Random Forest Regressor (MAE)`) secara cepat dan ter-cache dari CSV penjualan bersih.

## Memperbarui data lewat unggahan berkas

Buka panel **Unggah atau ganti data penjualan (CSV / Excel)** di bagian atas halaman, unduh CSV contoh bila diperlukan, lalu unggah berkas CSV UTF-8 berkoma atau XLSX (lembar pertama) maksimal 5 MB dan 50.000 baris. Hapus unggahan untuk kembali ke data simulasi.

Gunakan sembilan kolom wajib [penjualan bersih](../../docs/DATA_DICTIONARY.md) (kolom `sumber_data` bersifat opsional): tanggal `YYYY-MM-DD`, nominal rupiah bulat positif tanpa pemisah, `id_detail` unik, dan total nota konsisten. Kanal `nama_pembeli` menerima `Umum`, `GoFood`, atau `ShopeeFood` (penanda lain masuk ke `Umum`). Unggah data primer dan sintetis secara terpisah.

Kolom opsional tambahan untuk unggahan (nilai harus seragam dalam satu nota):

| Kolom | Isi | Contoh | Tampilan |
| --- | --- | --- | --- |
| `metode_bayar` | Cara bayar yang tercatat | `QRIS` | Filter dan porsi omzet per cara bayar |
| `jam` | Jam lokal `0` sampai `23` atau `HH:MM` | `09:15` | Heatmap jumlah nota menurut hari dan jam |

## Deployment ke Streamlit Community Cloud

1. Setelah PR masuk ke `main`, buka [Streamlit Community Cloud](https://share.streamlit.io/) dan buat aplikasi dari repositori `alventendrawan123/agentris`, branch `main`, dengan entrypoint `data-science/dashboard/app.py`.
2. Dependensi dibaca otomatis dari `data-science/dashboard/requirements.txt`. Tidak perlu menambahkan kredensial database, API key, atau Secrets karena dasbor membaca CSV simulasi dan unggahan sementara per sesi.
3. Buka URL publiknya, cocokkan empat metrik utama, lalu uji filter Oktober 2026 dan tampilan ponsel sebelum mencantumkan tautannya di README.
