"""Bandingkan dua classifier intent pada split Agentris yang sama."""

import hashlib
import json
import platform
from itertools import combinations
from statistics import median
from time import perf_counter_ns

import joblib
import sklearn
from sklearn.base import clone
from sklearn.metrics import classification_report
from sklearn.svm import LinearSVC
from threadpoolctl import threadpool_limits

from train_intent import DEFAULT_DATA_DIR, MODELS_DIR, SERVICE_DIR, IntentConfig, build_pipeline, load_csv
from app.preprocessing import clean
from augment import augment_df

MODEL_DIR = MODELS_DIR / "experiments" / "intent_lr_linearsvc"
REPORT = SERVICE_DIR / "reports" / "intent_classifier_comparison.json"
SEED = 42
C = 10


def load_splits():
    splits = {}
    metadata = {}
    for split in ("train", "validation", "test"):
        filename = f"intent_{split}.csv"
        data = load_csv(DEFAULT_DATA_DIR, filename)
        if data["group_id"].isna().any() or not data["split"].eq(split).all():
            raise ValueError(f"Split atau group_id tidak valid di {filename}")
        splits[split] = data
        contents = (DEFAULT_DATA_DIR / filename).read_bytes().replace(b"\r\n", b"\n")
        metadata[split] = {"rows": len(data), "sha256_lf": hashlib.sha256(contents).hexdigest()}
    for a, b in combinations(splits, 2):
        if not set(splits[a]["group_id"]).isdisjoint(splits[b]["group_id"]):
            raise ValueError(f"group_id tumpang tindih antara {a} dan {b}")
    return splits, metadata


def evaluate(model, data):
    predictions = model.predict(data["text"])
    scores = classification_report(
        data["intent"], predictions, labels=model.classes_, output_dict=True, zero_division=0,
    )
    return {
        "correct": int((predictions == data["intent"]).sum()),
        "accuracy": scores["accuracy"],
        "macro_f1": scores["macro avg"]["f1-score"],
        "f1_by_class": {label: scores[label]["f1-score"] for label in model.classes_},
    }


def median_latency_ms(model, texts):
    model.predict([texts[0]])
    elapsed = []
    for _ in range(3):
        for text in texts:
            start = perf_counter_ns()
            model.predict([text])
            elapsed.append(perf_counter_ns() - start)
    return median(elapsed) / 1_000_000


def main():
    splits, split_info = load_splits()
    training = augment_df(splits["train"], seed=SEED)
    logistic = build_pipeline(IntentConfig(clean, use_char_ngrams=True, sublinear_tf=True, c=C))
    models = {
        "LogisticRegression": logistic,
        "LinearSVC": clone(logistic).set_params(clf=LinearSVC(C=C, random_state=SEED, max_iter=5000)),
    }
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    results = {}
    with threadpool_limits(limits=1):
        for name, model in models.items():
            model.fit(training["text"], training["intent"])
            path = MODEL_DIR / f"{name}.joblib"
            joblib.dump(model, path)
            restored = joblib.load(path)
            examples = splits["validation"]["text"].iloc[:5]
            if not (model.predict(examples) == restored.predict(examples)).all():
                raise ValueError(f"Prediksi {name} berubah setelah model dimuat ulang")
            results[name] = {
                "validation": evaluate(restored, splits["validation"]),
                "test": evaluate(restored, splits["test"]),
                "size_bytes": path.stat().st_size,
                "median_cpu_ms_per_text": median_latency_ms(restored, splits["test"]["text"].tolist()),
            }
    report = {
        "splits": split_info,
        "train_rows_after_augmentation": len(training),
        "seed": SEED,
        "C": C,
        "python": platform.python_version(),
        "scikit_learn": sklearn.__version__,
        "results": results,
    }
    output = json.dumps(report, ensure_ascii=False, indent=2)
    REPORT.write_text(output + "\n", encoding="utf-8")
    print(output)


if __name__ == "__main__":
    main()
