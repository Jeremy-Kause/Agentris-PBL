# Skrip untuk melatih, mengevaluasi, dan mempromosikan model sentimen Agentris.

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import unicodedata
from collections.abc import Callable
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.metrics import classification_report, confusion_matrix

SERVICE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVICE_DIR))

from app.sentiment_model import LABELS, as_sentiment_model  # noqa: E402
from training.sentiment_augment import extra_sentiment_examples  # noqa: E402
from training.sentiment_search import (  # noqa: E402
    BASELINE,
    PREVIOUS,
    SEED,
    CandidateResult,
    Config,
    Recipe,
    evaluate_recipe,
    grouped_folds,
    improves,
    metrics,
    run_search,
    selection_rank,
    shortlist,
)

V5_DATASET_COMMIT = "18743db05bbc2094862b5629ab9ccf27cf87d249"
V6_DATA_DIR = SERVICE_DIR.parents[1] / "data-science" / "datasets" / "sentiment"
MODEL_PATH = SERVICE_DIR / "models" / "sentiment_model.joblib"
PREVIOUS_MODEL_PATH = SERVICE_DIR / "models" / "archive" / "sentiment_previous.joblib"
REPORT_PATH = SERVICE_DIR / "reports" / "sentiment_tuning_report.json"

EVALUATION_LABELS = {
    "validation": "Validasi",
    "test": "Uji publik",
    "external_test": "Uji eksternal",
}
EXPECTED_V5_COUNTS = {
    "train": {"negatif": 100, "positif": 100},
    "validation": {"negatif": 50, "positif": 50},
    "test": {"negatif": 50, "positif": 50},
    "external_test": {"negatif": 1, "positif": 49},
}
REQUIRED_COLUMNS = {"id", "group_id", "text", "sentiment", "split", "source"}


def _read_split_bytes(data_dir: Path | None, filename: str) -> bytes:
    if data_dir is not None:
        return (data_dir / filename).read_bytes()

    git_object = f"{V5_DATASET_COMMIT}:data-science/datasets/sentiment/{filename}"
    try:
        return subprocess.run(
            ["git", "show", git_object],
            cwd=SERVICE_DIR,
            check=True,
            capture_output=True,
        ).stdout
    except (OSError, subprocess.CalledProcessError) as exc:
        raise SystemExit(
            f"Gagal membaca {filename} dari Git pada commit V5 {V5_DATASET_COMMIT[:7]}. "
            "Gunakan --data untuk menunjuk ke folder CSV V5 lokal."
        ) from exc


# Muat dan validasi satu split CSV sentimen dari folder lokal atau commit Git V5.
def read_split(data_dir: Path | None, split: str, *, v5: bool = True) -> pd.DataFrame:
    filename = f"sentiment_{split}.csv"
    contents = _read_split_bytes(data_dir, filename)
    data = pd.read_csv(BytesIO(contents), encoding="utf-8-sig", dtype=str, keep_default_na=False)

    if missing := REQUIRED_COLUMNS.difference(data.columns):
        raise ValueError(f"{filename} perlu kolom {', '.join(sorted(missing))}.")
    if v5 and split == "train":
        data = data.loc[data["source"].eq("public_smsa")].copy()

    counts = data["sentiment"].value_counts().to_dict()
    if not data["split"].eq(split).all() or set(counts) != set(LABELS):
        raise ValueError(f"{filename} harus memuat split {split} dengan label positif dan negatif.")
    if v5 and counts != EXPECTED_V5_COUNTS[split]:
        raise ValueError(f"Pembagian atau distribusi label pada {filename} berbeda dari dataset V5.")
    if data[["text", "id", "group_id"]].apply(lambda col: col.str.strip().eq("")).any().any():
        raise ValueError(f"{filename} punya text, id, atau group_id kosong.")
    if data["id"].duplicated().any():
        raise ValueError(f"{filename} punya id ganda.")

    data.attrs["sha256"] = hashlib.sha256(contents).hexdigest()
    return data.reset_index(drop=True)


# Pastikan id, group_id, dan teks ternormalisasi tidak bocor lintas split evaluasi.
def verify_disjoint(splits: dict[str, pd.DataFrame]) -> None:
    seen: dict[str, set[str]] = {"id": set(), "group_id": set(), "text": set()}
    for name, data in splits.items():
        normalized = [
            " ".join(unicodedata.normalize("NFKC", text).casefold().split())
            for text in data["text"]
        ]
        if len(set(zip(normalized, data["group_id"], strict=True))) != len(set(normalized)):
            raise ValueError(f"Split {name} punya teks identik pada group_id berbeda.")

        for field, values in (
            ("id", set(data["id"])),
            ("group_id", set(data["group_id"])),
            ("text", set(normalized)),
        ):
            if not seen[field].isdisjoint(values):
                raise ValueError(f"Split {name} berbagi {field} dengan split lain.")
            seen[field].update(values)


