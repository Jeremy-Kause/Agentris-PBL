import { assertToolAccess } from './toolRegistry.js'
import {
  getMenusArgsSchema,
  getTransactionsArgsSchema,
  getSentimentSummaryArgsSchema,
} from '../validation/schema.js'
import { InvariantError, NotFoundError } from '../../../exceptions/index.js'
import { validateDateRange } from '../../../utils/date.js'
import { sortTransactionsDesc } from '../../../utils/transaction.js'
import { findAllMenus } from '../../Menus/repositories/menuRepository.js'
import { findAllPenjualan } from '../../Catatan/repositories/penjualanRepository.js'
import { findAllPengeluaran } from '../../Catatan/repositories/pengeluaranRepository.js'
import {
  flattenPenjualanItems,
  flattenPengeluaranItems,
} from '../../Catatan/utils/catatanFormatter.js'
import { findTopMenus } from '../../Dashboard/repositories/dashboardRepository.js'
import {
  buildBalance,
  buildHighlights,
  buildTopMenus,
} from '../../Dashboard/utils/summaryBuilder.js'
import { findAllUlasan } from '../../Ulasan/repositories/ulasanRepository.js'
import { buildUlasanSummary } from '../../Ulasan/utils/ulasanFormatter.js'

function validateArgs(schema, args) {
  const { error, value } = schema.validate(args === undefined ? {} : args, {
    abortEarly: false,
    allowUnknown: false,
  })

  if (error) {
    throw new InvariantError(error.message)
  }

  return value
}

function resolveDominantSentiment(summary) {
  const labeledTotal = summary.positif + summary.netral + summary.negatif
  if (labeledTotal === 0) return null

  const counts = [
    ['positif', summary.positif],
    ['netral', summary.netral],
    ['negatif', summary.negatif],
  ]
  const maxCount = Math.max(...counts.map(([, count]) => count))
  const topLabels = counts
    .filter(([, count]) => count === maxCount)
    .map(([label]) => label)

  return topLabels.length === 1 ? topLabels[0] : 'netral'
}

/**
 * Mengeksekusi READ tool sesuai hak akses role dan skema argumennya.
 */
export async function executeReadTool(toolName, args, userRole, dependencies = {}) {
  assertToolAccess(toolName, { type: 'read', userRole })

  switch (toolName) {
    case 'get_menus': {
      const value = validateArgs(getMenusArgsSchema, args)
      const findActiveMenus =
        dependencies.findActiveMenus ??
        ((filter) => findAllMenus({ ...filter, aktif: true }))

      const menus = await findActiveMenus(value)

      return {
        total: menus.length,
        menus: menus.map((menu) => ({
          id: menu.idMenu,
          name: menu.namaMenu,
          kategori: menu.kategori,
          price: menu.harga,
        })),
      }
    }

    case 'get_transactions': {
      const value = validateArgs(getTransactionsArgsSchema, args)
      validateDateRange(value.startDate, value.endDate)

      const filter = {
        startDate: value.startDate,
        endDate: value.endDate,
        sumberData: value.sumberData,
      }

      const [penjualanList, pengeluaranList, topMenuRows] = await Promise.all([
        (dependencies.findAllPenjualan ?? findAllPenjualan)(filter),
        (dependencies.findAllPengeluaran ?? findAllPengeluaran)(filter),
        (dependencies.findTopMenus ?? findTopMenus)(filter, 5),
      ])

      const balance = buildBalance(penjualanList, pengeluaranList)
      const highlights = buildHighlights(penjualanList)
      const topMenus = buildTopMenus(topMenuRows)

      const mergedByType = {
        pemasukan: () => flattenPenjualanItems(penjualanList),
        pengeluaran: () => flattenPengeluaranItems(pengeluaranList),
        semua: () => [
          ...flattenPenjualanItems(penjualanList),
          ...flattenPengeluaranItems(pengeluaranList),
        ],
      }

      const transactions = (mergedByType[value.tipe] ?? mergedByType.semua)()
        .sort(sortTransactionsDesc)
        .slice(0, value.limit)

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
      }
    }

    case 'get_sentiment_summary': {
      const value = validateArgs(getSentimentSummaryArgsSchema, args)
      validateDateRange(value.startDate, value.endDate)

      const records = await (dependencies.findAllUlasan ?? findAllUlasan)({
        startDate: value.startDate,
        endDate: value.endDate,
      })

      const summary = buildUlasanSummary(records)

      return {
        startDate: value.startDate ?? null,
        endDate: value.endDate ?? null,
        dominantSentiment: resolveDominantSentiment(summary),
        ...summary,
      }
    }

    default:
      throw new NotFoundError('Tool belum diimplementasikan')
  }
}
