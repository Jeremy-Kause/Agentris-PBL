import Joi from "joi";

import {
  InvariantError,
} from "../../../exceptions/index.js";

import {
  dashboardQuerySchema,
} from "../../Dashboard/validation/schema.js";

import {
  resolvePeriodRange,
} from "../../Dashboard/utils/periodResolver.js";

import {
  buildBalance,
  buildHighlights,
  buildTopMenus,
  buildSentiment,
} from "../../Dashboard/utils/summaryBuilder.js";

export const RECAP_METRICS = [
  "ringkasan",
  "pemasukan",
  "pengeluaran",
  "untung_kotor",
  "top_menu",
  "sentimen",
];

const recapSchema = dashboardQuerySchema.keys({
  metric: Joi.string()
    .valid(...RECAP_METRICS)
    .required(),
});

export async function getRecap(args, dependencies = {}) {
  // Validasi parameter rekap.
  const { error, value } = recapSchema.validate(args, {
    abortEarly: false,
    allowUnknown: false,
  });

  if (error) {
    throw new InvariantError(error.message);
  }

  const { metric, ...periodArgs } = value;

  // Menggunakan aturan periode yang sama dengan Dashboard.
  const filter = resolvePeriodRange(periodArgs);

  const repository =
    dependencies.dashboardRepository ??
    (await import(
      "../../Dashboard/repositories/dashboardRepository.js"
    ));

  const result = {
    metric,
    filter,
  };

  // Rekap menu terlaris.
  if (metric === "top_menu") {
    const rows = await repository.findTopMenus(filter, 5);

    return {
      ...result,
      topMenus: buildTopMenus(rows),
    };
  }

  // Rekap sentimen pelanggan.
  if (metric === "sentimen") {
    const rows = await repository.findSentimentCounts(filter);

    return {
      ...result,
      sentiment: buildSentiment(rows),
    };
  }

  // Rekap keuangan berdasarkan data resmi database.
  const [penjualanRows, pengeluaranRows] = await Promise.all([
    repository.findPenjualanSummaryRows(filter),
    repository.findPengeluaranSummaryRows(filter),
  ]);

  const balance = buildBalance(
    penjualanRows,
    pengeluaranRows,
  );

  switch (metric) {
    case "pemasukan":
      return {
        ...result,
        pemasukan: balance.pemasukan,
      };

    case "pengeluaran":
      return {
        ...result,
        pengeluaran: balance.pengeluaran,
      };

    case "untung_kotor":
      return {
        ...result,
        sisaPemasukan: balance.selisih,
      };

    case "ringkasan":
      return {
        ...result,
        balance,
        highlights: buildHighlights(penjualanRows),
      };

    default:
      throw new InvariantError("Jenis rekap tidak didukung");
  }
}
