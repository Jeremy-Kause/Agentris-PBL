import { computeBalance, computeTopMenus, computeTransactionHighlights } from './transactionStats.js'

// Only grouped totals leave the Agentris page. Keep IDs, names and cookies here.
export function buildAnalysisSummary(transactions) {
  const days = new Map()
  const channels = new Map()
  for (const item of transactions) {
    if (item.tipe !== 'pemasukan') continue
    const name = ['GoFood', 'ShopeeFood'].includes(item.namaPembeli) ? item.namaPembeli : 'Umum'
    days.set(item.tanggal, (days.get(item.tanggal) ?? 0) + item.totalHarga)
    channels.set(name, (channels.get(name) ?? 0) + item.totalHarga)
  }
  return {
    balance: computeBalance(transactions),
    highlights: computeTransactionHighlights(transactions),
    menus: computeTopMenus(transactions),
    days: Array.from(days, ([day, total]) => ({ day, total })).sort((a, b) => a.day.localeCompare(b.day)),
    channels: Array.from(channels, ([name, total]) => ({ name, total })),
  }
}
