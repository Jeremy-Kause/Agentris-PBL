# Entrypoint FastAPI untuk layanan klasifikasi intent, analisis sentimen, dan forecast Agentris.
import hmac
import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import get_args

import joblib
from dotenv import load_dotenv
from fastapi import FastAPI, Query, Request, Security
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader
from google.genai.errors import APIError
from pydantic import BaseModel

from app.backend_client import AI_INTERNAL_API_KEY, BackendClientError
from app.chat_orchestrator import process_transaction
from app.forecast_model import (
    SalesForecastModel,
    as_forecast_model,
    day_name_id,
    parse_target_date,
    wib_tomorrow,
)
from app.llm_worker import extract_transaction
from app.schemas import (
    ChatReplyResponse,
    ChatRequest,
    ChatToolResponse,
    ClassifyRequest,
    ClassifyResponse,
    ErrorCode,
    ErrorDetail,
    ErrorResponse,
    ExtractRequest,
    ForecastItem,
    ForecastResponse,
    Intent,
    SentimentRequest,
    SentimentResponse,
    SentimentResult,
    SentimentSummary,
)
from app.sentiment_model import SentimentModel, as_sentiment_model

SERVICE_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(SERVICE_ROOT / ".env")

MODELS_DIR = SERVICE_ROOT / "models"
INTENT_MODEL_PATH = MODELS_DIR / "intent_model.joblib"
SENTIMENT_MODEL_PATH = MODELS_DIR / "sentiment_model.joblib"
FORECAST_MODEL_PATH = MODELS_DIR / "forecast_model.joblib"
INTENT_CONFIG_PATH = MODELS_DIR / "intent_config.json"
DEFAULT_CONFIRM_THRESHOLD = 0.6

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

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


# Muat dan validasi model forecast penjualan harian dari file joblib.
def _load_forecast_model(model_path: Path = FORECAST_MODEL_PATH) -> SalesForecastModel | None:
    try:
        return as_forecast_model(joblib.load(model_path))
    except FileNotFoundError:
        logger.warning("Model forecast belum tersedia di %s", model_path)
    except Exception:
        logger.exception("Gagal memuat model forecast dari %s", model_path)
    return None


# Muat seluruh model dan konfigurasi ke app.state saat server mulai.
@asynccontextmanager
async def lifespan(fastapi_app: FastAPI):
    fastapi_app.state.confirm_threshold = load_confirm_threshold()
    fastapi_app.state.intent_model = _load_intent_model()
    fastapi_app.state.sentiment_model = _load_sentiment_model()
    fastapi_app.state.forecast_model = _load_forecast_model()
    fastapi_app.state.forecast_cache = {}
    yield


app = FastAPI(title="Agentris AI Service", version="0.1.0", lifespan=lifespan)


# Bentuk respons JSON error standar sesuai skema ErrorResponse.
def error_response(status_code: int, code: ErrorCode, message: str) -> JSONResponse:
    body = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


@app.middleware("http")
async def require_api_key(request: Request, call_next):
    if request.method == "GET" and request.scope["path"] == "/health":
        return await call_next(request)

    if not AI_INTERNAL_API_KEY or not AI_INTERNAL_API_KEY.strip():
        return error_response(503, "INTERNAL_ERROR", "Kunci layanan AI belum dikonfigurasi")

    keys = request.headers.getlist("X-API-Key")
    if len(keys) != 1 or not hmac.compare_digest(keys[0].encode(), AI_INTERNAL_API_KEY.encode()):
        return error_response(401, "UNAUTHORIZED", "X-API-Key diperlukan atau tidak valid")
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(request: Request, _error: RequestValidationError) -> JSONResponse:
    path = request.url.path.rstrip("/")
    if path == "/sentiment":
        message = "reviews wajib berisi 1–50 ulasan dengan id dan text (1–2000 karakter)"
    elif path == "/v1/forecast":
        message = "tanggal harus berupa tanggal kalender valid dengan format YYYY-MM-DD"
    else:
        message = "text wajib diisi (1–500 karakter)"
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


# Endpoint ekstraksi draft transaksi menggunakan Gemini
@app.post(
    "/extract",
    responses={
        422: {
            "model": ErrorResponse,
            "description": "Input tidak valid",
        },
        500: {
            "model": ErrorResponse,
            "description": "Ekstraksi transaksi gagal",
        },
    },
)
def extract(req: ExtractRequest):
    try:
        return extract_transaction(req.text, req.intent)

    except Exception as exc:
        logger.error(
            "Ekstraksi transaksi gagal: %s",
            type(exc).__name__,
        )

        return error_response(
            500,
            "INTERNAL_ERROR",
            "Ekstraksi transaksi gagal",
        )


# Sertakan hasil klasifikasi supaya backend bisa mencatat intent di chat_logs.
def _with_classification(result, classification: ClassifyResponse):
    if isinstance(result, BaseModel):
        result = result.model_dump()

    if isinstance(result, dict):
        return {
            **result,
            "intent": classification.intent,
            "confidence": classification.confidence,
        }

    return result


