# Entrypoint FastAPI untuk layanan klasifikasi intent, analisis sentimen, dan AI Chat Agentris.
import hmac
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import get_args

import joblib
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from google.genai.errors import APIError

from app.backend_client import BackendClientError
from app.chat_orchestrator import process_chat
from app.schemas import (
    ChatReplyResponse,
    ChatRequest,
    ChatToolResponse,
    ClassifyRequest,
    ClassifyResponse,
    ErrorCode,
    ErrorDetail,
    ErrorResponse,
    Intent,
    SentimentRequest,
    SentimentResponse,
    SentimentResult,
    SentimentSummary,
)
from app.sentiment_model import SentimentModel, as_sentiment_model

BASE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BASE_DIR / ".env")

MODELS_DIR = BASE_DIR / "models"
INTENT_MODEL_PATH = MODELS_DIR / "intent_model.joblib"
SENTIMENT_MODEL_PATH = MODELS_DIR / "sentiment_model.joblib"
INTENT_CONFIG_PATH = MODELS_DIR / "intent_config.json"
DEFAULT_CONFIRM_THRESHOLD = 0.6

logger = logging.getLogger(__name__)


# Baca ambang konfirmasi dari intent_config.json; pakai nilai bawaan jika tidak tersedia.
def load_confirm_threshold(config_path: Path = INTENT_CONFIG_PATH) -> float:
    try:
        config = json.loads(config_path.read_text(encoding="utf-8"))
        threshold = config.get("ambang_konfirmasi")
        if threshold is None:
            raise ValueError("ambang_konfirmasi kosong")
        return float(threshold)
    except Exception:
        logger.warning(
            "Ambang konfirmasi dari %s tidak tersedia, memakai %.2f",
            config_path,
            DEFAULT_CONFIRM_THRESHOLD,
        )
        return DEFAULT_CONFIRM_THRESHOLD


# Muat dan validasi pipeline klasifikasi intent dari file joblib.
def _load_intent_model(model_path: Path = INTENT_MODEL_PATH):
    try:
        model = joblib.load(model_path)
        if not callable(model.predict_proba) or set(model.classes_) != set(get_args(Intent)):
            raise ValueError("Artefak tidak mendukung empat label intent Agentris")
        return model
    except Exception:
        logger.exception("Gagal memuat model intent dari %s", model_path)
        return None


# Muat dan validasi model analisis sentimen dari file joblib.
def _load_sentiment_model(model_path: Path = SENTIMENT_MODEL_PATH) -> SentimentModel | None:
    try:
        return as_sentiment_model(joblib.load(model_path))
    except FileNotFoundError:
        logger.warning("Model sentimen belum tersedia di %s", model_path)
    except Exception:
        logger.exception("Gagal memuat model sentimen dari %s", model_path)
    return None


# Muat seluruh model dan konfigurasi ke app.state saat server mulai.
@asynccontextmanager
async def lifespan(fastapi_app: FastAPI):
    fastapi_app.state.confirm_threshold = load_confirm_threshold()
    fastapi_app.state.intent_model = _load_intent_model()
    fastapi_app.state.sentiment_model = _load_sentiment_model()
    yield


app = FastAPI(title="Agentris AI Service", version="0.2.0", lifespan=lifespan)


# Bentuk respons JSON error standar sesuai skema ErrorResponse.
def error_response(status_code: int, code: ErrorCode, message: str) -> JSONResponse:
    body = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


# Verifikasi X-API-Key internal secara timing-safe untuk melindungi endpoint LLM (/chat).
def verify_internal_api_key(request: Request) -> JSONResponse | None:
    expected_key = (os.getenv("AI_INTERNAL_API_KEY") or "").strip()
    if not expected_key:
        return error_response(
            503,
            "SERVICE_UNAVAILABLE",
            "AI_INTERNAL_API_KEY belum dikonfigurasi",
        )

    provided_key = request.headers.get("X-API-Key")
    if not provided_key:
        return error_response(401, "UNAUTHORIZED", "Internal API Key diperlukan")

    if not hmac.compare_digest(expected_key.encode("utf-8"), provided_key.encode("utf-8")):
        return error_response(401, "UNAUTHORIZED", "Internal API Key tidak valid")

    return None