# Simpan file secara atomik lewat file sementara di direktori yang sama.
def atomic_save(path: Path, write: Callable[[Path], object]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, suffix=path.suffix, delete=False) as pending:
        temporary = Path(pending.name)
    try:
        write(temporary)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def print_split_report(label: str, per_class: str, matrix) -> None:
    print(f"\n- Laporan per kelas ({label})")
    print(per_class.rstrip())
    print(f"\n- Confusion matrix ({label})")
    print("Baris aktual, kolom prediksi")
    print(pd.DataFrame(matrix, index=LABELS, columns=LABELS).to_string())


def evaluate_split(result: CandidateResult, data: pd.DataFrame, label: str, *, verbose: bool = False) -> dict:
    actual = data["sentiment"]
    predicted = result.model.predict(data["text"])
    matrix = confusion_matrix(actual, predicted, labels=LABELS)

    if verbose:
        lower_label = label.lower()
        print(f"\n- Evaluasi {result.name} ({lower_label}, {len(data)} ulasan)")
        per_class = classification_report(actual, predicted, labels=LABELS, digits=3, zero_division=0)
        print_split_report(lower_label, per_class, matrix)

    per_class_dict = classification_report(
        actual, predicted, labels=LABELS, output_dict=True, zero_division=0
    )
    return {
        **metrics(actual, predicted),
        "per_class": {name: values for name, values in per_class_dict.items() if name in LABELS},
        "confusion_matrix": matrix.tolist(),
    }


def validation_errors(result: CandidateResult, data: pd.DataFrame, *, verbose: bool = False) -> list[dict]:
    predicted, confidence = result.model.classify(data["text"])
    wrong_mask = data["sentiment"].ne(predicted)
    errors: list[dict] = []

    if verbose:
        print(f"\n- Salah prediksi {result.name} (validasi, {wrong_mask.sum()} dari {len(data)} ulasan)")

    for index in np.flatnonzero(wrong_mask):
        row = data.iloc[index]
        errors.append({
            "id": row["id"],
            "actual": row["sentiment"],
            "predicted": str(predicted[index]),
            "confidence": float(confidence[index]),
        })
        if verbose:
            print(f"  {row['id']} | {row['sentiment']} -> {predicted[index]} | {row['text'][:180]}")

    return errors


# Muat model sentimen yang sedang terpasang dan verifikasi reproduksibilitasnya terhadap konfigurasi.
def load_incumbent(
    previous: CandidateResult,
    train: pd.DataFrame,
    validation: pd.DataFrame,
    folds: list,
) -> CandidateResult:
    if not MODEL_PATH.is_file():
        return previous

    installed = as_sentiment_model(joblib.load(MODEL_PATH))
    reference = previous
    if installed.training_configuration:
        metadata = installed.training_configuration
        reference = evaluate_recipe(
            "Model terpasang",
            Recipe.from_metadata(metadata),
            train,
            validation,
            folds,
            tune_threshold=metadata["threshold_tuned"],
        )[-1]

    probs_match = np.allclose(
        installed.predict_proba(validation["text"]),
        reference.model.predict_proba(validation["text"]),
        atol=1e-8,
    )
    if not np.isclose(installed.threshold, reference.model.threshold) or not probs_match:
        raise ValueError("Artefak terpasang tidak cocok dengan konfigurasi pembanding yang dapat direproduksi.")

    reference.model = installed
    return reference


def evaluate_shortlist(
    recipes: list[Recipe],
    train: pd.DataFrame,
    validation: pd.DataFrame,
    folds: list,
    *,
    verbose: bool,
) -> list[CandidateResult]:
    results: list[CandidateResult] = []
    if not verbose:
        print(f"Menguji ambang untuk {len(recipes)} konfigurasi.", flush=True)

    for index, recipe in enumerate(recipes, 1):
        name = f"Ensemble {index:02d}" if len(recipe.members) > 1 else f"Kandidat {index:02d}"
        results.extend(evaluate_recipe(name, recipe, train, validation, folds, tune_threshold=True))
        if verbose:
            tuned = results[-1]
            print(
                f"{name} | ambang {tuned.model.threshold:.5f} | "
                f"CV {tuned.cv['macro_f1']:.3f} ± {tuned.cv['macro_f1_std']:.3f} | "
                f"validasi {tuned.validation['macro_f1']:.3f}",
                flush=True,
            )
    return results


