"""Model forecast penjualan harian per menu untuk Agentris.

Modul ini dipakai bersama antara skrip training (``training/train_forecast.py``),
endpoint FastAPI (``GET /v1/forecast``), dan pengujian validasi Data Science.
Dataclass ``SalesForecastModel`` disimpan di dalam artefak joblib sehingga nama
modul, class, dan atribut publiknya dijaga tetap stabil.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Iterable
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd

HARI_INDONESIA = ("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")

# Hari libur nasional Indonesia relevan 2026-2027 untuk fitur kalender warung.
LIBUR_NASIONAL_ID = frozenset(
    {
        "2026-01-01",
        "2026-01-16",
        "2026-02-17",
        "2026-03-19",
        "2026-03-21",
        "2026-03-22",
        "2026-04-03",
        "2026-05-01",
        "2026-05-14",
        "2026-05-27",
        "2026-05-31",
        "2026-06-01",
        "2026-06-16",
        "2026-08-17",
        "2026-08-25",
        "2026-12-25",
        "2027-01-01",
    }
)

# Perkiraan jeda libur semester kampus sekitar lokasi warung (awal Agustus & akhir Desember-Januari).
LIBUR_KAMPUS_RANGES: tuple[tuple[date, date], ...] = (
    (date(2026, 8, 1), date(2026, 8, 16)),
    (date(2026, 12, 21), date(2027, 1, 17)),
)

CAT_FEATURES: tuple[str, ...] = ("nama_menu", "kategori")
CALENDAR_FEATURES: tuple[str, ...] = (
    "dow",
    "sin_dow",
    "cos_dow",
    "is_weekend",
    "is_jumat",
    "day_of_month",
    "is_awal_bulan",
)
HOLIDAY_FEATURES: tuple[str, ...] = ("is_libur_nasional", "is_libur_kampus")
LAG_FEATURES: tuple[str, ...] = ("lag_1", "lag_7")
ROLLING_FEATURES: tuple[str, ...] = (
    "rolling_mean_7",
    "rolling_mean_14",
    "rolling_mean_28",
    "rolling_median_14",
    "rolling_median_28",
    "rolling_std_14",
    "expanding_mean",
    "expanding_median",
    "dow_exp_mean",
)
NUMERIC_FEATURES: tuple[str, ...] = (
    "harga",
    *CALENDAR_FEATURES,
    *HOLIDAY_FEATURES,
    *LAG_FEATURES,
    *ROLLING_FEATURES,
)

# Batas langkah rekursif agar prediksi jauh di masa depan tidak mengalami drift ke nol.
MAX_RECURSIVE_HORIZON_DAYS = 14


def wib_now() -> datetime:
    """Kembalikan waktu saat ini dalam zona Asia/Jakarta (WIB)."""
    try:
        return datetime.now(ZoneInfo("Asia/Jakarta"))
    except Exception:
        return datetime.now(timezone(timedelta(hours=7)))


def wib_tomorrow() -> date:
    """Kembalikan tanggal besok menurut zona waktu Asia/Jakarta (WIB)."""
    return (wib_now() + timedelta(days=1)).date()


def parse_target_date(value: str | date | datetime) -> date:
    """Ubah input tanggal menjadi ``datetime.date`` dengan validasi ketat YYYY-MM-DD."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if not isinstance(value, str):
        raise ValueError("Format tanggal wajib string YYYY-MM-DD")
    cleaned = value.strip()
    if len(cleaned) != 10 or cleaned[4] != "-" or cleaned[7] != "-":
        raise ValueError("Format tanggal wajib YYYY-MM-DD")
    return date.fromisoformat(cleaned)


def day_name_id(target: date) -> str:
    """Kembalikan nama hari dalam bahasa Indonesia untuk tanggal tertentu."""
    return HARI_INDONESIA[target.weekday()]


def is_national_holiday(target: date) -> int:
    """Tandai 1 jika tanggal termasuk hari libur nasional Indonesia."""
    return int(target.isoformat() in LIBUR_NASIONAL_ID)


def is_campus_holiday(target: date) -> int:
    """Tandai 1 jika tanggal berada di masa jeda libur kampus atau hari libur nasional."""
    if is_national_holiday(target):
        return 1
    for start, end in LIBUR_KAMPUS_RANGES:
        if start <= target <= end:
            return 1
    return 0


