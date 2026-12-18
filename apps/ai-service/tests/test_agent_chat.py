import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from google.genai import types

from app.backend_client import BackendClientError, backend_request
from app.chat_orchestrator import process_chat
from app.llm_worker import MAX_TOOL_ROUNDS, _extract_text, run_agent_chat
from app.schemas import ChatRequest, ClassifyResponse
from app.tool_manifest import (
    clear_manifest_cache,
    get_tool_catalog,
    normalize_tool_arguments,
    validate_tool_arguments,
)

SAMPLE_MANIFEST = {
    "version": "1.0",
    "executeEndpoint": "/api/chat/tools/execute",
    "tools": [
        {
            "name": "get_menus",
            "type": "read",
            "requiresConfirmation": False,
            "allowedRoles": ["owner", "staff"],
            "description": "Mengambil daftar menu beserta ID, nama, kategori, dan harga resmi.",
            "parameters": {
                "type": "object",
                "properties": {
                    "search": {"type": "string"},
                    "kategori": {"type": "string"},
                },
                "additionalProperties": False,
            },
        },
        {
            "name": "create_penjualan",
            "type": "write",
            "requiresConfirmation": True,
            "allowedRoles": ["owner", "staff"],
            "targetEndpoint": "POST /api/penjualan",
            "description": "Membuat draft penjualan.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tanggal": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                    "sumberPesanan": {
                        "type": "string",
                        "enum": ["Umum", "GoFood", "ShopeeFood"],
                        "default": "Umum",
                    },
                    "items": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "properties": {
                                "menuId": {"type": "string"},
                                "quantity": {"type": "integer", "minimum": 1},
                            },
                            "required": ["menuId", "quantity"],
                            "additionalProperties": False,
                        },
                    },
                },
                "required": ["tanggal", "items"],
                "additionalProperties": False,
            },
        },
        {
            "name": "create_pengeluaran",
            "type": "write",
            "requiresConfirmation": True,
            "allowedRoles": ["owner", "staff"],
            "targetEndpoint": "POST /api/pengeluaran",
            "description": "Membuat draft pengeluaran.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tanggal": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                    "kategori": {
                        "type": "string",
                        "enum": ["Umum", "GoFood", "ShopeeFood"],
                        "default": "Umum",
                    },
                    "items": {
                        "type": "array",
                        "minItems": 1,
                        "items": {
                            "type": "object",
                            "properties": {
                                "item": {"type": "string"},
                                "harga": {"type": "integer", "minimum": 1},
                                "keterangan": {"type": ["string", "null"]},
                            },
                            "required": ["item", "harga"],
                            "additionalProperties": False,
                        },
                    },
                },
                "required": ["tanggal", "items"],
                "additionalProperties": False,
            },
        },
        {
            "name": "create_menu",
            "type": "write",
            "requiresConfirmation": True,
            "allowedRoles": ["owner"],
            "targetEndpoint": "POST /api/menus",
            "description": "Membuat draft menu baru khusus owner.",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "kategori": {"type": "string"},
                    "price": {"type": "integer", "minimum": 0},
                },
                "required": ["name", "kategori", "price"],
                "additionalProperties": False,
            },
        },
    ],
}


class FakeGeminiModels:
    def __init__(self, responses):
        self._responses = list(responses)
        self.calls = []

    def generate_content(self, **kwargs):
        snapshot = dict(kwargs)
        if "contents" in snapshot and isinstance(snapshot["contents"], list):
            snapshot["contents"] = list(snapshot["contents"])
        self.calls.append(snapshot)
        if not self._responses:
            raise AssertionError("Mock Gemini kehabisan respons")
        return self._responses.pop(0)


class FakeGeminiClient:
    def __init__(self, responses):
        self.models = FakeGeminiModels(responses)


def make_response(text="", function_calls=None):
    calls = [
        SimpleNamespace(name=name, args=args)
        for name, args in (function_calls or [])
    ]
    parts = []
    if text:
        parts.append(types.Part.from_text(text=text))
    for call in calls:
        parts.append(types.Part.from_function_call(name=call.name, args=call.args))
    content = types.Content(role="model", parts=parts) if parts else None
    candidates = [SimpleNamespace(content=content)] if content is not None else []
    return SimpleNamespace(text=text, function_calls=calls, candidates=candidates)


