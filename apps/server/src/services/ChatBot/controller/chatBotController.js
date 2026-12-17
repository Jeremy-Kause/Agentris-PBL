import response from "../../../utils/response.js";

import {
  createDraft,
  getDraft,
  updateDraftStatus,
} from "../utils/draftStore.js";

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

import { sendChatToAI, AIChatClientError } from "../utils/aiChatClient.js";

import { getTodayWib } from "../../../utils/date.js";
import { ClientError } from "../../../exceptions/index.js";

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


// CONFIRM ACTION

export async function confirmAction(req, res, next) {
  return handleConfirmAction(req, res, next);
}

export async function handleConfirmAction(req, res, next, dependencies = {}) {
  const { actionId, decision } = req.body;
  const userId = req.user?.id;
  const userRole = req.user?.role;

  if (!userId) {
    return response(res, 401, "Autentikasi diperlukan");
  }

  if (!["approved", "rejected"].includes(decision)) {
    return response(res, 400, "Keputusan tidak valid");
  }

  const draft = getDraft(actionId);

  if (!draft) {
    return response(res, 404, "Draft tidak ditemukan atau sudah kedaluwarsa");
  }

  if (draft.userId !== userId) {
    return response(res, 403, "Draft bukan milik pengguna ini");
  }

  const tool = getToolByName(draft.tool);

  if (
    !tool ||
    tool.type !== "write" ||
    !tool.requiresConfirmation ||
    !tool.allowedRoles.includes(userRole)
  ) {
    return response(res, 403, "Akses tool ditolak");
  }

  if (draft.status !== "pending") {
    return response(res, 409, "Draft sudah atau sedang diproses");
  }

  // PEMBATALAN TRANSAKSI

  if (decision === "rejected") {
    const rejected = updateDraftStatus(actionId, "pending", "rejected");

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

  // PENGUNCIAN DRAFT

  const lockedDraft = updateDraftStatus(actionId, "pending", "processing");

  if (!lockedDraft) {
    return response(res, 409, "Draft sudah diproses");
  }

  let result;

  // EKSEKUSI TRANSAKSI

  try {
    switch (lockedDraft.tool) {
      case "create_pengeluaran":
        result = await executeExpenseWrite(
          lockedDraft,
          userId,
          userRole,
          dependencies,
        );
        break;

      case "create_penjualan":
        result = await executeIncomeWrite(
          lockedDraft,
          userId,
          userRole,
          dependencies,
        );
        break;

      default:
        throw new Error("WRITE tool belum diimplementasikan");
    }
  } catch (error) {
    updateDraftStatus(actionId, "processing", "failed");

    return next(error);
  }

  updateDraftStatus(actionId, "processing", "approved");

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

  try {
    const callAI = dependencies.sendChatToAI ?? sendChatToAI;

    const aiResult = await callAI({
      text: text.trim(),
      referenceDate: getTodayWib(),
      userRole,
    });

    // RESPONS PERCAKAPAN BIASA

    if (aiResult.type === "reply") {
      return response(res, 200, "Pesan berhasil diproses", {
        reply: aiResult.reply,
        confirmation: null,
      });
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
        return response(res, 200, "Pesan berhasil diproses", {
          reply: "Tindakan tersebut tidak dapat dilakukan.",
          confirmation: null,
        });
      }

      let payload;
      let title;
      let description;
      let summary;

      try {
        switch (name) {
          case "create_pengeluaran":
            payload = prepareExpenseDraft(args, userRole);

            title = "Tambah catatan pengeluaran?";

            description = payload.items
              .map((item) =>
                item.keterangan
                  ? `${item.item} (${formatRupiah(item.harga)} - ${item.keterangan})`
                  : `${item.item} (${formatRupiah(item.harga)})`,
              )
              .join(", ");

            summary = `Catatan pengeluaran (${formatRupiah(payload.total)})`;

            break;

          case "create_penjualan":
            payload = await prepareIncomeDraft(args, userRole, dependencies);

            title = "Tambah catatan pemasukan?";

            description = payload.items
              .map(
                (item) =>
                  `${item.quantity}x ${item.name} (${formatRupiah(item.subtotal)})`,
              )
              .join(", ");

            summary = `Catatan pemasukan (${formatRupiah(payload.total)})`;

            break;

          default:
            return response(res, 200, "Pesan berhasil diproses", {
              reply: "Tindakan belum didukung.",
              confirmation: null,
            });
        }
      } catch (error) {
        if (error instanceof ClientError) {
          return response(res, 200, "Pesan berhasil diproses", {
            reply:
              "Data transaksi belum valid. Mohon periksa kembali informasi transaksi Anda.",
            confirmation: null,
          });
        }

        throw error;
      }

      const channel = payload.kategori ?? payload.sumberPesanan ?? "Umum";
      const channelLabel = name === "create_penjualan" ? "Sumber" : "Kategori";

      description +=
        ` | Tanggal: ${payload.tanggal}` + ` | ${channelLabel}: ${channel}`;

      const draft = createDraft({
        userId,
        tool: name,
        method: "POST",
        targetEndpoint:
          name === "create_penjualan" ? "/api/penjualan" : "/api/pengeluaran",
        title,
        description,
        summary,
        payload,
      });

      const { userId: ownerId, ...confirmation } = draft;

      return response(res, 200, "Draft transaksi berhasil dibuat", {
        reply: aiResult.reply,
        confirmation,
      });
    }

    throw new AIChatClientError("Tipe respons AI tidak valid");
  } catch (error) {
    if (error instanceof AIChatClientError) {
      return response(
        res,
        503,
        "Layanan AI sedang tidak tersedia, silakan gunakan pencatatan manual",
      );
    }

    return next(error);
  }
}
