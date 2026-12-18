import Joi from "joi";
import { getRecap } from "./recapService.js";
import { getToolByName } from "./toolRegistry.js";

import {
  InvariantError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
} from "../../../exceptions/index.js";

import {
  addPengeluaranSchema,
  addPenjualanSchema,
} from "../../Catatan/validation/schema.js";

import { parseDateOnly, validateDateRange } from "../../../utils/date.js";
import { dateOnlySchema } from "../../../utils/validation.js";
import { SUMBER_DATA } from "../../../utils/channels.js";
import { calculateBalance, sortTransactionsDesc } from "../../../utils/transaction.js";
import {
  flattenPengeluaranItems,
  flattenPenjualanItems,
} from "../../Catatan/utils/catatanFormatter.js";
import { buildHighlights } from "../../Dashboard/utils/summaryBuilder.js";
import { buildUlasanSummary } from "../../Ulasan/utils/ulasanFormatter.js";

import {
  generatePengeluaranId,
  generateBatchId,
  generatePenjualanId,
} from "../../../utils/idGenerator.js";

import { buildNewPenjualanDetails } from "../../Catatan/utils/penjualanBuilder.js";

const getMenusSchema = Joi.object({
  search: Joi.string().trim().min(1).max(150).optional(),
  kategori: Joi.string().trim().min(1).max(100).optional(),
});

const getTransactionsSchema = Joi.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  tipe: Joi.string().valid("semua", "pemasukan", "pengeluaran").default("semua"),
  sumberData: Joi.string().valid(...SUMBER_DATA).optional(),
  limit: Joi.number().integer().min(1).max(50).default(20),
});

const getSentimentSummarySchema = Joi.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
});

function buildTopMenusFromPenjualan(penjualanList) {
  const menuStats = new Map();

  for (const nota of penjualanList) {
    for (const detail of nota.details || []) {
      const current = menuStats.get(detail.namaMenu) ?? {
        name: detail.namaMenu,
        sold: 0,
        revenue: 0,
      };
      current.sold += detail.jumlah;
      current.revenue += detail.subtotal;
      menuStats.set(detail.namaMenu, current);
    }
  }

  return Array.from(menuStats.values())
    .sort(
      (a, b) =>
        b.sold - a.sold ||
        b.revenue - a.revenue ||
        a.name.localeCompare(b.name, "id"),
    )
    .slice(0, 5)
    .map((entry, index) => ({
      rank: index + 1,
      ...entry,
    }));
}

function resolveDominantSentiment(summary) {
  const labeledTotal = summary.positif + summary.netral + summary.negatif;
  if (labeledTotal === 0) return null;

  const counts = [
    ["positif", summary.positif],
    ["netral", summary.netral],
    ["negatif", summary.negatif],
  ];
  const maxCount = Math.max(...counts.map(([, count]) => count));
  const topLabels = counts.filter(([, count]) => count === maxCount).map(([label]) => label);
  return topLabels.length === 1 ? topLabels[0] : "netral";
}

