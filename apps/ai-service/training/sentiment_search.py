# Pencarian fitur/hyperparameter, kalibrasi ambang OOF, dan evaluasi kandidat model sentimen.

from collections.abc import Iterable
from dataclasses import asdict, dataclass, replace
from random import Random

import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import FunctionTransformer
from sklearn.svm import LinearSVC

from app.sentiment_model import (
    DEFAULT_THRESHOLD,
    LABELS,
    ContrastiveSentimentEstimator,
    EncodedSentimentEstimator,
    SentimentModel,
    SoftSentimentEnsemble,
    positive_probabilities,
    threshold_predictions,
)
from app.sentiment_preprocessing import preprocess_reviews, review_suffix

SEED = 42
WORD_RANGES = ((1, 1), (1, 2), (1, 3))
CHAR_RANGES = ((2, 5), (2, 6), (3, 5), (3, 6), (4, 6))
ANALYZERS = ("char", "char_wb")
MODES = ("basic", "full", "selective")
CLASSIFIERS = ("logistic", "linear_svm")
C_VALUES = (0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1.0, 1.5, 2.5, 4.0, 7.0, 12.0, 20.0, 32.0)
CHAR_WEIGHTS = (0.25, 0.4, 0.6, 0.8, 1.0, 1.3, 1.6, 2.0, 2.5)
THRESHOLD_BOUNDS = (0.30, 0.70)
LABEL_CODES = {label: index for index, label in enumerate(LABELS)}
WEIGHT_OPTIONS = {
    "none": None,
    "balanced": "balanced",
    "negative": {"negatif": 1.25, "positif": 1.0},
    "positive": {"negatif": 1.0, "positif": 1.25},
}


# Konfigurasi satu pipeline sentimen (fitur TF-IDF, preprocessing, dan classifier).
@dataclass(frozen=True)
class Config:
    word: tuple[int, int] | None = (1, 2)
    char: tuple[int, int] | None = None
    analyzer: str = "char_wb"
    char_weight: float = 1.0
    preprocessing: str = "basic"
    negation: bool = False
    classifier: str = "logistic"
    c: float = 1.0
    sublinear_tf: bool = False
    min_df: int = 1
    max_df: float = 1.0
    norm: str | None = "l2"
    class_weight: str = "none"
    suffix_weight: float = 0.0
    contrast_dominant_weight: float = 0.0
    contrast_full_blend: float = 0.25


BASELINE = Config()
PREVIOUS = Config(char=(3, 5))


# Spesifikasi model tunggal atau ensemble soft-voting beserta bobot anggotanya.
@dataclass(frozen=True)
class Recipe:
    members: tuple[Config, ...]
    weights: tuple[float, ...] = ()

    @classmethod
    def from_metadata(cls, metadata: dict) -> "Recipe":
        members = []
        for spec in metadata["members"]:
            fields = {
                **spec,
                "word": tuple(spec["word"]) if spec["word"] else None,
                "char": tuple(spec["char"]) if spec["char"] else None,
            }
            members.append(Config(**fields))
        return cls(tuple(members), tuple(metadata["weights"]))


# Hasil evaluasi satu kandidat beserta skor CV, validasi, dan hasil pemindaian ambang.
@dataclass
class CandidateResult:
    name: str
    recipe: Recipe
    model: SentimentModel
    use_tuned_threshold: bool
    cv: dict
    validation: dict
    threshold_scan: list[dict]

    @property
    def combined(self) -> float:
        return (self.cv["macro_f1"] + self.validation["macro_f1"]) / 2

    def report(self) -> dict:
        return {
            "name": self.name,
            "recipe": asdict(self.recipe),
            "threshold_tuned": self.use_tuned_threshold,
            "threshold": self.model.threshold,
            "cross_validation": self.cv,
            "validation": self.validation,
            "selection_score": self.combined,
            "threshold_scan_training_oof": self.threshold_scan,
        }


