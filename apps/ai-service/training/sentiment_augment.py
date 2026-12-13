# Contoh ulasan sintetis seimbang untuk augmentasi saat training model sentimen.

import pandas as pd

_AUGMENTED_SCENARIOS: tuple[tuple[str, str, str, str], ...] = (
    # Negatif: negasi intensifier, biaya tambahan, stok habis, saji beda waktu, salah pesanan, staf pasif
    ("AUG-NEG-01", "AUG-NEG-01-1", "negatif", "Masakan di warung ini tidak enak sama sekali, kuahnya hambar."),
    ("AUG-NEG-01", "AUG-NEG-01-2", "negatif", "Sotonya tidak enak banget, bumbunya kurang terasa."),
    ("AUG-NEG-02", "AUG-NEG-02-1", "negatif", "Katanya paket hemat, tapi tambahan biaya baru keluar di nota akhir."),
    ("AUG-NEG-02", "AUG-NEG-02-2", "negatif", "Pelengkap dan minum dihitung terpisah mahal pas bayar di kasir."),
    ("AUG-NEG-03", "AUG-NEG-03-1", "negatif", "Datang pas jam makan tapi hampir semua lauk habis, jadi pulang cari tempat lain."),
    ("AUG-NEG-03", "AUG-NEG-03-2", "negatif", "Stok hidangan utama sudah kosong sebelum sore, terpaksa batal makan."),
    ("AUG-NEG-04", "AUG-NEG-04-1", "negatif", "Pesanan saya sudah selesai lama, punya teman baru keluar belakangan."),
    ("AUG-NEG-04", "AUG-NEG-04-2", "negatif", "Hidangan diantar terpisah terlalu lama, jadi kami makan tidak bersamaan."),
    ("AUG-NEG-05", "AUG-NEG-05-1", "negatif", "Catatan pesanan simpel masih keliru walau sudah diulang."),
    ("AUG-NEG-05", "AUG-NEG-05-2", "negatif", "Permintaan khusus tetap salah berulang kali."),
    ("AUG-NEG-06", "AUG-NEG-06-1", "negatif", "Komplain kami cuma didiamkan dan staf tidak merespons."),
    ("AUG-NEG-06", "AUG-NEG-06-2", "negatif", "Saat ada masalah pesanan, petugas mengabaikan keluhan pembeli."),
    # Positif: kemasan rapat, porsi habis disukai, kualitas konsisten, layanan sigap, akurat, harga jujur
    ("AUG-POS-01", "AUG-POS-01-1", "positif", "Bungkus kuah soto dibawa jauh naik motor aman tidak tumpah."),
    ("AUG-POS-01", "AUG-POS-01-2", "positif", "Kemasan penyetan rapat, dibawa pulang anti rembes dan rapi."),
    ("AUG-POS-02", "AUG-POS-02-1", "positif", "Sotonya gurih dan enak sekali, tidak mengecewakan sama sekali."),
    ("AUG-POS-02", "AUG-POS-02-2", "positif", "Pelayanannya ramah sekali dan harga sesuai daftar menu tanpa biaya kejutan."),
    ("AUG-POS-03", "AUG-POS-03-1", "positif", "Semua lauk habis bersih tak bersisa, keluarga sampai pesan tambah."),
    ("AUG-POS-03", "AUG-POS-03-2", "positif", "Hidangan ludes dalam sekejap dan rombongan pesan porsi tambahan."),
    ("AUG-POS-04", "AUG-POS-04-1", "positif", "Sudah langganan berminggu-minggu makan di sini, rasanya selalu konsisten."),
    ("AUG-POS-04", "AUG-POS-04-2", "positif", "Sudah bolak-balik beli tiap pekan, kualitas bumbunya tidak pernah berubah."),
    ("AUG-POS-05", "AUG-POS-05-1", "positif", "Pesanan rombongan datang bersamaan dalam keadaan masih hangat."),
    ("AUG-POS-05", "AUG-POS-05-2", "positif", "Permintaan khusus soal sambal dan level pedas semuanya pas dan akurat."),
    ("AUG-POS-06", "AUG-POS-06-1", "positif", "Begitu ada pesanan kurang, pelayan langsung sigap mengganti dengan ramah."),
    ("AUG-POS-06", "AUG-POS-06-2", "positif", "Stafnya tanggap melayani permintaan tambahan dengan senang hati."),
)


# Kembalikan DataFrame ulasan sintetis seimbang untuk ditambahkan ke split train.
def extra_sentiment_examples() -> pd.DataFrame:
    return pd.DataFrame([
        {
            "id": row_id,
            "text": text,
            "sentiment": sentiment,
            "source": "ai_augment",
            "rating": "",
            "group_id": group_id,
            "split": "train",
        }
        for group_id, row_id, sentiment, text in _AUGMENTED_SCENARIOS
    ])

