import response from "../../../utils/response.js";

import {
  executeExpenseWrite,
  executeIncomeWrite,
  prepareExpenseDraft,
  prepareIncomeDraft,
  executeReadTool as runReadTool,
} from "../utils/toolExecutor.js";

import {
  getToolByName,
  getToolsManifest as buildToolsManifest,
} from "../utils/toolRegistry.js";

import {
  AI_ERROR_CODES,
  AIChatClientError,
  sendChatToAI,
} from "../utils/aiChatClient.js";

import {
  countChatLogs,
  createChatLog,
  findChatByActionId,
  findChatHistory,
  updateChatConfirmationStatus,
} from "../repositories/chatBotRepository.js";

import { getTodayWib } from "../../../utils/date.js";
import { generatePrefixedId } from "../../../utils/idGenerator.js";
import {
  ClientError,
  InvariantError,
  NotFoundError,
} from "../../../exceptions/index.js";

// Draft konfirmasi berlaku 15 menit sejak dibuat.
export const DRAFT_TTL_MS = 15 * 60 * 1000;

// Pesan untuk pengguna saat AI Service bermasalah. Kodenya ikut dikirim di data.code.
const AI_ERROR_RESPONSES = {
  [AI_ERROR_CODES.TIMEOUT]: {
    statusCode: 504,
    message:
      "Asisten terlalu lama menjawab. Coba kirim lagi sebentar lagi, atau catat lewat menu Catat.",
  },
  [AI_ERROR_CODES.QUOTA_EXCEEDED]: {
    statusCode: 503,
    message:
      "Asisten sedang terlalu banyak dipakai. Coba lagi nanti, atau catat lewat menu Catat.",
  },
  [AI_ERROR_CODES.UNAVAILABLE]: {
    statusCode: 503,
    message:
      "Asisten sedang tidak bisa dihubungi. Untuk sementara, catat lewat menu Catat.",
  },
};

const SERVER_ERROR_REPLY = "Terjadi kesalahan saat memproses pesan.";

// Dipakai jika AI Service versi lama belum mengirim intent.
const TOOL_INTENTS = {
  create_penjualan: "pemasukan",
  create_pengeluaran: "pengeluaran",
};

const formatRupiah = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatTanggalIndonesia = (tanggal) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(tanggal));

const resolveDependencies = (dependencies = {}) => ({
  ...dependencies,
  sendChatToAI: dependencies.sendChatToAI ?? sendChatToAI,
  createChatLog: dependencies.createChatLog ?? createChatLog,
  findChatByActionId: dependencies.findChatByActionId ?? findChatByActionId,
  updateChatConfirmationStatus:
    dependencies.updateChatConfirmationStatus ?? updateChatConfirmationStatus,
  findChatHistory: dependencies.findChatHistory ?? findChatHistory,
  countChatLogs: dependencies.countChatLogs ?? countChatLogs,
  now: dependencies.now ?? Date.now,
});

function readClassification(aiResult) {
  const intent =
    typeof aiResult?.intent === "string" && aiResult.intent
      ? aiResult.intent.slice(0, 30)
      : (TOOL_INTENTS[aiResult?.tool?.name] ?? null);

  const confidence =
    typeof aiResult?.confidence === "number" &&
    aiResult.confidence >= 0 &&
    aiResult.confidence <= 1
      ? aiResult.confidence
      : null;

  return { intent, confidence };
}

// Judul, deskripsi, dan ringkasan kartu konfirmasi dari isi draft.
function describeDraft(tool, payload) {
  let title;
  let parts;
  let summary;
  let channel;

  if (tool === "create_pengeluaran") {
    title = "Tambah catatan pengeluaran?";
    parts = payload.items.map(
      (item) => `${item.item} (${formatRupiah(item.harga)})`,
    );
    summary = `Catatan pengeluaran (${formatRupiah(payload.total)})`;
    channel = payload.kategori;
  } else {
    title = "Tambah catatan pemasukan?";
    parts = payload.items.map(
      (item) =>
        `${item.quantity}x ${item.name} (${formatRupiah(item.subtotal)})`,
    );

    for (const item of payload.unknownItems ?? []) {
      parts.push(`${item.quantity}x ${item.name} (belum dikenali)`);
    }

    summary = `Catatan pemasukan (${formatRupiah(payload.total)})`;
    channel = payload.sumberPesanan;
  }

  return {
    title,
    description:
      `${parts.join(", ")} | Tanggal: ${payload.tanggal}` +
      ` | Kanal: ${channel ?? "Umum"}`,
    summary,
  };
}

