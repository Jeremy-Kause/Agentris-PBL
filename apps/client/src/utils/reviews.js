// Kode sumber mengikuti API (/api/ulasan); label dipakai untuk tampilan.
export const REVIEW_SOURCES = [
  { value: 'google_maps', label: 'Google Maps' },
  { value: 'gofood', label: 'GoFood' },
  { value: 'shopeefood', label: 'ShopeeFood' },
  { value: 'manual', label: 'Manual' },
]

export const SOURCE_OPTIONS = REVIEW_SOURCES

export const SOURCE_FILTER_OPTIONS = [
  { label: 'Semua Sumber', value: 'semua' },
  ...REVIEW_SOURCES,
]

export function getSourceLabel(value) {
  return REVIEW_SOURCES.find((source) => source.value === value)?.label ?? value
}

function toPct(count, total) {
  return total > 0 ? Math.round((count / total) * 100) : 0
}

export function computeSentimentSummary(reviews = []) {
  const total = reviews.length
  const positif = reviews.filter((r) => r.sentimen === 'positif').length
  const negatif = reviews.filter((r) => r.sentimen === 'negatif').length
  const netral = reviews.filter((r) => r.sentimen === 'netral').length

  return {
    total,
    positif,
    negatif,
    netral,
    belumDianalisis: total - positif - negatif - netral,
    positifPct: toPct(positif, total),
    negatifPct: toPct(negatif, total),
  }
}

// Ulasan netral / belum dilabeli AI tidak punya kartu sendiri, jadi disebutkan
// agar persentase positif + negatif yang < 100% tidak membingungkan.
export function getUnlabeledSentimentNote({ netral = 0, belumDianalisis = 0 } = {}) {
  const parts = []
  if (belumDianalisis > 0) {
    parts.push(`${belumDianalisis} ulasan belum dianalisis AI`)
  }
  if (netral > 0) {
    parts.push(`${netral} ulasan netral`)
  }
  return parts.length > 0 ? parts.join(' · ') : null
}
