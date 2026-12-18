import { useAuth } from '@/hooks/useAuth'
import { useEffect } from 'react'
import { getCatatanRequest } from '@/apis/catatanApi'
import { useRemoteData } from '@/hooks/useRemoteData'
import { resolvePeriodBounds } from '@/utils/periodFilter'
import { subscribeToTransactions } from '@/utils/transactionEvents'

const EMPTY = { balance: { pemasukan: 0, pengeluaran: 0, selisih: 0 }, transactions: [] }

export function useCatatanData({ period, startDate, endDate }) {
  const { user } = useAuth()
  const { start, end } = resolvePeriodBounds(period, startDate, endDate)
  const isRangeValid = !start || !end || start <= end

  const { data, loading, error, reload } = useRemoteData(
    () =>
      isRangeValid
        ? getCatatanRequest({ startDate: start, endDate: end })
        : Promise.resolve(EMPTY),
    `${user?.id}|${start}|${end}`,
    EMPTY,
  )

  useEffect(() => subscribeToTransactions(reload), [reload])

  useEffect(() => {
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [reload])

  return {
    transactions: data.transactions,
    balance: data.balance,
    range: { start, end },
    loading,
    error,
    reload,
  }
}