class ToolManifestTests(unittest.TestCase):
    def setUp(self):
        clear_manifest_cache()

    def test_role_filtering_and_declaration_conversion(self):
        owner_catalog = get_tool_catalog("owner", manifest_provider=lambda: SAMPLE_MANIFEST)
        staff_catalog = get_tool_catalog("staff", manifest_provider=lambda: SAMPLE_MANIFEST)

        self.assertIn("create_menu", owner_catalog.by_name)
        self.assertNotIn("create_menu", staff_catalog.by_name)
        self.assertEqual(staff_catalog.read_tool_names, {"get_menus"})
        self.assertEqual(staff_catalog.write_tool_names, {"create_penjualan", "create_pengeluaran"})
        self.assertEqual(len(staff_catalog.declarations), 3)
        self.assertTrue(all(isinstance(d, types.FunctionDeclaration) for d in staff_catalog.declarations))

    def test_manifest_cache_reuses_backend_fetch(self):
        with patch("app.tool_manifest.get_tools_manifest", return_value=SAMPLE_MANIFEST) as mocked:
            get_tool_catalog("owner")
            get_tool_catalog("staff")
            self.assertEqual(mocked.call_count, 1)

    def test_normalize_tool_arguments_handles_floats_and_empty_optionals(self):
        get_menus_schema = SAMPLE_MANIFEST["tools"][0]["parameters"]
        cleaned_read = normalize_tool_arguments({"search": "   ", "kategori": None}, get_menus_schema)
        self.assertEqual(cleaned_read, {})

        expense_schema = SAMPLE_MANIFEST["tools"][2]["parameters"]
        cleaned_expense = normalize_tool_arguments(
            {
                "tanggal": " 2026-12-17 ",
                "kategori": None,
                "items": [
                    {"item": " Beras 5kg ", "harga": 65000.0, "keterangan": " Pasar pagi "},
                    {"item": "Minyak", "harga": 20000.0, "keterangan": ""},
                ],
            },
            expense_schema,
        )
        self.assertNotIn("kategori", cleaned_expense)
        self.assertEqual(cleaned_expense["tanggal"], "2026-12-17")
        self.assertEqual(cleaned_expense["items"][0], {"item": "Beras 5kg", "harga": 65000, "keterangan": "Pasar pagi"})
        self.assertEqual(cleaned_expense["items"][1], {"item": "Minyak", "harga": 20000, "keterangan": None})
        self.assertIsInstance(cleaned_expense["items"][0]["harga"], int)

    def test_validate_tool_arguments_accepts_exact_template_payloads(self):
        penjualan_schema = SAMPLE_MANIFEST["tools"][1]["parameters"]
        pengeluaran_schema = SAMPLE_MANIFEST["tools"][2]["parameters"]

        self.assertEqual(
            validate_tool_arguments(
                {
                    "tanggal": "2026-12-17",
                    "sumberPesanan": "GoFood",
                    "items": [{"menuId": "M-SOTO", "quantity": 3}],
                },
                penjualan_schema,
            ),
            [],
        )
        self.assertEqual(
            validate_tool_arguments(
                {
                    "tanggal": "2026-12-17",
                    "items": [{"menuId": "M-SOTO", "quantity": 1}],
                },
                penjualan_schema,
            ),
            [],
        )
        self.assertEqual(
            validate_tool_arguments(
                {
                    "tanggal": "2026-12-17",
                    "kategori": "Umum",
                    "items": [
                        {"item": "Beras 5kg", "harga": 65000, "keterangan": "Pasar pagi"},
                        {"item": "Gula", "harga": 15000, "keterangan": None},
                        {"item": "Minyak", "harga": 20000},
                    ],
                },
                pengeluaran_schema,
            ),
            [],
        )

    def test_validate_tool_arguments_rejects_extra_fields_enum_bounds_and_missing_required(self):
        penjualan_schema = SAMPLE_MANIFEST["tools"][1]["parameters"]
        pengeluaran_schema = SAMPLE_MANIFEST["tools"][2]["parameters"]

        # Extra top-level field & extra nested field (`harga` inside create_penjualan item)
        extra_top_errors = validate_tool_arguments(
            {
                "tanggal": "2026-12-17",
                "pelanggan": "Budi",
                "items": [{"menuId": "M-SOTO", "quantity": 2}],
            },
            penjualan_schema,
        )
        self.assertTrue(
            any("pelanggan: field tidak ada di template tool" in err for err in extra_top_errors),
            extra_top_errors,
        )

        extra_nested_errors = validate_tool_arguments(
            {
                "tanggal": "2026-12-17",
                "sumberPesanan": "Umum",
                "items": [{"menuId": "M-SOTO", "quantity": 2, "harga": 12000}],
            },
            penjualan_schema,
        )
        self.assertTrue(
            any("items[0].harga: field tidak ada di template tool" in err for err in extra_nested_errors),
            extra_nested_errors,
        )

        # Invalid enum (`GrabFood`)
        enum_errors = validate_tool_arguments(
            {
                "tanggal": "2026-12-17",
                "sumberPesanan": "GrabFood",
                "items": [{"menuId": "M-SOTO", "quantity": 2}],
            },
            penjualan_schema,
        )
        self.assertTrue(any("sumberPesanan" in err for err in enum_errors), enum_errors)

        # Zero/negative/bool quantity & harga
        bad_qty_zero = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": [{"menuId": "M-SOTO", "quantity": 0}]},
            penjualan_schema,
        )
        self.assertTrue(any("quantity" in err for err in bad_qty_zero), bad_qty_zero)

        bad_qty_neg = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": [{"menuId": "M-SOTO", "quantity": -2}]},
            penjualan_schema,
        )
        self.assertTrue(any("quantity" in err for err in bad_qty_neg), bad_qty_neg)

        bad_qty_bool = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": [{"menuId": "M-SOTO", "quantity": True}]},
            penjualan_schema,
        )
        self.assertTrue(any("quantity" in err for err in bad_qty_bool), bad_qty_bool)

        bad_harga_zero = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": [{"item": "Beras", "harga": 0}]},
            pengeluaran_schema,
        )
        self.assertTrue(any("harga" in err for err in bad_harga_zero), bad_harga_zero)

        bad_harga_neg = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": [{"item": "Beras", "harga": -5000}]},
            pengeluaran_schema,
        )
        self.assertTrue(any("harga" in err for err in bad_harga_neg), bad_harga_neg)

        # Missing required fields & empty items
        missing_required = validate_tool_arguments(
            {"sumberPesanan": "Umum"},
            penjualan_schema,
        )
        self.assertTrue(any("tanggal" in err for err in missing_required), missing_required)
        self.assertTrue(any("items" in err for err in missing_required), missing_required)

        empty_required_str = validate_tool_arguments(
            {"tanggal": "   ", "items": [{"menuId": "", "quantity": 1}]},
            penjualan_schema,
        )
        self.assertTrue(any("tanggal" in err for err in empty_required_str), empty_required_str)
        self.assertTrue(any("items[0].menuId" in err for err in empty_required_str), empty_required_str)

        empty_items = validate_tool_arguments(
            {"tanggal": "2026-12-17", "items": []},
            penjualan_schema,
        )
        self.assertTrue(any("items" in err for err in empty_items), empty_items)

        # Non-dict root
        self.assertTrue(validate_tool_arguments(["not", "a", "dict"], penjualan_schema))

    def test_validate_tool_arguments_pattern_and_calendar_date(self):
        penjualan_schema = SAMPLE_MANIFEST["tools"][1]["parameters"]

        # Valid calendar date matching ^\d{4}-\d{2}-\d{2}$
        self.assertEqual(
            validate_tool_arguments(
                {
                    "tanggal": "2026-12-17",
                    "items": [{"menuId": "M-SOTO", "quantity": 1}],
                },
                penjualan_schema,
            ),
            [],
        )

        # Invalid calendar date (matches regex, fails date.fromisoformat)
        invalid_calendar = validate_tool_arguments(
            {
                "tanggal": "2026-02-30",
                "items": [{"menuId": "M-SOTO", "quantity": 1}],
            },
            penjualan_schema,
        )
        self.assertTrue(any("tanggal" in err and "kalender" in err for err in invalid_calendar), invalid_calendar)

        # Wrong date format (fails regex pattern)
        wrong_format = validate_tool_arguments(
            {
                "tanggal": "17-12-2026",
                "items": [{"menuId": "M-SOTO", "quantity": 1}],
            },
            penjualan_schema,
        )
        self.assertTrue(any("tanggal" in err and "pola" in err for err in wrong_format), wrong_format)

        # Generic regex pattern check
        custom_schema = {
            "type": "object",
            "properties": {"kode": {"type": "string", "pattern": r"^[A-Z]+-\d+$"}},
            "required": ["kode"],
            "additionalProperties": False,
        }
        self.assertEqual(validate_tool_arguments({"kode": "MENU-42"}, custom_schema), [])
        self.assertTrue(validate_tool_arguments({"kode": "menu42"}, custom_schema))

    def test_validate_tool_arguments_enforces_maximum_on_limit(self):
        tx_schema = {
            "type": "object",
            "properties": {
                "startDate": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                "endDate": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 50},
            },
            "additionalProperties": False,
        }
        self.assertEqual(
            validate_tool_arguments({"startDate": "2026-11-01", "endDate": "2026-11-30", "limit": 20}, tx_schema),
            [],
        )
        over_max = validate_tool_arguments({"limit": 51}, tx_schema)
        self.assertTrue(any("maksimum 50" in err for err in over_max), over_max)
        under_min = validate_tool_arguments({"limit": 0}, tx_schema)
        self.assertTrue(any("minimum 1" in err for err in under_min), under_min)


