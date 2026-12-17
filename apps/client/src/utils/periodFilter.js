import {
  getShiftedLocalDate,
  getTodayLocalDate,
  getYearStartLocalDate,
} from './date.js'

export const PERIOD_OPTIONS = [
  { label: 'Hari Ini', value: 'hari' },
  { label: '7 Hari Terakhir', value: 'minggu' },
  { label: 'Bulan Ini', value: 'bulan' },
  { label: 'Tahun Ini', value: 'tahun' },
  { label: 'Custom', value: 'custom' },
]

export function resolvePeriodBounds(period, startDate, endDate, now = new Date()) {
  const today = getTodayLocalDate(now)

  if (period === 'hari') {
    return { start: today, end: today }
  }
  if (period === 'minggu') {
    return { start: getShiftedLocalDate(6, now), end: today }
  }
  if (period === 'bulan') {
    const [year, month] = today.split('-').map(Number)
    const start = today.slice(0, 7) + '-01'
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
    return { start, end }
  }
  if (period === 'tahun') {
    return { start: getYearStartLocalDate(now), end: today }
  }

  return {
    start: startDate || '',
    end: endDate || '',
  }
}

export function filterItemsByPeriod(
  items = [],
  { period, startDate, endDate, dateKey = 'tanggal' },
) {
  const { start, end } = resolvePeriodBounds(period, startDate, endDate)

  return items.filter((item) => {
    const itemDate = item[dateKey]
    if (!itemDate) return false
    const afterStart = !start || itemDate >= start
    const beforeEnd = !end || itemDate <= end
    return afterStart && beforeEnd
  })
}
