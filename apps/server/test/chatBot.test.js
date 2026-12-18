import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import {
  AIChatClientError,
  sendChatToAI,
} from "../src/services/ChatBot/utils/aiChatClient.js";
import {
  DRAFT_TTL_MS,
  handleConfirmAction,
  handleGetChatHistory,
  handleSendMessage,
} from "../src/services/ChatBot/controller/chatBotController.js";

const OWNER = { id: "USR-001", role: "owner" };
const STAFF = { id: "USR-002", role: "staff" };

const EXPENSE_CALL = {
  type: "tool_call",
  reply: "Mohon konfirmasi catatan pengeluaran berikut.",
  intent: "pengeluaran",
  confidence: 0.92,
  tool: {
    name: "create_pengeluaran",
    arguments: {
      tanggal: "2026-12-18",
      items: [{ item: "Ayam 2 kg", harga: 74000 }],
    },
  },
};

// AI Service tiruan: perilakunya ditentukan oleh isi pesan.
const mockAI = http.createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { text } = JSON.parse(body);

  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };

  switch (text) {
    case "lambat":
      setTimeout(() => send(200, { type: "reply", reply: "Telat" }), 400);
      return;
    case "kuota":
      return send(429, {
        error: { code: "QUOTA_EXCEEDED", message: "Kuota habis" },
      });
    case "rusak":
      return send(503, {
        error: { code: "INTERNAL_ERROR", message: "Gangguan" },
      });
    case "aneh":
      return send(200, { type: "lain" });
    case "belanja":
      return send(200, EXPENSE_CALL);
    default:
      return send(200, {
        type: "reply",
        reply: "Halo! Ada yang bisa dibantu?",
        intent: "di_luar_konteks",
        confidence: 0.91,
      });
  }
});

let aiUrl;

before(async () => {
  await new Promise((resolve) => mockAI.listen(0, "127.0.0.1", resolve));
  aiUrl = `http://127.0.0.1:${mockAI.address().port}`;
  process.env.AI_SERVICE_URL = aiUrl;
});

after(() => {
  mockAI.closeAllConnections();
  mockAI.close();
});

const withTimeout = async (timeoutMs, fn) => {
  const previous = process.env.AI_SERVICE_TIMEOUT_MS;
  process.env.AI_SERVICE_TIMEOUT_MS = String(timeoutMs);
  try {
    return await fn();
  } finally {
    if (previous === undefined) delete process.env.AI_SERVICE_TIMEOUT_MS;
    else process.env.AI_SERVICE_TIMEOUT_MS = previous;
  }
};

function createRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

// Pengganti tabel chat_logs dan repository di memori.
function createStore() {
  const logs = [];
  let seq = 0n;
  let clock = Date.parse("2026-12-18T03:00:00.000Z");

  const deps = {
    now: () => clock,
    async createChatLog(data) {
      if (data.actionId && logs.some((log) => log.actionId === data.actionId)) {
        throw Object.assign(new Error("duplikat"), { code: "P2002" });
      }
      seq += 1n;
      const log = {
        id: seq,
        actionId: null,
        intent: null,
        confidence: null,
        responseType: "reply",
        statusKonfirmasi: "none",
        draftPayload: null,
        refTransaksiId: null,
        status: "sukses",
        kodeError: null,
        durasiMs: null,
        createdAt: new Date(clock),
        ...data,
      };
      logs.push(log);
      return log;
    },
    async findChatByActionId(actionId) {
      return logs.find((log) => log.actionId === actionId) ?? null;
    },
    async updateChatConfirmationStatus(actionId, fromStatus, toStatus, data = {}) {
      const log = logs.find(
        (item) => item.actionId === actionId && item.statusKonfirmasi === fromStatus,
      );
      if (!log) return false;
      Object.assign(log, data, { statusKonfirmasi: toStatus });
      return true;
    },
    async findChatHistory(userId, { skip, take }) {
      return logs
        .filter((log) => log.userId === userId)
        .sort((a, b) => b.createdAt - a.createdAt || Number(b.id - a.id))
        .slice(skip, skip + take);
    },
    async countChatLogs(userId) {
      return logs.filter((log) => log.userId === userId).length;
    },
    async createPengeluaran(records) {
      return records;
    },
  };

  return {
    logs,
    deps,
    advance(ms) {
      clock += ms;
    },
  };
}

async function send(store, text, user = OWNER) {
  const res = createRes();
  let nextError = null;
  await handleSendMessage(
    { user, body: { text } },
    res,
    (error) => {
      nextError = error;
    },
    store.deps,
  );
  return { res, nextError };
}