# Bagi data menjadi 5 fold StratifiedGroupKFold dan pastikan kedua label selalu ada di tiap fold.
def grouped_folds(data: pd.DataFrame) -> list:
    splitter = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=SEED)
    folds = list(splitter.split(data["text"], data["sentiment"], groups=data["group_id"]))
    for fit_idx, holdout_idx in folds:
        if data["sentiment"].iloc[fit_idx].nunique() != 2 or data["sentiment"].iloc[holdout_idx].nunique() != 2:
            raise ValueError("Setiap fold sentimen perlu memuat kedua label.")
    return folds


def _build_tfidf_features(config: Config):
    tfidf_params = {
        "min_df": config.min_df,
        "max_df": config.max_df,
        "norm": config.norm,
        "sublinear_tf": config.sublinear_tf,
    }
    branches = []
    if config.word:
        branches.append(("word", TfidfVectorizer(ngram_range=config.word, **tfidf_params)))
    if config.char:
        branches.append(("char", TfidfVectorizer(analyzer=config.analyzer, ngram_range=config.char, **tfidf_params)))

    features = branches[0][1] if len(branches) == 1 else FeatureUnion(
        branches, transformer_weights={"char": config.char_weight}
    )
    if config.suffix_weight:
        suffix = TfidfVectorizer(ngram_range=(1, 2), preprocessor=review_suffix, **tfidf_params)
        features = FeatureUnion(
            [("whole_review", features), ("suffix", suffix)],
            transformer_weights={"suffix": config.suffix_weight},
        )
    return features


def _build_classifier(config: Config, *, encoded_labels: bool):
    weight = WEIGHT_OPTIONS[config.class_weight]
    if encoded_labels and isinstance(weight, dict):
        weight = {LABEL_CODES[label]: value for label, value in weight.items()}

    params = {"C": config.c, "class_weight": weight}
    if config.classifier == "logistic":
        return LogisticRegression(max_iter=1000, **params)
    return LinearSVC(max_iter=5000, random_state=SEED, **params)


# Bangun pipeline lengkap: preprocessing opsional -> TF-IDF -> classifier linear.
def build_pipeline(config: Config, *, encoded_labels: bool = False) -> Pipeline:
    steps = []
    if config.preprocessing != "basic" or config.negation:
        preprocessing = FunctionTransformer(
            preprocess_reviews,
            kw_args={"mode": config.preprocessing, "negation": config.negation},
        )
        steps.append(("preprocessing", preprocessing))

    features = _build_tfidf_features(config)
    classifier = _build_classifier(config, encoded_labels=encoded_labels)
    return Pipeline([*steps, ("tfidf", features), ("clf", classifier)])


def metrics(actual, predicted) -> dict:
    return {
        "macro_f1": float(f1_score(actual, predicted, labels=LABELS, average="macro", zero_division=0)),
        "accuracy": float(accuracy_score(actual, predicted)),
    }


def summarize_folds(scores: list[dict]) -> dict:
    macro_f1 = [score["macro_f1"] for score in scores]
    return {
        "macro_f1": float(np.mean(macro_f1)),
        "macro_f1_std": float(np.std(macro_f1)),
        "accuracy": float(np.mean([score["accuracy"] for score in scores])),
        "folds": scores,
    }


def cv_rank(score: dict) -> tuple:
    return score["macro_f1"], -score["macro_f1_std"], score["accuracy"]


# Hasilkan kandidat tahap 1 untuk menyaring kombinasi fitur kata/karakter dan preprocessing.
def feature_stage() -> Iterable[Config]:
    for mode in MODES:
        for word in WORD_RANGES:
            yield Config(word=word, preprocessing=mode)
        for analyzer in ANALYZERS:
            for char in CHAR_RANGES:
                yield Config(word=None, char=char, analyzer=analyzer, preprocessing=mode)
            yield replace(PREVIOUS, analyzer=analyzer, preprocessing=mode)
        yield replace(PREVIOUS, preprocessing=mode, negation=True)
        yield Config(preprocessing=mode, negation=True)


