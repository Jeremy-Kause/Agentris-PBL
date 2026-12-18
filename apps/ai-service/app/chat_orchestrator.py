from app.llm_worker import (
    extract_metadata,
    extract_transaction,
)
from app.menu_matcher import match_income_items
from app.schemas import (
    ChatReplyResponse,
    ChatRequest,
    ClassifyResponse,
)
from app.backend_client import get_recap
from app.recap_formatter import format_recap
from app.recap_worker import extract_recap
from app.recap_intent_guard import should_route_to_recap

def route_intent(classification: ClassifyResponse):
    intent = classification.intent

    # Membatasi percakapan di luar konteks Agentris
    if intent == "di_luar_konteks":
        return ChatReplyResponse(
            reply=(
                "Maaf, saya hanya dapat membantu "
                "pencatatan transaksi dan informasi "
                "usaha melalui Agentris."
            )
        )

    # Meminta klarifikasi jika confidence ML rendah
    if classification.perlu_konfirmasi:
        return ChatReplyResponse(
            reply=(
                "Saya belum memahami maksud Anda. "
                "Mohon jelaskan kembali apakah Anda "
                "ingin mencatat pemasukan, pengeluaran, "
                "atau melihat rekap transaksi."
            )
        )

    # Intent transaksi dapat diteruskan ke Gemini
    return None

def process_recap(req: ChatRequest):
    extracted = extract_recap(
        req.text,
        req.referenceDate,
    )

    if extracted["status"] == "needs_clarification":
        return ChatReplyResponse(
            reply=(
                extracted["reply"]
                + " Mohon kirim kembali pertanyaan secara lengkap."
            )
        ).model_dump()

    result = get_recap(
        extracted["arguments"]
    )

    return ChatReplyResponse(
        reply=format_recap(result)
    ).model_dump()

def process_transaction(req: ChatRequest, classification: ClassifyResponse):
    if should_route_to_recap(
        text=req.text,
        intent=classification.intent,
        needs_confirmation=classification.perlu_konfirmasi,
    ):
        return process_recap(req)

    routed_reply = route_intent(classification)

    if routed_reply is not None:
        return routed_reply.model_dump()

    if classification.intent == "rekap":
        return process_recap(req)

    extracted = extract_transaction(
        req.text,
        classification.intent,
    )

    if extracted["status"] == "needs_clarification":
        return ChatReplyResponse(
            reply=extracted["reply"]
            + " Mohon kirim kembali pesan transaksi secara lengkap."
        ).model_dump()

    metadata = extract_metadata(
        req.text,
        req.referenceDate,
    )

    if metadata["status"] == "needs_clarification":
        return ChatReplyResponse(
            reply=metadata["reply"]
            + " Mohon kirim kembali pesan transaksi secara lengkap."
        ).model_dump()

    data = {
        **extracted["data"],
        **metadata["data"],
    }

    if classification.intent == "pemasukan":
        matched = match_income_items(data["items"])

        result = {
            "type": "tool_call",
            "reply": "Mohon konfirmasi catatan pemasukan berikut.",
            "tool": {
                "name": "create_penjualan",
                "arguments": {
                    "tanggal": data["tanggal"],
                    "namaPembeli": data["kategori"],
                    "items": matched["items"],
                },
            },
        }

        # Menu yang belum dikenali disorot backend dan frontend
        # sampai pengguna memilih menu yang sesuai atau menghapusnya.
        if matched["unmatched"]:
            result["reply"] = (
                "Mohon konfirmasi catatan pemasukan berikut. "
                "Ada menu yang belum dikenali, pilih menu yang sesuai "
                "atau hapus dari daftar."
            )
            result["unmatchedItems"] = matched["unmatched"]

        return result

    return {
        "type": "tool_call",
        "reply": "Mohon konfirmasi catatan pengeluaran berikut.",
        "tool": {
            "name": "create_pengeluaran",
            "arguments": {
                "tanggal": data["tanggal"],
                "kategori": data["kategori"],
                "items": data["items"],
            },
        },
    }