async function confirm(store, actionId, decision, user = OWNER) {
  const res = createRes();
  let nextError = null;
  await handleConfirmAction(
    { user, body: { actionId, decision } },
    res,
    (error) => {
      nextError = error;
    },
    store.deps,
  );
  return { res, nextError };
}

const expectAIError = (code) => (error) =>
  error instanceof AIChatClientError && error.code === code;

describe("aiChatClient", () => {
  const input = { text: "halo", referenceDate: "2026-12-18", userRole: "owner" };

  test("meneruskan respons AI beserta intent", async () => {
    const data = await sendChatToAI(input);
    assert.equal(data.type, "reply");
    assert.equal(data.intent, "di_luar_konteks");
  });

  test("AI lebih lambat dari batas waktu menjadi AI_TIMEOUT", async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: "lambat" }, { timeoutMs: 100 }),
      expectAIError("AI_TIMEOUT"),
    );
  });

  test("HTTP 429 dari AI menjadi AI_QUOTA_EXCEEDED", async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: "kuota" }),
      expectAIError("AI_QUOTA_EXCEEDED"),
    );
  });

  test("HTTP 5xx dan respons tidak dikenal menjadi AI_UNAVAILABLE", async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: "rusak" }),
      expectAIError("AI_UNAVAILABLE"),
    );
    await assert.rejects(
      sendChatToAI({ ...input, text: "aneh" }),
      expectAIError("AI_UNAVAILABLE"),
    );
  });

  test("AI mati menjadi AI_UNAVAILABLE", async () => {
    const closed = http.createServer();
    await new Promise((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const { port } = closed.address();
    await new Promise((resolve) => closed.close(resolve));

    process.env.AI_SERVICE_URL = `http://127.0.0.1:${port}`;
    try {
      await assert.rejects(sendChatToAI(input), expectAIError("AI_UNAVAILABLE"));
    } finally {
      process.env.AI_SERVICE_URL = aiUrl;
    }
  });
});

describe("POST /api/chat", () => {
  test("balasan biasa tersimpan satu baris dengan intent, status, dan durasi", async () => {
    const store = createStore();
    const { res } = await send(store, "halo");

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.reply, "Halo! Ada yang bisa dibantu?");
    assert.equal(store.logs.length, 1);

    const [log] = store.logs;
    assert.equal(log.userId, OWNER.id);
    assert.equal(log.pesanUser, "halo");
    assert.equal(log.intent, "di_luar_konteks");
    assert.equal(log.confidence, 0.91);
    assert.equal(log.responseType, "reply");
    assert.equal(log.status, "sukses");
    assert.equal(log.balasanAi, "Halo! Ada yang bisa dibantu?");
    assert.equal(typeof log.durasiMs, "number");
  });

  test("draft transaksi disimpan di chat_logs dengan status pending", async () => {
    const store = createStore();
    const { res } = await send(store, "belanja");
    const { confirmation } = res.body.data;

    assert.equal(res.statusCode, 200);
    assert.match(confirmation.actionId, /^ACT-[0-9A-Z]{8}$/);
    assert.equal(confirmation.status, "pending");
    assert.equal(confirmation.title, "Tambah catatan pengeluaran?");

    const [log] = store.logs;
    assert.equal(log.actionId, confirmation.actionId);
    assert.equal(log.intent, "pengeluaran");
    assert.equal(log.responseType, "confirmation");
    assert.equal(log.statusKonfirmasi, "pending");
    assert.equal(log.draftPayload.tool, "create_pengeluaran");
    assert.equal(log.draftPayload.payload.total, 74000);
  });

  test("AI timeout: 504 AI_TIMEOUT dan tercatat gagal", async () => {
    const store = createStore();
    const { res } = await withTimeout(100, () => send(store, "lambat"));

    assert.equal(res.statusCode, 504);
    assert.equal(res.body.status, "error");
    assert.equal(res.body.data.code, "AI_TIMEOUT");
    assert.doesNotMatch(res.body.message, /AI Service|HTTP|ms\b/);

    const [log] = store.logs;
    assert.equal(log.status, "gagal");
    assert.equal(log.kodeError, "AI_TIMEOUT");
    assert.equal(log.responseType, "error");
    assert.equal(log.balasanAi, res.body.message);
  });

  test("kuota AI habis: 503 AI_QUOTA_EXCEEDED dan tercatat", async () => {
    const store = createStore();
    const { res } = await send(store, "kuota");

    assert.equal(res.statusCode, 503);
    assert.equal(res.body.data.code, "AI_QUOTA_EXCEEDED");
    assert.equal(store.logs[0].kodeError, "AI_QUOTA_EXCEEDED");
  });

  test("AI bermasalah: 503 AI_UNAVAILABLE dan tercatat", async () => {
    const store = createStore();
    const { res } = await send(store, "rusak");

    assert.equal(res.statusCode, 503);
    assert.equal(res.body.data.code, "AI_UNAVAILABLE");
    assert.equal(store.logs[0].status, "gagal");
  });

  test("error lain diteruskan ke error handler dan tetap tercatat", async () => {
    const store = createStore();
    store.deps.sendChatToAI = async () => {
      throw new Error("bug");
    };
    const { res, nextError } = await send(store, "halo");

    assert.equal(nextError?.message, "bug");
    assert.equal(res.statusCode, null);
    assert.equal(store.logs[0].kodeError, "SERVER_ERROR");
  });

  test("gagal menulis log tidak menggagalkan balasan", async () => {
    const store = createStore();
    store.deps.createChatLog = async () => {
      throw new Error("database mati");
    };
    const originalError = console.error;
    console.error = () => {};
    try {
      const { res } = await send(store, "halo");
      assert.equal(res.statusCode, 200);
    } finally {
      console.error = originalError;
    }
  });
});

