function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDate(dateString) {
  if (!dateString) return null
  const [year, month, day] = String(dateString).split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

const wibDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getTodayLocalDate(now = new Date()) {
  return wibDate.format(now)
}

export function getShiftedLocalDate(daysAgo = 0, now = new Date()) {
  const date = parseLocalDate(getTodayLocalDate(now))
  date.setDate(date.getDate() - daysAgo)
  return formatLocalDate(date)
}

export function getYearStartLocalDate(now = new Date()) {
  return `${getTodayLocalDate(now).slice(0, 4)}-01-01`
}

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
})

const mediumDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const fullDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const weekdayShortFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
})

const monthShortFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
})

const monthLongFormatter = new Intl.DateTimeFormat('id-ID', {
  month: 'long',
  year: 'numeric',
})

export function formatShortDate(dateString) {
  const date = parseLocalDate(dateString)
  return date ? shortDateFormatter.format(date) : dateString
}

export function formatMediumDate(dateString) {
  const date = parseLocalDate(dateString)
  return date ? mediumDateFormatter.format(date) : dateString
}

export function formatFullDate(dateString) {
  const date = parseLocalDate(dateString)
  return date ? fullDateFormatter.format(date) : dateString
}

export function formatWeekdayShort(dateString) {
  const date = parseLocalDate(dateString)
  return date ? weekdayShortFormatter.format(date) : dateString
}

export function formatMonthShort(yearMonth) {
  if (!yearMonth) return yearMonth
  const [year, month] = String(yearMonth).split('-').map(Number)
  if (!year || !month) return yearMonth
  return monthShortFormatter.format(new Date(year, month - 1, 1))
}

export function formatMonthLong(yearMonth) {
  if (!yearMonth) return yearMonth
  const [year, month] = String(yearMonth).split('-').map(Number)
  if (!year || !month) return yearMonth
  return monthLongFormatter.format(new Date(year, month - 1, 1))
}

export function getDateRangeList(startDateStr, endDateStr, maxDays = 62) {
  const start = parseLocalDate(startDateStr)
  const end = parseLocalDate(endDateStr)
  if (!start || !end || start > end) return []

  const dates = []
  const cursor = new Date(start)
  while (cursor <= end && dates.length < maxDays) {
    dates.push(formatLocalDate(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

export function getMonthRangeList(startDateStr, endDateStr) {
  const start = parseLocalDate(startDateStr)
  const end = parseLocalDate(endDateStr)
  if (!start || !end || start > end) return []

  const months = []
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
  const endMonth = new Date(end.getFullYear(), end.getMonth(), 1)

  while (cursor <= endMonth) {
    const year = cursor.getFullYear()
    const month = String(cursor.getMonth() + 1).padStart(2, '0')
    months.push(`${year}-${month}`)
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return months
}

export const TIME_SLOTS = [
  { key: 'pagi', label: 'Pagi', fullLabel: 'Pagi (00.00 - 10.59)' },
  { key: 'siang', label: 'Siang', fullLabel: 'Siang (11.00 - 14.59)' },
  { key: 'sore', label: 'Sore', fullLabel: 'Sore (15.00 - 17.59)' },
  { key: 'malam', label: 'Malam', fullLabel: 'Malam (18.00 - 23.59)' },
]

export function getTimeSlotKey(jam = '12:00') {
  const hour = Number(String(jam).split(':')[0])
  if (!Number.isFinite(hour) || hour < 11) return 'pagi'
  if (hour < 15) return 'siang'
  if (hour < 18) return 'sore'
  return 'malam'
}