// Bagian draft yang bisa diubah pengguna, untuk mengetahui apakah draft AI diedit.
function editableFields(tool, payload) {
  if (tool === "create_pengeluaran") {
    return JSON.stringify([
      payload.tanggal,
      payload.kategori,
      payload.items.map((item) => [item.item, item.harga, item.keterangan ?? null]),
    ]);
  }

  return JSON.stringify([
    payload.tanggal,
    payload.sumberPesanan,
    payload.items.map((item) => [item.menuId, item.quantity]),
    payload.unknownItems ?? [],
  ]);
}

// Draft hasil edit divalidasi dan dihitung ulang dengan aturan yang sama seperti draft AI.
async function prepareEditedPayload(tool, edit, userRole, deps) {
  if (!edit || typeof edit !== "object" || Array.isArray(edit)) {
    throw new InvariantError("Isi draft tidak valid");
  }

  const { total, ...args } = edit;

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new InvariantError("Total draft wajib diisi");
  }

  switch (tool) {
    case "create_penjualan":
      return await prepareIncomeDraft(args, userRole, deps);

    case "create_pengeluaran":
      return prepareExpenseDraft(args, userRole);

    default:
      throw new InvariantError("Draft ini tidak bisa diubah");
  }
}

const getDraftExpiry = (log) =>
  new Date(log.createdAt).getTime() + DRAFT_TTL_MS;

// Bentuk kartu konfirmasi yang dikirim ke Frontend, sama untuk respons chat dan riwayat.
function toConfirmation(log, now) {
  const draft = log.draftPayload ?? {};
  const expiresAt = getDraftExpiry(log);
  const status =
    log.statusKonfirmasi === "pending" && now >= expiresAt
      ? "expired"
      : log.statusKonfirmasi;

  return {
    actionId: log.actionId,
    tool: draft.tool,
    method: draft.method,
    targetEndpoint: draft.targetEndpoint,
    title: draft.title,
    description: draft.description,
    summary: draft.summary,
    payload: draft.payload,
    status,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

// Log percakapan tidak boleh menggagalkan balasan ke pengguna.
async function saveChatLog(deps, data) {
  try {
    await deps.createChatLog(data);
  } catch (error) {
    console.error("Gagal menyimpan chat_logs", error);
  }
}

// Draft disimpan di chat_logs supaya tetap bisa dikonfirmasi setelah server restart.
async function createDraftLog(deps, data) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await deps.createChatLog({
        ...data,
        actionId: generatePrefixedId("ACT"),
      });
    } catch (error) {
      if (error?.code !== "P2002" || attempt >= 3) {
        throw error;
      }
    }
  }
}

// CONFIRM ACTION

export async function confirmAction(req, res, next) {
  return handleConfirmAction(req, res, next);
}

