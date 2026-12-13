# Skrip untuk melatih, membandingkan varian, dan mengkalibrasi ambang model intent Agentris.

import argparse
import json
import sys
from collections.abc import Callable
from dataclasses import dataclass, replace
from pathlib import Path
from shutil import get_terminal_size
from statistics import mean
from textwrap import fill

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, f1_score, recall_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import FeatureUnion, Pipeline

SERVICE_DIR = Path(__file__).resolve().parents[1]  # apps/ai-service
sys.path.insert(0, str(SERVICE_DIR))

from app.preprocessing import (  # noqa: E402
    normalize_text,
    normalize_text_v2,
    normalize_text_v3,
    normalize_text_v3_tanya,
    normalize_text_v4,
    normalize_text_v5,
)
from augment import augment_df  # noqa: E402

DEFAULT_DATA_DIR = SERVICE_DIR.parents[1] / "data-science" / "datasets" / "intent"
MODELS_DIR = SERVICE_DIR / "models"
CV_SPLITS = 5
CV_SEEDS = (42, 2026, 17)


# Konfigurasi hyperparameter dan preprocessing untuk satu kandidat pipeline intent.
@dataclass(frozen=True)
class IntentConfig:
    normalizer: Callable[[str], str]
    word_ngrams: tuple[int, int] = (1, 2)
    use_char_ngrams: bool = False
    use_augmentation: bool = False
    char_weight: float = 1.0
    c: float = 1.0
    sublinear_tf: bool = False


# Bangun pipeline TF-IDF (kata + opsional n-gram karakter) dan Logistic Regression.
def build_pipeline(config: IntentConfig) -> Pipeline:
    word_vectorizer = TfidfVectorizer(
        preprocessor=config.normalizer,
        ngram_range=config.word_ngrams,
        sublinear_tf=config.sublinear_tf,
    )
    if config.use_char_ngrams:
        char_vectorizer = TfidfVectorizer(
            preprocessor=config.normalizer,
            analyzer="char_wb",
            ngram_range=(2, 5),
            sublinear_tf=config.sublinear_tf,
        )
        features = FeatureUnion(
            [("kata", word_vectorizer), ("char", char_vectorizer)],
            transformer_weights={"char": config.char_weight},
        )
    else:
        features = word_vectorizer

    classifier = LogisticRegression(C=config.c, max_iter=2000)
    return Pipeline([("tfidf", features), ("clf", classifier)])


# Latih pipeline pada data, dengan augmentasi teks jika diaktifkan di konfigurasi.
def train_pipeline(data: pd.DataFrame, config: IntentConfig) -> Pipeline:
    training_data = augment_df(data) if config.use_augmentation else data
    return build_pipeline(config).fit(training_data["text"], training_data["intent"])


