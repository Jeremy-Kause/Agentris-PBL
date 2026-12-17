// Kanal / sumber transaksi resmi: sumberPesanan (pemasukan) dan kategori (pengeluaran).
export const CHANNELS = ['Umum', 'GoFood', 'ShopeeFood']

export const DEFAULT_CHANNEL = CHANNELS[0]

export const CHANNEL_OPTIONS = CHANNELS.map((channel) => ({
  label: channel,
  value: channel,
}))

export const CHANNEL_FILTER_OPTIONS = [
  { label: 'Semua Kanal', value: 'semua' },
  ...CHANNEL_OPTIONS,
]

export function normalizeChannel(value) {
  const match = CHANNELS.find(
    (channel) => channel.toLowerCase() === String(value ?? '').trim().toLowerCase(),
  )
  return match ?? DEFAULT_CHANNEL
}
