import re


MONTH_PATTERN = (
    r"januari|februari|maret|april|mei|juni|"
    r"juli|agustus|september|oktober|november|desember"
)


PERIOD_PATTERN = (
    r"(?:"
    r"hari ini|kemarin|"
    r"minggu ini|minggu lalu|7 hari terakhir|"
    r"bulan ini|bulan lalu|"
    r"tahun ini|tahun lalu|"
    rf"(?:bulan )?(?:{MONTH_PATTERN}) \d{{4}}"
    r")"
)


TOP_MENU_PATTERN = (
    r"(?:menu terlaris|"
    r"menu paling laris|"
    r"menu paling banyak terjual|"
    r"menu apa yang paling laris|"
    r"menu apa yang paling banyak terjual)"
)


SENTIMENT_PATTERN = (
    r"(?:sentimen pelanggan|"
    r"analisis sentimen pelanggan|"
    r"ringkasan ulasan pelanggan|"
    r"rekap ulasan pelanggan)"
)


FINANCE_PATTERN = (
    r"(?:pemasukan|pengeluaran|"
    r"keuangan|omzet|sisa pemasukan)"
)


DATE_PATTERN = (
    rf"[0-9]{{1,2}} "
    rf"(?:{MONTH_PATTERN}) "
    rf"[0-9]{{4}}"
)


FINANCE_RANGE_PATTERN = (
    r"(?:pemasukan dan pengeluaran|"
    r"pengeluaran dan pemasukan|"
    r"ringkasan keuangan|"
    r"total pemasukan|total pengeluaran|"
    r"pemasukan|pengeluaran|"
    r"keuangan|omzet|sisa pemasukan)"
)


EXPLICIT_FINANCE_RANGE_PATTERN = re.compile(
    rf"rekap {FINANCE_RANGE_PATTERN}"
    rf"(?: warung| usaha)? "
    rf"dari {DATE_PATTERN} "
    rf"(?:sampai|hingga) {DATE_PATTERN}"
)


EXPLICIT_ANALYTICS_PATTERNS = (
    re.compile(
        rf"(?:apa |rekap |tampilkan |lihat |berapa )?"
        rf"{TOP_MENU_PATTERN}"
        rf"(?: {PERIOD_PATTERN})?"
    ),
    re.compile(
        rf"(?:bagaimana |rekap |tampilkan |lihat |berapa )?"
        rf"{SENTIMENT_PATTERN}"
        rf"(?: {PERIOD_PATTERN})?"
    ),
)


RECAP_PATTERNS = (
    *EXPLICIT_ANALYTICS_PATTERNS,
    EXPLICIT_FINANCE_RANGE_PATTERN,
    re.compile(
        rf"rekap {FINANCE_PATTERN} "
        rf"(?:bulan )?(?:{MONTH_PATTERN}) \d{{4}}"
    ),
)


def normalize_text(text: str) -> str:
    normalized = text.casefold().strip()
    normalized = re.sub(r"\s+", " ", normalized)

    return normalized.rstrip("?.!").strip()


def is_explicit_analytics(text: str) -> bool:
    normalized = normalize_text(text)

    return any(
        pattern.fullmatch(normalized) is not None
        for pattern in EXPLICIT_ANALYTICS_PATTERNS
    )


def is_explicit_recap(text: str) -> bool:
    normalized = normalize_text(text)

    return any(
        pattern.fullmatch(normalized) is not None
        for pattern in RECAP_PATTERNS
    )


def should_route_to_recap(
    text: str,
    intent: str,
    needs_confirmation: bool,
) -> bool:

    # Rekap yang sudah dikenali tidak perlu override.
    if intent == "rekap" and not needs_confirmation:
        return False

    # Izinkan override intent transaksi yang ambigu
    # hanya untuk pertanyaan analitik yang eksplisit.
    if intent in ("pemasukan", "pengeluaran"):
        return (
            needs_confirmation
            and is_explicit_analytics(text)
        )

    # Pertahankan fallback rekap sebelumnya.
    if intent not in ("rekap", "di_luar_konteks"):
        return False

    return is_explicit_recap(text)
