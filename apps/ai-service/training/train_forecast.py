"""Skrip pelatihan, validasi deret waktu, uji ablasi, dan ekspor model forecast harian per menu.

Jalankan dari folder ``apps/ai-service``:
    .\\.venv\\Scripts\\python.exe training\\train_forecast.py
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import PoissonRegressor, Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = AI_SERVICE_ROOT.parents[1]
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.forecast_model import (  # noqa: E402
    CALENDAR_FEATURES,
    CAT_FEATURES,
    HOLIDAY_FEATURES,
    LAG_FEATURES,
    NUMERIC_FEATURES,
    ROLLING_FEATURES,
    SalesForecastModel,
    add_time_features,
    build_daily_panel,
    round_portions,
)

DEFAULT_SALES_PATH = REPO_ROOT / "data-science" / "datasets" / "processed" / "penjualan_sintetis_clean.csv"
DEFAULT_MENU_PATH = REPO_ROOT / "data-science" / "datasets" / "reference" / "referensi_menu.csv"
DEFAULT_MODEL_PATH = AI_SERVICE_ROOT / "models" / "forecast_model.joblib"
DEFAULT_AI_REPORT_PATH = AI_SERVICE_ROOT / "reports" / "forecast_evaluation.json"
DEFAULT_DS_REPORT_PATH = REPO_ROOT / "data-science" / "reports" / "forecast_evaluation.json"

WARMUP_DAYS = 7
TEST_DAYS = 28  # 4 minggu penuh terakhir sebagai holdout uji tanpa kebocoran
CV_FOLDS = 5


def build_pipeline(estimator, num_cols: tuple[str, ...], scale_numeric: bool = False) -> Pipeline:
    """Bangun pipeline preprocessing OneHot + opsional StandardScaler + estimator."""
    num_transformer = StandardScaler() if scale_numeric else "passthrough"
    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), list(CAT_FEATURES)),
            ("num", num_transformer, list(num_cols)),
        ]
    )
    return Pipeline([("preprocessor", preprocessor), ("model", estimator)])


def make_date_tscv_splits(train_df: pd.DataFrame, n_splits: int = CV_FOLDS) -> list[tuple[np.ndarray, np.ndarray]]:
    """Buat split expanding-window berdasarkan tanggal unik agar semua menu di tanggal sama berada di fold sama."""
    unique_dates = np.sort(train_df["tanggal"].unique())
    fold_size = len(unique_dates) // (n_splits + 1)
    if fold_size < 1:
        raise ValueError("Jumlah tanggal latih terlalu sedikit untuk TimeSeriesSplit.")
    splits: list[tuple[np.ndarray, np.ndarray]] = []
    for fold in range(1, n_splits + 1):
        tr_dates = unique_dates[: fold_size * fold]
        va_dates = unique_dates[fold_size * fold : fold_size * (fold + 1)]
        tr_mask = train_df["tanggal"].isin(tr_dates).to_numpy()
        va_mask = train_df["tanggal"].isin(va_dates).to_numpy()
        assert train_df.loc[tr_mask, "tanggal"].max() < train_df.loc[va_mask, "tanggal"].min()
        splits.append((tr_mask, va_mask))
    return splits


def evaluate_predictions(y_true: np.ndarray, y_pred_raw: np.ndarray) -> dict[str, float]:
    """Hitung metrik regresi dan ketepatan porsi bulat (>= 0)."""
    y_true_arr = np.asarray(y_true, dtype=float)
    y_clipped = np.clip(np.asarray(y_pred_raw, dtype=float), 0.0, None)
    y_int = round_portions(y_clipped)

    abs_err_int = np.abs(y_true_arr - y_int)
    total_actual = float(np.sum(y_true_arr))
    wape = float(np.sum(abs_err_int) / total_actual) if total_actual > 0 else 0.0

    # MAPE hanya dihitung pada hari dengan penjualan aktual > 0 (karena 0 menyebabkan pembagian nol).
    nonzero_mask = y_true_arr > 0
    mape_nonzero = (
        float(np.mean(np.abs(y_true_arr[nonzero_mask] - y_int[nonzero_mask]) / y_true_arr[nonzero_mask]))
        if np.any(nonzero_mask)
        else 0.0
    )

    return {
        "mae_int": round(float(mean_absolute_error(y_true_arr, y_int)), 4),
        "mae_raw": round(float(mean_absolute_error(y_true_arr, y_clipped)), 4),
        "rmse_raw": round(float(root_mean_squared_error(y_true_arr, y_clipped)), 4),
        "wape": round(wape, 4),
        "mape_nonzero": round(mape_nonzero, 4),
        "within_1_portion": round(float(np.mean(abs_err_int <= 1)), 4),
        "within_2_portions": round(float(np.mean(abs_err_int <= 2)), 4),
        "r2_raw": round(float(r2_score(y_true_arr, y_clipped)), 4),
    }


def candidate_specs() -> list[dict[str, object]]:
    """Daftar kandidat ML untuk dibandingkan dengan baseline Moving Average 7 Hari."""
    return [
        {
            "key": "ridge_regression",
            "label": "Ridge Regression (alpha=10)",
            "kind": "ml",
            "scale": True,
            "factory": lambda: Ridge(alpha=10.0),
        },
        {
            "key": "poisson_regressor",
            "label": "Poisson Regressor (alpha=0.1)",
            "kind": "ml",
            "scale": True,
            "factory": lambda: PoissonRegressor(alpha=0.1, max_iter=1000),
        },
        {
            "key": "hgb_mae",
            "label": "HistGradientBoosting (MAE)",
            "kind": "ml",
            "scale": False,
            "factory": lambda: HistGradientBoostingRegressor(
                loss="absolute_error",
                max_depth=3,
                learning_rate=0.05,
                max_iter=100,
                min_samples_leaf=20,
                random_state=42,
            ),
        },
        {
            "key": "random_forest_mae",
            "label": "Random Forest Regressor (MAE)",
            "kind": "ml",
            "scale": False,
            "factory": lambda: RandomForestRegressor(
                criterion="absolute_error",
                n_estimators=120,
                max_depth=4,
                min_samples_leaf=15,
                random_state=42,
                n_jobs=-1,
            ),
        },
    ]


def baseline_specs() -> list[dict[str, str]]:
    """Daftar baseline statistik deret waktu tanpa kebocoran data."""
    return [
        {"key": "baseline_ma7", "label": "Baseline Moving Average 7 Hari (MA-7)", "column": "rolling_mean_7"},
        {"key": "baseline_ma14", "label": "Baseline Moving Average 14 Hari (MA-14)", "column": "rolling_mean_14"},
        {"key": "baseline_ma28", "label": "Baseline Moving Average 28 Hari (MA-28)", "column": "rolling_mean_28"},
        {"key": "baseline_expanding_mean", "label": "Baseline Expanding Mean", "column": "expanding_mean"},
    ]


def train_and_evaluate(
    sales_path: Path = DEFAULT_SALES_PATH,
    menu_path: Path = DEFAULT_MENU_PATH,
    model_output_path: Path | None = DEFAULT_MODEL_PATH,
    report_paths: tuple[Path, ...] = (DEFAULT_AI_REPORT_PATH, DEFAULT_DS_REPORT_PATH),
) -> tuple[SalesForecastModel, dict[str, object]]:
    """Jalankan pipeline lengkap training, evaluasi holdout & CV, ablasi, dan simpan artefak."""
    sales_df = pd.read_csv(sales_path)
    menu_df = pd.read_csv(menu_path)

    full_panel = build_daily_panel(sales_df, menu_df)
    featured_panel = add_time_features(full_panel)

    min_date = featured_panel["tanggal"].min()
    max_date = featured_panel["tanggal"].max()
    warmup_cutoff = min_date + pd.Timedelta(days=WARMUP_DAYS)
    model_df = featured_panel[featured_panel["tanggal"] >= warmup_cutoff].copy().reset_index(drop=True)

    test_start = max_date - pd.Timedelta(days=TEST_DAYS - 1)
    train_df = model_df[model_df["tanggal"] < test_start].copy().reset_index(drop=True)
    test_df = model_df[model_df["tanggal"] >= test_start].copy().reset_index(drop=True)

    # Pemeriksaan wajib: tidak boleh ada data masa depan yang masuk ke training.
    assert train_df["tanggal"].max() < test_df["tanggal"].min(), "Kebocoran temporal terdeteksi!"

    cv_splits = make_date_tscv_splits(train_df, n_splits=CV_FOLDS)
    all_feature_cols = [*CAT_FEATURES, *NUMERIC_FEATURES]

    comparison_rows: list[dict[str, object]] = []
    test_predictions_by_key: dict[str, np.ndarray] = {}

    # 1. Evaluasi semua baseline.
    for spec in baseline_specs():
        col = spec["column"]
        cv_mae_int = []
        cv_mae_raw = []
        for _, va_mask in cv_splits:
            va = train_df.iloc[va_mask]
            raw = np.clip(va[col].to_numpy(dtype=float), 0.0, None)
            cv_mae_raw.append(float(mean_absolute_error(va["jumlah"], raw)))
            cv_mae_int.append(float(mean_absolute_error(va["jumlah"], round_portions(raw))))

        test_raw = np.clip(test_df[col].to_numpy(dtype=float), 0.0, None)
        test_predictions_by_key[spec["key"]] = test_raw
        metrics = evaluate_predictions(test_df["jumlah"].to_numpy(), test_raw)
        comparison_rows.append(
            {
                "key": spec["key"],
                "label": spec["label"],
                "kind": "baseline",
                "cv_mae_int": round(float(np.mean(cv_mae_int)), 4),
                "cv_mae_raw": round(float(np.mean(cv_mae_raw)), 4),
                **metrics,
            }
        )

    # 2. Evaluasi kandidat ML dengan fitur lengkap.
    ml_specs = candidate_specs()
    for spec in ml_specs:
        cv_mae_int = []
        cv_mae_raw = []
        for tr_mask, va_mask in cv_splits:
            tr, va = train_df.iloc[tr_mask], train_df.iloc[va_mask]
            pipe = build_pipeline(spec["factory"](), NUMERIC_FEATURES, scale_numeric=bool(spec["scale"]))
            pipe.fit(tr[all_feature_cols], tr["jumlah"])
            pred = np.clip(pipe.predict(va[all_feature_cols]), 0.0, None)
            cv_mae_raw.append(float(mean_absolute_error(va["jumlah"], pred)))
            cv_mae_int.append(float(mean_absolute_error(va["jumlah"], round_portions(pred))))

        pipe = build_pipeline(spec["factory"](), NUMERIC_FEATURES, scale_numeric=bool(spec["scale"]))
        pipe.fit(train_df[all_feature_cols], train_df["jumlah"])
        test_raw = np.clip(pipe.predict(test_df[all_feature_cols]), 0.0, None)
        test_predictions_by_key[str(spec["key"])] = test_raw
        metrics = evaluate_predictions(test_df["jumlah"].to_numpy(), test_raw)
        comparison_rows.append(
            {
                "key": spec["key"],
                "label": spec["label"],
                "kind": "ml",
                "cv_mae_int": round(float(np.mean(cv_mae_int)), 4),
                "cv_mae_raw": round(float(np.mean(cv_mae_raw)), 4),
                **metrics,
            }
        )

    # 3. Pilih kandidat ML terbaik berdasarkan CV TimeSeriesSplit (tanpa mengintip test set),
    # lalu bandingkan secara jujur terhadap Baseline MA-7 pada holdout test set (AC #4).
    baseline_ma7_row = next(row for row in comparison_rows if row["key"] == "baseline_ma7")
    ml_rows = [row for row in comparison_rows if row["kind"] == "ml"]
    best_ml_row = min(ml_rows, key=lambda r: (float(r["cv_mae_int"]), float(r["cv_mae_raw"])))
    best_ml_spec = next(spec for spec in ml_specs if spec["key"] == best_ml_row["key"])

    ml_beats_baseline = (
        float(best_ml_row["mae_int"]) < float(baseline_ma7_row["mae_int"])
        and float(best_ml_row["mae_raw"]) < float(baseline_ma7_row["mae_raw"])
    )

    if ml_beats_baseline:
        selected_row = best_ml_row
        selected_spec = best_ml_spec
        selection_reason = (
            f"{best_ml_row['label']} meraih CV TimeSeriesSplit MAE terendah di antara model ML "
            f"({best_ml_row['cv_mae_int']:.4f} porsi) sekaligus mengalahkan Baseline MA-7 pada holdout uji 28 hari "
            f"(MAE porsi bulat {best_ml_row['mae_int']:.4f} vs {baseline_ma7_row['mae_int']:.4f}, "
            f"turun {(1.0 - float(best_ml_row['mae_int']) / float(baseline_ma7_row['mae_int'])) * 100:.1f}%, "
            f"dan RMSE {best_ml_row['rmse_raw']:.4f} vs {baseline_ma7_row['rmse_raw']:.4f})."
        )
    else:
        selected_row = baseline_ma7_row
        selected_spec = None
        selection_reason = (
            f"Kandidat ML terbaik di CV ({best_ml_row['label']}, MAE uji {best_ml_row['mae_int']:.4f}) "
            f"tidak lebih baik daripada Baseline MA-7 (MAE uji {baseline_ma7_row['mae_int']:.4f}), "
            "sehingga Baseline MA-7 dipilih sesuai prinsip parsimoni."
        )

    # 4. Uji ablasi fitur pada arsitektur ML terbaik (dengan vs tanpa fitur waktu, libur, lag, rolling).
    ablation_stages: list[tuple[str, tuple[str, ...]]] = [
        ("1. Menu & harga saja (tanpa fitur waktu)", ("harga",)),
        ("2. + Kalender & akhir pekan", ("harga", *CALENDAR_FEATURES)),
        ("3. + Flag libur nasional & libur kampus", ("harga", *CALENDAR_FEATURES, *HOLIDAY_FEATURES)),
        ("4. + Lag 1 & 7 hari", ("harga", *CALENDAR_FEATURES, *HOLIDAY_FEATURES, *LAG_FEATURES)),
        ("5. + Rolling & expanding (fitur lengkap)", NUMERIC_FEATURES),
    ]
    ablation_rows: list[dict[str, object]] = []
    for stage_label, num_subset in ablation_stages:
        subset_cols = [*CAT_FEATURES, *num_subset]
        cv_int_scores = []
        for tr_mask, va_mask in cv_splits:
            tr, va = train_df.iloc[tr_mask], train_df.iloc[va_mask]
            pipe = build_pipeline(best_ml_spec["factory"](), num_subset, scale_numeric=bool(best_ml_spec["scale"]))
            pipe.fit(tr[subset_cols], tr["jumlah"])
            pred = np.clip(pipe.predict(va[subset_cols]), 0.0, None)
            cv_int_scores.append(float(mean_absolute_error(va["jumlah"], round_portions(pred))))

        pipe = build_pipeline(best_ml_spec["factory"](), num_subset, scale_numeric=bool(best_ml_spec["scale"]))
        pipe.fit(train_df[subset_cols], train_df["jumlah"])
        pred_test = np.clip(pipe.predict(test_df[subset_cols]), 0.0, None)
        metrics = evaluate_predictions(test_df["jumlah"].to_numpy(), pred_test)
        ablation_rows.append(
            {
                "stage": stage_label,
                "feature_count": len(subset_cols),
                "cv_mae_int": round(float(np.mean(cv_int_scores)), 4),
                **metrics,
            }
        )

    # 5. Evaluasi MAE per menu (Baseline MA-7 vs Model Terpilih).
    selected_key = str(selected_row["key"])
    eval_frame = test_df[["tanggal", "id_menu", "nama_menu", "kategori", "jumlah"]].copy()
    eval_frame["pred_ma7"] = round_portions(test_predictions_by_key["baseline_ma7"])
    eval_frame["pred_selected"] = round_portions(test_predictions_by_key[selected_key])

    per_menu_rows: list[dict[str, object]] = []
    for (menu_id, nama_menu, kategori), grp in eval_frame.groupby(["id_menu", "nama_menu", "kategori"], sort=True):
        ma7_mae = float(mean_absolute_error(grp["jumlah"], grp["pred_ma7"]))
        sel_mae = float(mean_absolute_error(grp["jumlah"], grp["pred_selected"]))
        per_menu_rows.append(
            {
                "menu_id": str(menu_id),
                "nama_menu": str(nama_menu),
                "kategori": str(kategori),
                "actual_daily_mean": round(float(grp["jumlah"].mean()), 2),
                "ma7_pred_mean": round(float(grp["pred_ma7"].mean()), 2),
                "selected_pred_mean": round(float(grp["pred_selected"].mean()), 2),
                "ma7_mae": round(ma7_mae, 4),
                "selected_mae": round(sel_mae, 4),
                "mae_delta": round(sel_mae - ma7_mae, 4),
            }
        )
    per_menu_rows.sort(key=lambda row: (-float(row["actual_daily_mean"]), str(row["menu_id"])))

    # 6. Latih ulang model terpilih pada seluruh riwayat pasca-warmup untuk serving.
    if selected_spec is not None:
        final_estimator = build_pipeline(
            selected_spec["factory"](),
            NUMERIC_FEATURES,
            scale_numeric=bool(selected_spec["scale"]),
        )
        final_estimator.fit(model_df[all_feature_cols], model_df["jumlah"])
    else:
        final_estimator = None

    menus_meta = tuple(
        {
            "menu_id": str(row.id_menu),
            "nama_menu": str(row.nama_menu),
            "kategori": str(row.kategori),
            "harga": int(row.harga),
        }
        for row in menu_df.drop_duplicates("nama_menu").sort_values("id_menu").itertuples(index=False)
    )

    history_by_menu: dict[str, list[tuple[str, float]]] = {}
    for nama_menu, grp in full_panel.groupby("nama_menu", sort=False):
        history_by_menu[str(nama_menu)] = [
            (pd.Timestamp(row.tanggal).date().isoformat(), float(row.jumlah))
            for row in grp.sort_values("tanggal").itertuples(index=False)
        ]

    created_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    artifact = SalesForecastModel(
        model_name=selected_key,
        model_label=str(selected_row["label"]),
        estimator=final_estimator,
        cat_features=CAT_FEATURES,
        num_features=NUMERIC_FEATURES,
        menus=menus_meta,
        history_by_menu=history_by_menu,
        last_observed_date=max_date.date().isoformat(),
        sumber_data="sintetis",
        metrics={
            "cv_mae_int": selected_row["cv_mae_int"],
            "test_mae_int": selected_row["mae_int"],
            "test_mae_raw": selected_row["mae_raw"],
            "test_rmse_raw": selected_row["rmse_raw"],
            "test_wape": selected_row["wape"],
            "within_1_portion": selected_row["within_1_portion"],
            "within_2_portions": selected_row["within_2_portions"],
            "baseline_ma7_test_mae_int": baseline_ma7_row["mae_int"],
            "baseline_ma7_test_mae_raw": baseline_ma7_row["mae_raw"],
            "mae_improvement_vs_ma7_pct": round(
                (1.0 - float(selected_row["mae_int"]) / float(baseline_ma7_row["mae_int"])) * 100.0,
                2,
            ),
        },
        created_at=created_at,
    )

    report: dict[str, object] = {
        "created_at": created_at,
        "dataset": {
            "source_file": str(sales_path.relative_to(REPO_ROOT).as_posix()),
            "menu_reference_file": str(menu_path.relative_to(REPO_ROOT).as_posix()),
            "sumber_data": "sintetis",
            "menu_count": len(menus_meta),
            "full_date_range": [min_date.date().isoformat(), max_date.date().isoformat()],
            "full_panel_rows": int(len(full_panel)),
            "warmup_days": WARMUP_DAYS,
            "train_date_range": [
                train_df["tanggal"].min().date().isoformat(),
                train_df["tanggal"].max().date().isoformat(),
            ],
            "train_rows": int(len(train_df)),
            "test_date_range": [
                test_df["tanggal"].min().date().isoformat(),
                test_df["tanggal"].max().date().isoformat(),
            ],
            "test_days": TEST_DAYS,
            "test_rows": int(len(test_df)),
            "temporal_leakage_free": bool(train_df["tanggal"].max() < test_df["tanggal"].min()),
            "cv_folds": CV_FOLDS,
        },
        "selection": {
            "selected_model_key": selected_key,
            "selected_model_label": selected_row["label"],
            "beats_baseline_ma7": ml_beats_baseline,
            "reason": selection_reason,
            "selected_metrics": artifact.metrics,
        },
        "model_comparison": comparison_rows,
        "feature_ablation": {
            "architecture": best_ml_row["label"],
            "stages": ablation_rows,
        },
        "per_menu_evaluation": per_menu_rows,
        "sample_predictions": {
            "2026-11-01": artifact.predict("2026-11-01")[:5],
        },
        "limitations": [
            "Model dilatih memakai data penjualan sintetis Agustus-Oktober 2026 (92 hari) karena catatan penjualan primer UMKM dengan rincian menu belum mencakup rentang harian penuh; metrik evaluasi mencerminkan pola data simulasi.",
            "Riwayat 92 hari belum mencakup musiman tahunan penuh seperti bulan Ramadan, libur lebaran, atau pergantian semester penuh.",
            "Prediksi porsi harian belum menghitung kejadian mendadak seperti hujan deras, pesanan katering besar, atau warung tutup di luar jadwal.",
            "Model perlu dilatih ulang setelah transaksi nyata tercatat rutin minimal 4-8 minggu penuh di database produksi.",
        ],
    }

    if model_output_path is not None:
        model_output_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(artifact, model_output_path)

    for report_path in report_paths:
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return artifact, report


def _print_summary(report: dict[str, object], verbose: bool = False) -> None:
    ds = report["dataset"]
    sel = report["selection"]
    print("=== Agentris Daily Per-Menu Sales Forecast Training ===")
    print(f"Train : {ds['train_date_range'][0]} .. {ds['train_date_range'][1]} ({ds['train_rows']} rows)")
    print(f"Test  : {ds['test_date_range'][0]} .. {ds['test_date_range'][1]} ({ds['test_rows']} rows)")
    print(f"No temporal leakage: {ds['temporal_leakage_free']}")
    print()
    print("--- Perbandingan Model (5-Fold TimeSeriesSplit CV + Holdout 28 Hari) ---")
    print(f"{'Model':42s} | {'CV MAE':>7s} | {'Test MAE':>8s} | {'Raw MAE':>7s} | {'RMSE':>6s} | {'WAPE':>6s} | {'±1':>6s} | {'±2':>6s}")
    for row in report["model_comparison"]:
        print(
            f"{row['label']:42s} | {row['cv_mae_int']:7.4f} | {row['mae_int']:8.4f} | "
            f"{row['mae_raw']:7.4f} | {row['rmse_raw']:6.4f} | {row['wape']:6.3f} | "
            f"{row['within_1_portion']:6.3f} | {row['within_2_portions']:6.3f}"
        )
    print()
    print(f"Model terpilih: {sel['selected_model_label']} ({sel['selected_model_key']})")
    print(f"Alasan        : {sel['reason']}")
    print()
    print(f"--- Uji Ablasi Fitur ({report['feature_ablation']['architecture']}) ---")
    for row in report["feature_ablation"]["stages"]:
        print(
            f"{row['stage']:45s} | fitur={row['feature_count']:2d} | CV MAE={row['cv_mae_int']:.4f} | "
            f"Test MAE={row['mae_int']:.4f} | RMSE={row['rmse_raw']:.4f} | ±2={row['within_2_portions']:.3f}"
        )
    if verbose:
        print()
        print("--- Evaluasi MAE per Menu (Holdout 28 Hari) ---")
        for row in report["per_menu_evaluation"]:
            print(
                f"{row['menu_id']} {row['nama_menu']:28s} | avg={row['actual_daily_mean']:4.2f} | "
                f"MA7={row['ma7_mae']:.3f} | Model={row['selected_mae']:.3f} | delta={row['mae_delta']:+.3f}"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description="Latih dan evaluasi model forecast penjualan harian per menu.")
    parser.add_argument("--sales", type=Path, default=DEFAULT_SALES_PATH)
    parser.add_argument("--menus", type=Path, default=DEFAULT_MENU_PATH)
    parser.add_argument("--output", type=Path, default=DEFAULT_MODEL_PATH)
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args()

    _, report = train_and_evaluate(
        sales_path=args.sales,
        menu_path=args.menus,
        model_output_path=args.output,
    )
    _print_summary(report, verbose=args.verbose)
    print(f"\nArtefak tersimpan di: {args.output}")
    print(f"Laporan evaluasi    : {DEFAULT_AI_REPORT_PATH} & {DEFAULT_DS_REPORT_PATH}")


if __name__ == "__main__":
    main()
