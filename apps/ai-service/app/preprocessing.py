# Pipeline normalisasi teks untuk klasifikasi intent.
# Penting: fungsi `normalize_text*` di level modul direferensikan langsung oleh file
# joblib scikit-learn, sehingga nama dan perilakunya harus tetap sama agar model lama tetap bisa dimuat.

import re

_NUMBER_WORDS = (
    r"(?:satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|"
    r"sepuluh|sebelas|seratus|belas|puluh|ratus)"
)

_NON_WORD_PATTERN = re.compile(r"[^a-z\s]")
_WHITESPACE_PATTERN = re.compile(r"\s+")
_REPEATED_CHAR_PATTERN = re.compile(r"([a-z])\1{2,}")

# --- V1 & V2: normalisasi nominal angka dan nominal huruf (baseline lama) ---

_BASIC_NOMINAL_PATTERN = re.compile(r"\b\d+(?:[.,]\d+)*\s*(?:rb|ribu|k|jt|juta)?\b")
_SPELLED_NOMINAL_PATTERN = re.compile(rf"\b(?:{_NUMBER_WORDS}\s+)+(?:ribu|juta)\b")


# V1 baseline: ubah ke huruf kecil, ganti nominal angka ("20rb", "17.000", "15k") jadi "nominal", lalu bersihkan simbol.
def normalize_text(text: str) -> str:
    text = text.lower().strip()
    text = _BASIC_NOMINAL_PATTERN.sub(" nominal ", text)
    text = _NON_WORD_PATTERN.sub(" ", text)
    return _WHITESPACE_PATTERN.sub(" ", text).strip()


# V2: perluas V1 dengan mengenali nominal dalam bentuk huruf (mis. "tujuh puluh dua ribu").
def normalize_text_v2(text: str) -> str:
    text = _SPELLED_NOMINAL_PATTERN.sub(" nominal ", text.lower())
    return normalize_text(text)


# --- V3: tanggal, waktu, tahun, awalan Rp, huruf berulang, dan singkatan ---

_DAY_PATTERN = r"(?:0?[1-9]|[12]\d|3[01])"
_MONTH_PATTERN = r"(?:0?[1-9]|1[0-2])"

_DATE_V3_PATTERN = re.compile(
    rf"\b(?:(?:(?:tgl|tanggal)\s+)?{_DAY_PATTERN}[/-]{_MONTH_PATTERN}[/-]20\d{{2}}"
    rf"|(?:tgl|tanggal)\s+{_DAY_PATTERN})\b(?![.,/:-]\d)"
)
_TIME_V3_PATTERN = re.compile(r"\b(?:jam|pukul)\s+(?:[01]?\d|2[0-3])(?:[.:][0-5]\d)?\b(?![.:]\d)")
_YEAR_V3_PATTERN = re.compile(r"\b(?:tahun|thn)\s+20\d{2}\b(?![.,]\d)")
_DIGIT_NOMINAL_V3_PATTERN = re.compile(
    r"\b(?:rp\.?\s*)?\d+(?:[.,]\d+)*(?:\s*(?:ribu|juta|rb|jt|k))?\b"
)
_SPELLED_NOMINAL_V3_PATTERN = re.compile(
    rf"\b(?:rp\.?\s*)?(?:seribu|sejuta|(?:{_NUMBER_WORDS}\s+)+(?:ribu|juta|rb|jt|k))\b"
)

_SLANG_MAP_V3: dict[str, str] = {
    "tlg": "tolong",
    "tolg": "tolong",
    "tlong": "tolong",
    "ctt": "catat",
    "catet": "catat",
    "ctat": "catat",
    "blnja": "belanja",
    "belnja": "belanja",
    "trf": "transfer",
    "tf": "transfer",
    "brp": "berapa",
    "ga": "tidak",
    "gak": "tidak",
    "nggak": "tidak",
    "gk": "tidak",
    "udh": "sudah",
    "sdh": "sudah",
    "dgn": "dengan",
    "yg": "yang",
    "utk": "untuk",
    "td": "tadi",
    "bln": "bulan",
    "rkap": "rekap",
    "pngeluaran": "pengeluaran",
    "pengluaran": "pengeluaran",
    "pngluaran": "pengeluaran",
    "pmasukan": "pemasukan",
    "pemasukn": "pemasukan",
    "bru": "baru",
    "byr": "bayar",
    "nti": "nanti",
}


