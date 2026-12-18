import { useMemo, useState } from 'react'
import { getShiftedLocalDate, getTodayLocalDate } from '@/utils/date'
import { buildDashboardChart } from '@/utils/dashboardChart'
import { useCatatanData } from '@/hooks/useCatatanData'
import { useUlasanData } from '@/hooks/useUlasanData'
import { resolvePeriodBounds } from '@/utils/periodFilter'
import { computeSentimentSummary } from '@/utils/reviews'
import {
  computeBalance,
  computeTopMenus,
  computeTransactionHighlights,
} from '@/utils/transactionStats'

export function useDashboard() {
  const [period, setPeriod] = useState('minggu')
  const [startDate, setStartDate] = useState(() => getShiftedLocalDate(6))
  const [endDate, setEndDate] = useState(getTodayLocalDate)

  const {
    transactions: periodTransactions,
    loading,
    error: transactionsError,
  } = useCatatanData({ period, startDate, endDate })
  const {
    reviews,
    loading: reviewsLoading,
    error: reviewsError,
  } = useUlasanData({ period, startDate, endDate })
  const error = transactionsError || reviewsError

  const balance = useMemo(
    () => computeBalance(periodTransactions),
    [periodTransactions],
  )

  const highlights = useMemo(
    () => computeTransactionHighlights(periodTransactions),
    [periodTransactions],
  )

  const chart = useMemo(() => {
    const { start, end } = resolvePeriodBounds(period, startDate, endDate)
    return buildDashboardChart(periodTransactions, period, start, end)
  }, [period, startDate, endDate, periodTransactions])

  const topMenus = useMemo(
    () => computeTopMenus(periodTransactions, 5),
    [periodTransactions],
  )

  const recentTransactions = useMemo(
    () =>
      [...periodTransactions]
        .sort(
          (a, b) =>
            b.tanggal.localeCompare(a.tanggal) ||
            (b.jam ?? '').localeCompare(a.jam ?? ''),
        )
        .slice(0, 5),
    [periodTransactions],
  )

  const sentiment = useMemo(() => computeSentimentSummary(reviews), [reviews])

  return {
    loading,
    reviewsLoading,
    error,
    period,
    setPeriod,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    balance,
    highlights,
    chartData: chart.data,
    chartType: chart.type,
    topMenus,
    recentTransactions,
    sentiment,
  }
}
