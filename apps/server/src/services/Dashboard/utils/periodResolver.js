import { getTodayWib, shiftDateStr, validateDateRange } from '../../../utils/date.js'

export const resolvePeriodRange = ({ period = 'minggu', startDate, endDate } = {}, now = new Date()) => {
  const today = getTodayWib(now)

  if (period === 'hari') {
    return { period, startDate: today, endDate: today }
  }
  if (period === 'minggu') {
    return { period, startDate: shiftDateStr(today, 6), endDate: today }
  }
  if (period === 'bulan') {
    const [year, month] = today.split('-').map(Number)
    const start = today.slice(0, 7) + '-01'
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
    return { period, startDate: start, endDate: end }
  }
  if (period === 'tahun') {
    return { period, startDate: `${today.slice(0, 4)}-01-01`, endDate: today }
  }

  validateDateRange(startDate, endDate)

  return { period: 'custom', startDate, endDate }
}
