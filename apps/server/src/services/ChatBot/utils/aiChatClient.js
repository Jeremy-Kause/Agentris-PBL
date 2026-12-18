import { getAIServiceHeaders } from "../../../utils/aiServiceHeaders.js";

const DEFAULT_AI_SERVICE_URL = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 30000;

// Kode error yang dikirim ke Frontend di data.code saat AI Service bermasalah.
export const AI_ERROR_CODES = Object.freeze({
  TIMEOUT: "AI_TIMEOUT",
  QUOTA_EXCEEDED: "AI_QUOTA_EXCEEDED",
  UNAVAILABLE: "AI_UNAVAILABLE",
});

export class AIChatClientError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "AIChatClientError";
    this.code = code;
  }
}

const getAIServiceUrl = () =>
  (process.env.AI_SERVICE_URL || DEFAULT_AI_SERVICE_URL).replace(/\/+$/, "");

export const getAITimeoutMs = () => {
  const timeout = Number(process.env.AI_SERVICE_TIMEOUT_MS);
  return Number.isInteger(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS;
};

const isTimeoutError = (error) =>
  error?.name === "TimeoutError" || error?.name === "AbortError";

function toClientError(error, timeoutMs) {
  if (error instanceof AIChatClientError) {
    return error;
  }

  if (isTimeoutError(error)) {
    return new AIChatClientError(
      AI_ERROR_CODES.TIMEOUT,
      `AI Service tidak merespons dalam ${timeoutMs} ms`,
    );
  }

  return new AIChatClientError(
    AI_ERROR_CODES.UNAVAILABLE,
    "Tidak dapat terhubung ke AI Service",
  );
}

function assertValidChatResponse(data) {
  if (
    !data ||
    typeof data.reply !== "string" ||
    !data.reply.trim() ||
    !["reply", "tool_call"].includes(data.type)
  ) {
    throw new AIChatClientError(
      AI_ERROR_CODES.UNAVAILABLE,
      "Respons AI Service tidak valid",
    );
  }

  if (
    data.type === "tool_call" &&
    (!data.tool ||
      typeof data.tool.name !== "string" ||
      !data.tool.arguments ||
      typeof data.tool.arguments !== "object" ||
      Array.isArray(data.tool.arguments))
  ) {
    throw new AIChatClientError(
      AI_ERROR_CODES.UNAVAILABLE,
      "Format Tool Call tidak valid",
    );
  }
}

export async function sendChatToAI(
  { text, referenceDate, userRole },
  { timeoutMs = getAITimeoutMs() } = {},
) {
  try {
    // Batas waktu berlaku sampai seluruh isi respons selesai dibaca.
    const response = await fetch(`${getAIServiceUrl()}/chat`, {
      method: "POST",
      headers: getAIServiceHeaders(),
      redirect: "error",
      body: JSON.stringify({
        text,
        referenceDate,
        userRole,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status === 429) {
      throw new AIChatClientError(
        AI_ERROR_CODES.QUOTA_EXCEEDED,
        "Kuota AI Service sedang habis",
      );
    }

    if (!response.ok) {
      throw new AIChatClientError(
        AI_ERROR_CODES.UNAVAILABLE,
        `AI Service mengembalikan HTTP ${response.status}`,
      );
    }

    let data;

    try {
      data = await response.json();
    } catch (error) {
      if (isTimeoutError(error)) {
        throw error;
      }

      throw new AIChatClientError(
        AI_ERROR_CODES.UNAVAILABLE,
        "Respons AI Service tidak valid",
      );
    }

    assertValidChatResponse(data);

    return data;
  } catch (error) {
    throw toClientError(error, timeoutMs);
  }
}