export async function executeReadTool(
  toolName,
  args,
  userRole,
  dependencies = {},
) {
  const tool = getToolByName(toolName);

  if (!tool) {
    throw new NotFoundError("Tool tidak ditemukan");
  }

  if (tool.type !== "read") {
    throw new AuthorizationError(
      "WRITE tool wajib melalui konfirmasi pengguna",
    );
  }

  if (!tool.allowedRoles.includes(userRole)) {
    throw new AuthorizationError("Tidak memiliki akses terhadap tool ini");
  }

  switch (toolName) {
    case "get_recap": {
      return await getRecap(args, dependencies);
    }
    case "get_menus": {
      const { error, value } = getMenusSchema.validate(args, {
        abortEarly: false,
        allowUnknown: false,
      });

      if (error) {
        throw new InvariantError(error.message);
      }

      const findActiveMenus =
        dependencies.findActiveMenus ??
        (await import("../repositories/chatBotRepository.js")).findActiveMenus;

      const menus = await findActiveMenus(value);

      return {
        total: menus.length,
        menus: menus.map((menu) => ({
          id: menu.idMenu,
          name: menu.namaMenu,
          kategori: menu.kategori,
          price: menu.harga,
        })),
      };
    }

    case "get_transactions": {
      const { error, value } = getTransactionsSchema.validate(args, {
        abortEarly: false,
        allowUnknown: false,
      });

      if (error) {
        throw new InvariantError(error.message);
      }

      validateDateRange(value.startDate, value.endDate);

      const findAllPenjualan =
        dependencies.findAllPenjualan ??
        (await import("../../Catatan/repositories/penjualanRepository.js"))
          .findAllPenjualan;
      const findAllPengeluaran =
        dependencies.findAllPengeluaran ??
        (await import("../../Catatan/repositories/pengeluaranRepository.js"))
          .findAllPengeluaran;

      const filter = {
        startDate: value.startDate,
        endDate: value.endDate,
        sumberData: value.sumberData,
      };

      const [penjualanList, pengeluaranList] = await Promise.all([
        findAllPenjualan(filter),
        findAllPengeluaran(filter),
      ]);

      const pemasukanTotal = penjualanList.reduce(
        (sum, p) => sum + p.totalTransaksi,
        0,
      );
      const pengeluaranTotal = pengeluaranList.reduce(
        (sum, g) => sum + g.total,
        0,
      );
      const balance = calculateBalance(pemasukanTotal, pengeluaranTotal);
      const highlights = buildHighlights(penjualanList);
      const topMenus = buildTopMenusFromPenjualan(penjualanList);

      let merged = [];
      if (value.tipe === "pemasukan") {
        merged = flattenPenjualanItems(penjualanList);
      } else if (value.tipe === "pengeluaran") {
        merged = flattenPengeluaranItems(pengeluaranList);
      } else {
        merged = [
          ...flattenPenjualanItems(penjualanList),
          ...flattenPengeluaranItems(pengeluaranList),
        ];
      }

      const transactions = merged
        .sort(sortTransactionsDesc)
        .slice(0, value.limit);

      return {
        periode: {
          startDate: value.startDate ?? null,
          endDate: value.endDate ?? null,
        },
        balance,
        totalNota: highlights.totalNota,
        averageOrderValue: highlights.averageOrderValue,
        topMenus,
        totalReturned: transactions.length,
        transactions,
      };
    }

    case "get_sentiment_summary": {
      const { error, value } = getSentimentSummarySchema.validate(args, {
        abortEarly: false,
        allowUnknown: false,
      });

      if (error) {
        throw new InvariantError(error.message);
      }

      validateDateRange(value.startDate, value.endDate);

      const findAllUlasan =
        dependencies.findAllUlasan ??
        (await import("../../Ulasan/repositories/ulasanRepository.js"))
          .findAllUlasan;

      const records = await findAllUlasan({
        startDate: value.startDate,
        endDate: value.endDate,
      });

      const summary = buildUlasanSummary(records);

      return {
        startDate: value.startDate ?? null,
        endDate: value.endDate ?? null,
        dominantSentiment: resolveDominantSentiment(summary),
        ...summary,
      };
    }

    default:
      throw new NotFoundError("Tool belum diimplementasikan");
  }
}

const MAX_INT = 2147483647;

// Menu yang disebut pengguna tetapi tidak cocok dengan daftar menu (dikirim AI Service).
const unmatchedItemsSchema = Joi.array()
  .items(
    Joi.object({
      name: Joi.string().trim().min(1).max(150).required(),
      quantity: Joi.number().integer().min(1).max(MAX_INT).required(),
    }),
  )
  .max(20);