describe("POST /api/chat/confirm", () => {
  test("setuju: transaksi tersimpan, status approved, dan tidak bisa diulang", async () => {
    const store = createStore();
    const { actionId } = (await send(store, "belanja")).res.body.data.confirmation;

    const first = await confirm(store, actionId, "approved");
    assert.equal(first.res.statusCode, 201);
    assert.equal(first.res.body.data.status, "approved");
    assert.equal(store.logs[0].statusKonfirmasi, "approved");
    assert.match(store.logs[0].refTransaksiId, /^PG-/);

    const second = await confirm(store, actionId, "approved");
    assert.equal(second.res.statusCode, 409);
  });

  test("batal: status rejected", async () => {
    const store = createStore();
    const { actionId } = (await send(store, "belanja")).res.body.data.confirmation;

    const { res } = await confirm(store, actionId, "rejected");
    assert.equal(res.statusCode, 200);
    assert.equal(store.logs[0].statusKonfirmasi, "rejected");
  });

  test("draft milik pengguna lain ditolak 403", async () => {
    const store = createStore();
    const { actionId } = (await send(store, "belanja")).res.body.data.confirmation;

    const { res } = await confirm(store, actionId, "approved", STAFF);
    assert.equal(res.statusCode, 403);
    assert.equal(store.logs[0].statusKonfirmasi, "pending");
  });

  test("draft lewat 15 menit atau tidak dikenal mendapat 404", async () => {
    const store = createStore();
    const { actionId } = (await send(store, "belanja")).res.body.data.confirmation;
    store.advance(DRAFT_TTL_MS);

    assert.equal((await confirm(store, actionId, "approved")).res.statusCode, 404);
    assert.equal((await confirm(store, "ACT-TIDAKADA", "approved")).res.statusCode, 404);
    assert.equal(store.logs[0].statusKonfirmasi, "pending");
  });
});

describe("GET /api/chat/history", () => {
  test("riwayat milik pengguna, terbaru dulu, dengan pagination", async () => {
    const store = createStore();
    await send(store, "halo");
    store.advance(1000);
    await send(store, "belanja");
    store.advance(1000);
    await send(store, "rusak");
    await send(store, "halo", STAFF);

    const res = createRes();
    await handleGetChatHistory(
      { user: OWNER, validate: { page: 1, limit: 2 } },
      res,
      assert.fail,
      store.deps,
    );

    const { chats, pagination } = res.body.data;
    assert.equal(res.statusCode, 200);
    assert.deepEqual(pagination, { page: 1, limit: 2, total: 3, totalPages: 2 });
    assert.deepEqual(
      chats.map((chat) => chat.pesanUser),
      ["rusak", "belanja"],
    );
    assert.equal(chats[0].status, "gagal");
    assert.equal(chats[0].kodeError, "AI_UNAVAILABLE");
    assert.equal(typeof chats[0].id, "string");
    assert.equal(chats[1].confirmation.status, "pending");

    const page2 = createRes();
    await handleGetChatHistory(
      { user: OWNER, validate: { page: 2, limit: 2 } },
      page2,
      assert.fail,
      store.deps,
    );
    assert.deepEqual(
      page2.body.data.chats.map((chat) => chat.pesanUser),
      ["halo"],
    );
  });

  test("draft pending yang kedaluwarsa tampil sebagai expired", async () => {
    const store = createStore();
    await send(store, "belanja");
    store.advance(DRAFT_TTL_MS + 1);

    const res = createRes();
    await handleGetChatHistory(
      { user: OWNER, validate: { page: 1, limit: 20 } },
      res,
      assert.fail,
      store.deps,
    );
    assert.equal(res.body.data.chats[0].confirmation.status, "expired");
  });
});
