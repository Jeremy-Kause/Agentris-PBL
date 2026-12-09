import { formatDateOnly } from '../../../utils/date.js'
import { roundToOneDecimal, toPercentage } from '../../../utils/math.js'

export const formatUlasan = (record) => ({
  id: record.idUlasan,
  sumber: record.sumber,
  namaPelanggan: record.namaPelanggan,
  rating: record.rating,
  isiUlasan: record.isiUlasan,
  sentimen: record.sentimen,
  confidence: record.confidence,
  tanggal: formatDateOnly(record.tanggalUlasan),
  createdAt: record.createdAt,
})

export const buildUlasanSummary = (records) => {
  const total = records.length
  const count = (label) => records.filter((r) => r.sentimen === label).length
  const positif = count('positif')
  const netral = count('netral')
  const negatif = count('negatif')
  const rated = records.filter((r) => typeof r.rating === 'number')
  const averageRating = rated.length
    ? roundToOneDecimal(rated.reduce((sum, r) => sum + r.rating, 0) / rated.length)
    : 0

  return {
    total,
    positif,
    netral,
    negatif,
    belumDianalisis: total - positif - netral - negatif,
    positifPct: toPercentage(positif, total),
    netralPct: toPercentage(netral, total),
    negatifPct: toPercentage(negatif, total),
    averageRating,
  }
}
