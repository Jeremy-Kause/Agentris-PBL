# Preprocessing teks, penandaan negasi, dan pemisahan klausa kontras untuk model sentimen.
# Penting: `preprocess_reviews` dan `review_suffix` direferensikan oleh file joblib scikit-learn;
# pertahankan nama, lokasi modul, dan hasilnya agar artefak tetap bisa dimuat.

import re
import unicodedata

# --- Kamus dan pola normalisasi kata ---

_NORMALIZED_WORDS: dict[str, str] = {
    "aja": "saja",
    "ampe": "sampai",
    "asik": "asyik",
    "bgt": "banget",
    "bgtt": "banget",
    "bsk": "besok",
    "bsok": "besok",
    "cuma": "hanya",
    "dikit": "sedikit",
    "engga": "tidak",
    "enggak": "tidak",
    "ga": "tidak",
    "gak": "tidak",
    "gk": "tidak",
    "kagak": "tidak",
    "mantab": "mantap",
    "mantul": "mantap",
    "ndak": "tidak",
    "ngga": "tidak",
    "nggak": "tidak",
    "nyesel": "menyesal",
    "rame": "ramai",
    "recomended": "rekomendasi",
    "recommended": "rekomendasi",
    "rekomen": "rekomendasi",
    "restauran": "restoran",
    "sampe": "sampai",
    "tdk": "tidak",
    "trus": "terus",
    "yg": "yang",
}

_KNOWN_WORD_PATTERN = re.compile(r"\b(?:" + "|".join(_NORMALIZED_WORDS) + r")\b")
_PUNCTUATION_SPACE_PATTERN = re.compile(r"([.!?,;:…()\n—])")
_ATTACHED_BANGET_PATTERN = re.compile(r"\b([a-z]{3,})bgt+\b")
_REPEATED_CONSONANT_PATTERN = re.compile(r"([b-df-hj-np-tv-z])\1{2,}")
_REPEATED_VOWEL_PATTERN = re.compile(r"([aiueo])\1{2,}")

_NEGATION_ALIASES: dict[str, str] = {
    **{word: replacement for word, replacement in _NORMALIZED_WORDS.items() if replacement == "tidak"},
    "ngk": "tidak",
    "nggk": "tidak",
    "tak": "tidak",
}
_SELECTIVE_WORDS: dict[str, str] = {
    **_NEGATION_ALIASES,
    "bgt": "banget",
    "restauran": "restoran",
    "yg": "yang",
}
_SELECTIVE_PATTERN = re.compile(r"\b(?:" + "|".join(_SELECTIVE_WORDS) + r")\b")

# --- Konfigurasi cakupan negasi ---

_TOKENS_PATTERN = re.compile(r"[^\W\d_]+|[.!?,;:…\n()—]")
_NEGATORS = {"tidak", "bukan", "belum", "kurang", "jangan", "tanpa"}
_CLAUSE_BOUNDARIES = {
    "dan", "atau", "tapi", "tetapi", "namun", "melainkan", "padahal", "sedangkan",
    "sayang", "sayangnya", "karena", "sehingga", "meski", "meskipun", "walau", "walaupun",
    ".", "!", "?", ",", ";", ":", "…", "\n", "(", ")", "—",
}
# Kata setelah negator yang membatalkan makna negasi (mis. "tidak cuma", "tidak sengaja").
_NON_SENTIMENT_FOLLOWERS = {"hanya", "cuma", "saja", "sekadar", "sekedar", "sengaja"}
# Kata penguat di dalam jendela negasi dilewati agar kata sifat utamanya tetap tertandai.
_SCOPE_MODIFIERS = {"terlalu", "begitu", "cukup", "sangat", "amat", "juga", "pun", "lagi", "yang"}
_NEGATION_WINDOW_SIZE = 3

# --- Pola pemecah kalimat dan klausa kontras ---