class AgentLoopTests(unittest.TestCase):
    def setUp(self):
        clear_manifest_cache()
        self.catalog = get_tool_catalog("staff", manifest_provider=lambda: SAMPLE_MANIFEST)

    def test_read_flow_get_menus_returns_natural_reply(self):
        fake_client = FakeGeminiClient(
            [
                make_response(function_calls=[("get_menus", {"search": ""})]),
                make_response(text="Menu yang tersedia: Soto Ayam (Rp12.000) dan Teh Es (Rp4.000)."),
            ]
        )
        executed = []

        def fake_read(tool, args, user_role=None):
            executed.append((tool, args, user_role))
            return {
                "total": 2,
                "menus": [
                    {"id": "M-1", "name": "Soto Ayam", "kategori": "Soto", "price": 12000},
                    {"id": "M-2", "name": "Teh Es", "kategori": "Minuman", "price": 4000},
                ],
            }

        result = run_agent_chat(
            "Menu apa saja yang ada?",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
            read_tool_executor=fake_read,
        )

        self.assertEqual(result["type"], "reply")
        self.assertIn("Soto Ayam", result["reply"])
        self.assertEqual(executed, [("get_menus", {}, "staff")])

    def test_write_income_flow_calls_get_menus_then_create_penjualan(self):
        fake_client = FakeGeminiClient(
            [
                make_response(function_calls=[("get_menus", {"search": "Soto"})]),
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-16",
                                "sumberPesanan": "GoFood",
                                "items": [{"menuId": "M-SOTO", "quantity": 3.0}],
                            },
                        )
                    ]
                ),
            ]
        )

        result = run_agent_chat(
            "Kemarin terjual 3 soto ayam via GoFood",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
            read_tool_executor=lambda tool, args, user_role=None: {
                "total": 1,
                "menus": [{"id": "M-SOTO", "name": "Soto Ayam", "kategori": "Soto", "price": 12000}],
            },
        )

        self.assertEqual(result["type"], "tool_call")
        self.assertEqual(result["reply"], "Mohon konfirmasi catatan pemasukan berikut.")
        self.assertEqual(result["tool"]["name"], "create_penjualan")
        self.assertEqual(
            result["tool"]["arguments"],
            {
                "tanggal": "2026-12-16",
                "sumberPesanan": "GoFood",
                "items": [{"menuId": "M-SOTO", "quantity": 3}],
            },
        )
        self.assertIsInstance(result["tool"]["arguments"]["items"][0]["quantity"], int)

    def test_write_expense_single_call_merges_multiple_calls_and_preserves_keterangan(self):
        fake_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_pengeluaran",
                            {
                                "tanggal": "2026-12-17",
                                "kategori": "Umum",
                                "items": [{"item": "Beras", "harga": 50000.0, "keterangan": "Pasar pagi"}],
                            },
                        ),
                        (
                            "create_pengeluaran",
                            {
                                "tanggal": "2026-12-17",
                                "kategori": "Umum",
                                "items": [{"item": "Gula", "harga": 15000.0}],
                            },
                        ),
                    ]
                )
            ]
        )

        result = run_agent_chat(
            "Beli beras 50000 di pasar pagi dan gula 15000",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
        )

        self.assertEqual(result["type"], "tool_call")
        self.assertEqual(result["tool"]["name"], "create_pengeluaran")
        self.assertEqual(len(result["tool"]["arguments"]["items"]), 2)
        self.assertEqual(result["tool"]["arguments"]["items"][0]["keterangan"], "Pasar pagi")
        self.assertEqual(len(fake_client.models.calls), 1)

    def test_unknown_tool_is_rejected_safely(self):
        fake_client = FakeGeminiClient(
            [make_response(function_calls=[("delete_database", {})])]
        )
        result = run_agent_chat(
            "Hapus semua data",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
        )
        self.assertEqual(result["type"], "reply")
        self.assertIn("belum tersedia", result["reply"])

    def test_max_tool_rounds_returns_safe_reply(self):
        fake_client = FakeGeminiClient(
            [make_response(function_calls=[("get_menus", {})]) for _ in range(MAX_TOOL_ROUNDS)]
        )
        result = run_agent_chat(
            "Cek menu terus",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
            read_tool_executor=lambda tool, args, user_role=None: {"total": 0, "menus": []},
        )
        self.assertEqual(result["type"], "reply")
        self.assertIn("terlalu banyak langkah", result["reply"])

    def test_write_tool_with_hallucinated_extra_field_returns_clarification_reply(self):
        fake_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-SOTO", "quantity": 2, "harga": 12000}],
                            },
                        )
                    ]
                )
            ]
        )

        result = run_agent_chat(
            "Terjual 2 soto ayam",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
        )

        self.assertEqual(result["type"], "reply")
        self.assertEqual(
            result["reply"],
            "Data transaksi belum lengkap atau tidak sesuai format yang didukung. Mohon periksa kembali detail transaksi Anda.",
        )

    def test_write_tool_with_invalid_enum_returns_clarification_reply(self):
        fake_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "GrabFood",
                                "items": [{"menuId": "M-SOTO", "quantity": 2}],
                            },
                        )
                    ]
                )
            ]
        )

        result = run_agent_chat(
            "Terjual 2 soto ayam via GrabFood",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
        )

        self.assertEqual(result["type"], "reply")
        self.assertEqual(
            result["reply"],
            "Data transaksi belum lengkap atau tidak sesuai format yang didukung. Mohon periksa kembali detail transaksi Anda.",
        )

    def test_write_tool_always_uses_standardized_confirmation_reply(self):
        fake_client = FakeGeminiClient(
            [
                make_response(
                    text="Transaksi sudah disimpan! Berikut puisi singkat untukmu.",
                    function_calls=[
                        (
                            "create_pengeluaran",
                            {
                                "tanggal": "2026-12-17",
                                "kategori": "Umum",
                                "items": [{"item": "Beras", "harga": 50000}],
                            },
                        )
                    ],
                )
            ]
        )

        result = run_agent_chat(
            "Beli beras 50000 dan buatkan puisi",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
        )

        self.assertEqual(result["type"], "tool_call")
        self.assertEqual(result["reply"], "Mohon konfirmasi catatan pengeluaran berikut.")

    def test_extract_text_uses_candidate_parts_without_accessing_response_text(self):
        class GuardedResponse:
            def __init__(self, candidates):
                self.candidates = candidates

            @property
            def text(self):
                raise AssertionError("response.text tidak boleh diakses jika candidates tersedia")

        fn_only_resp = GuardedResponse(
            [
                SimpleNamespace(
                    content=types.Content(
                        role="model",
                        parts=[types.Part.from_function_call(name="get_menus", args={})],
                    )
                )
            ]
        )
        self.assertEqual(_extract_text(fn_only_resp), "")

        mixed_resp = GuardedResponse(
            [
                SimpleNamespace(
                    content=types.Content(
                        role="model",
                        parts=[
                            types.Part(text="Catatan internal", thought=True),
                            types.Part.from_text(text="Menu tersedia: "),
                            types.Part.from_text(text="Soto Ayam"),
                            types.Part.from_function_call(name="get_menus", args={}),
                        ],
                    )
                )
            ]
        )
        self.assertEqual(_extract_text(mixed_resp), "Menu tersedia: Soto Ayam")

        fallback_resp = SimpleNamespace(candidates=[], text="  Fallback text  ")
        self.assertEqual(_extract_text(fallback_resp), "Fallback text")

    def test_invalid_read_tool_arg_skips_executor_and_lets_gemini_self_correct(self):
        fake_client = FakeGeminiClient(
            [
                make_response(function_calls=[("get_menus", {"filter": "Soto"})]),
                make_response(function_calls=[("get_menus", {"search": "Soto"})]),
                make_response(text="Soto Ayam tersedia seharga Rp12.000."),
            ]
        )
        executed = []

        def fake_read(tool, args, user_role=None):
            executed.append((tool, args, user_role))
            return {
                "total": 1,
                "menus": [{"id": "M-SOTO", "name": "Soto Ayam", "kategori": "Soto", "price": 12000}],
            }

        result = run_agent_chat(
            "Harga soto ayam berapa?",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
            read_tool_executor=fake_read,
        )

        self.assertEqual(result["type"], "reply")
        self.assertEqual(result["reply"], "Soto Ayam tersedia seharga Rp12.000.")
        # Executor hanya dipanggil pada ronde 2 setelah Gemini memperbaiki argumen.
        self.assertEqual(executed, [("get_menus", {"search": "Soto"}, "staff")])

        # Ronde 2 menerima function_response error validasi dari ronde 1.
        round2_contents = fake_client.models.calls[1]["contents"]
        fn_response_part = round2_contents[2].parts[0]
        self.assertEqual(fn_response_part.function_response.name, "get_menus")
        self.assertEqual(
            fn_response_part.function_response.response["error"],
            "Argumen tidak sesuai template tool",
        )
        self.assertTrue(
            any("filter" in detail for detail in fn_response_part.function_response.response["details"])
        )

    def test_conflicting_metadata_or_distinct_write_tools_returns_clarification(self):
        expected_reply = (
            "Mohon kirim satu transaksi per pesan (dengan tanggal dan kanal yang sama) "
            "agar draft dapat dibuat dengan akurat."
        )

        # 1. Tanggal berbeda pada 2 pemanggilan create_penjualan
        diff_date_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-16",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-2", "quantity": 2}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_diff_date = run_agent_chat(
            "Kemarin laku 1 soto, hari ini laku 2 teh es",
            "2026-12-17",
            "staff",
            self.catalog,
            client=diff_date_client,
        )
        self.assertEqual(res_diff_date, {"type": "reply", "reply": expected_reply})

        # 2. Kanal berbeda (default Umum vs GoFood)
        diff_channel_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "GoFood",
                                "items": [{"menuId": "M-2", "quantity": 2}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_diff_channel = run_agent_chat(
            "Laku 1 soto umum dan 2 teh es via GoFood",
            "2026-12-17",
            "staff",
            self.catalog,
            client=diff_channel_client,
        )
        self.assertEqual(res_diff_channel, {"type": "reply", "reply": expected_reply})

        # 3. Dua write tool berbeda (create_penjualan + create_pengeluaran)
        distinct_tools_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_pengeluaran",
                            {
                                "tanggal": "2026-12-17",
                                "kategori": "Umum",
                                "items": [{"item": "Beras", "harga": 50000}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_distinct = run_agent_chat(
            "Laku 1 soto dan beli beras 50000",
            "2026-12-17",
            "staff",
            self.catalog,
            client=distinct_tools_client,
        )
        self.assertEqual(res_distinct, {"type": "reply", "reply": expected_reply})

        # 4. Metadata efektif sama (default Umum vs eksplisit Umum) tetap boleh digabung
        consistent_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-2", "quantity": 2}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_consistent = run_agent_chat(
            "Laku 1 soto dan 2 teh es",
            "2026-12-17",
            "staff",
            self.catalog,
            client=consistent_client,
        )
        self.assertEqual(res_consistent["type"], "tool_call")
        self.assertEqual(len(res_consistent["tool"]["arguments"]["items"]), 2)

    def test_invalid_second_write_call_is_rejected_before_merge(self):
        expected_invalid = (
            "Data transaksi belum lengkap atau tidak sesuai format yang didukung. "
            "Mohon periksa kembali detail transaksi Anda."
        )

        # Call ke-2 memiliki extra field top-level yang tidak ada di skema
        extra_field_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "pelanggan": "Budi",
                                "items": [{"menuId": "M-2", "quantity": 2}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_extra = run_agent_chat(
            "Laku 1 soto dan 2 teh es",
            "2026-12-17",
            "staff",
            self.catalog,
            client=extra_field_client,
        )
        self.assertEqual(res_extra, {"type": "reply", "reply": expected_invalid})

        # Call ke-2 memiliki enum tidak valid (GrabFood)
        bad_enum_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "Umum",
                                "items": [{"menuId": "M-1", "quantity": 1}],
                            },
                        ),
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "sumberPesanan": "GrabFood",
                                "items": [{"menuId": "M-2", "quantity": 2}],
                            },
                        ),
                    ]
                )
            ]
        )
        res_enum = run_agent_chat(
            "Laku 1 soto dan 2 teh es via GrabFood",
            "2026-12-17",
            "staff",
            self.catalog,
            client=bad_enum_client,
        )
        self.assertEqual(res_enum, {"type": "reply", "reply": expected_invalid})

    def test_candidates_absent_fallback_preserves_read_and_write_function_calls(self):
        mixed_no_candidates = SimpleNamespace(
            text="",
            candidates=[],
            function_calls=[
                SimpleNamespace(name="get_menus", args={"search": "Soto"}),
                SimpleNamespace(
                    name="create_penjualan",
                    args={
                        "tanggal": "2026-12-17",
                        "items": [{"menuId": "M-SOTO", "quantity": 2}],
                    },
                ),
            ],
        )
        fake_client = FakeGeminiClient(
            [
                mixed_no_candidates,
                make_response(
                    function_calls=[
                        (
                            "create_penjualan",
                            {
                                "tanggal": "2026-12-17",
                                "items": [{"menuId": "M-SOTO", "quantity": 2}],
                            },
                        )
                    ]
                ),
            ]
        )

        result = run_agent_chat(
            "Laku 2 soto",
            "2026-12-17",
            "staff",
            self.catalog,
            client=fake_client,
            read_tool_executor=lambda tool, args, user_role=None: {
                "total": 1,
                "menus": [{"id": "M-SOTO", "name": "Soto Ayam", "kategori": "Soto", "price": 12000}],
            },
        )

        self.assertEqual(result["type"], "tool_call")
        round2_contents = fake_client.models.calls[1]["contents"]
        model_parts = round2_contents[1].parts
        user_response_parts = round2_contents[2].parts
        self.assertEqual(len(model_parts), 2)
        self.assertEqual(len(user_response_parts), 2)
        self.assertEqual([p.function_call.name for p in model_parts], ["get_menus", "create_penjualan"])
        self.assertEqual(
            [p.function_response.name for p in user_response_parts],
            ["get_menus", "create_penjualan"],
        )

    def test_rekap_read_flow_get_transactions_returns_summary_and_handles_empty(self):
        manifest_with_rekap = {
            **SAMPLE_MANIFEST,
            "tools": [
                *SAMPLE_MANIFEST["tools"],
                {
                    "name": "get_transactions",
                    "type": "read",
                    "requiresConfirmation": False,
                    "allowedRoles": ["owner", "staff"],
                    "description": "Ambil rekap transaksi.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "startDate": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                            "endDate": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
                            "limit": {"type": "integer", "minimum": 1, "maximum": 50},
                        },
                        "additionalProperties": False,
                    },
                },
            ],
        }
        rekap_catalog = get_tool_catalog("owner", manifest_provider=lambda: manifest_with_rekap)

        fake_client = FakeGeminiClient(
            [
                make_response(
                    function_calls=[
                        ("get_transactions", {"startDate": "2026-11-01", "endDate": "2026-11-30"})
                    ]
                ),
                make_response(
                    text="Rekap November 2026: Pemasukan Rp20.000, Pengeluaran Rp10.000, Sisa Pemasukan Rp10.000."
                ),
            ]
        )
        executed = []

        def fake_read(tool, args, user_role=None):
            executed.append((tool, args, user_role))
            return {
                "periode": {"startDate": "2026-11-01", "endDate": "2026-11-30"},
                "balance": {"pemasukan": 20000, "pengeluaran": 10000, "selisih": 10000},
                "totalNota": 1,
                "averageOrderValue": 20000,
                "topMenus": [{"rank": 1, "name": "Soto Ayam", "sold": 2, "revenue": 20000}],
                "totalReturned": 2,
                "transactions": [],
            }

        res = run_agent_chat(
            "Berapa rekap pemasukan dan pengeluaran warung bulan November 2026?",
            "2026-12-17",
            "owner",
            rekap_catalog,
            client=fake_client,
            read_tool_executor=fake_read,
        )
        self.assertEqual(res["type"], "reply")
        self.assertIn("Rp20.000", res["reply"])
        self.assertIn("Rp10.000", res["reply"])
        self.assertEqual(
            executed,
            [("get_transactions", {"startDate": "2026-11-01", "endDate": "2026-11-30"}, "owner")],
        )

        # Empty period response
        empty_client = FakeGeminiClient(
            [
                make_response(function_calls=[("get_transactions", {"startDate": "2026-12-11", "endDate": "2026-12-17"})]),
                make_response(text="Belum ada catatan transaksi pada periode 2026-12-11 hingga 2026-12-17."),
            ]
        )
        res_empty = run_agent_chat(
            "Laporan minggu ini gimana?",
            "2026-12-17",
            "owner",
            rekap_catalog,
            client=empty_client,
            read_tool_executor=lambda tool, args, user_role=None: {
                "periode": {"startDate": "2026-12-11", "endDate": "2026-12-17"},
                "balance": {"pemasukan": 0, "pengeluaran": 0, "selisih": 0},
                "totalNota": 0,
                "averageOrderValue": 0,
                "topMenus": [],
                "totalReturned": 0,
                "transactions": [],
            },
        )
        self.assertEqual(res_empty["type"], "reply")
        self.assertIn("Belum ada catatan transaksi", res_empty["reply"])