def build_daily_panel(sales_df: pd.DataFrame, menu_df: pd.DataFrame) -> pd.DataFrame:
    """Agregasikan penjualan bersih menjadi panel harian lengkap (semua tanggal x semua menu)."""
    required_sales = {"tanggal", "jenis_makanan", "jumlah"}
    required_menu = {"id_menu", "kategori", "nama_menu", "harga"}
    missing_sales = required_sales - set(sales_df.columns)
    missing_menu = required_menu - set(menu_df.columns)
    if missing_sales:
        raise ValueError(f"Kolom penjualan tidak lengkap: {sorted(missing_sales)}")
    if missing_menu:
        raise ValueError(f"Kolom referensi menu tidak lengkap: {sorted(missing_menu)}")

    sales = sales_df.copy()
    sales["tanggal"] = pd.to_datetime(sales["tanggal"], format="%Y-%m-%d")
    sales["jumlah"] = pd.to_numeric(sales["jumlah"], errors="raise").astype(int)

    menus = menu_df[["id_menu", "kategori", "nama_menu", "harga"]].drop_duplicates("nama_menu").copy()
    menus["harga"] = pd.to_numeric(menus["harga"], errors="raise").astype(int)
    menus = menus.sort_values("id_menu").reset_index(drop=True)

    all_dates = pd.date_range(sales["tanggal"].min(), sales["tanggal"].max(), freq="D")
    panel = pd.MultiIndex.from_product(
        [all_dates, menus["nama_menu"]],
        names=["tanggal", "nama_menu"],
    ).to_frame(index=False)

    daily = (
        sales.groupby(["tanggal", "jenis_makanan"], as_index=False)["jumlah"]
        .sum()
        .rename(columns={"jenis_makanan": "nama_menu"})
    )

    panel = panel.merge(daily, on=["tanggal", "nama_menu"], how="left")
    panel = panel.merge(menus, on="nama_menu", how="left")
    panel["jumlah"] = panel["jumlah"].fillna(0).astype(int)
    panel = panel.sort_values(["nama_menu", "tanggal"]).reset_index(drop=True)
    return panel


def add_time_features(panel_df: pd.DataFrame) -> pd.DataFrame:
    """Tambahkan fitur kalender, libur kampus, lag, dan rolling tanpa kebocoran masa depan."""
    df = panel_df.sort_values(["nama_menu", "tanggal"]).copy()
    dates = pd.to_datetime(df["tanggal"])
    py_dates = dates.dt.date

    df["dow"] = dates.dt.day_of_week.astype(int)
    df["sin_dow"] = np.sin(2.0 * np.pi * df["dow"] / 7.0)
    df["cos_dow"] = np.cos(2.0 * np.pi * df["dow"] / 7.0)
    df["is_weekend"] = (df["dow"] >= 5).astype(int)
    df["is_jumat"] = (df["dow"] == 4).astype(int)
    df["day_of_month"] = dates.dt.day.astype(int)
    df["is_awal_bulan"] = (df["day_of_month"] <= 7).astype(int)
    df["is_libur_nasional"] = [is_national_holiday(d) for d in py_dates]
    df["is_libur_kampus"] = [is_campus_holiday(d) for d in py_dates]

    grouped = df.groupby("nama_menu")["jumlah"]
    # Seluruh fitur lag & rolling di-shift minimal 1 hari agar angka target hari t tidak pernah bocor.
    df["lag_1"] = grouped.shift(1)
    df["lag_7"] = grouped.shift(7)
    df["rolling_mean_7"] = grouped.transform(lambda s: s.shift(1).rolling(7, min_periods=1).mean())
    df["rolling_mean_14"] = grouped.transform(lambda s: s.shift(1).rolling(14, min_periods=1).mean())
    df["rolling_mean_28"] = grouped.transform(lambda s: s.shift(1).rolling(28, min_periods=1).mean())
    df["rolling_median_14"] = grouped.transform(lambda s: s.shift(1).rolling(14, min_periods=1).median())
    df["rolling_median_28"] = grouped.transform(lambda s: s.shift(1).rolling(28, min_periods=1).median())
    df["rolling_std_14"] = grouped.transform(lambda s: s.shift(1).rolling(14, min_periods=2).std()).fillna(0.0)
    df["expanding_mean"] = grouped.transform(lambda s: s.shift(1).expanding(min_periods=1).mean())
    df["expanding_median"] = grouped.transform(lambda s: s.shift(1).expanding(min_periods=1).median())

    df["dow_exp_mean"] = (
        df.groupby(["nama_menu", "dow"])["jumlah"]
        .transform(lambda s: s.shift(1).expanding(min_periods=1).mean())
        .fillna(df["expanding_mean"])
    )
    return df


