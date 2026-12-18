"""Orkestrator alur percakapan AI Service (ML Guardrail + Dynamic Tool Agent)."""

import re

from app.llm_worker import run_agent_chat
from app.schemas import ChatReplyResponse, ChatRequest, ClassifyResponse
from app.tool_manifest import ToolCatalog, get_tool_catalog

# Ambang tinggi untuk pesan yang jelas di luar konteks; ambang 0.70 memblokir OOC seperti
# pengeluaran pribadi/rumah tangga tanpa memblokir pertanyaan menu/harga/ulasan ke READ tool.
OUT_OF_CONTEXT_BLOCK_THRESHOLD = 0.85
OUT_OF_CONTEXT_SOFT_BLOCK_THRESHOLD = 0.70
REKAP_BLOCK_THRESHOLD = 0.80

_READ_DOMAIN_HINT_PATTERN = re.compile(
    r"\b(?:menu|harga|ulasan|sentimen|review|rating)\b",
    re.IGNORECASE,
)

_REKAP_READ_TOOLS = {"get_recap", "get_transactions", "get_sentiment_summary"}


def route_before_manifest(
    classification: ClassifyResponse,
    text: str = "",
) -> ChatReplyResponse | None:
    """Guardrail cepat tanpa memanggil backend/LLM untuk pesan di luar konteks."""
    if classification.intent == "di_luar_konteks":
        should_block = classification.confidence >= OUT_OF_CONTEXT_BLOCK_THRESHOLD or (
            classification.confidence >= OUT_OF_CONTEXT_SOFT_BLOCK_THRESHOLD
            and not _READ_DOMAIN_HINT_PATTERN.search(text or "")
        )
        if should_block:
            return ChatReplyResponse(
                reply=(
                    "Maaf, saya hanya dapat membantu "
                    "pencatatan transaksi dan informasi "
                    "usaha melalui Agentris."
                )
            )
    return None


def route_with_manifest(
    classification: ClassifyResponse,
    catalog: ToolCatalog,
) -> ChatReplyResponse | None:
    """Guardrail dinamis berdasarkan ketersediaan tool di manifest backend."""
    if (
        classification.intent == "rekap"
        and classification.confidence >= REKAP_BLOCK_THRESHOLD
        and not (catalog.read_tool_names & _REKAP_READ_TOOLS)
    ):
        return ChatReplyResponse(
            reply="Fitur rekap melalui chatbot belum tersedia saat ini."
        )
    return None


def process_chat(
    req: ChatRequest,
    classification: ClassifyResponse,
    *,
    manifest_provider=None,
    gemini_client=None,
    read_tool_executor=None,
) -> dict:
    early_reply = route_before_manifest(classification, req.text)
    if early_reply is not None:
        return early_reply.model_dump()

    catalog = get_tool_catalog(
        req.userRole,
        manifest_provider=manifest_provider,
    )

    manifest_reply = route_with_manifest(classification, catalog)
    if manifest_reply is not None:
        return manifest_reply.model_dump()

    return run_agent_chat(
        text=req.text,
        reference_date=req.referenceDate,
        user_role=req.userRole,
        catalog=catalog,
        client=gemini_client,
        read_tool_executor=read_tool_executor,
    )