# Latih dan evaluasi model sentimen V6 gabungan, lalu simpan ke MODEL_PATH.
def train_v6(*, verbose: bool) -> None:
    evaluation_labels = {**EVALUATION_LABELS, "challenge_test": "Uji skenario"}
    splits = {name: read_split(V6_DATA_DIR, name, v5=False) for name in ("train", *evaluation_labels)}
    train = splits["train"]
    extra_train = extra_sentiment_examples()
    combined_train = pd.concat([train, extra_train], ignore_index=True)

    verify_disjoint({**splits, "train": combined_train})
    print(f"Training sentimen V6 gabungan | {len(combined_train)} ulasan latih", flush=True)
    print(combined_train["source"].value_counts().to_string())

    recipe = Recipe((
        Config(
            char=(3, 5),
            preprocessing="full",
            negation=True,
            c=3.0,
            suffix_weight=1.5,
            contrast_dominant_weight=0.75,
            contrast_full_blend=0.0,
        ),
    ))
    result = evaluate_recipe(
        "V6 gabungan",
        recipe,
        train,
        splits["validation"],
        grouped_folds(train),
        tune_threshold=True,
        extra_train=extra_train,
    )[-1]

    scores = {
        name: evaluate_split(result, splits[name], label, verbose=verbose or name == "external_test")
        for name, label in evaluation_labels.items()
    }

    print(f"\n{'Evaluasi':<15} {'Jumlah':>6} {'Macro F1':>8} {'Akurasi':>8}")
    print(f"{'5-fold CV':<15} {len(train):>6} {result.cv['macro_f1']:>8.3f} {result.cv['accuracy']:>8.1%}")
    for name, label in evaluation_labels.items():
        score = scores[name]
        print(f"{label:<15} {len(splits[name]):>6} {score['macro_f1']:>8.3f} {score['accuracy']:>8.1%}")

    print(f"\nAmbang sentimen    {result.model.threshold:.5f}")
    atomic_save(MODEL_PATH, lambda target: joblib.dump(result.model, target, compress=3))
    print(f"Model sentimen     {MODEL_PATH.relative_to(SERVICE_DIR)}")


def _select_v5_candidates(
    train: pd.DataFrame,
    validation: pd.DataFrame,
    folds: list,
    incumbent: CandidateResult,
    previous: CandidateResult,
    *,
    verbose: bool,
) -> tuple[list[CandidateResult], list[dict], bool]:
    ranked, experiments = run_search(train, folds)
    candidates = evaluate_shortlist(
        [Recipe((config,)) for config in shortlist(ranked)],
        train,
        validation,
        folds,
        verbose=verbose,
    )

    reaches_target = any(
        row.validation["macro_f1"] >= 0.9
        and row.validation["accuracy"] >= 0.9
        and improves(row, incumbent)
        and improves(row, previous)
        for row in candidates
    )
    if not reaches_target:
        logistic = next(config for config in ranked if config.classifier == "logistic")
        svm = next(config for config in ranked if config.classifier == "linear_svm")
        ensembles = [Recipe((logistic, svm), weights) for weights in ((0.5, 0.5), (0.75, 0.25))]
        candidates.extend(evaluate_shortlist(ensembles, train, validation, folds, verbose=verbose))

    return candidates, experiments, reaches_target


def _build_v5_report(
    open_splits: dict[str, pd.DataFrame],
    experiments: list[dict],
    candidates: list[CandidateResult],
    baseline: CandidateResult,
    previous: CandidateResult,
    incumbent: CandidateResult,
    selected: CandidateResult,
    promote: bool,
    reaches_target: bool,
    evaluation: dict,
    errors: dict,
) -> dict:
    best_candidate = max(candidates, key=selection_rank)
    return {
        "seed": SEED,
        "scikit_learn_version": sklearn.__version__,
        "python_version": sys.version.split()[0],
        "selection": "Rata-rata Macro F1 CV dan validation; promosi mensyaratkan keduanya minimal setara dan rata-rata meningkat.",
        "ensemble_evaluated": not reaches_target,
        "dataset": {
            split: {
                "rows": len(data),
                "labels": data["sentiment"].value_counts().to_dict(),
                "sha256": data.attrs["sha256"],
            }
            for split, data in open_splits.items()
        },
        "search": experiments,
        "shortlist": [row.report() for row in sorted(candidates, key=selection_rank, reverse=True)],
        "baseline": baseline.report(),
        "previous": previous.report(),
        "incumbent": incumbent.report(),
        "decision": {
            "promoted": promote,
            "best_candidate": best_candidate.report(),
            "final": selected.report(),
        },
        "evaluation": evaluation,
        "validation_errors": errors,
    }