# Sampling acak ber-seed untuk menjelajahi kombinasi hyperparameter TF-IDF dan regularisasi.
def _sample_random_configs(ranked: list[Config], best_by_mode: list[Config]) -> Iterable[Config]:
    rng = Random(SEED)
    shared_parameters = {
        "sublinear_tf": (False, True),
        "min_df": (1, 1, 1, 2, 3),
        "max_df": (1.0, 1.0, 0.75, 0.90, 0.97),
        "norm": ("l2", "l2", "l2", "l1", None),
        "class_weight": ("none", "none", "balanced", "negative", "positive"),
    }
    for iteration in range(96):
        anchor = rng.choice([*ranked[:10], *best_by_mode, PREVIOUS])
        word = rng.choice(WORD_RANGES) if anchor.word and rng.random() < 0.5 else anchor.word
        char = rng.choice(CHAR_RANGES) if anchor.char and rng.random() < 0.5 else anchor.char
        yield replace(
            anchor,
            word=word,
            char=char,
            analyzer=rng.choice(ANALYZERS) if char else anchor.analyzer,
            char_weight=rng.choice(CHAR_WEIGHTS) if word and char else 1.0,
            negation=rng.choice((anchor.negation, anchor.negation, not anchor.negation)),
            classifier=CLASSIFIERS[iteration % len(CLASSIFIERS)],
            c=rng.choice(C_VALUES),
            **{name: rng.choice(options) for name, options in shared_parameters.items()},
        )


# Hasilkan kandidat tahap 2 untuk tuning C, bobot karakter, parameter TF-IDF, dan fitur suffix.
def parameter_stage(ranked: list[Config]) -> Iterable[Config]:
    best_by_mode = [next(config for config in ranked if config.preprocessing == mode) for mode in MODES]
    anchors = list(dict.fromkeys([PREVIOUS, *ranked[:3], *best_by_mode]))

    for anchor in anchors[:4]:
        for classifier in CLASSIFIERS:
            for c_value in C_VALUES:
                yield replace(anchor, classifier=classifier, c=c_value)

    for weight in CHAR_WEIGHTS:
        yield replace(PREVIOUS, char_weight=weight)

    for analyzer in ANALYZERS:
        for char in CHAR_RANGES:
            yield replace(PREVIOUS, char=char, analyzer=analyzer)

    for anchor in anchors[:3]:
        yield replace(anchor, negation=not anchor.negation)
        yield replace(anchor, sublinear_tf=True)
        for min_df in (2, 3):
            yield replace(anchor, min_df=min_df)
        for max_df in (0.75, 0.90, 0.97):
            yield replace(anchor, max_df=max_df)
        for norm in ("l1", None):
            yield replace(anchor, norm=norm)
        for class_weight in ("balanced", "negative", "positive"):
            yield replace(anchor, class_weight=class_weight)

    yield from _sample_random_configs(ranked, best_by_mode)

    for weight in (0.25, 0.5, 0.75, 1.0, 1.5):
        for c_value in (0.5, 1.0, 3.0):
            yield replace(PREVIOUS, suffix_weight=weight, c=c_value)


def _evaluate_cv_folds(config: Config, text: pd.Series, labels: pd.Series, folds: list) -> dict:
    fold_scores = []
    for fit_idx, holdout_idx in folds:
        pipeline = build_pipeline(config).fit(text.iloc[fit_idx], labels.iloc[fit_idx])
        predictions = pipeline.predict(text.iloc[holdout_idx])
        fold_scores.append(metrics(labels.iloc[holdout_idx], predictions))
    return summarize_folds(fold_scores)


# Jalankan pencarian dua tahap (fitur lalu parameter) menggunakan grouped CV.
def run_search(train: pd.DataFrame, folds: list) -> tuple[list[Config], list[dict]]:
    scores: dict[Config, dict] = {}
    experiments: list[dict] = []
    text, labels = train["text"], train["sentiment"]
    ranked: list[Config] = []

    for stage, candidate_fn in (("features", feature_stage), ("parameters", parameter_stage)):
        evaluated_count = 0
        candidates = candidate_fn() if stage == "features" else candidate_fn(ranked)
        for config in candidates:
            if config in scores:
                continue
            scores[config] = _evaluate_cv_folds(config, text, labels, folds)
            experiments.append({
                "stage": stage,
                "configuration": asdict(config),
                "cross_validation": scores[config],
            })
            evaluated_count += 1

        ranked = sorted(scores, key=lambda config: cv_rank(scores[config]), reverse=True)
        stage_label = "Penyaringan fitur" if stage == "features" else "Tuning parameter"
        top_f1 = scores[ranked[0]]["macro_f1"]
        print(f"{stage_label} | {evaluated_count} konfigurasi | Macro F1 CV teratas {top_f1:.3f}", flush=True)

    return ranked, experiments


