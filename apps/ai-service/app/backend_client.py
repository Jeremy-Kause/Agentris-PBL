"""Klien HTTP internal dari AI Service ke endpoint ChatBot Backend."""

import json
import os
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(ENV_PATH)

BACKEND_API_URL = os.getenv(
    "BACKEND_API_URL",
    "http://127.0.0.1:3000/api",
).rstrip("/")

AI_INTERNAL_API_KEY = (os.getenv("AI_INTERNAL_API_KEY") or "").strip()

REQUEST_TIMEOUT = 10


class BackendClientError(RuntimeError):
    pass


def backend_request(method: str, endpoint: str, payload: dict[str, Any] | None = None) -> Any:
    api_key = (AI_INTERNAL_API_KEY or os.getenv("AI_INTERNAL_API_KEY") or "").strip()
    if not api_key:
        raise BackendClientError("AI_INTERNAL_API_KEY belum dikonfigurasi")

    headers = {
        "X-API-Key": api_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    body = json.dumps(payload).encode("utf-8") if payload is not None else None

    request = Request(
        url=f"{BACKEND_API_URL}{endpoint}",
        data=body,
        headers=headers,
        method=method,
    )

    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT) as response:
            result = json.loads(response.read().decode("utf-8"))

    except HTTPError as exc:
        raise BackendClientError(f"Backend mengembalikan HTTP {exc.code}") from None

    except (URLError, TimeoutError):
        raise BackendClientError("Tidak dapat terhubung ke backend") from None

    except (ValueError, UnicodeError):
        raise BackendClientError("Respons backend tidak valid") from None

    if (
        not isinstance(result, dict)
        or result.get("status") != "success"
        or "data" not in result
    ):
        raise BackendClientError("Respons backend tidak sesuai kontrak")

    return result["data"]


def get_tools_manifest() -> dict[str, Any]:
    """Ambil katalog & JSON Schema seluruh tool yang disediakan backend."""
    data = backend_request("GET", "/chat/tools")

    if not isinstance(data, dict) or not isinstance(data.get("tools"), list):
        raise BackendClientError("Manifest tool dari backend tidak valid")

    return data


def execute_read_tool(
    tool: str,
    arguments: dict[str, Any] | None = None,
    user_role: str | None = None,
) -> Any:
    """Jalankan READ tool melalui endpoint internal backend."""
    if not isinstance(tool, str) or not tool.strip():
        raise BackendClientError("Nama READ tool tidak valid")

    payload: dict[str, Any] = {
        "tool": tool.strip(),
        "arguments": arguments or {},
    }
    if user_role in ("owner", "staff"):
        payload["userRole"] = user_role

    response = backend_request("POST", "/chat/tools/execute", payload)

    if (
        not isinstance(response, dict)
        or response.get("tool") != tool.strip()
        or "result" not in response
    ):
        raise BackendClientError(f"Respons eksekusi READ tool '{tool}' tidak valid")

    return response["result"]


def get_menus(
    search: str | None = None,
    kategori: str | None = None,
    user_role: str | None = None,
) -> dict[str, Any]:
    arguments: dict[str, Any] = {}
    if search:
        arguments["search"] = search
    if kategori:
        arguments["kategori"] = kategori

    result = execute_read_tool("get_menus", arguments, user_role=user_role)
    if not isinstance(result, dict) or not isinstance(result.get("menus"), list):
        raise BackendClientError("Respons daftar menu tidak valid")
    return result


# Mengambil hasil rekap dari backend
def get_recap(
    arguments: dict[str, Any],
    user_role: str | None = None,
) -> dict[str, Any]:
    result = execute_read_tool("get_recap", arguments, user_role=user_role)
    if (
        not isinstance(result, dict)
        or result.get("metric") != arguments.get("metric")
        or not isinstance(result.get("filter"), dict)
    ):
        raise BackendClientError("Respons rekap tidak sesuai permintaan")
    return result
