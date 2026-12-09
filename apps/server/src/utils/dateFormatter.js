const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
})

const fullDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const weekdayShortFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'short',
})

const monthShortFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  month: 'short',
})

const monthLongFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
})

export const formatShortDateId = (date) => shortDateFormatter.format(date)

export const formatFullDateId = (date) => fullDateFormatter.format(date)

export const formatWeekdayShortId = (date) => weekdayShortFormatter.format(date)

export const formatMonthShortId = (date) => monthShortFormatter.format(date)

export const formatMonthLongId = (date) => monthLongFormatter.format(date)