export async function handleConfirmAction(req, res, next, dependencies = {}) {
  const deps = resolveDependencies(dependencies);
  const { actionId, decision, payload: edit } = req.body;
  const userId = req.user?.id;
  const userRole = req.user?.role;

  if (!userId) {
    return response(res, 401, "Autentikasi diperlukan");
  }

  if (!["approved", "rejected"].includes(decision)) {
    return response(res, 400, "Keputusan tidak valid");
  }

  let log;

  try {
    log = await deps.findChatByActionId(actionId);
  } catch (error) {
    return next(error);
  }

  if (!log || log.responseType !== "confirmation" || !log.draftPayload) {
    return response(res, 404, "Draft tidak ditemukan atau sudah kedaluwarsa");
  }

  if (log.userId !== userId) {
    return response(res, 403, "Draft bukan milik pengguna ini");
  }

  const draft = log.draftPayload;
  const tool = getToolByName(draft.tool);

  if (
    !tool ||
    tool.type !== "write" ||
    !tool.requiresConfirmation ||
    !tool.allowedRoles.includes(userRole)
  ) {
    return response(res, 403, "Akses tool ditolak");
  }

  if (log.statusKonfirmasi !== "pending") {
    return response(res, 409, "Draft sudah atau sedang diproses");
  }

  if (deps.now() >= getDraftExpiry(log)) {
    return response(res, 404, "Draft tidak ditemukan atau sudah kedaluwarsa");
  }

  // PEMBATALAN TRANSAKSI

  if (decision === "rejected") {
    let rejected;

    try {
      rejected = await deps.updateChatConfirmationStatus(
        actionId,
        "pending",
        "rejected",
      );
    } catch (error) {
      return next(error);
    }

    if (!rejected) {
      return response(res, 409, "Draft sudah diproses");
    }

    return response(res, 200, "Aksi dibatalkan", {
      actionId,
      tool: draft.tool,
      status: "rejected",
      reply: "Baik, transaksi tidak jadi dicatat.",
      result: null,
    });
  }

  // DRAFT HASIL EDIT PENGGUNA

  let finalDraft = draft;

  if (edit !== undefined && edit !== null) {
    let prepared;

    try {
      prepared = await prepareEditedPayload(draft.tool, edit, userRole, deps);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return response(
          res,
          400,
          "Ada menu yang sudah tidak tersedia. Pilih menu lain, lalu simpan lagi.",
        );
      }

      if (error instanceof ClientError) {
        return response(
          res,
          400,
          "Isian draft belum lengkap. Periksa lagi item, jumlah, dan harganya.",
        );
      }

      return next(error);
    }

    // Total yang dilihat pengguna harus sama dengan hitungan server.
    if (prepared.total !== edit.total) {
      return response(
        res,
        409,
        "Harga menu sudah berubah. Periksa lagi totalnya, lalu simpan ulang.",
      );
    }

    const edited =
      editableFields(draft.tool, prepared) !==
      editableFields(draft.tool, draft.payload);

    finalDraft = {
      ...draft,
      ...describeDraft(draft.tool, prepared),
      payload: prepared,
      ...(edited && {
        edited: true,
        originalPayload: draft.originalPayload ?? draft.payload,
      }),
    };
  } else if (draft.payload?.unknownItems?.length) {
    return response(
      res,
      400,
      "Masih ada menu yang belum dikenali. Pilih menu yang sesuai atau hapus item tersebut.",
    );
  }

  // PENGUNCIAN DRAFT

  let locked;

  try {
    locked = await deps.updateChatConfirmationStatus(
      actionId,
      "pending",
      "processing",
      finalDraft === draft ? {} : { draftPayload: finalDraft },
    );
  } catch (error) {
    return next(error);
  }

  if (!locked) {
    return response(res, 409, "Draft sudah diproses");
  }

  const lockedDraft = {
    ...finalDraft,
    actionId,
    userId: log.userId,
    status: "processing",
  };

  let result;

  // EKSEKUSI TRANSAKSI

  try {
    switch (lockedDraft.tool) {
      case "create_pengeluaran":
        result = await executeExpenseWrite(
          lockedDraft,
          userId,
          userRole,
          deps,
        );
        break;

      case "create_penjualan":
        result = await executeIncomeWrite(
          lockedDraft,
          userId,
          userRole,
          deps,
        );
        break;

      default:
        throw new Error("WRITE tool belum diimplementasikan");
    }
  } catch (error) {
    try {
      await deps.updateChatConfirmationStatus(actionId, "processing", "failed");
    } catch (updateError) {
      console.error("Gagal menandai draft chat gagal", updateError);
    }

    return next(error);
  }

  const refTransaksiId =
    lockedDraft.tool === "create_penjualan"
      ? result.idTransaksi
      : (result[0]?.batchId ?? result[0]?.idPengeluaran ?? null);

  // Transaksi sudah tersimpan; kegagalan mencatat status tidak membatalkannya.
  try {
    await deps.updateChatConfirmationStatus(actionId, "processing", "approved", {
      refTransaksiId,
    });
  } catch (error) {
    console.error("Gagal menandai draft chat disetujui", error);
  }

  // FORMAT RESPONS TRANSAKSI

  const payload = lockedDraft.payload;
  const tanggal = formatTanggalIndonesia(payload.tanggal);

  let reply;
  let resultSummary;

  if (lockedDraft.tool === "create_penjualan") {
    const items = payload.items
      .map(
        (item) =>
          `- ${item.quantity}x ${item.name} (${formatRupiah(item.subtotal)})`,
      )
      .join("\n");

    reply =
      `Pemasukan berhasil dicatat untuk ${tanggal}:\n\n` +
      `${items}\n\n` +
      `Total pemasukan: ${formatRupiah(payload.total)}.`;

    resultSummary = {
      idTransaksi: result.idTransaksi,
      tanggal: payload.tanggal,
      totalTransaksi: result.totalTransaksi,
    };
  } else {
    const items = payload.items
      .map((item) => `- ${item.item} (${formatRupiah(item.harga)})`)
      .join("\n");

    reply =
      `Pengeluaran berhasil dicatat untuk ${tanggal}:\n\n` +
      `${items}\n\n` +
      `Total pengeluaran: ${formatRupiah(payload.total)}.`;

    resultSummary = {
      idPengeluaran: result.map((item) => item.idPengeluaran),
      batchId: result[0]?.batchId ?? null,
      tanggal: payload.tanggal,
      totalPengeluaran: result.reduce(
        (sum, item) => sum + item.total,
        0,
      ),
    };
  }

  return response(res, 201, "Aksi dari chat berhasil dijalankan", {
    actionId,
    tool: lockedDraft.tool,
    status: "approved",
    summary: lockedDraft.summary,
    reply,
    result: resultSummary,
  });
}