# Susun daftar varian konfigurasi yang akan dibandingkan.
def build_variants(*, compare_v3: bool = False, compare_v5: bool = False) -> dict[str, IntentConfig]:
    variants: dict[str, IntentConfig] = {
        "TF-IDF unigram + LR": IntentConfig(normalize_text, word_ngrams=(1, 1)),
        "TF-IDF unigram-bigram + LR": IntentConfig(normalize_text),
        "v2 angka-huruf": IntentConfig(normalize_text_v2),
        "v2 + char n-gram": IntentConfig(normalize_text_v2, use_char_ngrams=True),
        "v2 + char + augmentasi": IntentConfig(
            normalize_text_v2, use_char_ngrams=True, use_augmentation=True
        ),
        "v2 + char n-gram (bobot 0.5)": IntentConfig(
            normalize_text_v2, use_char_ngrams=True, char_weight=0.5
        ),
        "v3 + char + augmentasi": IntentConfig(
            normalize_text_v3, use_char_ngrams=True, use_augmentation=True
        ),
        "v4 + char + augmentasi": IntentConfig(
            normalize_text_v4, use_char_ngrams=True, use_augmentation=True
        ),
        "v4 + char + aug + sublinear": IntentConfig(
            normalize_text_v4, use_char_ngrams=True, use_augmentation=True, sublinear_tf=True
        ),
    }

    for c_value in (3, 10, 30):
        variants[f"v4 + char + aug (C={c_value})"] = IntentConfig(
            normalize_text_v4, use_char_ngrams=True, use_augmentation=True, c=c_value
        )
        variants[f"v4 + char + aug + sublinear (C={c_value})"] = IntentConfig(
            normalize_text_v4,
            use_char_ngrams=True,
            use_augmentation=True,
            c=c_value,
            sublinear_tf=True,
        )
        variants[f"v5 + char + aug + sublinear (C={c_value})"] = IntentConfig(
            normalize_text_v5,
            use_char_ngrams=True,
            use_augmentation=True,
            c=c_value,
            sublinear_tf=True,
        )

    if compare_v3:
        variants["v3 + char + augmentasi + token tanya"] = IntentConfig(
            normalize_text_v3_tanya, use_char_ngrams=True, use_augmentation=True
        )
    elif compare_v5:
        baseline = variants["v4 + char + aug (C=10)"]
        return {
            "v4": baseline,
            "v5": replace(baseline, normalizer=normalize_text_v5),
        }

    return variants


def load_csv(data_dir: Path, filename: str) -> pd.DataFrame:
    return pd.read_csv(data_dir / filename, encoding="utf-8-sig")


# Buat pembagian StratifiedGroupKFold berulang jika jumlah group_id per kelas mencukupi.
def build_cv_splits(train: pd.DataFrame) -> list[list[tuple[np.ndarray, np.ndarray]]]:
    if "group_id" not in train or train.groupby("intent")["group_id"].nunique().min() < CV_SPLITS:
        return []

    cv_splits = []
    for seed in CV_SEEDS:
        splitter = StratifiedGroupKFold(n_splits=CV_SPLITS, shuffle=True, random_state=seed)
        cv_splits.append(list(splitter.split(train, train["intent"], train["group_id"])))
    return cv_splits


# Hitung rata-rata Macro F1 dari seluruh pembagian grouped CV.
def evaluate_grouped_cv(
    data: pd.DataFrame,
    config: IntentConfig,
    cv_splits: list[list[tuple[np.ndarray, np.ndarray]]],
) -> float:
    scores: list[float] = []
    for split in cv_splits:
        predictions = pd.Series(index=data.index, dtype=object)
        for train_idx, val_idx in split:
            model = train_pipeline(data.iloc[train_idx], config)
            predictions.iloc[val_idx] = model.predict(data.iloc[val_idx]["text"])
        scores.append(float(f1_score(data["intent"], predictions, average="macro")))
    return mean(scores)


# Kumpulkan confidence tertinggi dan status benar/salah prediksi dari seluruh fold CV (OOF).
def collect_oof_predictions(
    data: pd.DataFrame,
    config: IntentConfig,
    cv_splits: list[list[tuple[np.ndarray, np.ndarray]]],
) -> tuple[np.ndarray, np.ndarray]:
    confidences: list[float] = []
    is_correct: list[bool] = []

    for split in cv_splits:
        for train_idx, val_idx in split:
            model = train_pipeline(data.iloc[train_idx], config)
            fold_data = data.iloc[val_idx]
            probabilities = model.predict_proba(fold_data["text"])
            predicted_labels = model.classes_[probabilities.argmax(axis=1)]
            confidences.extend(probabilities.max(axis=1))
            is_correct.extend(predicted_labels == fold_data["intent"].to_numpy())

    return np.array(confidences), np.array(is_correct, dtype=bool)


