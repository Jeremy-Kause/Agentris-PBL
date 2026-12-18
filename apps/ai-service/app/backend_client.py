import json
import os
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"

load_dotenv(ENV_PATH)

BACKEND_API_URL = os.getenv(
    "BACKEND_API_URL",
    "http://127.0.0.1:3000/api",
).rstrip("/")

AI_INTERNAL_API_KEY = os.getenv("AI_INTERNAL_API_KEY")

REQUEST_TIMEOUT = 10


class BackendClientError(RuntimeError):
    pass


def backend_request(method, endpoint, payload=None):
    if not AI_INTERNAL_API_KEY:
        raise BackendClientError(
            "AI_INTERNAL_API_KEY belum dikonfigurasi"
        )

    headers = {
        "X-API-Key": AI_INTERNAL_API_KEY,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    body = (
        json.dumps(payload).encode("utf-8")
        if payload is not None
        else None
    )

    request = Request(
        url=f"{BACKEND_API_URL}{endpoint}",
        data=body,
        headers=headers,
        method=method,
    )

    try:
        with urlopen(
            request,
            timeout=REQUEST_TIMEOUT,
        ) as response:
            result = json.loads(
                response.read().decode("utf-8")
            )

    except HTTPError as exc:
        raise BackendClientError(
            f"Backend mengembalikan HTTP {exc.code}"
        ) from None

    except (URLError, TimeoutError):
        raise BackendClientError(
            "Tidak dapat terhubung ke backend"
        ) from None

    except (ValueError, UnicodeError):
        raise BackendClientError(
            "Respons backend tidak valid"
        ) from None

    if (
        not isinstance(result, dict)
        or result.get("status") != "success"
        or "data" not in result
    ):
        raise BackendClientError(
            "Respons backend tidak sesuai kontrak"
        )

    return result["data"]


def get_tools_manifest():
    return backend_request(
        "GET",
        "/chat/tools",
    )


def execute_read_tool(tool, arguments=None):
    if tool not in {"get_menus", "get_recap"}:
        raise BackendClientError(
            "READ tool tidak didukung"
        )

    return backend_request(
        "POST",
        "/chat/tools/execute",
        {
            "tool": tool,
            "arguments": arguments or {},
        },
    )


def get_menus(search=None, kategori=None):
    arguments = {}

    if search:
        arguments["search"] = search

    if kategori:
        arguments["kategori"] = kategori

    response = execute_read_tool(
        "get_menus",
        arguments,
    )

    if (
        not isinstance(response, dict)
        or response.get("tool") != "get_menus"
        or not isinstance(response.get("result"), dict)
        or not isinstance(
            response["result"].get("menus"), list
        )
    ):
        raise BackendClientError(
            "Respons daftar menu tidak valid"
        )

    return response["result"]

# Mengambil hasil rekap dari backend
def get_recap(arguments):
    response = execute_read_tool(
        "get_recap",
        arguments,
    )

    if (
        not isinstance(response, dict)
        or response.get("tool") != "get_recap"
        or not isinstance(
            response.get("result"), dict
        )
    ):
        raise BackendClientError(
            "Respons rekap tidak valid"
        )

    result = response["result"]

    if (
        result.get("metric") != arguments.get("metric")
        or not isinstance(result.get("filter"), dict)
    ):
        raise BackendClientError(
            "Respons rekap tidak sesuai permintaan"
        )

    return result