def round_portions(values: Iterable[float] | np.ndarray) -> np.ndarray:
    """Batasi prediksi minimal 0 dan bulatkan ke porsi bilangan bulat terdekat."""
    clipped = np.clip(np.asarray(values, dtype=float), 0.0, None)
    return np.rint(clipped).astype(int)


def _compute_single_day_features(
    target: date,
    menus: tuple[dict[str, object], ...],
    series_by_menu: dict[str, list[tuple[date, float]]],
) -> pd.DataFrame:
    """Bangun satu batch baris fitur (23 menu) untuk tanggal target dari histori sebelum target."""
    dow = target.weekday()
    sin_dow = float(np.sin(2.0 * np.pi * dow / 7.0))
    cos_dow = float(np.cos(2.0 * np.pi * dow / 7.0))
    is_weekend = int(dow >= 5)
    is_jumat = int(dow == 4)
    day_of_month = target.day
    is_awal_bulan = int(day_of_month <= 7)
    libur_nasional = is_national_holiday(target)
    libur_kampus = is_campus_holiday(target)

    rows = []
    for menu in menus:
        nama = str(menu["nama_menu"])
        prior = [(d, qty) for d, qty in series_by_menu.get(nama, []) if d < target]
        vals = np.asarray([qty for _, qty in prior], dtype=float)
        if len(vals) == 0:
            lag_1 = lag_7 = rm7 = rm14 = rm28 = rmed14 = rmed28 = rstd14 = exp_mean = exp_med = dow_mean = 0.0
        else:
            lag_1 = float(vals[-1])
            lag_7 = float(vals[-7]) if len(vals) >= 7 else float(vals[0])
            tail7 = vals[-7:]
            tail14 = vals[-14:]
            tail28 = vals[-28:]
            rm7 = float(np.mean(tail7))
            rm14 = float(np.mean(tail14))
            rm28 = float(np.mean(tail28))
            rmed14 = float(np.median(tail14))
            rmed28 = float(np.median(tail28))
            rstd14 = float(np.std(tail14, ddof=1)) if len(tail14) >= 2 else 0.0
            exp_mean = float(np.mean(vals))
            exp_med = float(np.median(vals))
            same_dow = [qty for d, qty in prior if d.weekday() == dow]
            dow_mean = float(np.mean(same_dow)) if same_dow else exp_mean

        rows.append(
            {
                "menu_id": str(menu["menu_id"]),
                "nama_menu": nama,
                "kategori": str(menu["kategori"]),
                "harga": int(menu["harga"]),
                "dow": dow,
                "sin_dow": sin_dow,
                "cos_dow": cos_dow,
                "is_weekend": is_weekend,
                "is_jumat": is_jumat,
                "day_of_month": day_of_month,
                "is_awal_bulan": is_awal_bulan,
                "is_libur_nasional": libur_nasional,
                "is_libur_kampus": libur_kampus,
                "lag_1": lag_1,
                "lag_7": lag_7,
                "rolling_mean_7": rm7,
                "rolling_mean_14": rm14,
                "rolling_mean_28": rm28,
                "rolling_median_14": rmed14,
                "rolling_median_28": rmed28,
                "rolling_std_14": rstd14,
                "expanding_mean": exp_mean,
                "expanding_median": exp_med,
                "dow_exp_mean": dow_mean,
            }
        )
    return pd.DataFrame(rows)


