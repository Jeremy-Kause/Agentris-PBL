import pytest

from app.preprocessing import clean, normalize_text_v5


@pytest.mark.parametrize(("text", "expected"), [
    ("", ""),
    (" \t\n ", ""),
    ("🍲👍", ""),
    ("SOTO🍲AYAM", "soto ayam"),
    ("  CAtaT!!   soto,  ayam. ", "catat soto ayam"),
    ("Tlg ctt blnja", "tolong catat belanja"),
    ("Sotto via GoFud", "soto via gofood"),
    ("satu dua tiga empat", "1 2 3 4"),
    ("SIJI loro telu papat", "1 2 3 4"),
    ("2 porsi", "2 porsi"),
    ("Telur, bukan telu", "telur bukan 3"),
    ("Loro porsi Rp25.000", "2 porsi nominal"),
    ("Loro ribu", "nominal"),
    ("Tujuh puluh dua ribu", "nominal"),
    ("20rb + 5k", "nominal nominal"),
    ("Tanggal 18/12/2026 jam 08:30", "tanggal waktu"),
    ("harga belum disebut", "tanpanominal disebut"),
    ("saldo warung bertambah", "saldo warung bertambah ctx_uang_masuk"),
    ("saldo warung turun", "saldo warung turun ctx_uang_keluar"),
    ("saldo warung turun?", "saldo warung turun"),
    ("saldo warung bertambah; saldo warung turun", "saldo warung bertambah saldo warung turun"),
])
def test_clean(text, expected):
    assert clean(text) == expected


def test_released_v5_preserves_its_training_vocabulary():
    assert normalize_text_v5("Siji sotto, 2 porsi Rp25.000") == "siji sotto nominal porsi nominal"
