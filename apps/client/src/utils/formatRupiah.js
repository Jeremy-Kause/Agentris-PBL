const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export function formatRupiah(amount) {
  return rupiahFormatter.format(amount ?? 0)
}

export function formatCompactRupiah(amount) {
  const value = Number(amount ?? 0)
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''

  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000
    const formatted = Number.isInteger(jt)
      ? String(jt)
      : jt.toFixed(1).replace('.', ',')
    return `${sign}${formatted}jt`
  }

  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}rb`
  }

  return `${sign}${abs}`
}
