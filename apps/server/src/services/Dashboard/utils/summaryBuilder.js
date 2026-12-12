import { formatDateOnly, formatTimeWib } from '../../../utils/date.js'
import { toPercentage } from '../../../utils/math.js'
import { calculateBalance, sortTransactionsDesc } from '../../../utils/transaction.js'

export const buildBalance = (penjualanRows, pengeluaranRows) => {
  const pemasukan = penjualanRows.reduce((sum, row) => sum + row.totalTransaksi, 0)
  const pengeluaran = pengeluaranRows.reduce((sum, row) => sum + row.total, 0)

  return calculateBalance(pemasukan, pengeluaran)
}

export const buildHighlights = (penjualanRows) => {
  const totalNota = penjualanRows.length
  const totalIncome = penjualanRows.reduce((sum, row) => sum + row.totalTransaksi, 0)
  const countByDate = new Map()

  for (const row of penjualanRows) {
    const tanggal = formatDateOnly(row.tanggal)
    countByDate.set(tanggal, (countByDate.get(tanggal) ?? 0) + 1)
  }

  let maxDailyNota = 0
  for (const count of countByDate.values()) {
    if (count > maxDailyNota) maxDailyNota = count
  }

  const busiestDates = []
  if (maxDailyNota > 0) {
    for (const [tanggal, count] of countByDate.entries()) {
      if (count === maxDailyNota) busiestDates.push(tanggal)
    }
    busiestDates.sort()
  }

  return {
    totalNota,
    averageOrderValue: totalNota > 0 ? Math.round(totalIncome / totalNota) : 0,
    maxDailyNota,
    busiestDates,
  }
}

export const buildTopMenus = (rows) => {
  return rows.map((row, index) => ({
    rank: index + 1,
    name: row.namaMenu,
    sold: row._sum?.jumlah ?? 0,
    revenue: row._sum?.subtotal ?? 0,
  }))
}

export const buildRecentTransactions = (penjualanItems, pengeluaranItems, limit = 5) => {
  const pemasukan = penjualanItems.map((item) => ({
    id: item.idDetail,
    transaksiId: item.idTransaksi,
    tanggal: formatDateOnly(item.penjualan.tanggal),
    jam: formatTimeWib(item.penjualan.createdAt),
    namaItem: item.namaMenu,
    jumlah: item.jumlah,
    totalHarga: item.subtotal,
    tipe: 'pemasukan',
    createdAt: item.penjualan.createdAt,
  }))

  const pengeluaran = pengeluaranItems.map((item) => ({
    id: item.idPengeluaran,
    transaksiId: item.idPengeluaran,
    tanggal: formatDateOnly(item.tanggal),
    jam: formatTimeWib(item.createdAt),
    namaItem: item.namaItem,
    jumlah: 1,
    totalHarga: item.total,
    tipe: 'pengeluaran',
    createdAt: item.createdAt,
  }))

  return [...pemasukan, ...pengeluaran].sort(sortTransactionsDesc).slice(0, limit)
}

export const buildSentiment = (rows) => {
  let total = 0
  let positif = 0
  let negatif = 0
  let netral = 0

  for (const row of rows) {
    const count = row._count?._all ?? 0
    total += count
    if (row.sentimen === 'positif') positif += count
    else if (row.sentimen === 'negatif') negatif += count
    else if (row.sentimen === 'netral') netral += count
  }

  return {
    total,
    positif,
    negatif,
    netral,
    belumDianalisis: total - positif - negatif - netral,
    positifPct: toPercentage(positif, total),
    negatifPct: toPercentage(negatif, total),
    netralPct: toPercentage(netral, total),
  }
}