_SENTENCE_SPLIT_PATTERN = re.compile(r"[.!?\n;]+")
_ADVERSATIVE_SPLIT_PATTERN = re.compile(
    r"\b(?:tapi|tetapi|namun|sayangnya|sayang|padahal|sedangkan)\b",
    re.IGNORECASE,
)
_CONCESSIVE_START_PATTERN = re.compile(
    r"^\s*(?:meskipun|meski|walaupun|walau)\b(.+?),\s*(.+)$",
    re.IGNORECASE,
)
_CONCESSIVE_MID_PATTERN = re.compile(r"\b(?:meskipun|meski|walaupun|walau)\b", re.IGNORECASE)


# Rapikan Unicode, spasi tanda baca, huruf berulang, dan singkatan tidak baku pada ulasan.
def normalize_review(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    text = _PUNCTUATION_SPACE_PATTERN.sub(r" \1 ", text)
    text = _REPEATED_CONSONANT_PATTERN.sub(r"\1", text)
    text = _REPEATED_VOWEL_PATTERN.sub(r"\1\1", text)
    text = _ATTACHED_BANGET_PATTERN.sub(r"\1 banget", text)
    text = _KNOWN_WORD_PATTERN.sub(lambda match: _NORMALIZED_WORDS[match.group()], text)
    return " ".join(text.split())


# Tambahkan token penanda `neg_<negator>_<kata>` untuk kata yang berada di dalam jendela negasi.
def add_negation_features(text: str) -> str:
    tokens = _TOKENS_PATTERN.findall(text.lower())
    markers: list[str] = []
    active_negator: str | None = None
    remaining_scope = 0

    for index, raw_token in enumerate(tokens):
        token = _NEGATION_ALIASES.get(raw_token, raw_token)
        if token in _NEGATORS:
            next_token = tokens[index + 1] if index + 1 < len(tokens) else ""
            active_negator = None if next_token in _NON_SENTIMENT_FOLLOWERS else token
            remaining_scope = _NEGATION_WINDOW_SIZE
        elif token in _CLAUSE_BOUNDARIES:
            active_negator = None
        elif active_negator and remaining_scope:
            remaining_scope -= 1
            if token not in _SCOPE_MODIFIERS:
                markers.append(f"neg_{active_negator}_{token}")

    return f"{text} {' '.join(markers)}" if markers else text


# Jalankan preprocessing pada sekumpulan teks ulasan sesuai mode ("full", "selective", "basic") dan opsi negasi.
def preprocess_reviews(texts, *, mode: str, negation: bool) -> list[str]:
    prepared: list[str] = []
    for text in texts:
        if mode == "full":
            text = normalize_review(text)
        elif mode == "selective":
            text = unicodedata.normalize("NFKC", text).lower()
            text = _SELECTIVE_PATTERN.sub(lambda match: _SELECTIVE_WORDS[match.group()], text)
        prepared.append(add_negation_features(text) if negation else text)
    return prepared


# Ambil maksimal 24 kata terakhir ulasan untuk menangkap kesimpulan akhir penulis.
def review_suffix(text: str) -> str:
    return " ".join(text.lower().split()[-24:])


# Pecah ulasan menjadi daftar rentang kalimat yang tidak kosong.
def split_sentences(text: str) -> list[str]:
    return [part.strip(" ,") for part in _SENTENCE_SPLIT_PATTERN.split(text) if part.strip(" ,")]


# Kembalikan pasangan (klausa_latar, klausa_dominan) untuk kalimat pertentangan atau konsesif.
def extract_contrast_clauses(sentence: str) -> tuple[str, str] | None:
    cleaned = sentence.strip(" ,")
    if not cleaned:
        return None

    adversative_parts = [part.strip(" ,") for part in _ADVERSATIVE_SPLIT_PATTERN.split(cleaned) if part.strip(" ,")]
    if len(adversative_parts) >= 2:
        return " , ".join(adversative_parts[:-1]), adversative_parts[-1]

    if match := _CONCESSIVE_START_PATTERN.match(cleaned):
        return match.group(1).strip(" ,"), match.group(2).strip(" ,")

    concessive_parts = [part.strip(" ,") for part in _CONCESSIVE_MID_PATTERN.split(cleaned) if part.strip(" ,")]
    if len(concessive_parts) >= 2:
        return concessive_parts[-1], " , ".join(concessive_parts[:-1])

    return None
