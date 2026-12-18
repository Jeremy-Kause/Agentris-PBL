"""Helper inference dan evaluasi forecast penjualan harian per menu untuk dasbor Streamlit."""

from __future__ import annotations

import json
import sys
from datetime import timedelta
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

REPO_ROOT = Path(__file__).resolve().parents[2]
AI_SERVICE_ROOT = REPO_ROOT / "apps" / "ai-service"
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.forecast_model import (  # noqa: E402
    CAT_FEATURES,
    NUMERIC_FEATURES,
    SalesForecastModel,
    add_time_features,
    as_forecast_model,
    build_daily_panel,
    day_name_id,
    wib_tomorrow,
)

SALES_CSV = REPO_ROOT / "data-science" / "datasets" / "processed" / "penjualan_sintetis_clean.csv"
MENU_CSV = REPO_ROOT / "data-science" / "datasets" / "reference" / "referensi_menu.csv"
MODEL_JOBLIB = AI_SERVICE_ROOT / "models" / "forecast_model.joblib"
EVAL_REPORT = REPO_ROOT / "data-science" / "reports" / "forecast_evaluation.json"
WARMUP_DAYS = 7


def load_evaluation_report() -> dict[str, object] | None:
    """Muat laporan evaluasi JSON yang dihasilkan skrip train_forecast.py."""
    if not EVAL_REPORT.exists():
        return None
    return json.loads(EVAL_REPORT.read_text(encoding="utf-8"))


def _fit_from_datasets() -> SalesForecastModel:
    """Latih ulang model terpilih secara ringan saat artefak joblib belum tersedia (mis. Streamlit Cloud)."""
    sales_df = pd.read_csv(SALES_CSV)
    menu_df = pd.read_csv(MENU_CSV)
    full_panel = build_daily_panel(sales_df, menu_df)
    featured = add_time_features(full_panel)

    min_date = featured["tanggal"].min()
    max_date = featured["tanggal"].max()
    warmup_cutoff = pd.Timestamp(min_date.date() + timedelta(days=WARMUP_DAYS))
    model_df = featured[featured["tanggal"] >= warmup_cutoff].copy()

    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), list(CAT_FEATURES)),
            ("num", "passthrough", list(NUMERIC_FEATURES)),
        ]
    )
    estimator = Pipeline(
        [
            ("preprocessor", preprocessor),
            (
                "model",
                RandomForestRegressor(
                    criterion="absolute_error",
                    n_estimators=120,
                    max_depth=4,
                    min_samples_leaf=15,
                    random_state=42,
                    n_jobs=-1,
                ),
            ),
        ]
    )
    estimator.fit(model_df[[*CAT_FEATURES, *NUMERIC_FEATURES]], model_df["jumlah"])

    menus_meta = tuple(
        {
            "menu_id": str(row.id_menu),
            "nama_menu": str(row.nama_menu),
            "kategori": str(row.kategori),
            "harga": int(row.harga),
        }
        for row in menu_df.drop_duplicates("nama_menu").sort_values("id_menu").itertuples(index=False)
    )

    history_by_menu = {
        str(nama): [
            (pd.Timestamp(row.tanggal).date().isoformat(), float(row.jumlah))
            for row in grp.sort_values("tanggal").itertuples(index=False)
        ]
        for nama, grp in full_panel.groupby("nama_menu", sort=False)
    }

    report = load_evaluation_report() or {}
    selected_metrics = report.get("selection", {}).get("selected_metrics") if isinstance(report, dict) else None

    return SalesForecastModel(
        model_name="random_forest_mae",
        model_label="Random Forest Regressor (MAE)",
        estimator=estimator,
        cat_features=CAT_FEATURES,
        num_features=NUMERIC_FEATURES,
        menus=menus_meta,
        history_by_menu=history_by_menu,
        last_observed_date=max_date.date().isoformat(),
        sumber_data="sintetis",
        metrics=selected_metrics if isinstance(selected_metrics, dict) else None,
    )


def load_forecast_model() -> SalesForecastModel:
    """Muat artefak joblib jika tersedia di lokal; jika tidak, latih cepat dari CSV bersih."""
    if MODEL_JOBLIB.exists():
        try:
            return as_forecast_model(joblib.load(MODEL_JOBLIB))
        except Exception:
            pass
    return _fit_from_datasets()


__all__ = ["day_name_id", "load_evaluation_report", "load_forecast_model", "wib_tomorrow"]
