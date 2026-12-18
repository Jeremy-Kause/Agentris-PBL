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

const longDateWibFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
})

export const formatShortDateId = (date) => shortDateFormatter.format(date)

export const formatFullDateId = (date) => fullDateFormatter.format(date)

export const formatWeekdayShortId = (date) => weekdayShortFormatter.format(date)

export const formatMonthShortId = (date) => monthShortFormatter.format(date)

export const formatMonthLongId = (date) => monthLongFormatter.format(date)

export const formatLongDateId = (date) => longDateWibFormatter.format(new Date(date))
