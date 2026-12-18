import {
  formatDateOnly,
  formatTimeWib,
  getDateRangeList,
  getDayCount,
  getMonthRangeList,
  parseDateOnly,
} from '../../../utils/date.js'
import {
  formatFullDateId,
  formatMonthLongId,
  formatMonthShortId,
  formatShortDateId,
  formatWeekdayShortId,
} from '../../../utils/dateFormatter.js'

const TIME_SLOTS = [
  { key: 'pagi', label: 'Pagi', fullLabel: 'Pagi (00.00 - 10.59)' },
  { key: 'siang', label: 'Siang', fullLabel: 'Siang (11.00 - 14.59)' },
  { key: 'sore', label: 'Sore', fullLabel: 'Sore (15.00 - 17.59)' },
  { key: 'malam', label: 'Malam', fullLabel: 'Malam (18.00 - 23.59)' },
]

const getTimeSlotKey = (jam = '12:00') => {
  const hour = Number(String(jam).split(':')[0])
  if (!Number.isFinite(hour) || hour < 11) return 'pagi'
  if (hour < 15) return 'siang'
  if (hour < 18) return 'sore'
  return 'malam'
}

const accumulateTotals = (penjualanRows, pengeluaranRows, getPenjualanKey, getPengeluaranKey) => {
  const totalsByKey = new Map()
  const add = (key, field, amount) => {
    const current = totalsByKey.get(key) ?? { pemasukan: 0, pengeluaran: 0 }
    current[field] += amount
    totalsByKey.set(key, current)
  }

  for (const row of penjualanRows) add(getPenjualanKey(row), 'pemasukan', row.totalTransaksi)
  for (const row of pengeluaranRows) add(getPengeluaranKey(row), 'pengeluaran', row.total)

  return totalsByKey
}

const buildTimeSlotChart = (penjualanRows, pengeluaranRows) => {
  if (penjualanRows.length === 0 && pengeluaranRows.length === 0) {
    return { type: 'bar', granularity: 'time_slot', series: [] }
  }

  const bySlot = accumulateTotals(
    penjualanRows,
    pengeluaranRows,
    (row) => getTimeSlotKey(formatTimeWib(row.createdAt)),
    (row) => getTimeSlotKey(formatTimeWib(row.createdAt)),
  )

  return {
    type: 'bar',
    granularity: 'time_slot',
    series: TIME_SLOTS.map((slot) => {
      const totals = bySlot.get(slot.key) ?? { pemasukan: 0, pengeluaran: 0 }
      return {
        key: slot.key,
        label: slot.label,
        fullDate: slot.fullLabel,
        pemasukan: totals.pemasukan,
        pengeluaran: totals.pengeluaran,
      }
    }),
  }
}

const buildDailyChart = ({ period, startDate, endDate, dayCount, penjualanRows, pengeluaranRows }) => {
  const isShort = period === 'minggu' || (period === 'custom' && dayCount <= 14)
  const byDate = accumulateTotals(
    penjualanRows,
    pengeluaranRows,
    (row) => formatDateOnly(row.tanggal),
    (row) => formatDateOnly(row.tanggal),
  )

  const dates = getDateRangeList(startDate, endDate, isShort ? 15 : 62)

  return {
    type: isShort ? 'bar' : 'area',
    granularity: 'day',
    series: dates.map((dateStr) => {
      const dateObj = parseDateOnly(dateStr)
      const totals = byDate.get(dateStr) ?? { pemasukan: 0, pengeluaran: 0 }
      return {
        key: dateStr,
        label:
          period === 'minggu'
            ? formatWeekdayShortId(dateObj)
            : formatShortDateId(dateObj),
        fullDate: formatFullDateId(dateObj),
        pemasukan: totals.pemasukan,
        pengeluaran: totals.pengeluaran,
      }
    }),
  }
}

const buildMonthlyChart = ({ startDate, endDate, penjualanRows, pengeluaranRows }) => {
  const byMonth = accumulateTotals(
    penjualanRows,
    pengeluaranRows,
    (row) => formatDateOnly(row.tanggal).slice(0, 7),
    (row) => formatDateOnly(row.tanggal).slice(0, 7),
  )

  const monthKeys = getMonthRangeList(startDate, endDate)

  return {
    type: 'bar',
    granularity: 'month',
    series: monthKeys.map((monthKey) => {
      const monthDate = parseDateOnly(`${monthKey}-01`)
      const totals = byMonth.get(monthKey) ?? { pemasukan: 0, pengeluaran: 0 }
      return {
        key: monthKey,
        label: formatMonthShortId(monthDate),
        fullDate: formatMonthLongId(monthDate),
        pemasukan: totals.pemasukan,
        pengeluaran: totals.pengeluaran,
      }
    }),
  }
}

export const buildChart = ({ period, startDate, endDate, penjualanRows, pengeluaranRows }) => {
  const dayCount = getDayCount(startDate, endDate)

  if (period === 'hari' || (period === 'custom' && dayCount === 1)) {
    return buildTimeSlotChart(penjualanRows, pengeluaranRows)
  }

  if (
    period === 'minggu' ||
    period === 'bulan' ||
    (period === 'custom' && dayCount <= 62)
  ) {
    return buildDailyChart({ period, startDate, endDate, dayCount, penjualanRows, pengeluaranRows })
  }

  return buildMonthlyChart({ startDate, endDate, penjualanRows, pengeluaranRows })
}