# Pilih kandidat terbaik yang beragam per classifier, mode preprocessing, negasi, dan fitur suffix.
def shortlist(ranked: list[Config]) -> list[Config]:
    candidates = [PREVIOUS]
    for classifier, leader_count, variant_count in (("logistic", 6, 8), ("linear_svm", 4, 6)):
        matching = [config for config in ranked if config.classifier == classifier]
        by_feature: dict[tuple, Config] = {}
        for config in matching:
            feature_key = (
                config.word,
                config.char,
                config.analyzer,
                config.preprocessing,
                config.negation,
                bool(config.suffix_weight),
            )
            by_feature.setdefault(feature_key, config)
        candidates.extend([*matching[:leader_count], *list(by_feature.values())[:variant_count]])

    candidates.extend(next(config for config in ranked if config.preprocessing == mode) for mode in MODES)
    candidates.append(next(config for config in ranked if config.negation))
    candidates.extend(config for config in ranked if config.suffix_weight)
    return list(dict.fromkeys(candidates))


# Latih setiap anggota recipe agar menghasilkan estimator berprobabilitas (kalibrasi sigmoid untuk LinearSVC).
def fit_for_probabilities(recipe: Recipe, data: pd.DataFrame):
    fitted = []
    for config in recipe.members:
        if config.classifier == "linear_svm":
            pipeline = build_pipeline(config, encoded_labels=True)
            calibrated = CalibratedClassifierCV(
                pipeline, method="sigmoid", cv=grouped_folds(data), ensemble=False
            )
            calibrated.fit(data["text"], data["sentiment"].map(LABEL_CODES))
            base = EncodedSentimentEstimator(calibrated)
        else:
            base = build_pipeline(config).fit(data["text"], data["sentiment"])

        if config.contrast_dominant_weight > 0:
            base = ContrastiveSentimentEstimator(
                base,
                dominant_weight=config.contrast_dominant_weight,
                full_blend=config.contrast_full_blend,
            )
        fitted.append(base)

    if len(fitted) == 1:
        return fitted[0]
    return SoftSentimentEnsemble(tuple(fitted), recipe.weights)


def _with_extra(data: pd.DataFrame, extra_train: pd.DataFrame | None) -> pd.DataFrame:
    if extra_train is None or extra_train.empty:
        return data
    return pd.concat([data, extra_train], ignore_index=True)


# Hitung probabilitas kelas "positif" secara out-of-fold pada seluruh data latih.
def out_of_fold_probabilities(
    recipe: Recipe,
    data: pd.DataFrame,
    folds: list,
    *,
    extra_train: pd.DataFrame | None = None,
) -> np.ndarray:
    probabilities = np.empty(len(data), dtype=float)
    for fit_idx, holdout_idx in folds:
        fold_train = _with_extra(data.iloc[fit_idx], extra_train)
        estimator = fit_for_probabilities(recipe, fold_train)
        probabilities[holdout_idx] = positive_probabilities(estimator, data["text"].iloc[holdout_idx])
    return probabilities


# Cari ambang probabilitas terbaik di rentang THRESHOLD_BOUNDS yang memaksimalkan Macro F1.
def threshold_search(labels, probabilities: np.ndarray) -> tuple[float, list[dict]]:
    ordered = np.unique(probabilities)
    lower, upper = THRESHOLD_BOUNDS
    midpoints = (ordered[:-1] + ordered[1:]) / 2
    candidate_thresholds = np.unique(
        [lower, DEFAULT_THRESHOLD, upper, *midpoints[(midpoints > lower) & (midpoints < upper)]]
    )

    actual_pos = np.asarray(labels) == "positif"
    predicted_pos = probabilities[:, None] > candidate_thresholds
    tp = np.sum(predicted_pos & actual_pos[:, None], axis=0)
    tn = np.sum(~predicted_pos & ~actual_pos[:, None], axis=0)
    errors = len(actual_pos) - tp - tn  # FP + FN

    # Karena F1 = 2*TP / (2*TP + FP + FN), rata-rata F1_positif dan F1_negatif menyederhana menjadi:
    macro_f1 = (tp / (2 * tp + errors)) + (tn / (2 * tn + errors))
    accuracy = (tp + tn) / len(actual_pos)

    scan = [
        {"threshold": float(value), "macro_f1": float(score), "accuracy": float(acc)}
        for value, score, acc in zip(candidate_thresholds, macro_f1, accuracy, strict=True)
    ]
    best = max(
        scan,
        key=lambda item: (item["macro_f1"], item["accuracy"], -abs(item["threshold"] - DEFAULT_THRESHOLD)),
    )
    return best["threshold"], scan


