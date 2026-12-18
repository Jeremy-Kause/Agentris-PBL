
import calendar
import re

from datetime import date, timedelta

from app.recap_intent_guard import normalize_text


MONTHS = {
    "januari": 1,
    "februari": 2,
    "maret": 3,
    "april": 4,
    "mei": 5,
    "juni": 6,
    "juli": 7,
    "agustus": 8,
    "september": 9,
    "oktober": 10,
    "november": 11,
    "desember": 12,
}

MONTH_PATTERN = "|".join(MONTHS)


# Pola jenis rekap yang dikenali secara deterministik.
METRIC_PATTERNS = (
    (
        "ringkasan",
        r"(?:rekap )?(?:"
        r"pemasukan dan pengeluaran|"
        r"pengeluaran dan pemasukan|"
        r"keuangan|ringkasan keuangan)",
    ),
    (
        "untung_kotor",
        r"(?:rekap )?sisa pemasukan",
    ),
    (
        "pemasukan",
        r"(?:rekap )?(?:pemasukan|omzet|total pemasukan)",
    ),
    (
        "pengeluaran",
        r"(?:rekap )?(?:pengeluaran|total pengeluaran)",
    ),
    (
        "top_menu",
        r"(?:rekap )?(?:"
        r"menu terlaris|"
        r"menu paling laris|"
        r"menu paling banyak terjual|"
        r"menu apa yang paling laris|"
        r"menu apa yang paling banyak terjual)",
    ),
    (
        "sentimen",
        r"(?:rekap )?(?:"
        r"sentimen pelanggan|"
        r"analisis sentimen pelanggan|"
        r"ringkasan ulasan pelanggan|"
        r"ulasan pelanggan)",
),
)


PERIOD_PATTERN = (
    r"(?:"
    r"hari ini|kemarin|"
    r"minggu ini|7 hari terakhir|"
    r"bulan ini|bulan lalu|"
    r"tahun ini|"
    rf"(?:bulan )?(?:{MONTH_PATTERN}) [0-9]{{4}}"
    r")"
)


RECAP_PATTERNS = tuple(
    (
        metric,
        re.compile(
            rf"(?:berapa |tampilkan |lihat |"
            rf"bagaimana |apa )?"
            rf"{pattern}"
            rf"(?: warung| usaha)? "
            rf"(?P<period>{PERIOD_PATTERN})"
        ),
    )
    for metric, pattern in METRIC_PATTERNS
)


DATE_RANGE_PATTERNS = tuple(
    (
        metric,
        re.compile(
            rf"(?:berapa |tampilkan |lihat |"
            rf"bagaimana |apa )?"
            rf"{pattern}"
            rf"(?: warung| usaha)? "
            rf"dari "
            rf"(?P<start_day>[0-9]{{1,2}}) "
            rf"(?P<start_month>{MONTH_PATTERN}) "
            rf"(?P<start_year>[0-9]{{4}}) "
            rf"(?:sampai|hingga) "
            rf"(?P<end_day>[0-9]{{1,2}}) "
            rf"(?P<end_month>{MONTH_PATTERN}) "
            rf"(?P<end_year>[0-9]{{4}})"
        ),
    )
    for metric, pattern in METRIC_PATTERNS
)


def build_parameters(
    metric: str,
    period: str,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict:
    return {
        "metric": metric,
        "period": period,
        "start_date": (
            start_date.isoformat()
            if start_date is not None
            else None
        ),
        "end_date": (
            end_date.isoformat()
            if end_date is not None
            else None
        ),
        "needs_clarification": False,
        "clarification_reason": None,
    }


def build_clarification(reason: str) -> dict:
    return {
        "metric": None,
        "period": None,
        "start_date": None,
        "end_date": None,
        "needs_clarification": True,
        "clarification_reason": reason,
    }


def resolve_period(
    metric: str,
    period_text: str,
    reference_date: date,
) -> dict | None:

    relative_periods = {
        "hari ini": "hari",
        "minggu ini": "minggu",
        "7 hari terakhir": "minggu",
        "bulan ini": "bulan",
        "tahun ini": "tahun",
    }

    if period_text in relative_periods:
        return build_parameters(
            metric=metric,
            period=relative_periods[period_text],
        )

    if period_text == "kemarin":
        if reference_date == date.min:
            return build_clarification(
                "Tanggal berada di luar rentang yang didukung."
            )

        yesterday = reference_date - timedelta(days=1)

        return build_parameters(
            metric=metric,
            period="custom",
            start_date=yesterday,
            end_date=yesterday,
        )

    if period_text == "bulan lalu":
        first_day = reference_date.replace(day=1)

        if first_day == date.min:
            return build_clarification(
                "Periode berada di luar rentang yang didukung."
            )

        last_day_previous = first_day - timedelta(days=1)

        return build_parameters(
            metric=metric,
            period="custom",
            start_date=last_day_previous.replace(day=1),
            end_date=last_day_previous,
        )

    month_match = re.fullmatch(
        rf"(?:bulan )?"
        rf"(?P<month>{MONTH_PATTERN}) "
        rf"(?P<year>[0-9]{{4}})",
        period_text,
    )

    if month_match is not None:
        month = MONTHS[month_match.group("month")]
        year = int(month_match.group("year"))

        if not 1 <= year <= 9999:
            return build_clarification(
                "Tahun berada di luar rentang yang didukung."
            )

        last_day = calendar.monthrange(year, month)[1]

        return build_parameters(
            metric=metric,
            period="custom",
            start_date=date(year, month, 1),
            end_date=date(year, month, last_day),
        )

    return None


def parse_explicit_date_range(
    normalized: str,
) -> dict | None:

    for metric, pattern in DATE_RANGE_PATTERNS:
        match = pattern.fullmatch(normalized)

        if match is None:
            continue

        try:
            start_date = date(
                int(match.group("start_year")),
                MONTHS[match.group("start_month")],
                int(match.group("start_day")),
            )

            end_date = date(
                int(match.group("end_year")),
                MONTHS[match.group("end_month")],
                int(match.group("end_day")),
            )

        except ValueError:
            return build_clarification(
                "Tanggal awal atau tanggal akhir tidak valid. "
                "Mohon periksa kembali tanggal yang dimasukkan."
            )

        if start_date > end_date:
            return build_clarification(
                "Tanggal awal rekap tidak boleh melebihi "
                "tanggal akhir. Mohon periksa kembali "
                "rentang tanggal yang dimasukkan."
            )

        return build_parameters(
            metric=metric,
            period="custom",
            start_date=start_date,
            end_date=end_date,
        )

    return None


def parse_explicit_recap(
    text: str,
    reference_date: str,
) -> dict | None:
    """
    Mengekstrak parameter rekap dari pola eksplisit.

    Mengembalikan dictionary parameter jika dikenali.
    Mengembalikan None jika membutuhkan fallback Gemini.

    Parser tidak mengakses database dan tidak menentukan
    nominal transaksi.
    """

    parsed_reference = date.fromisoformat(reference_date)
    normalized = normalize_text(text)

    # Prioritaskan rentang tanggal eksplisit.
    range_result = parse_explicit_date_range(normalized)

    if range_result is not None:
        return range_result

    # Pertahankan parsing periode sebelumnya.
    for metric, pattern in RECAP_PATTERNS:
        match = pattern.fullmatch(normalized)

        if match is None:
            continue

        return resolve_period(
            metric=metric,
            period_text=match.group("period"),
            reference_date=parsed_reference,
        )

    return None