@app.exception_handler(RequestValidationError)
async def handle_validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    path = request.url.path.rstrip("/")
    if path == "/sentiment":
        message = "reviews wajib berisi 1–50 ulasan dengan id dan text (1–2000 karakter)"
    elif path == "/classify":
        message = "text wajib diisi (1–500 karakter)"
    else:
        details = []
        for item in error.errors():
            loc = ".".join(str(part) for part in item.get("loc", ()) if part != "body")
            msg = item.get("msg", "tidak valid")
            details.append(f"{loc}: {msg}" if loc else msg)
        message = "; ".join(details) if details else "Input tidak valid"

    return error_response(422, "VALIDATION_ERROR", message)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/classify",
    response_model=ClassifyResponse,
    responses={
        422: {"model": ErrorResponse, "description": "Input tidak valid"},
        503: {"model": ErrorResponse, "description": "Model belum tersedia"},
        500: {"model": ErrorResponse, "description": "Prediksi gagal"},
    },
)
def classify(req: ClassifyRequest, request: Request) -> ClassifyResponse | JSONResponse:
    model = getattr(request.app.state, "intent_model", None)
    if model is None:
        return error_response(503, "MODEL_NOT_READY", "Model intent belum siap")

    threshold = getattr(request.app.state, "confirm_threshold", DEFAULT_CONFIRM_THRESHOLD)
    try:
        probabilities = model.predict_proba([req.text])[0]
        best_index = probabilities.argmax()
        confidence = float(probabilities[best_index])
        return ClassifyResponse(
            intent=str(model.classes_[best_index]),
            confidence=confidence,
            perlu_konfirmasi=confidence < threshold,
        )
    except Exception:
        logger.exception("Gagal memprediksi intent")
        return error_response(500, "INTERNAL_ERROR", "Klasifikasi intent gagal")


@app.post(
    "/sentiment",
    response_model=SentimentResponse,
    responses={
        422: {"model": ErrorResponse, "description": "Input tidak valid"},
        503: {"model": ErrorResponse, "description": "Model belum tersedia"},
        500: {"model": ErrorResponse, "description": "Prediksi gagal"},
    },
)
def sentiment(req: SentimentRequest, request: Request) -> SentimentResponse | JSONResponse:
    model = getattr(request.app.state, "sentiment_model", None)
    if model is None:
        return error_response(503, "MODEL_NOT_READY", "Model sentimen belum siap")

    try:
        labels, confidences = model.classify([review.text for review in req.reviews])
        results = [
            SentimentResult(id=review.id, sentiment=str(label), confidence=float(confidence))
            for review, label, confidence in zip(req.reviews, labels, confidences, strict=True)
        ]
        positive_count = sum(result.sentiment == "positif" for result in results)
        return SentimentResponse(
            results=results,
            summary=SentimentSummary(positif=positive_count, negatif=len(results) - positive_count),
        )
    except Exception:
        logger.exception("Gagal memprediksi sentimen")
        return error_response(500, "INTERNAL_ERROR", "Klasifikasi sentimen gagal")


@app.post(
    "/chat",
    response_model=ChatReplyResponse | ChatToolResponse,
    responses={
        401: {"model": ErrorResponse, "description": "Internal API Key tidak valid"},
        422: {"model": ErrorResponse, "description": "Input tidak valid"},
        500: {"model": ErrorResponse, "description": "Pemrosesan chat gagal"},
        503: {"model": ErrorResponse, "description": "Layanan AI tidak tersedia"},
    },
)
def chat(req: ChatRequest, request: Request):
    auth_error = verify_internal_api_key(request)
    if auth_error is not None:
        return auth_error

    try:
        classification = classify(
            ClassifyRequest(text=req.text),
            request,
        )

        if isinstance(classification, JSONResponse):
            return classification

        return process_chat(
            req,
            classification,
        )

    except (APIError, BackendClientError) as exc:
        logger.warning(
            "Layanan chat tidak tersedia: %s (%s)",
            type(exc).__name__,
            exc,
        )

        return error_response(
            503,
            "SERVICE_UNAVAILABLE",
            "Layanan AI sedang tidak tersedia, "
            "silakan coba kembali atau gunakan pencatatan manual",
        )

    except Exception as exc:
        logger.exception(
            "Pemrosesan chat gagal: %s",
            type(exc).__name__,
        )

        return error_response(
            500,
            "INTERNAL_ERROR",
            "Pemrosesan chat gagal",
        )