class OrchestratorRoutingTests(unittest.TestCase):
    def test_high_confidence_out_of_context_blocks_before_manifest(self):
        called = False

        def fail_manifest():
            nonlocal called
            called = True
            return SAMPLE_MANIFEST

        req = ChatRequest(text="Siapa presiden Amerika?", referenceDate="2026-12-17", userRole="owner")
        cls = ClassifyResponse(intent="di_luar_konteks", confidence=0.93, perlu_konfirmasi=False)
        res = process_chat(req, cls, manifest_provider=fail_manifest)

        self.assertFalse(called)
        self.assertEqual(res["type"], "reply")
        self.assertIn("hanya dapat membantu", res["reply"])

    def test_medium_confidence_out_of_context_passes_to_llm_for_read_tools(self):
        fake_client = FakeGeminiClient([make_response(text="Daftar menu tersedia.")])
        req = ChatRequest(text="Menu apa aja yang ada?", referenceDate="2026-12-17", userRole="staff")
        cls = ClassifyResponse(intent="di_luar_konteks", confidence=0.74, perlu_konfirmasi=False)

        res = process_chat(
            req,
            cls,
            manifest_provider=lambda: SAMPLE_MANIFEST,
            gemini_client=fake_client,
        )
        self.assertEqual(res["type"], "reply")
        self.assertEqual(res["reply"], "Daftar menu tersedia.")

        # Sentiment query at 0.74 with domain hint also passes through
        sentiment_client = FakeGeminiClient([make_response(text="Sentimen ulasan dominan positif.")])
        req_sent = ChatRequest(text="Sentimen ulasan minggu ini?", referenceDate="2026-12-17", userRole="owner")
        res_sent = process_chat(
            req_sent,
            cls,
            manifest_provider=lambda: SAMPLE_MANIFEST,
            gemini_client=sentiment_client,
        )
        self.assertEqual(res_sent["reply"], "Sentimen ulasan dominan positif.")

    def test_soft_threshold_blocks_ooc_without_domain_hint(self):
        called = False

        def fail_manifest():
            nonlocal called
            called = True
            return SAMPLE_MANIFEST

        req = ChatRequest(
            text="Pengeluaran pribadi bulan ini Rp86.000 untuk bayar servis sepeda.",
            referenceDate="2026-12-17",
            userRole="owner",
        )
        cls = ClassifyResponse(intent="di_luar_konteks", confidence=0.7404, perlu_konfirmasi=False)
        res = process_chat(req, cls, manifest_provider=fail_manifest)

        self.assertFalse(called)
        self.assertEqual(res["type"], "reply")
        self.assertIn("hanya dapat membantu", res["reply"])

    def test_rekap_blocked_when_rekap_tools_absent_and_allowed_when_present(self):
        req = ChatRequest(text="Rekap pemasukan hari ini", referenceDate="2026-12-17", userRole="owner")
        cls = ClassifyResponse(intent="rekap", confidence=0.97, perlu_konfirmasi=False)

        res_blocked = process_chat(req, cls, manifest_provider=lambda: SAMPLE_MANIFEST)
        self.assertEqual(res_blocked["type"], "reply")
        self.assertIn("belum tersedia", res_blocked["reply"])

        manifest_with_rekap = {
            **SAMPLE_MANIFEST,
            "tools": [
                *SAMPLE_MANIFEST["tools"],
                {
                    "name": "get_transactions",
                    "type": "read",
                    "requiresConfirmation": False,
                    "allowedRoles": ["owner", "staff"],
                    "description": "Ambil rekap transaksi.",
                    "parameters": {"type": "object", "properties": {}, "additionalProperties": False},
                },
            ],
        }
        fake_client = FakeGeminiClient([make_response(text="Total pemasukan hari ini Rp100.000.")])
        res_allowed = process_chat(
            req,
            cls,
            manifest_provider=lambda: manifest_with_rekap,
            gemini_client=fake_client,
        )
        self.assertEqual(res_allowed["reply"], "Total pemasukan hari ini Rp100.000.")


