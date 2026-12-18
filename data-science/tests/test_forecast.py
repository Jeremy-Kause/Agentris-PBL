"""Pengujian validasi model forecast penjualan harian per menu (#36 / DS-12)."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
AI_SERVICE_ROOT = REPO_ROOT / "apps" / "ai-service"
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.forecast_model import (  # noqa: E402
    as_forecast_model,
    build_daily_panel,
    round_portions,
    wib_tomorrow,
)

SALES_CSV = REPO_ROOT / "data-science" / "datasets" / "processed" / "penjualan_sintetis_clean.csv"
MENU_CSV = REPO_ROOT / "data-science" / "datasets" / "reference" / "referensi_menu.csv"
MODEL_PATH = AI_SERVICE_ROOT / "models" / "forecast_model.joblib"
DS_REPORT_PATH = REPO_ROOT / "data-science" / "reports" / "forecast_evaluation.json"
AI_REPORT_PATH = AI_SERVICE_ROOT / "reports" / "forecast_evaluation.json"


class ForecastModelValidationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.sales_df = pd.read_csv(SALES_CSV)
        cls.menu_df = pd.read_csv(MENU_CSV)
        cls.report = json.loads(DS_REPORT_PATH.read_text(encoding="utf-8"))
        cls.model = as_forecast_model(joblib.load(MODEL_PATH))

    def test_no_temporal_leakage_in_split(self) -> None:
        ds = self.report["dataset"]
        train_max = pd.Timestamp(ds["train_date_range"][1])
        test_min = pd.Timestamp(ds["test_date_range"][0])
        self.assertLess(train_max, test_min, "Tanggal maksimum train harus lebih kecil dari tanggal minimum test.")
        self.assertTrue(ds["temporal_leakage_free"])
        self.assertEqual(ds["test_days"], 28)

    def test_manual_ma7_baseline_matches_report(self) -> None:
        panel = build_daily_panel(self.sales_df, self.menu_df)
        test_start = pd.Timestamp(self.report["dataset"]["test_date_range"][0])
        test_end = pd.Timestamp(self.report["dataset"]["test_date_range"][1])

        raw_errors: list[float] = []
        int_errors: list[int] = []
        for _, grp in panel.groupby("nama_menu", sort=False):
            grp = grp.sort_values("tanggal").reset_index(drop=True)
            qty = grp["jumlah"].to_numpy(dtype=float)
            dates = grp["tanggal"].to_numpy()
            for idx, dt in enumerate(dates):
                if test_start <= pd.Timestamp(dt) <= test_end:
                    # Rata-rata 7 hari sebelumnya secara ketat: [idx-7, idx)
                    window = qty[max(0, idx - 7) : idx]
                    ma7 = float(np.mean(window))
                    actual = float(qty[idx])
                    raw_errors.append(abs(actual - ma7))
                    int_errors.append(int(abs(actual - round_portions([ma7])[0])))

        manual_raw_mae = round(float(np.mean(raw_errors)), 4)
        manual_int_mae = round(float(np.mean(int_errors)), 4)

        ma7_row = next(r for r in self.report["model_comparison"] if r["key"] == "baseline_ma7")
        self.assertAlmostEqual(manual_raw_mae, ma7_row["mae_raw"], places=4)
        self.assertAlmostEqual(manual_int_mae, ma7_row["mae_int"], places=4)

    def test_selected_model_honestly_beats_or_falls_back_to_baseline(self) -> None:
        ma7 = next(r for r in self.report["model_comparison"] if r["key"] == "baseline_ma7")
        sel_key = self.report["selection"]["selected_model_key"]
        sel = next(r for r in self.report["model_comparison"] if r["key"] == sel_key)
        if sel_key != "baseline_ma7":
            self.assertLess(sel["mae_int"], ma7["mae_int"])
            self.assertLess(sel["mae_raw"], ma7["mae_raw"])
        self.assertTrue(AI_REPORT_PATH.exists())
        self.assertEqual(
            json.loads(AI_REPORT_PATH.read_text(encoding="utf-8"))["selection"],
            self.report["selection"],
        )

    def test_ablation_and_per_menu_reports_complete(self) -> None:
        stages = self.report["feature_ablation"]["stages"]
        self.assertGreaterEqual(len(stages), 5)
        self.assertEqual(len(self.report["per_menu_evaluation"]), len(self.menu_df))
        self.assertGreaterEqual(len(self.report["limitations"]), 3)

    def test_predict_outputs_reasonable_non_negative_integers(self) -> None:
        expected_ids = set(self.menu_df["id_menu"].astype(str))
        for target in ("2026-11-01", "2026-11-07", wib_tomorrow().isoformat()):
            with self.subTest(tanggal=target):
                preds = self.model.predict(target)
                self.assertEqual(len(preds), len(expected_ids))
                self.assertEqual({p["menu_id"] for p in preds}, expected_ids)
                for item in preds:
                    self.assertIsInstance(item["prediksi_porsi"], int)
                    self.assertGreaterEqual(item["prediksi_porsi"], 0)
                    self.assertLessEqual(item["prediksi_porsi"], 20)
                total = sum(int(item["prediksi_porsi"]) for item in preds)
                # Rata-rata historis ~28.8 porsi/hari; skala prediksi wajib masuk akal.
                self.assertGreaterEqual(total, 15)
                self.assertLessEqual(total, 45)

    def test_predict_range_seven_days(self) -> None:
        horizon = self.model.predict_range("2026-11-01", days=7)
        self.assertEqual(len(horizon), 7)
        dates = [day["tanggal"] for day in horizon]
        self.assertEqual(dates[0], "2026-11-01")
        self.assertEqual(dates[-1], "2026-11-07")
        for day in horizon:
            self.assertEqual(day["total_porsi"], sum(p["prediksi_porsi"] for p in day["predictions"]))


if __name__ == "__main__":
    unittest.main()