@app.post(
    "/chat",
    response_model=ChatReplyResponse | ChatToolResponse,
    responses={
        422: {
            "model": ErrorResponse,
            "description": "Input tidak valid",
        },
        429: {
            "model": ErrorResponse,
            "description": "Kuota Gemini habis",
        },
        500: {
            "model": ErrorResponse,
            "description": "Pemrosesan chat gagal",
        },
        503: {
            "model": ErrorResponse,
            "description": "Layanan AI tidak tersedia",
        },
    },
)
def chat(req: ChatRequest, request: Request):
    try:
        classification = classify(
            ClassifyRequest(text=req.text),
            request,
        )

        if isinstance(classification, JSONResponse):
            return classification

        return _with_classification(
            process_transaction(
                req,
                classification,
            ),
            classification,
        )

    except (APIError, BackendClientError) as exc:
        if isinstance(exc, APIError) and exc.code == 429:
            logger.warning("Kuota Gemini habis")

            return error_response(
                429,
                "QUOTA_EXCEEDED",
                "Kuota layanan AI sedang habis, "
                "silakan coba lagi nanti atau gunakan pencatatan manual",
            )

        logger.warning(
            "Layanan chat tidak tersedia: %s",
            type(exc).__name__,
        )

        return error_response(
            503,
            "INTERNAL_ERROR",
            "Layanan AI sedang tidak tersedia, "
            "silakan coba kembali atau gunakan pencatatan manual",
        )

    except Exception as exc:
        logger.error(
            "Pemrosesan chat gagal: %s",
            type(exc).__name__,
        )

        return error_response(
            500,
            "INTERNAL_ERROR",
            "Pemrosesan chat gagal",
        )


def _is_valid_internal_api_key(provided_key: str | None) -> bool:
    expected_key = (AI_INTERNAL_API_KEY or os.getenv("AI_INTERNAL_API_KEY", "")).strip()
    if not expected_key or not provided_key:
        return False
    return hmac.compare_digest(provided_key.strip(), expected_key)


@app.get(
    "/v1/forecast",
    response_model=ForecastResponse,
    tags=["Forecast"],
    summary="Prediksi kebutuhan porsi penjualan harian per menu",
    description=(
        "Mengembalikan saran jumlah porsi harian (bilangan bulat >= 0) untuk seluruh menu warung "
        "pada tanggal target. Memerlukan header internal `X-API-Key` sesuai `AI_INTERNAL_API_KEY`. "
        "Jika query `tanggal` tidak dikirim, endpoint memakai tanggal besok menurut WIB (Asia/Jakarta)."
    ),
    responses={
        401: {"model": ErrorResponse, "description": "Header X-API-Key tidak ada atau tidak valid"},
        422: {"model": ErrorResponse, "description": "Format parameter tanggal tidak valid"},
        503: {"model": ErrorResponse, "description": "Model forecast belum siap dimuat"},
        500: {"model": ErrorResponse, "description": "Prediksi forecast gagal"},
    },
)
def forecast(
    request: Request,
    tanggal: str | None = Query(
        default=None,
        description="Tanggal target prediksi dalam format YYYY-MM-DD. Bawaan: besok (WIB / Asia/Jakarta).",
        examples=["2026-11-01"],
    ),
    api_key: str | None = Security(api_key_header),
) -> ForecastResponse | JSONResponse:
    if not _is_valid_internal_api_key(api_key):
        return error_response(401, "UNAUTHORIZED", "Header X-API-Key tidak valid atau tidak disertakan")

    if tanggal is None:
        target_date = wib_tomorrow()
    else:
        try:
            target_date = parse_target_date(tanggal)
        except ValueError:
            return error_response(
                422,
                "VALIDATION_ERROR",
                "tanggal harus berupa tanggal kalender valid dengan format YYYY-MM-DD",
            )

    model = getattr(request.app.state, "forecast_model", None)
    if model is None:
        return error_response(503, "MODEL_NOT_READY", "Model forecast penjualan belum siap")

    target_iso = target_date.isoformat()
    cache = getattr(request.app.state, "forecast_cache", None)
    if not isinstance(cache, dict):
        cache = {}
        request.app.state.forecast_cache = cache

    cache_key = (id(model), target_iso)
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        raw_items = model.predict(target_date)
        items = [ForecastItem(**item) for item in raw_items]
        response = ForecastResponse(
            tanggal=target_iso,
            hari=day_name_id(target_date),
            model=model.model_name,
            sumber_data=model.sumber_data,
            last_observed_date=model.last_observed_date,
            catatan_data=(
                f"Prediksi berbasis data penjualan {model.sumber_data} hingga {model.last_observed_date}; "
                "gunakan sebagai acuan awal sebelum transaksi nyata terkumpul minimal 4-8 minggu."
            ),
            total_porsi=sum(item.prediksi_porsi for item in items),
            predictions=items,
        )
        cache[cache_key] = response
        return response
    except Exception:
        logger.exception("Gagal memprediksi forecast penjualan untuk tanggal %s", target_iso)
        return error_response(500, "INTERNAL_ERROR", "Prediksi forecast penjualan gagal")
