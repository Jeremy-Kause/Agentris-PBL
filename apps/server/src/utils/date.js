import { InvariantError } from '../exceptions/index.js'

export const DAY_MS = 24 * 60 * 60 * 1000

const wibDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const wibTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export const parseDateOnly = (dateStr) => new Date(`${dateStr}T00:00:00.000Z`)

export const formatDateOnly = (date) => date.toISOString().slice(0, 10)

export const formatTimeWib = (date) => wibTimeFormatter.format(date)

export const getTodayWib = (now = new Date()) => wibDateFormatter.format(now)

export const shiftDateStr = (dateStr, daysAgo) => {
  const date = parseDateOnly(dateStr)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return formatDateOnly(date)
}

export const getDayCount = (startDate, endDate) => {
  const start = parseDateOnly(startDate)
  const end = parseDateOnly(endDate)
  return Math.round((end - start) / DAY_MS) + 1
}

export const getDateRangeList = (startDate, endDate, maxDays = 62) => {
  const dates = []
  const cursor = parseDateOnly(startDate)
  const end = parseDateOnly(endDate)

  while (cursor <= end && dates.length < maxDays) {
    dates.push(formatDateOnly(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return dates
}

export const getMonthRangeList = (startDate, endDate, maxMonths = 24) => {
  const months = []
  const start = parseDateOnly(startDate)
  const end = parseDateOnly(endDate)
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
  const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1))

  while (cursor <= endMonth && months.length < maxMonths) {
    const year = cursor.getUTCFullYear()
    const month = String(cursor.getUTCMonth() + 1).padStart(2, '0')
    months.push(`${year}-${month}`)
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }

  return months
}

export const validateDateRange = (startDate, endDate) => {
  if (startDate && endDate && startDate > endDate) {
    throw new InvariantError('startDate tidak boleh lebih besar dari endDate')
  }
}

export const buildDateRangeFilter = ({ startDate, endDate } = {}) => {
  if (!startDate && !endDate) return undefined

  const range = {}
  if (startDate) range.gte = parseDateOnly(startDate)
  if (endDate) range.lte = parseDateOnly(endDate)
  return range
}