def _build_candidate_result(
    name: str,
    recipe: Recipe,
    estimator,
    actual_train: np.ndarray,
    oof: np.ndarray,
    folds: list,
    validation: pd.DataFrame,
    val_probabilities: np.ndarray,
    *,
    threshold: float,
    fold_thresholds: list[float],
    scan: list[dict],
) -> CandidateResult:
    cv_summary = summarize_folds([
        {"threshold": fold_tau, **metrics(actual_train[holdout], threshold_predictions(oof[holdout], fold_tau))}
        for (_, holdout), fold_tau in zip(folds, fold_thresholds, strict=True)
    ])
    val_summary = metrics(validation["sentiment"], threshold_predictions(val_probabilities, threshold))
    metadata = {**asdict(recipe), "threshold_tuned": bool(scan)}
    model = SentimentModel(estimator, threshold, metadata)
    return CandidateResult(name, recipe, model, bool(scan), cv_summary, val_summary, scan)


# Evaluasi satu recipe pada ambang bawaan (0.5) dan opsional dengan tuning ambang dari OOF.
def evaluate_recipe(
    name: str,
    recipe: Recipe,
    train: pd.DataFrame,
    validation: pd.DataFrame,
    folds: list,
    *,
    tune_threshold: bool,
    extra_train: pd.DataFrame | None = None,
) -> list[CandidateResult]:
    actual_train = train["sentiment"].to_numpy()
    oof = out_of_fold_probabilities(recipe, train, folds, extra_train=extra_train)
    estimator = fit_for_probabilities(recipe, _with_extra(train, extra_train))
    val_probabilities = positive_probabilities(estimator, validation["text"])

    results = [
        _build_candidate_result(
            name,
            recipe,
            estimator,
            actual_train,
            oof,
            folds,
            validation,
            val_probabilities,
            threshold=DEFAULT_THRESHOLD,
            fold_thresholds=[DEFAULT_THRESHOLD] * len(folds),
            scan=[],
        )
    ]

    if tune_threshold:
        inner_thresholds = []
        for fit_idx, _ in folds:
            subset = train.iloc[fit_idx]
            inner_oof = out_of_fold_probabilities(
                recipe, subset, grouped_folds(subset), extra_train=extra_train
            )
            fold_threshold, _ = threshold_search(subset["sentiment"], inner_oof)
            inner_thresholds.append(fold_threshold)

        tuned_threshold, scan = threshold_search(actual_train, oof)
        results.append(
            _build_candidate_result(
                name,
                recipe,
                estimator,
                actual_train,
                oof,
                folds,
                validation,
                val_probabilities,
                threshold=tuned_threshold,
                fold_thresholds=inner_thresholds,
                scan=scan,
            )
        )

    return results


def selection_rank(result: CandidateResult) -> tuple:
    return (
        result.combined,
        -result.cv["macro_f1_std"],
        (result.cv["accuracy"] + result.validation["accuracy"]) / 2,
        -abs(result.model.threshold - DEFAULT_THRESHOLD),
    )


def improves(candidate: CandidateResult, incumbent: CandidateResult) -> bool:
    return (
        candidate.cv["macro_f1"] >= incumbent.cv["macro_f1"] - 1e-12
        and candidate.validation["macro_f1"] >= incumbent.validation["macro_f1"] - 1e-12
        and candidate.combined > incumbent.combined + 1e-12
    )

