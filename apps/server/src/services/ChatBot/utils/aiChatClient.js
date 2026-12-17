const AI_SERVICE_URL = (
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const REQUEST_TIMEOUT = 60000;

export class AIChatClientError extends Error {
  constructor(message) {
    super(message);
    this.name = "AIChatClientError";
  }
}

export async function sendChatToAI({ text, referenceDate, userRole }) {
  const internalApiKey = (process.env.AI_INTERNAL_API_KEY || "").trim();

  if (!internalApiKey) {
    throw new AIChatClientError("AI_INTERNAL_API_KEY belum dikonfigurasi");
  }

  try {
    const response = await fetch(`${AI_SERVICE_URL}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": internalApiKey,
      },
      body: JSON.stringify({
        text,
        referenceDate,
        userRole,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) {
      throw new AIChatClientError(
        `AI Service mengembalikan HTTP ${response.status}`,
      );
    }

    const data = await response.json();

    if (
      !data ||
      typeof data.reply !== "string" ||
      !data.reply.trim() ||
      !["reply", "tool_call"].includes(data.type)
    ) {
      throw new AIChatClientError("Respons AI Service tidak valid");
    }

    if (data.type === "tool_call") {
      if (
        !data.tool ||
        typeof data.tool.name !== "string" ||
        !data.tool.arguments ||
        typeof data.tool.arguments !== "object" ||
        Array.isArray(data.tool.arguments)
      ) {
        throw new AIChatClientError("Format Tool Call tidak valid");
      }
    }

    return data;
  } catch (error) {
    if (error instanceof AIChatClientError) {
      throw error;
    }

    throw new AIChatClientError("Tidak dapat terhubung ke AI Service");
  }
}
