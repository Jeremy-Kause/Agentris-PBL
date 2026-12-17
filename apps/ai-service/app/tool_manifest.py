"""Loader dan cache manifest tool dinamis dari backend Agentris."""

import math
import re
import threading
import time
from dataclasses import dataclass
from datetime import date
from typing import Any, Literal

from google.genai import types

from app.backend_client import BackendClientError, get_tools_manifest

MANIFEST_CACHE_TTL_SECONDS = 60.0


@dataclass(frozen=True)
class ToolSpec:
    name: str
    tool_type: Literal["read", "write"]
    requires_confirmation: bool
    allowed_roles: tuple[str, ...]
    description: str
    parameters: dict[str, Any]


@dataclass(frozen=True)
class ToolCatalog:
    version: str
    tools: tuple[ToolSpec, ...]
    by_name: dict[str, ToolSpec]
    declarations: list[types.FunctionDeclaration]

    @property
    def read_tool_names(self) -> set[str]:
        return {tool.name for tool in self.tools if tool.tool_type == "read"}

    @property
    def write_tool_names(self) -> set[str]:
        return {tool.name for tool in self.tools if tool.tool_type == "write"}


_cache_lock = threading.Lock()
_cached_manifest: tuple[str, tuple[ToolSpec, ...]] | None = None
_cache_expires_at: float = 0.0


def clear_manifest_cache() -> None:
    """Bersihkan cache manifest (berguna untuk pengujian atau refresh paksa)."""
    global _cached_manifest, _cache_expires_at
    with _cache_lock:
        _cached_manifest = None
        _cache_expires_at = 0.0


def _parse_manifest_payload(payload: Any) -> tuple[str, tuple[ToolSpec, ...]]:
    if not isinstance(payload, dict) or not isinstance(payload.get("tools"), list):
        raise BackendClientError("Format manifest tool dari backend tidak valid")

    version = str(payload.get("version") or "1.0")
    specs: list[ToolSpec] = []

    for raw in payload["tools"]:
        if not isinstance(raw, dict):
            raise BackendClientError("Entri tool pada manifest tidak valid")

        name = raw.get("name")
        tool_type = raw.get("type")
        description = raw.get("description")
        parameters = raw.get("parameters")
        allowed_roles = raw.get("allowedRoles")

        if (
            not isinstance(name, str)
            or not name.strip()
            or tool_type not in ("read", "write")
            or not isinstance(description, str)
            or not isinstance(parameters, dict)
            or not isinstance(allowed_roles, list)
            or not all(isinstance(role, str) for role in allowed_roles)
        ):
            raise BackendClientError(f"Definisi tool '{name}' pada manifest tidak valid")

        specs.append(
            ToolSpec(
                name=name.strip(),
                tool_type=tool_type,
                requires_confirmation=bool(raw.get("requiresConfirmation", tool_type == "write")),
                allowed_roles=tuple(allowed_roles),
                description=description.strip(),
                parameters=parameters,
            )
        )

    return version, tuple(specs)


def _fetch_raw_manifest(manifest_provider=None) -> tuple[str, tuple[ToolSpec, ...]]:
    global _cached_manifest, _cache_expires_at

    if manifest_provider is not None:
        return _parse_manifest_payload(manifest_provider())

    now = time.monotonic()
    with _cache_lock:
        if _cached_manifest is not None and now < _cache_expires_at:
            return _cached_manifest

    parsed = _parse_manifest_payload(get_tools_manifest())

    with _cache_lock:
        _cached_manifest = parsed
        _cache_expires_at = time.monotonic() + MANIFEST_CACHE_TTL_SECONDS

    return parsed


def _build_declaration(spec: ToolSpec) -> types.FunctionDeclaration:
    return types.FunctionDeclaration(
        name=spec.name,
        description=spec.description,
        parameters_json_schema=spec.parameters,
    )


def get_tool_catalog(user_role: str, manifest_provider=None) -> ToolCatalog:
    """Ambil katalog tool dari backend dan filter sesuai role pengguna."""
    version, all_tools = _fetch_raw_manifest(manifest_provider=manifest_provider)
    allowed = tuple(tool for tool in all_tools if user_role in tool.allowed_roles)
    by_name = {tool.name: tool for tool in allowed}
    declarations = [_build_declaration(tool) for tool in allowed]

    return ToolCatalog(
        version=version,
        tools=allowed,
        by_name=by_name,
        declarations=declarations,
    )


def _schema_types(prop_schema: dict[str, Any]) -> set[str]:
    raw_type = prop_schema.get("type")
    if isinstance(raw_type, str):
        return {raw_type}
    if isinstance(raw_type, list):
        return {item for item in raw_type if isinstance(item, str)}
    return set()


def _normalize_value(value: Any, schema: dict[str, Any]) -> Any:
    schema_types = _schema_types(schema)

    if value is None:
        return None

    if "object" in schema_types and isinstance(value, dict):
        return normalize_tool_arguments(value, schema)

    if "array" in schema_types and isinstance(value, list):
        item_schema = schema.get("items")
        if isinstance(item_schema, dict):
            return [_normalize_value(item, item_schema) for item in value]
        return list(value)

    if "integer" in schema_types:
        if isinstance(value, bool):
            return value
        if isinstance(value, int):
            return value
        if isinstance(value, float) and value.is_integer():
            return int(value)
        return value

    if "string" in schema_types and isinstance(value, str):
        return value.strip()

    return value