// GET TOOLS MANIFEST

export function getToolsManifest(req, res) {
  return response(
    res,
    200,
    "Daftar tool berhasil diambil",
    buildToolsManifest(),
  );
}

// EXECUTE READ TOOL

export async function executeReadTool(req, res, next) {
  return handleExecuteReadTool(req, res, next);
}

export async function handleExecuteReadTool(req, res, next, dependencies = {}) {
  const { tool, arguments: args = {}, userRole = "staff" } = req.body;

  try {
    const result = await runReadTool(tool, args, userRole, dependencies);

    return response(res, 200, "READ tool berhasil dijalankan", {
      tool,
      result,
    });
  } catch (error) {
    return next(error);
  }
}

// SEND MESSAGE

export async function sendMessage(req, res, next) {
  return handleSendMessage(req, res, next);
}

export async function handleSendMessage(req, res, next, dependencies = {}) {
  const deps = resolveDependencies(dependencies);
  const userId = req.user?.id;
  const userRole = req.user?.role;
  const text = req.body?.text;

  if (!userId) {
    return response(res, 401, "Autentikasi diperlukan");
  }

  if (!["owner", "staff"].includes(userRole)) {
    return response(res, 403, "Akses chatbot ditolak");
  }

  if (typeof text !== "string" || !text.trim() || text.length > 500) {
    return response(res, 400, "Pesan tidak valid");
  }

  const pesanUser = text.trim();
  const startedAt = deps.now();
  let classification = { intent: null, confidence: null };

  // Setiap hasil, berhasil maupun gagal, dicatat satu baris di chat_logs.
  const buildLog = (data) => ({
    userId,
    pesanUser,
    ...classification,
    durasiMs: Math.max(0, Math.round(deps.now() - startedAt)),
    ...data,
  });

  const reply = async (balasanAi) => {
    await saveChatLog(deps, buildLog({ responseType: "reply", balasanAi }));

    return response(res, 200, "Pesan berhasil diproses", {
      reply: balasanAi,
      confirmation: null,
    });
  };

  try {
    const aiResult = await deps.sendChatToAI({
      text: pesanUser,
      referenceDate: getTodayWib(),
      userRole,
    });

    classification = readClassification(aiResult);

    // RESPONS PERCAKAPAN BIASA

    if (aiResult.type === "reply") {
      return await reply(aiResult.reply);
    }

    // RESPONS TOOL CALL

    if (aiResult.type === "tool_call") {
      const { name, arguments: args } = aiResult.tool;
      const tool = getToolByName(name);

      if (
        !tool ||
        tool.type !== "write" ||
        !tool.requiresConfirmation ||
        !tool.allowedRoles.includes(userRole)
      ) {
        return await reply("Tindakan tersebut tidak dapat dilakukan.");
      }

      let payload;

      try {
        switch (name) {
          case "create_pengeluaran":
            payload = prepareExpenseDraft(args, userRole);
            break;

          case "create_penjualan":
            payload = await prepareIncomeDraft(args, userRole, deps, {
              unmatchedItems: aiResult.unmatchedItems,
            });
            break;

          default:
            return await reply("Tindakan belum didukung.");
        }
      } catch (error) {
        if (error instanceof ClientError) {
          return await reply(
            "Data transaksi belum valid. Mohon periksa kembali informasi transaksi Anda.",
          );
        }

        throw error;
      }

      const { title, description, summary } = describeDraft(name, payload);

      const log = await createDraftLog(
        deps,
        buildLog({
          responseType: "confirmation",
          statusKonfirmasi: "pending",
          draftPayload: {
            tool: name,
            method: "POST",
            targetEndpoint:
              name === "create_penjualan"
                ? "/api/penjualan"
                : "/api/pengeluaran",
            title,
            description,
            summary,
            payload,
          },
          balasanAi: aiResult.reply,
        }),
      );

      return response(res, 200, "Draft transaksi berhasil dibuat", {
        reply: aiResult.reply,
        confirmation: toConfirmation(log, deps.now()),
      });
    }

    throw new AIChatClientError(
      AI_ERROR_CODES.UNAVAILABLE,
      "Tipe respons AI tidak valid",
    );
  } catch (error) {
    if (error instanceof AIChatClientError) {
      const { statusCode, message } =
        AI_ERROR_RESPONSES[error.code] ??
        AI_ERROR_RESPONSES[AI_ERROR_CODES.UNAVAILABLE];

      await saveChatLog(
        deps,
        buildLog({
          responseType: "error",
          status: "gagal",
          kodeError: error.code,
          balasanAi: message,
        }),
      );

      return response(res, statusCode, message, { code: error.code });
    }

    await saveChatLog(
      deps,
      buildLog({
        responseType: "error",
        status: "gagal",
        kodeError: "SERVER_ERROR",
        balasanAi: SERVER_ERROR_REPLY,
      }),
    );

    return next(error);
  }
}

// CHAT HISTORY

export async function getChatHistory(req, res, next) {
  return handleGetChatHistory(req, res, next);
}

export async function handleGetChatHistory(req, res, next, dependencies = {}) {
  const deps = resolveDependencies(dependencies);
  const userId = req.user?.id;
  const page = req.validate?.page ?? 1;
  const limit = req.validate?.limit ?? 20;

  if (!userId) {
    return response(res, 401, "Autentikasi diperlukan");
  }

  try {
    const [logs, total] = await Promise.all([
      deps.findChatHistory(userId, { skip: (page - 1) * limit, take: limit }),
      deps.countChatLogs(userId),
    ]);

    const now = deps.now();

    return response(res, 200, "Riwayat chat berhasil diambil", {
      chats: logs.map((log) => ({
        id: String(log.id),
        pesanUser: log.pesanUser,
        balasanAi: log.balasanAi,
        intent: log.intent,
        responseType: log.responseType,
        status: log.status,
        kodeError: log.kodeError,
        confirmation:
          log.responseType === "confirmation" && log.draftPayload
            ? toConfirmation(log, now)
            : null,
        createdAt: new Date(log.createdAt).toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    return next(error);
  }
}
