import {
  History,
  LayoutDashboard,
  MessageCircle,
  NotebookPen,
  UserPlus,
} from 'lucide-react'
import catatImage from '@/assets/panduan/catat.webp'
import chatImage from '@/assets/panduan/chat.webp'
import dasborImage from '@/assets/panduan/dasbor.webp'
import riwayatImage from '@/assets/panduan/riwayat.webp'

// Teks panduan untuk pemilik warung: bahasa sehari-hari, tanpa istilah teknis.
// Tanda **...** ditampilkan tebal, dipakai untuk nama tombol dan menu.
export const GUIDE_SECTIONS = [
  {
    id: 'catat-chat',
    icon: MessageCircle,
    title: 'Catat lewat chat',
    summary: 'Cara paling cepat: tulis seperti mengirim pesan.',
    image: {
      src: chatImage,
      alt: 'Jendela chat berisi pesan "Terjual 3 soto ayam dan 2 teh es" dan catatan yang bisa diubah: menu dan jumlahnya, tanggal, pembeli, total, serta tombol Batal dan Simpan.',
    },
    steps: [
      'Ketuk tombol **Catat lewat chat** di pojok kanan bawah.',
      'Tulis seperti chat biasa, misalnya "terjual 3 soto ayam dan 2 teh es" atau "belanja ayam 2 kg 74rb".',
      'Cek catatan yang disiapkan: menu, jumlah, tanggal, pembeli, dan totalnya.',
      'Kalau ada yang salah, ubah langsung di catatan itu. Kalau sudah benar, tekan **Simpan**. Tidak jadi? Tekan **Batal**.',
    ],
    tips: [
      'Catatan baru tersimpan setelah kamu menekan **Simpan**.',
      'Kalau bukan hari ini, sebut harinya, misalnya "kemarin terjual 5 soto ayam".',
      'Tulis nama menu seperti di daftar menu, misalnya "teh es".',
    ],
    withExamples: true,
  },
  {
    id: 'catat-manual',
    icon: NotebookPen,
    title: 'Catat manual',
    summary: 'Pilih menu satu per satu tanpa mengetik.',
    image: {
      src: catatImage,
      alt: 'Halaman Catatan dengan Soto ayam dipilih 2 kali dan ringkasan pesanan 3 item senilai Rp 23.000 di bagian bawah.',
    },
    steps: [
      'Buka menu **Catat**. Pastikan tab **Pemasukan** yang aktif dan tanggalnya benar.',
      'Ketuk menu yang terjual. Ketuk lagi untuk menambah jumlahnya.',
      'Ketuk ringkasan **Pesanan** di bagian bawah untuk mengecek, lalu tekan **Konfirmasi Pesanan**.',
      'Untuk belanja atau biaya, pilih tab **Pengeluaran**, isi nama barang dan harganya, lalu tekan **Konfirmasi Pengeluaran**.',
    ],
  },
  {
    id: 'riwayat',
    icon: History,
    title: 'Lihat dan ubah transaksi',
    summary: 'Cek lagi catatan dan perbaiki kalau ada yang salah.',
    image: {
      src: riwayatImage,
      alt: 'Daftar Riwayat Transaksi dengan ikon pensil di samping setiap transaksi.',
    },
    steps: [
      'Buka menu **Riwayat**. Pilih periodenya di kanan atas, misalnya **Hari Ini** atau **Bulan Ini**.',
      'Ketuk ikon pensil di samping transaksi yang mau diubah.',
      'Perbaiki isinya, lalu tekan **Simpan Perubahan**.',
      'Untuk menghapus, tekan ikon tempat sampah di kiri bawah form tersebut.',
    ],
  },
  {
    id: 'dasbor',
    icon: LayoutDashboard,
    title: 'Membaca dasbor',
    summary: 'Ringkasan uang masuk, uang keluar, dan sisanya.',
    image: {
      src: dasborImage,
      alt: 'Bagian Ringkasan di Dasbor berisi Pemasukan, Pengeluaran, Sisa Pemasukan, dan grafik.',
    },
    steps: [
      'Pilih periode di samping **Ringkasan**, misalnya **Hari Ini**, **7 Hari Terakhir**, atau **Bulan Ini**.',
      '**Pemasukan** adalah uang dari penjualan. **Pengeluaran** adalah uang untuk belanja dan biaya.',
      '**Sisa Pemasukan** adalah pemasukan dikurangi pengeluaran.',
      'Grafik menunjukkan naik-turunnya pemasukan dan pengeluaran. **Top 5 Terlaris** menunjukkan menu yang paling laku.',
    ],
  },
  {
    id: 'akun-karyawan',
    icon: UserPlus,
    title: 'Tambah akun karyawan',
    summary: 'Supaya karyawan bisa ikut mencatat.',
    ownerOnly: true,
    steps: [
      'Ketuk lingkaran berisi inisial namamu di pojok kanan atas.',
      'Tekan **Tambah Akun Staf**, lalu isi nama, email, dan password karyawan.',
      'Berikan email dan password itu langsung ke karyawan. Karyawan bisa mencatat, tetapi tidak bisa mengubah menu atau akun.',
    ],
  },
]

export const TROUBLESHOOTING = [
  {
    problem: 'Chat tidak menjawab atau lama sekali',
    solution:
      'Tunggu sebentar, lalu kirim ulang pesannya. Kalau masih belum bisa, catat lewat menu **Catat**. Hasilnya sama saja.',
  },
  {
    problem: 'Chat tidak mengenali menu',
    solution:
      'Menu yang tidak dikenali ditandai kuning di catatan. Pilih menu yang benar dari daftar, atau hapus barisnya. Lain kali, tulis nama menu seperti di daftar menu, misalnya "teh es".',
  },
  {
    problem: 'Aplikasi lambat atau angka tidak muncul',
    solution: 'Periksa sinyal internet, lalu muat ulang halaman.',
  },
  {
    problem: 'Tiba-tiba diminta masuk lagi',
    solution:
      'Ini terjadi kalau aplikasi lama tidak dibuka. Masuk lagi dengan email dan password yang sama. Catatanmu tidak hilang.',
  },
  {
    problem: 'Muncul pesan "Terlalu banyak percobaan login"',
    solution: 'Tunggu 15 menit, lalu masuk lagi dengan password yang benar.',
  },
  {
    problem: 'Salah mencatat',
    solution: 'Buka **Riwayat**, lalu ubah atau hapus transaksinya.',
  },
  {
    problem: 'Lupa password',
    solution: 'Hubungi tim Agentris untuk dibantu.',
  },
]

export const ONBOARDING_STEPS = [
  {
    icon: MessageCircle,
    title: 'Catat cukup lewat chat',
    text: 'Ketuk **Catat lewat chat**, lalu tulis seperti biasa, misalnya "terjual 3 soto ayam". Cek catatannya, lalu tekan **Simpan**.',
  },
  {
    icon: NotebookPen,
    title: 'Atau pilih menu sendiri',
    text: 'Di menu **Catat**, ketuk menu yang terjual, lalu tekan **Konfirmasi Pesanan**. Belanja dicatat di tab **Pengeluaran**.',
  },
  {
    icon: LayoutDashboard,
    title: 'Lihat hasilnya',
    text: '**Dasbor** menunjukkan uang masuk, uang keluar, dan sisanya. Salah catat? Ubah di **Riwayat**. Langkah lengkapnya ada di **Panduan**, tombol tanda tanya di kanan atas.',
  },
]
