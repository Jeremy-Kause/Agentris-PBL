"""Read-only sales analytics. All monetary values are integer rupiah."""
import warnings
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import pandas as pd

DEMO = Path(__file__).resolve().parents[1] / "datasets/processed/penjualan_sintetis_clean.csv"
REQUIRED = [
    "id_transaksi", "tanggal", "nama_pembeli", "jenis_makanan", "jumlah",
    "harga_satuan", "subtotal", "id_detail", "total_transaksi",
]
CHANNELS = ["Umum", "GoFood", "ShopeeFood"]
MAX_ROWS = 50000


def read_sales(data, filename):
    """Load only the first worksheet. Preserve identifiers and reject invalid rows."""
    if len(data) > 5 * 1024**2:
        raise ValueError("Ukuran berkas melebihi 5 MB.")
    try:
        src = BytesIO(data)
        options = dict(dtype=str, keep_default_na=False, nrows=MAX_ROWS + 1)
        if filename.lower().endswith(".xlsx"):
            with ZipFile(src) as archive:
                if sum(item.file_size for item in archive.infolist()) > 32 * 1024**2:
                    raise ValueError
            df = pd.read_excel(src, engine="openpyxl", **options)
        else:
            with warnings.catch_warnings():
                warnings.simplefilter("error", pd.errors.ParserWarning)
                df = pd.read_csv(src, encoding="utf-8-sig", index_col=False, **options)
    except Exception as exc:
        raise ValueError("Berkas kosong, rusak, atau tidak terbaca. Gunakan CSV UTF-8 atau XLSX.") from exc

    if df.empty or len(df) > MAX_ROWS:
        raise ValueError("Isi berkas harus antara 1 dan 50.000 baris penjualan.")
    df.columns = df.columns.str.strip()
    if df.columns.duplicated().any() or any("." in c and c.rsplit(".", 1)[0] in df for c in df):
        raise ValueError("Nama kolom tidak boleh berulang.")
    missing = [c for c in REQUIRED if c not in df]
    if missing:
        raise ValueError("Kolom yang kurang: " + ", ".join(missing))
    optional = [c for c in ("metode_bayar", "jam", "sumber_data") if c in df]
    df = df[REQUIRED + optional].apply(lambda col: col.str.strip())
    empty = [c for c in df if df[c].eq("").any()]
    if empty:
        raise ValueError("Ada nilai kosong pada kolom: " + ", ".join(empty))
    if df.id_detail.duplicated().any():
        raise ValueError("id_detail berulang. Periksa rincian nota.")
    dates = df.tanggal.str.replace(r" 00:00:00$", "", regex=True)
    df["tanggal"] = pd.to_datetime(dates, format="%Y-%m-%d", errors="coerce")
    if df.tanggal.isna().any() or not dates.str.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}").all():
        raise ValueError("Periksa tanggal. Gunakan tanggal yang sah dalam format YYYY-MM-DD.")
    for col, digits in [("jumlah", 6), ("harga_satuan", 10), ("subtotal", 11), ("total_transaksi", 11)]:
        if not df[col].str.fullmatch(rf"[1-9][0-9]{{0,{digits - 1}}}").all():
            raise ValueError(f"{col} harus berupa bilangan bulat positif, maksimal {digits} digit.")
        df[col] = df[col].astype("int64")
    if not (df.jumlah * df.harga_satuan).equals(df.subtotal):
        raise ValueError("subtotal harus sama dengan jumlah dikali harga_satuan.")
    notes = df.groupby("id_transaksi")
    if not notes.subtotal.transform("sum").equals(df.total_transaksi):
        raise ValueError("total_transaksi harus sama dengan jumlah subtotal tiap nota.")
    for col in ["tanggal", "nama_pembeli", *optional]:
        if notes[col].nunique().gt(1).any():
            raise ValueError(f"{col} berbeda dalam satu nota.")
    if "jam" in df:
        if not df.jam.str.fullmatch(r"(?:[01]?[0-9]|2[0-3])(?::[0-5][0-9](?::[0-5][0-9])?)?").all():
            raise ValueError("Isi jam dengan 0 sampai 23 atau HH:MM.")
        df["jam"] = df.jam.str.split(":").str[0].astype(int)
    if "sumber_data" in df and not df.sumber_data.isin(["primer", "sintetis"]).all():
        raise ValueError("sumber_data harus primer atau sintetis.")
    if "sumber_data" in df and df.sumber_data.nunique() > 1:
        raise ValueError("Pisahkan sumber_data primer dan sintetis sebelum mengunggah.")
    df["kanal"] = df.nama_pembeli.where(df.nama_pembeli.isin(CHANNELS), "Umum")
    return df.drop(columns="nama_pembeli")


def filter_sales(df, start, end, channels, menus, payments):
    selected = df.tanggal.between(pd.Timestamp(start), pd.Timestamp(end))
    for key, values in [("kanal", channels), ("jenis_makanan", menus), ("metode_bayar", payments)]:
        if values:
            selected &= df[key].isin(values)
    return df.loc[selected]


def summarize(df):
    revenue = int(df.subtotal.sum())
    count = df.id_transaksi.nunique()
    average = (2 * revenue + count) // (2 * count) if count else 0
    ranking = df.groupby("jenis_makanan", as_index=False).agg(
        unit=("jumlah", "sum"), omzet=("subtotal", "sum")
    ).sort_values(["unit", "omzet", "jenis_makanan"], ascending=[False, False, True])
    return revenue, count, average, ranking
