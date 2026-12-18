import { useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { getShiftedLocalDate, getTodayLocalDate } from '@/utils/date'

// Keep only the period while moving between the two views. Never store sales.
const periods = new Map()

export function useSalesPeriod() {
  const { user } = useAuth()
  const key = user?.id
  const [selection, setSelection] = useState(() => periods.get(key) ?? {
    period: 'minggu',
    startDate: getShiftedLocalDate(6),
    endDate: getTodayLocalDate(),
  })

  function update(field, value) {
    const next = { ...selection, [field]: value }
    periods.set(key, next)
    setSelection(next)
  }

  return {
    ...selection,
    setPeriod: value => update('period', value),
    setStartDate: value => update('startDate', value),
    setEndDate: value => update('endDate', value),
  }
}
