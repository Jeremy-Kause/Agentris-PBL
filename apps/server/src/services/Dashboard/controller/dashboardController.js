import * as dashboardRepository from '../repositories/dashboardRepository.js'
import { buildChart } from '../utils/chartBuilder.js'
import { resolvePeriodRange } from '../utils/periodResolver.js'
import {
  buildBalance,
  buildHighlights,
  buildRecentTransactions,
  buildSentiment,
  buildTopMenus,
} from '../utils/summaryBuilder.js'
import response from '../../../utils/response.js'

const TOP_MENU_LIMIT = 5
const RECENT_TRANSACTION_LIMIT = 5

export const getDashboard = async (req, res) => {
  const filter = resolvePeriodRange(req.validate ?? {})

  const [
    penjualanRows,
    pengeluaranRows,
    topMenuRows,
    recentPenjualanItems,
    recentPengeluaranItems,
    sentimentRows,
  ] = await Promise.all([
    dashboardRepository.findPenjualanSummaryRows(filter),
    dashboardRepository.findPengeluaranSummaryRows(filter),
    dashboardRepository.findTopMenus(filter, TOP_MENU_LIMIT),
    dashboardRepository.findRecentPenjualanItems(filter, RECENT_TRANSACTION_LIMIT),
    dashboardRepository.findRecentPengeluaranItems(filter, RECENT_TRANSACTION_LIMIT),
    dashboardRepository.findSentimentCounts(filter),
  ])

  return response(res, 200, 'Ringkasan dashboard berhasil diambil', {
    filter,
    balance: buildBalance(penjualanRows, pengeluaranRows),
    highlights: buildHighlights(penjualanRows),
    chart: buildChart({ ...filter, penjualanRows, pengeluaranRows }),
    topMenus: buildTopMenus(topMenuRows),
    recentTransactions: buildRecentTransactions(
      recentPenjualanItems,
      recentPengeluaranItems,
      RECENT_TRANSACTION_LIMIT,
    ),
    sentiment: buildSentiment(sentimentRows),
  })
}
