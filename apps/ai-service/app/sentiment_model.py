# Wrapper estimator sentimen yang dipakai bersama antara proses training dan inference FastAPI.
# Penting: dataclass ini ikut disimpan di dalam artefak joblib, sehingga nama modul, class,
# dan atributnya harus dipertahankan agar file model tetap bisa di-load.

from dataclasses import dataclass

import numpy as np

from app.sentiment_preprocessing import extract_contrast_clauses, split_sentences

LABELS = ("negatif", "positif")
DEFAULT_THRESHOLD = 0.5
_EPSILON = 1e-6


# Ubah probabilitas ke ruang log-odds (terklip) agar skor antarklausa bisa dijumlahkan secara linear.
def _to_logits(probabilities: np.ndarray) -> np.ndarray:
    clipped = np.clip(probabilities, _EPSILON, 1.0 - _EPSILON)
    return np.log(clipped / (1.0 - clipped))


# Kembalikan nilai log-odds menjadi probabilitas [0, 1].
def _from_logits(logits: np.ndarray | float) -> np.ndarray | float:
    return 1.0 / (1.0 + np.exp(-logits))


# Ambil kolom probabilitas untuk kelas "positif" dari estimator.
def positive_probabilities(estimator, texts) -> np.ndarray:
    positive_index = list(estimator.classes_).index("positif")
    return np.asarray(estimator.predict_proba(texts)[:, positive_index], dtype=float)


# Konversi array probabilitas "positif" menjadi label string berdasarkan ambang.
def threshold_predictions(probabilities: np.ndarray, threshold: float) -> np.ndarray:
    return np.where(probabilities > threshold, "positif", "negatif")


# Adaptor untuk mengembalikan label integer (0/1) dari estimator terkalibrasi ke label string.
@dataclass(frozen=True)
class EncodedSentimentEstimator:
    estimator: object

    @property
    def classes_(self) -> np.ndarray:
        return np.asarray([LABELS[code] for code in self.estimator.classes_])

    def predict_proba(self, texts) -> np.ndarray:
        return self.estimator.predict_proba(texts)


# Ensemble soft-voting berbobot dari beberapa estimator probabilitas.
@dataclass(frozen=True)
class SoftSentimentEnsemble:
    estimators: tuple
    weights: tuple[float, ...]

    @property
    def classes_(self) -> np.ndarray:
        return np.asarray(LABELS)

    def predict_proba(self, texts) -> np.ndarray:
        scores = np.average(
            [positive_probabilities(estimator, texts) for estimator in self.estimators],
            axis=0,
            weights=self.weights,
        )
        return np.column_stack((1 - scores, scores))


# Pembungkus estimator untuk memberi bobot lebih besar pada klausa setelah kata hubung pertentangan.
@dataclass(frozen=True)
class ContrastiveSentimentEstimator:
    estimator: object
    dominant_weight: float = 0.75
    full_blend: float = 0.25

    @property
    def classes_(self) -> np.ndarray:
        return np.asarray(self.estimator.classes_)

    # Hitung skor logit satu kalimat dengan memadukan klausa latar dan klausa dominan jika ada.
    def _score_sentence(self, sentence: str, pair: tuple[str, str] | None) -> float:
        if pair is None:
            prob = float(positive_probabilities(self.estimator, [sentence])[0])
            return float(_to_logits(np.asarray([prob]))[0])

        background, dominant = pair
        probs = positive_probabilities(self.estimator, [background, dominant])
        bg_logit, dom_logit = _to_logits(probs)
        return float((1.0 - self.dominant_weight) * bg_logit + self.dominant_weight * dom_logit)

    def predict_proba(self, texts) -> np.ndarray:
        review_list = list(texts)
        scores = positive_probabilities(self.estimator, review_list).copy()

        for index, text in enumerate(review_list):
            sentences = split_sentences(text)
            if not sentences:
                continue
            pairs = [extract_contrast_clauses(sentence) for sentence in sentences]
            if not any(pairs):
                continue

            sentence_logits = [
                self._score_sentence(sentence, pair)
                for sentence, pair in zip(sentences, pairs, strict=True)
            ]
            clause_prob = float(_from_logits(float(np.mean(sentence_logits))))
            scores[index] = self.full_blend * scores[index] + (1.0 - self.full_blend) * clause_prob

        return np.column_stack((1.0 - scores, scores))


# Wrapper utama inference yang memasangkan estimator dengan ambang keputusan terkalibrasi.
@dataclass(frozen=True)
class SentimentModel:
    estimator: object
    threshold: float = DEFAULT_THRESHOLD
    training_configuration: dict | None = None

    @property
    def classes_(self) -> np.ndarray:
        return np.asarray(self.estimator.classes_)

    def predict_proba(self, texts) -> np.ndarray:
        return self.estimator.predict_proba(texts)

    def predict(self, texts) -> np.ndarray:
        return threshold_predictions(positive_probabilities(self, texts), self.threshold)

    # Kembalikan tuple (label_prediksi, confidence_label_terpilih).
    def classify(self, texts) -> tuple[np.ndarray, np.ndarray]:
        positive = positive_probabilities(self, texts)
        labels = threshold_predictions(positive, self.threshold)
        confidences = np.where(labels == "positif", positive, 1 - positive)
        return labels, confidences


# Bungkus artefak pipeline lama ke SentimentModel dan validasi kelas serta rentang ambang.
def as_sentiment_model(artifact) -> SentimentModel:
    model = artifact if isinstance(artifact, SentimentModel) else SentimentModel(artifact)
    if set(model.classes_) != set(LABELS) or not callable(getattr(model.estimator, "predict_proba", None)):
        raise ValueError("Artefak sentimen harus menyediakan probabilitas label negatif dan positif.")
    if not 0 < model.threshold < 1:
        raise ValueError("Ambang sentimen harus berada di antara 0 dan 1.")
    return model