def _normalize_text_v3(text: str, *, include_question_token: bool, keep_integers: bool = False) -> str:
    text = text.lower()
    text = _DATE_V3_PATTERN.sub(" tanggal ", text)
    text = _TIME_V3_PATTERN.sub(" waktu ", text)
    text = _YEAR_V3_PATTERN.sub(" tahun ", text)
    text = _SPELLED_NOMINAL_V3_PATTERN.sub(" nominal ", text)
    if keep_integers:
        text = _DIGIT_NOMINAL_V3_PATTERN.sub(
            lambda match: match[0] if match[0].isdigit() else " nominal ", text
        )
    else:
        text = _DIGIT_NOMINAL_V3_PATTERN.sub(" nominal ", text)
    if include_question_token:
        text = text.replace("?", " tanya ")
    text = _REPEATED_CHAR_PATTERN.sub(r"\1", text)
    tokens = re.findall(r"[a-z0-9]+", text) if keep_integers else _NON_WORD_PATTERN.sub(" ", text).split()
    return " ".join(_SLANG_MAP_V3.get(token, token) for token in tokens)


# V3: normalisasi tanggal, waktu, nominal, huruf berulang, dan singkatan umum.
def normalize_text_v3(text: str) -> str:
    return _normalize_text_v3(text, include_question_token=False)


# Varian V3 yang mempertahankan tanda tanya '?' sebagai token "tanya".
def normalize_text_v3_tanya(text: str) -> str:
    return _normalize_text_v3(text, include_question_token=True)


# --- V4: penanda konteks non-warung (organisasi lain, matematika, nominal belum disebut) ---

_EXTERNAL_ORG_PATTERN = re.compile(
    r"\b(?:masjid|takmir|dkm|majelis|gereja|vihara|posyandu|osis|bem|ukm|panti|yayasan|"
    r"serikat|teater|komunitas|komite|koperasi|bumdes|arisan|karang taruna|pkk|dasawisma|"
    r"pramuka|gugus|desa|dusun|kelurahan|ormas|perkumpulan|paguyuban|himpunan|ikatan|"
    r"rt|rw|panitia|alumni|reuni)\b"
)
_FRACTION_PATTERN = re.compile(rf"\b{_NUMBER_WORDS}\s+per\s+{_NUMBER_WORDS}\b")
_NON_FINANCE_UNIT_PATTERN = re.compile(r"\b(?:kalori|persen|penjumlahan|pengurangan|pecahan)\b")
_DEFERRED_NOMINAL_PATTERN = re.compile(
    r"\b(?:nominal|nomnl|jumlah|angka|harga)\w*\s+(?:\w+\s+){0,2}?(?:belum|nanti|nti|nyusul|menyusul)\b"
)


# V4: tandai organisasi non-warung, topik matematika, dan nominal yang belum disebut sebelum V3.
def normalize_text_v4(text: str, *, keep_integers: bool = False) -> str:
    text = text.lower()
    text = _EXTERNAL_ORG_PATTERN.sub(" organisasilain ", text)
    text = _FRACTION_PATTERN.sub(" matematika ", text)
    text = _NON_FINANCE_UNIT_PATTERN.sub(" matematika ", text)
    text = _DEFERRED_NOMINAL_PATTERN.sub(" tanpanominal ", text)
    return _normalize_text_v3(text, include_question_token=False, keep_integers=keep_integers)


# --- V5 (aktif di produksi): penanda arah aliran uang dari sudut pandang warung ---

_CUSTOMER = r"(?:pelanggan|pembeli|customer|konsumen|pemesan)"
_SUPPLIER = r"(?:pemasok|supplier|grosir|agen|distributor|penjual|vendor)"
_COUNTERPARTY = rf"(?:{_CUSTOMER}|{_SUPPLIER})"

_BUSINESS_ACCOUNT = (
    r"(?:kas|rekening|saldo(?: rekening| kas)?|laci(?: kas)?|dompet digital)"
    r"\s+(?:warung|usaha|toko|kedai|jualan|dagang|lapak)"
)
_WARUNG = rf"(?:{_BUSINESS_ACCOUNT}|warung|kedai|lapak)"

_PAYMENT_VERBS = (
    r"(?:bayar|membayar|dibayar|kubayar|kirim|ngirim|mengirim|dikirim|"
    r"transfer|mentransfer|ditransfer|setor|menyetor)"
)
_REFUND_VERBS = (
    r"(?:refund|mengembalikan|dikembalikan|kukembalikan|kembalikan|balikin|dibalikin|dibalikkan|"
    r"(?:kirim|transfer|dikirim|ditransfer)\s+(?:balik|kembali)|(?:uang|dana|nominal)\s+kembali)"
)
_MONEY_TRANSFER = rf"(?:{_PAYMENT_VERBS}|{_REFUND_VERBS})"

