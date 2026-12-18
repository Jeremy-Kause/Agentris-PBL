# Skema request dan response Pydantic untuk endpoint Agentris AI Service.

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Intent = Literal["pemasukan", "pengeluaran", "rekap", "di_luar_konteks"]
Sentiment = Literal["positif", "netral", "negatif"]
ErrorCode = Literal[
    "UNAUTHORIZED",
    "VALIDATION_ERROR",
    "MODEL_NOT_READY",
    "INTERNAL_ERROR",
    "QUOTA_EXCEEDED",
]


class ClassifyRequest(BaseModel):
    text: str = Field(..., strict=True, min_length=1, max_length=500)

    @field_validator("text")
    @classmethod
    def validate_nonblank(cls, text: str) -> str:
        if not text.strip():
            raise ValueError("text wajib berisi karakter selain spasi")
        return text


class ClassifyResponse(BaseModel):
    intent: Intent
    confidence: float = Field(ge=0.0, le=1.0)
    perlu_konfirmasi: bool = False  # Field kontrak API yang dipakai backend


class SentimentReview(BaseModel):
    id: str = Field(..., strict=True, min_length=1)
    text: str = Field(..., strict=True, min_length=1, max_length=2000)

    @field_validator("id", "text")
    @classmethod
    def validate_nonblank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("id dan text wajib berisi karakter selain spasi")
        return value


class SentimentRequest(BaseModel):
    reviews: list[SentimentReview] = Field(min_length=1, max_length=50)


class SentimentResult(BaseModel):
    id: str
    sentiment: Sentiment
    confidence: float = Field(ge=0.0, le=1.0)


class SentimentSummary(BaseModel):
    positif: int = 0
    netral: int = 0
    negatif: int = 0


class SentimentResponse(BaseModel):
    results: list[SentimentResult]
    summary: SentimentSummary


class ErrorDetail(BaseModel):
    code: ErrorCode
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail



# Skema request ekstraksi transaksi
class ExtractRequest(ClassifyRequest):
    intent: Literal["pemasukan", "pengeluaran"]



# Skema request percakapan AI Worker
class ChatRequest(ClassifyRequest):
    referenceDate: str = Field(
        strict=True,
        pattern=r"^\d{4}-\d{2}-\d{2}$"
    )

    userRole: Literal["owner", "staff"]

    @field_validator("referenceDate")
    @classmethod
    def validate_reference_date(cls, value: str) -> str:
        try:
            date.fromisoformat(value)
        except ValueError:
            raise ValueError("referenceDate bukan tanggal yang valid")

        return value


# Skema respons percakapan biasa
class ChatReplyResponse(BaseModel):
    type: Literal["reply"] = "reply"
    reply: str
    # Hasil klasifikasi intent, dicatat backend di chat_logs
    intent: Intent | None = None
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)


# Skema pemanggilan tool
class ChatToolCall(BaseModel):
    name: Literal[
        "create_penjualan",
        "create_pengeluaran"
    ]
    arguments: dict


# Menu yang disebut pengguna tetapi tidak cocok dengan daftar menu
class UnmatchedItem(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    quantity: int = Field(gt=0, le=2147483647)


# Skema respons pemanggilan tool
class ChatToolResponse(BaseModel):
    type: Literal["tool_call"] = "tool_call"
    reply: str
    tool: ChatToolCall
    intent: Intent | None = None
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    # Hanya untuk create_penjualan
    unmatchedItems: list[UnmatchedItem] | None = None


# Skema item prediksi kebutuhan porsi harian per menu
class ForecastItem(BaseModel):
    menu_id: str
    nama_menu: str
    kategori: str
    prediksi_porsi: int = Field(ge=0)


# Skema respons endpoint GET /v1/forecast
class ForecastResponse(BaseModel):
    tanggal: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    hari: str
    model: str
    sumber_data: str
    last_observed_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    catatan_data: str
    total_porsi: int = Field(ge=0)
    predictions: list[ForecastItem]