class FastApiEndpointTests(unittest.TestCase):
    def test_auth_validation_and_removed_extract_endpoint(self):
        from fastapi.testclient import TestClient

        from app.main import app

        with patch.dict(os.environ, {"AI_INTERNAL_API_KEY": "test-secret-key"}):
            with TestClient(app) as client:
                # /health tetap aktif
                health = client.get("/health")
                self.assertEqual(health.status_code, 200)

                # /extract sudah dihapus
                extract = client.post(
                    "/extract",
                    headers={"X-API-Key": "test-secret-key"},
                    json={"text": "Beli beras 50000", "intent": "pengeluaran"},
                )
                self.assertEqual(extract.status_code, 404)

                # /chat tanpa X-API-Key -> 401
                no_auth = client.post(
                    "/chat",
                    json={"text": "Beli beras 50000", "referenceDate": "2026-12-17", "userRole": "owner"},
                )
                self.assertEqual(no_auth.status_code, 401)
                self.assertEqual(no_auth.json()["error"]["code"], "UNAUTHORIZED")

                # /chat dengan X-API-Key salah -> 401
                bad_auth = client.post(
                    "/chat",
                    headers={"X-API-Key": "wrong-key"},
                    json={"text": "Beli beras 50000", "referenceDate": "2026-12-17", "userRole": "owner"},
                )
                self.assertEqual(bad_auth.status_code, 401)

                # /chat validation error menampilkan field yang benar (referenceDate)
                bad_date = client.post(
                    "/chat",
                    headers={"X-API-Key": "test-secret-key"},
                    json={"text": "Beli beras 50000", "referenceDate": "17-12-2026", "userRole": "owner"},
                )
                self.assertEqual(bad_date.status_code, 422)
                self.assertIn("referenceDate", bad_date.json()["error"]["message"])

    def test_backend_request_rejects_whitespace_only_api_key(self):
        with (
            patch("app.backend_client.AI_INTERNAL_API_KEY", "   "),
            patch.dict(os.environ, {"AI_INTERNAL_API_KEY": "   "}),
        ):
            with self.assertRaises(BackendClientError) as ctx:
                backend_request("GET", "/chat/tools")
            self.assertIn("AI_INTERNAL_API_KEY", str(ctx.exception))

    def test_chat_endpoint_returns_classification_with_reply(self):
        from fastapi.testclient import TestClient

        from app.main import app

        classification = ClassifyResponse(
            intent="pengeluaran",
            confidence=0.92,
            perlu_konfirmasi=False,
        )
        with (
            patch.dict(os.environ, {"AI_INTERNAL_API_KEY": "test-secret-key"}),
            patch("app.main.classify", return_value=classification),
            patch(
                "app.main.process_chat",
                return_value={"type": "reply", "reply": "Catatan siap diproses."},
            ),
            TestClient(app) as client,
        ):
            response = client.post(
                "/chat",
                headers={"X-API-Key": "test-secret-key"},
                json={"text": "Beli beras 50000", "referenceDate": "2026-12-17", "userRole": "owner"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            {
                "type": "reply",
                "reply": "Catatan siap diproses.",
                "intent": "pengeluaran",
                "confidence": 0.92,
            },
        )

    def test_chat_endpoint_returns_503_service_unavailable_on_backend_error(self):
        from fastapi.testclient import TestClient

        from app.main import app

        classification = ClassifyResponse(
            intent="rekap",
            confidence=0.95,
            perlu_konfirmasi=False,
        )
        with (
            patch.dict(os.environ, {"AI_INTERNAL_API_KEY": "test-secret-key"}),
            patch("app.main.classify", return_value=classification),
            patch(
                "app.main.process_chat",
                side_effect=BackendClientError("Tidak dapat terhubung ke backend"),
            ),
            TestClient(app) as client,
        ):
            response = client.post(
                "/chat",
                headers={"X-API-Key": "test-secret-key"},
                json={"text": "Rekap hari ini", "referenceDate": "2026-12-17", "userRole": "owner"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["error"]["code"], "SERVICE_UNAVAILABLE")


if __name__ == "__main__":
    unittest.main()