# Pilih ambang tertinggi yang membatasi porsi konfirmasi maksimal `max_confirm_rate`.
def select_confirm_threshold(confidences: np.ndarray, max_confirm_rate: float) -> float:
    candidates = np.round(np.arange(0.40, 0.951, 0.01), 2)
    feasible = [threshold for threshold in candidates if (confidences < threshold).mean() <= max_confirm_rate]
    return float(max(feasible)) if feasible else float(candidates[0])


# Rata-rata Macro F1 grouped CV dan validasi agar pemilihan varian tidak hanya kebetulan bagus di validasi.
def combined_selection_score(name: str, cv_scores: dict[str, float], val_scores: dict[str, float]) -> float:
    if name in cv_scores:
        return round((cv_scores[name] + val_scores[name]) / 2, 6)
    return round(val_scores[name], 6)


def print_threshold_table(
    title: str,
    confidences: np.ndarray,
    is_correct: np.ndarray,
    thresholds: list[float],
) -> None:
    is_wrong = ~is_correct
    total_wrong = is_wrong.sum()
    row_fmt = "{:>6}  {:>7}  {:>16}  {:>13}"
    header = row_fmt.format("Ambang", "Ditanya", "Salah tertangkap", "Akurasi lolos")

    print(f"\n- {title}")
    print(header)
    print("-" * len(header))
    for threshold in thresholds:
        asked = confidences < threshold
        caught_rate = f"{(asked & is_wrong).sum() / total_wrong:.1%}" if total_wrong else "-"
        passed_accuracy = f"{is_correct[~asked].mean():.1%}" if (~asked).any() else "-"
        print(row_fmt.format(f"{threshold:.2f}", f"{asked.mean():.1%}", caught_rate, passed_accuracy))


def print_prediction_report(
    data: pd.DataFrame,
    model: Pipeline,
    predictions: np.ndarray,
    split_name: str,
    *,
    verbose: bool = False,
) -> None:
    actual = data["intent"]
    labels = np.union1d(actual, predictions)

    print(f"\n- Laporan per kelas ({split_name})")
    print(classification_report(actual, predictions, labels=labels, digits=3, zero_division=0).rstrip())

    matrix = confusion_matrix(actual, predictions, labels=labels)
    print(f"\n- Confusion matrix ({split_name})")
    print("Baris aktual, kolom prediksi")
    print(pd.DataFrame(matrix, index=labels, columns=labels).to_string())

    if not verbose:
        return

    probabilities = model.predict_proba(data["text"]).max(axis=1)
    wrong_mask = (actual != predictions).to_numpy()
    mistakes = data.loc[wrong_mask, ["id", "text", "intent"]].assign(
        prediksi=predictions[wrong_mask],
        confidence=probabilities[wrong_mask].round(2),
    )

    print(f"\nSalah prediksi  {len(mistakes)} dari {len(data)}")
    if not mistakes.empty:
        print("ID | Label asli -> Prediksi | Confidence")
        line_width = min(get_terminal_size().columns, 80)
        for row in mistakes.itertuples(index=False):
            print(f"\n{row.id} | {row.intent} -> {row.prediksi} | {row.confidence:.2f}")
            print(fill(row.text, width=line_width, initial_indent="  ", subsequent_indent="  "))


def _print_compare_v3_report(
    val: pd.DataFrame,
    models: dict[str, Pipeline],
    val_predictions: dict[str, np.ndarray],
    cv_scores: dict[str, float],
    val_scores: dict[str, float],
    best_name: str,
    *,
    verbose: bool,
) -> None:
    print("| Varian | Macro F1 grouped CV | Macro F1 validasi | Recall di_luar_konteks (validasi) |")
    print("| :--- | ---: | ---: | ---: |")
    is_out_of_context = val["intent"] == "di_luar_konteks"
    for name, predictions in val_predictions.items():
        recall = recall_score(is_out_of_context, predictions == "di_luar_konteks", zero_division=0)
        print(f"| {name} | {cv_scores[name]:.3f} | {val_scores[name]:.3f} | {recall:.3f} |")

    print("\nVarian teratas (rata-rata grouped CV dan validasi):", best_name)
    if verbose:
        print_prediction_report(val, models[best_name], val_predictions[best_name], "validasi", verbose=True)