function normalizeUnmatchedItems(unmatchedItems) {
  if (unmatchedItems === undefined || unmatchedItems === null) {
    return [];
  }

  const { error, value } = unmatchedItemsSchema.validate(unmatchedItems, {
    abortEarly: false,
    allowUnknown: false,
    convert: false,
  });

  if (error) {
    throw new InvariantError("Daftar menu yang belum dikenali tidak valid");
  }

  return value;
}

export function validateWriteTool(
  toolName,
  args,
  userRole,
  { allowEmptyItems = false } = {},
) {
  const tool = getToolByName(toolName);

  if (!tool) {
    throw new NotFoundError("Tool tidak ditemukan");
  }

  if (tool.type !== "write" || !tool.requiresConfirmation) {
    throw new InvariantError("Tool bukan WRITE tool");
  }

  if (!tool.allowedRoles.includes(userRole)) {
    throw new AuthorizationError("Tidak memiliki akses terhadap tool ini");
  }

  let schema;

  switch (toolName) {
    case "create_pengeluaran":
      schema = addPengeluaranSchema;
      break;

    case "create_penjualan":
      schema = addPenjualanSchema;
      break;

    default:
      throw new NotFoundError("WRITE tool belum diimplementasikan");
  }

  // Draft dari AI boleh tanpa item yang dikenali selama ada menu yang belum dikenali.
  if (allowEmptyItems) {
    schema = schema.fork("items", (items) => items.min(0));
  }

  const { error, value } = schema.validate(args, {
    abortEarly: false,
    allowUnknown: false,
    convert: false,
  });

  if (error) {
    throw new InvariantError(error.message);
  }

  for (const item of value.items) {
    const amount =
      toolName === "create_pengeluaran" ? item.harga : item.quantity;

    if (!Number.isSafeInteger(amount) || amount > MAX_INT) {
      throw new InvariantError("Nominal atau jumlah transaksi melebihi batas");
    }
  }

  return value;
}

export function prepareExpenseDraft(args, userRole) {
  const data = validateWriteTool("create_pengeluaran", args, userRole);

  const total = data.items.reduce((sum, item) => sum + item.harga, 0);

  if (total > MAX_INT) {
    throw new InvariantError("Total pengeluaran melebihi batas");
  }

  return {
    tanggal: data.tanggal,
    kategori: data.kategori,
    items: data.items,
    total,
  };
}

export async function prepareIncomeDraft(
  args,
  userRole,
  dependencies = {},
  { unmatchedItems } = {},
) {
  const unknownItems = normalizeUnmatchedItems(unmatchedItems);

  const data = validateWriteTool("create_penjualan", args, userRole, {
    allowEmptyItems: unknownItems.length > 0,
  });

  const menuIds = [...new Set(data.items.map((item) => item.menuId))];

  const findActiveMenusByIds =
    dependencies.findActiveMenusByIds ??
    (await import("../repositories/chatBotRepository.js")).findActiveMenusByIds;

  const menus = menuIds.length > 0 ? await findActiveMenusByIds(menuIds) : [];

  const menuMap = new Map(menus.map((menu) => [menu.idMenu, menu]));

  let total = 0;

  const items = data.items.map((item) => {
    const menu = menuMap.get(item.menuId);

    if (!menu) {
      throw new NotFoundError(
        `Menu ${item.menuId} tidak ditemukan atau tidak aktif`,
      );
    }

    if (
      !Number.isInteger(menu.harga) ||
      menu.harga < 0 ||
      menu.harga > MAX_INT
    ) {
      throw new InvariantError("Harga menu tidak valid");
    }

    const subtotal = menu.harga * item.quantity;

    if (
      !Number.isSafeInteger(subtotal) ||
      subtotal > MAX_INT ||
      total + subtotal > MAX_INT
    ) {
      throw new InvariantError("Total penjualan melebihi batas");
    }

    total += subtotal;

    return {
      menuId: menu.idMenu,
      name: menu.namaMenu,
      quantity: item.quantity,
      price: menu.harga,
      subtotal,
    };
  });

  const draft = {
    tanggal: data.tanggal,
    sumberPesanan: data.sumberPesanan,
    items,
    total,
  };

  // Disimpan di draft supaya Frontend bisa menyorotnya sampai pengguna memilih menu.
  if (unknownItems.length > 0) {
    draft.unknownItems = unknownItems;
  }

  return draft;
}