def _print_v5_summary(
    selected: CandidateResult,
    train: pd.DataFrame,
    open_splits: dict[str, pd.DataFrame],
    final_scores: dict,
    *,
    verbose: bool,
) -> None:
    print(f"\n- Evaluasi model final (uji publik, {len(open_splits['test'])} ulasan)")
    print(f"Ambang sentimen   {selected.model.threshold:.5f}")
    print(f"{'Evaluasi':<15} {'Jumlah':>6} {'Macro F1':>8} {'Akurasi':>8}")

    rows = [("5-fold CV", len(train), selected.cv)]
    rows.extend((label, len(open_splits[split]), final_scores[split]) for split, label in EVALUATION_LABELS.items())
    for label, row_count, score in rows:
        print(f"{label:<15} {row_count:>6} {score['macro_f1']:>8.3f} {score['accuracy']:>8.1%}")

    if not verbose:
        public = final_scores["test"]
        per_class = pd.DataFrame.from_dict(public["per_class"], orient="index")
        per_class["support"] = per_class["support"].astype(int)
        print_split_report("uji publik", per_class.to_string(float_format="{:.3f}".format), public["confusion_matrix"])

    print(f"\nModel aktif  {MODEL_PATH.relative_to(SERVICE_DIR)}")
    print(f"Laporan      {REPORT_PATH.relative_to(SERVICE_DIR)}")


# Jalankan pencarian hyperparameter V5, seleksi promosi model, dan pembuatan laporan JSON.
def train_v5(data_dir: Path | None, *, verbose: bool) -> None:
    train = read_split(data_dir, "train")
    validation = read_split(data_dir, "validation")
    open_splits = {"train": train, "validation": validation}
    verify_disjoint(open_splits)
    folds = grouped_folds(train)

    print(f"Training sentimen | {len(train)} data latih | {len(validation)} validasi", flush=True)
    baseline = evaluate_recipe("Baseline", Recipe((BASELINE,)), train, validation, folds, tune_threshold=False)[0]
    previous = evaluate_recipe(
        "Model terbaik sebelumnya", Recipe((PREVIOUS,)), train, validation, folds, tune_threshold=False
    )[0]
    incumbent = load_incumbent(previous, train, validation, folds)

    candidates, experiments, reaches_target = _select_v5_candidates(
        train, validation, folds, incumbent, previous, verbose=verbose
    )
    eligible = [row for row in candidates if improves(row, incumbent) and improves(row, previous)]
    selected = max(eligible, key=selection_rank) if eligible else incumbent
    promote = bool(eligible)

    status = "dipromosikan" if promote else ("dipertahankan" if MODEL_PATH.is_file() else "dibuat")
    print(f"\nModel final dikunci | {selected.name} | {status}", flush=True)

    for split in ("test", "external_test"):
        open_splits[split] = read_split(data_dir, split)
    verify_disjoint(open_splits)

    comparators = {"baseline": baseline, "previous": previous, "final": selected}
    evaluation = {
        role: {
            split: evaluate_split(result, open_splits[split], label, verbose=verbose)
            for split, label in EVALUATION_LABELS.items()
        }
        for role, result in comparators.items()
    }
    errors = {
        role: validation_errors(result, validation, verbose=verbose)
        for role, result in comparators.items()
    }
    report = _build_v5_report(
        open_splits, experiments, candidates, baseline, previous, incumbent,
        selected, promote, reaches_target, evaluation, errors,
    )

    if promote or not MODEL_PATH.is_file():
        if MODEL_PATH.is_file() and not PREVIOUS_MODEL_PATH.is_file():
            atomic_save(PREVIOUS_MODEL_PATH, lambda target: shutil.copyfile(MODEL_PATH, target))
        atomic_save(MODEL_PATH, lambda target: joblib.dump(selected.model, target, compress=3))

    atomic_save(
        REPORT_PATH,
        lambda target: target.write_text(
            json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
            encoding="utf-8",
        ),
    )
    _print_v5_summary(selected, train, open_splits, evaluation["final"], verbose=verbose)


def main() -> None:
    parser = argparse.ArgumentParser(description="Latih dan evaluasi model sentimen Agentris V6 gabungan.")
    parser.add_argument("--v5", action="store_true", help="Jalankan tuning V5 menggunakan dataset dari Git.")
    parser.add_argument("--data", type=Path, help="Jalankan tuning V5 dengan folder CSV V5 lokal.")
    parser.add_argument("--verbose", action="store_true", help="Tampilkan laporan per kelas pada semua set evaluasi.")
    args = parser.parse_args()

    if not args.v5 and args.data is None:
        train_v6(verbose=args.verbose)
    else:
        train_v5(args.data, verbose=args.verbose)


if __name__ == "__main__":
    main()