def _print_compare_v5_report(
    val: pd.DataFrame,
    models: dict[str, Pipeline],
    val_predictions: dict[str, np.ndarray],
    cv_scores: dict[str, float],
    val_scores: dict[str, float],
    *,
    verbose: bool,
) -> None:
    actual = val["intent"].to_numpy()
    transaction_labels = ["pemasukan", "pengeluaran"]
    is_transaction = np.isin(actual, transaction_labels)

    print("\nPerbandingan fitur arah uang (C=10)")
    print(f"{'Varian':<6}  {'Macro F1 CV':>11}  {'Macro F1 val':>12}  {'Arah tertukar (val)':>19}")
    for name, predictions in val_predictions.items():
        swapped = is_transaction & np.isin(predictions, transaction_labels) & (actual != predictions)
        print(f"{name:<6}  {cv_scores[name]:>11.3f}  {val_scores[name]:>12.3f}  {swapped.sum():>19}")

    if verbose:
        for name, predictions in val_predictions.items():
            print_prediction_report(val, models[name], predictions, f"validasi {name}", verbose=True)


def _save_artifacts(model: Pipeline, best_name: str, confirm_threshold: float | None) -> None:
    MODELS_DIR.mkdir(exist_ok=True)
    joblib.dump(model, MODELS_DIR / "intent_model.joblib")
    (MODELS_DIR / "intent_config.json").write_text(
        json.dumps({"varian": best_name, "ambang_konfirmasi": confirm_threshold}, indent=2),
        encoding="utf-8",
    )
    print("\nModel        models/intent_model.joblib")
    print("Konfigurasi  models/intent_config.json")


def parse_args() -> tuple[argparse.ArgumentParser, argparse.Namespace]:
    parser = argparse.ArgumentParser(description="Latih, bandingkan, dan kalibrasi model intent Agentris.")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--train", default="intent_train.csv")
    parser.add_argument("--val", default="intent_validation.csv")
    parser.add_argument("--test", default="intent_test.csv")
    parser.add_argument("--verbose", action="store_true", help="Tampilkan tabel seluruh varian dan contoh salah prediksi.")
    compare_group = parser.add_mutually_exclusive_group()
    compare_group.add_argument(
        "--compare-v3", action="store_true", help="Bandingkan v2 dan v3 dengan CV per skenario dan validasi."
    )
    compare_group.add_argument(
        "--compare-v5", action="store_true", help="Bandingkan v4 dan v5 dengan CV per skenario dan validasi."
    )
    parser.add_argument(
        "--maks-tanya",
        type=float,
        default=0.20,
        help="Batas porsi pesan yang boleh diminta konfirmasi saat memilih ambang (default 0.20).",
    )
    return parser, parser.parse_args()