export async function executeExpenseWrite(
  draft,
  userId,
  userRole,
  dependencies = {},
) {
  if (
    !draft ||
    draft.status !== "processing" ||
    draft.tool !== "create_pengeluaran"
  ) {
    throw new InvariantError("Draft belum siap dieksekusi");
  }

  if (!userId || draft.userId !== userId) {
    throw new AuthorizationError("Draft bukan milik pengguna ini");
  }

  const payload = draft.payload;

  const data = prepareExpenseDraft(
    {
      tanggal: payload.tanggal,
      kategori: payload.kategori,
      items: payload.items,
    },
    userRole,
  );

  if (data.total !== payload.total) {
    throw new InvariantError("Total draft transaksi tidak sesuai");
  }

  const batchId = data.items.length > 1 ? generateBatchId() : null;

  const records = data.items.map((item) => ({
    idPengeluaran: generatePengeluaranId(),
    batchId,
    userId,
    tanggal: parseDateOnly(data.tanggal),
    namaItem: item.item,
    kategori: data.kategori,
    keterangan: item.keterangan ?? null,
    total: item.harga,
    sumberData: "chat",
  }));

  const createPengeluaran =
    dependencies.createPengeluaran ??
    (await import("../../Catatan/repositories/pengeluaranRepository.js"))
      .createPengeluaran;

  return await createPengeluaran(records);
}

export async function executeIncomeWrite(
  draft,
  userId,
  userRole,
  dependencies = {},
) {
  if (
    !draft ||
    draft.status !== "processing" ||
    draft.tool !== "create_penjualan"
  ) {
    throw new InvariantError("Draft belum siap dieksekusi");
  }

  if (!userId || draft.userId !== userId) {
    throw new AuthorizationError("Draft bukan milik pengguna ini");
  }

  const payload = draft.payload;

  if (payload.unknownItems?.length) {
    throw new InvariantError("Masih ada menu yang belum dikenali");
  }

  const data = await prepareIncomeDraft(
    {
      tanggal: payload.tanggal,
      sumberPesanan: payload.sumberPesanan,
      items: payload.items.map((item) => ({
        menuId: item.menuId,
        quantity: item.quantity,
      })),
    },
    userRole,
    dependencies,
  );

  const hasChanged =
    data.total !== payload.total ||
    data.items.length !== payload.items.length ||
    data.items.some((item, index) => {
      const original = payload.items[index];

      return (
        item.menuId !== original.menuId ||
        item.name !== original.name ||
        item.quantity !== original.quantity ||
        item.price !== original.price ||
        item.subtotal !== original.subtotal
      );
    });

  if (hasChanged) {
    throw new ConflictError(
      "Data atau harga menu berubah. Silakan buat draft baru.",
    );
  }

  const idTransaksi = generatePenjualanId();

  const items = data.items.map((item) => ({
    menuId: item.menuId,
    quantity: item.quantity,
  }));

  const menus = data.items.map((item) => ({
    idMenu: item.menuId,
    namaMenu: item.name,
    harga: item.price,
  }));

  const { details, totalTransaksi } = buildNewPenjualanDetails(
    idTransaksi,
    items,
    menus,
  );

  const record = {
    idTransaksi,
    userId,
    tanggal: parseDateOnly(data.tanggal),
    sumberPesanan: data.sumberPesanan,
    totalTransaksi,
    sumberData: "chat",
    details: {
      create: details,
    },
  };

  const createPenjualan =
    dependencies.createPenjualan ??
    (await import("../../Catatan/repositories/penjualanRepository.js"))
      .createPenjualan;

  return await createPenjualan(record);
}