@dataclass(frozen=True)
class SalesForecastModel:
    """Artefak model forecast harian per menu siap pakai untuk inference dan API."""

    model_name: str
    model_label: str
    estimator: object | None
    cat_features: tuple[str, ...]
    num_features: tuple[str, ...]
    menus: tuple[dict[str, object], ...]
    history_by_menu: dict[str, list[tuple[str, float]]]
    last_observed_date: str
    sumber_data: str = "sintetis"
    metrics: dict[str, object] | None = None
    created_at: str = ""

    def _history_as_dates(self) -> dict[str, list[tuple[date, float]]]:
        return {
            nama: [(date.fromisoformat(d), float(qty)) for d, qty in items]
            for nama, items in self.history_by_menu.items()
        }

    def _raw_predict_frame(self, feature_df: pd.DataFrame) -> np.ndarray:
        if self.estimator is None:
            # Fallback eksplisit jika baseline Moving Average 7 Hari yang terpilih.
            return np.clip(feature_df["rolling_mean_7"].to_numpy(dtype=float), 0.0, None)
        feature_cols = [*self.cat_features, *self.num_features]
        preds = self.estimator.predict(feature_df[feature_cols])
        return np.clip(np.asarray(preds, dtype=float), 0.0, None)

    def predict(self, tanggal: str | date | datetime) -> list[dict[str, object]]:
        """Prediksi kebutuhan porsi bulat (>= 0) seluruh menu untuk satu tanggal target."""
        target = parse_target_date(tanggal)
        last_obs = date.fromisoformat(self.last_observed_date)
        series_by_menu = self._history_as_dates()

        gap_days = (target - last_obs).days
        if 1 <= gap_days <= MAX_RECURSIVE_HORIZON_DAYS:
            # Langkah rekursif 1..14 hari ke depan memakai prediksi kontinu agar tidak runtuh ke nol.
            current = last_obs + timedelta(days=1)
            raw_preds = np.zeros(len(self.menus), dtype=float)
            while current <= target:
                frame = _compute_single_day_features(current, self.menus, series_by_menu)
                raw_preds = self._raw_predict_frame(frame)
                for idx, menu in enumerate(self.menus):
                    series_by_menu.setdefault(str(menu["nama_menu"]), []).append((current, float(raw_preds[idx])))
                current += timedelta(days=1)
        else:
            # Untuk tanggal historis atau horizon > 14 hari dari data terakhir,
            # gunakan jendela histori terbaru + fitur kalender aktual tanggal target.
            frame = _compute_single_day_features(target, self.menus, series_by_menu)
            raw_preds = self._raw_predict_frame(frame)

        portions = round_portions(raw_preds)
        results = [
            {
                "menu_id": str(menu["menu_id"]),
                "nama_menu": str(menu["nama_menu"]),
                "kategori": str(menu["kategori"]),
                "prediksi_porsi": int(portions[idx]),
            }
            for idx, menu in enumerate(self.menus)
        ]
        results.sort(key=lambda item: (-int(item["prediksi_porsi"]), str(item["menu_id"])))
        return results

    def predict_range(self, start_date: str | date | datetime, days: int = 7) -> list[dict[str, object]]:
        """Prediksi kebutuhan porsi harian selama beberapa hari berturut-turut."""
        if days < 1 or days > 31:
            raise ValueError("days harus berada antara 1 dan 31")
        start = parse_target_date(start_date)
        output = []
        for offset in range(days):
            target = start + timedelta(days=offset)
            items = self.predict(target)
            output.append(
                {
                    "tanggal": target.isoformat(),
                    "hari": day_name_id(target),
                    "total_porsi": sum(int(item["prediksi_porsi"]) for item in items),
                    "predictions": items,
                }
            )
        return output


def as_forecast_model(artifact: object) -> SalesForecastModel:
    """Validasi artefak joblib yang dimuat sebagai ``SalesForecastModel`` yang sah."""
    if not isinstance(artifact, SalesForecastModel):
        raise ValueError("Artefak forecast bukan instance SalesForecastModel.")
    if not artifact.menus:
        raise ValueError("Artefak forecast tidak memiliki daftar menu.")
    if artifact.estimator is not None and not callable(getattr(artifact.estimator, "predict", None)):
        raise ValueError("Estimator di dalam artefak forecast tidak memiliki metode predict.")
    date.fromisoformat(artifact.last_observed_date)
    return artifact
