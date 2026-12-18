// Pilihan cepat nama item di form pengeluaran (teks UI, bukan data transaksi).
export const EXPENSE_QUICK_ITEMS = [
  'Beras',
  'Ayam',
  'Telur',
  'Sayuran',
  'Minyak goreng',
  'Kemasan',
]

// Contoh kalimat untuk mencatat lewat chat.
export const CHAT_EXAMPLES = {
  pemasukan: 'Terjual 3 soto ayam & 2 teh es',
  pengeluaran: 'Belanja ayam 2 kg 74rb',
}

// Contoh kalimat di halaman Panduan. Sudah dicek dikenali model intent dengan keyakinan >= 0,77.
export const GUIDE_CHAT_EXAMPLES = [
  {
    label: 'Penjualan',
    items: ['Terjual 3 soto ayam dan 2 teh es', 'Laku 2 nasi goreng telur', 'Kemarin terjual 5 soto ayam'],
  },
  {
    label: 'Belanja dan biaya',
    items: ['Belanja ayam 2 kg 74rb', 'Beli gas elpiji 22 ribu', 'Bayar listrik 150rb'],
  },
]

// Contoh perintah yang bisa diklik di jendela chatbot.
export const CHAT_SUGGESTIONS = [
  CHAT_EXAMPLES.pemasukan,
  CHAT_EXAMPLES.pengeluaran,
  'Rekap pemasukan hari ini',
  'Pengeluaran bulan ini berapa?',
]