# Izinkan jeda maksimal 6 kata antara pelaku, kata kerja transaksi, dan kas warung dalam satu klausa.
_WORD_GAP = r"(?:\s+\w+){0,6}\s+"
_CLAUSE_SPLIT_PATTERN = re.compile(r"[^.!?;,\r\n]+\??")
_AMBIGUOUS_CLAUSE_PATTERN = re.compile(
    r"\b(?:apakah|berapa|kapan|bagaimana|gimana|rekap|jumlahkan|hitung total|"
    r"belum|tidak|tak|bukan|jangan|jika|kalau|akan)\b"
)

_INFLOW_PATTERN = re.compile(
    rf"\b(?:{_COUNTERPARTY}{_WORD_GAP}{_MONEY_TRANSFER}{_WORD_GAP}ke\s+{_WARUNG}"
    rf"|{_SUPPLIER}{_WORD_GAP}{_REFUND_VERBS}{_WORD_GAP}ke\s+kas$"
    rf"|(?:{_MONEY_TRANSFER}|masuk|mendarat){_WORD_GAP}ke\s+{_BUSINESS_ACCOUNT}"
    rf"|{_BUSINESS_ACCOUNT}{_WORD_GAP}(?:bertambah|nambah|ketambahan|naik))\b"
)
_OUTFLOW_PATTERN = re.compile(
    rf"\b(?:{_WARUNG}{_WORD_GAP}{_MONEY_TRANSFER}{_WORD_GAP}ke\s+(?:rekening\s+)?{_COUNTERPARTY}"
    rf"|{_CUSTOMER}{_WORD_GAP}{_REFUND_VERBS}{_WORD_GAP}dari\s+{_WARUNG}"
    rf"|(?:{_MONEY_TRANSFER}|keluar|diambil|ditarik){_WORD_GAP}dari\s+{_BUSINESS_ACCOUNT}"
    rf"|{_BUSINESS_ACCOUNT}{_WORD_GAP}(?:berkurang|kepotong|terpotong|turun))\b"
)


# V5: tambahkan token ctx_uang_masuk atau ctx_uang_keluar jika klausa menunjukkan arah uang yang jelas.
def normalize_text_v5(text: str, *, keep_integers: bool = False) -> str:
    normalized = normalize_text_v4(text, keep_integers=keep_integers)

    # Ganti nominal dulu agar titik desimal dan ribuan tidak memutus klausa.
    masked_text = _DIGIT_NOMINAL_V3_PATTERN.sub(" nominal ", text.lower())
    has_inflow = False
    has_outflow = False

    for raw_clause in _CLAUSE_SPLIT_PATTERN.findall(masked_text):
        if raw_clause.endswith("?"):
            continue
        clause = _normalize_text_v3(raw_clause, include_question_token=False)
        if _AMBIGUOUS_CLAUSE_PATTERN.search(clause):
            continue
        has_inflow |= bool(_INFLOW_PATTERN.search(clause))
        has_outflow |= bool(_OUTFLOW_PATTERN.search(clause))

    # Hanya beri penanda jika arah yang terdeteksi konsisten satu arah.
    if has_inflow == has_outflow:
        return normalized
    direction_token = "ctx_uang_masuk" if has_inflow else "ctx_uang_keluar"
    return f"{normalized} {direction_token}"


_LOCAL_WORDS = {
    "siji": "satu", "loro": "dua", "telu": "tiga", "papat": "empat",
    "sotto": "soto", "gofud": "gofood",
}
_DIGITS = {
    "nol": "0", "satu": "1", "dua": "2", "tiga": "3", "empat": "4",
    "lima": "5", "enam": "6", "tujuh": "7", "delapan": "8", "sembilan": "9",
}


def clean(text: str) -> str:
    """Normalisasi untuk pipeline intent baru. Model rilis v5 memakai normalize_text_v5."""
    text = re.sub(r"\b\w+\b", lambda word: _LOCAL_WORDS.get(word[0], word[0]), text.lower())
    normalized = normalize_text_v5(text, keep_integers=True)
    return " ".join(_DIGITS.get(word, word) for word in normalized.split())