def main() -> None:
    parser, args = parse_args()
    train = load_csv(args.data, args.train)
    val = load_csv(args.data, args.val)

    if args.compare_v3 or args.compare_v5:
        compare_version = "v5" if args.compare_v5 else "v3"
        if any("group_id" not in df or df["group_id"].isna().any() for df in (train, val)):
            parser.error(f"Data latih dan validasi memerlukan group_id untuk perbandingan {compare_version}.")
        if not set(train["group_id"]).isdisjoint(val["group_id"]):
            parser.error("Skenario data latih dan validasi harus terpisah.")

    cv_splits = build_cv_splits(train)
    if (args.compare_v3 or args.compare_v5) and not cv_splits:
        compare_version = "v5" if args.compare_v5 else "v3"
        parser.error(f"Perbandingan {compare_version} memerlukan minimal {CV_SPLITS} skenario per kelas pada data latih.")

    variants = build_variants(compare_v3=args.compare_v3, compare_v5=args.compare_v5)
    print(f"Training intent | {len(train)} data latih | {len(val)} validasi | {len(variants)} varian", flush=True)

    candidate_models: dict[str, Pipeline] = {}
    val_predictions: dict[str, np.ndarray] = {}
    val_scores: dict[str, float] = {}
    cv_scores: dict[str, float] = {}

    for name, config in variants.items():
        candidate = train_pipeline(train, config)
        candidate_models[name] = candidate
        val_predictions[name] = candidate.predict(val["text"])
        val_scores[name] = float(f1_score(val["intent"], val_predictions[name], average="macro"))
        if cv_splits:
            cv_scores[name] = evaluate_grouped_cv(train, config, cv_splits)

    best_name = max(
        val_scores,
        key=lambda name: (combined_selection_score(name, cv_scores, val_scores), val_scores[name]),
    )

    if args.compare_v3:
        _print_compare_v3_report(
            val, candidate_models, val_predictions, cv_scores, val_scores, best_name, verbose=args.verbose
        )
        return

    if args.compare_v5:
        _print_compare_v5_report(
            val, candidate_models, val_predictions, cv_scores, val_scores, verbose=args.verbose
        )
        return

    final_model = train_pipeline(pd.concat([train, val], ignore_index=True), variants[best_name])
    test = load_csv(args.data, args.test)

    if args.verbose:
        name_width = max(map(len, candidate_models))
        print("\nPerbandingan varian (Macro F1 sebelum latih ulang)")
        print(f"{'Varian':<{name_width}}  {'CV grup':>7}  {'Validasi':>8}  {'Uji awal':>8}")
        for name, candidate in candidate_models.items():
            cv_display = f"{cv_scores[name]:.3f}" if name in cv_scores else "-"
            test_f1 = f1_score(test["intent"], candidate.predict(test["text"]), average="macro")
            print(f"{name:<{name_width}}  {cv_display:>7}  {val_scores[name]:>8.3f}  {test_f1:>8.3f}")

    test_predictions = final_model.predict(test["text"])
    test_correct = test_predictions == test["intent"].to_numpy()
    test_f1 = f1_score(test["intent"], test_predictions, average="macro")
    best_cv_display = f"{cv_scores[best_name]:.3f}" if best_name in cv_scores else "-"

    print(f"\n- Evaluasi model final (uji, {len(test)} pesan)")
    print(f"Varian terpilih | {best_name}")
    print(f"Macro F1 | CV {best_cv_display} | validasi {val_scores[best_name]:.3f} | uji {test_f1:.3f}")
    print(f"Akurasi uji | {test_correct.mean():.1%} ({test_correct.sum()}/{len(test)})")
    print_prediction_report(test, final_model, test_predictions, "uji", verbose=args.verbose)

    # Ambang konfirmasi dihitung hanya dari prediksi out-of-fold data latih agar tidak bocor ke data uji.
    confirm_threshold: float | None = None
    if cv_splits:
        oof_confidences, oof_correct = collect_oof_predictions(train, variants[best_name], cv_splits)
        confirm_threshold = select_confirm_threshold(oof_confidences, args.maks_tanya)
        test_confidences = final_model.predict_proba(test["text"]).max(axis=1)
        displayed_thresholds = sorted({0.50, 0.60, 0.70, confirm_threshold})
        print_threshold_table("Ambang konfirmasi (latih, out-of-fold)", oof_confidences, oof_correct, displayed_thresholds)
        print(f"\nAmbang terpilih   {confirm_threshold:.2f}")
        print(f"Batas ditanya     maks {args.maks_tanya:.0%} (data latih)")
        print_threshold_table("Ambang konfirmasi (uji)", test_confidences, test_correct, [confirm_threshold])
    else:
        print("Ambang konfirmasi dilewati karena group_id data latih belum cukup.")

    _save_artifacts(final_model, best_name, confirm_threshold)


if __name__ == "__main__":
    main()