def normalize_tool_arguments(args: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
    """Normalisasi argumen tool dari Gemini agar sesuai validasi ketat (convert: false) backend."""
    if not isinstance(args, dict):
        return {}

    properties = schema.get("properties")
    if not isinstance(properties, dict):
        return dict(args)

    required_fields = set(schema.get("required") or [])
    normalized: dict[str, Any] = {}

    for key, raw_value in args.items():
        prop_schema = properties.get(key)
        if not isinstance(prop_schema, dict):
            normalized[key] = raw_value
            continue

        schema_types = _schema_types(prop_schema)
        allows_null = "null" in schema_types
        is_required = key in required_fields

        if raw_value is None:
            if allows_null:
                normalized[key] = None
            elif is_required:
                normalized[key] = None
            # Field opsional non-nullable yang null dibuang agar default Joi backend berlaku.
            continue

        cleaned = _normalize_value(raw_value, prop_schema)

        if isinstance(cleaned, str) and cleaned == "" and not is_required:
            if allows_null:
                normalized[key] = None
            # Field opsional string kosong (mis. search="" di get_menus) dibuang.
            continue

        normalized[key] = cleaned

    return normalized


def _matches_schema_type(value: Any, schema_type: str) -> bool:
    if schema_type == "null":
        return value is None
    if schema_type == "boolean":
        return isinstance(value, bool)
    if schema_type == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if schema_type == "number":
        return (
            isinstance(value, (int, float))
            and not isinstance(value, bool)
            and math.isfinite(value)
        )
    if schema_type == "string":
        return isinstance(value, str)
    if schema_type == "array":
        return isinstance(value, list)
    if schema_type == "object":
        return isinstance(value, dict)
    return True


def _validate_value(value: Any, prop_schema: dict[str, Any], path: str) -> list[str]:
    errors: list[str] = []
    schema_types = _schema_types(prop_schema)

    if schema_types and not any(_matches_schema_type(value, t) for t in schema_types):
        expected = "|".join(sorted(schema_types))
        return [f"{path}: tipe tidak sesuai (diharapkan {expected})"]

    if value is None:
        return errors

    pattern = prop_schema.get("pattern")
    if isinstance(pattern, str) and isinstance(value, str):
        try:
            matched = re.search(pattern, value) is not None
        except re.error:
            matched = True
        if not matched:
            errors.append(f"{path}: format string tidak sesuai pola '{pattern}'")
        elif pattern == r"^\d{4}-\d{2}-\d{2}$":
            try:
                date.fromisoformat(value)
            except ValueError:
                errors.append(f"{path}: tanggal '{value}' tidak valid di kalender")

    enum_values = prop_schema.get("enum")
    if isinstance(enum_values, list):
        if not any(
            isinstance(value, bool) == isinstance(allowed, bool) and value == allowed
            for allowed in enum_values
        ):
            errors.append(
                f"{path}: nilai tidak valid (harus salah satu dari {enum_values})"
            )

    minimum = prop_schema.get("minimum")
    if (
        minimum is not None
        and isinstance(minimum, (int, float))
        and not isinstance(minimum, bool)
        and isinstance(value, (int, float))
        and not isinstance(value, bool)
        and value < minimum
    ):
        errors.append(f"{path}: nilai {value} kurang dari minimum {minimum}")

    maximum = prop_schema.get("maximum")
    if (
        maximum is not None
        and isinstance(maximum, (int, float))
        and not isinstance(maximum, bool)
        and isinstance(value, (int, float))
        and not isinstance(value, bool)
        and value > maximum
    ):
        errors.append(f"{path}: nilai {value} melebihi maksimum {maximum}")

    if isinstance(value, list):
        min_items = prop_schema.get("minItems")
        if (
            min_items is not None
            and isinstance(min_items, int)
            and not isinstance(min_items, bool)
            and len(value) < min_items
        ):
            errors.append(f"{path}: minimal harus berisi {min_items} item")

        item_schema = prop_schema.get("items")
        if isinstance(item_schema, dict):
            for idx, item in enumerate(value):
                item_path = f"{path}[{idx}]"
                errors.extend(_validate_value(item, item_schema, item_path))

    if isinstance(value, dict):
        errors.extend(validate_tool_arguments(value, prop_schema, path=path))

    return errors


def validate_tool_arguments(
    args: dict[str, Any],
    schema: dict[str, Any],
    path: str = "",
) -> list[str]:
    """Validasi ketat argumen tool terhadap JSON Schema template backend."""
    if not isinstance(args, dict):
        target = path or "root"
        return [f"{target}: harus berupa object"]

    errors: list[str] = []
    properties = schema.get("properties")
    prop_map = properties if isinstance(properties, dict) else {}

    if schema.get("additionalProperties") is False:
        for key in args:
            if key not in prop_map:
                key_path = f"{path}.{key}" if path else key
                errors.append(f"{key_path}: field tidak ada di template tool")

    required_fields = schema.get("required") or []
    required_set = set(required_fields)
    for req_key in required_fields:
        req_path = f"{path}.{req_key}" if path else req_key
        if req_key not in args or args[req_key] is None:
            errors.append(f"{req_path}: field wajib diisi")
        elif isinstance(args[req_key], str) and not args[req_key].strip():
            errors.append(f"{req_path}: field wajib tidak boleh kosong")

    for key, value in args.items():
        prop_schema = prop_map.get(key)
        if not isinstance(prop_schema, dict):
            continue
        if key in required_set and value is None:
            continue
        key_path = f"{path}.{key}" if path else key
        errors.extend(_validate_value(value, prop_schema, key_path))

    return errors
