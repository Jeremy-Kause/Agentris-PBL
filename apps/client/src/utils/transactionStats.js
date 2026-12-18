export function computeBalance(transactions = []) {
  const pemasukan = transactions
    .filter((item) => item.tipe === 'pemasukan')
    .reduce((sum, item) => sum + item.totalHarga, 0)
  const pengeluaran = transactions
    .filter((item) => item.tipe === 'pengeluaran')
    .reduce((sum, item) => sum + item.totalHarga, 0)

  return {
    pemasukan,
    pengeluaran,
    selisih: pemasukan - pengeluaran,
  }
}

export function computeTopMenus(transactions = [], limit = 5) {
  const map = new Map()

  transactions.forEach((item) => {
    if (item.tipe !== 'pemasukan') return
    const current = map.get(item.namaItem) ?? {
      name: item.namaItem,
      sold: 0,
      revenue: 0,
    }
    current.sold += item.jumlah
    current.revenue += item.totalHarga
    map.set(item.namaItem, current)
  })

  return Array.from(map.values())
    .sort(
      (a, b) =>
        b.sold - a.sold ||
        b.revenue - a.revenue ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .slice(0, limit)
}

// Menjawab PB-04 (hari dengan jumlah nota penjualan tertinggi) & ringkasan nota
export function computeTransactionHighlights(transactions = []) {
  const uniqueNotas = new Set()
  const notasByDate = new Map()
  let totalIncome = 0

  transactions.forEach((item) => {
    if (item.tipe !== 'pemasukan') return
    const notaId = item.transaksiId || item.id
    uniqueNotas.add(notaId)
    totalIncome += item.totalHarga

    if (item.tanggal) {
      if (!notasByDate.has(item.tanggal)) {
        notasByDate.set(item.tanggal, new Set())
      }
      notasByDate.get(item.tanggal).add(notaId)
    }
  })

  let maxDailyNota = 0
  notasByDate.forEach((notaSet) => {
    if (notaSet.size > maxDailyNota) {
      maxDailyNota = notaSet.size
    }
  })

  const busiestDates = []
  if (maxDailyNota > 0) {
    notasByDate.forEach((notaSet, tanggal) => {
      if (notaSet.size === maxDailyNota) {
        busiestDates.push(tanggal)
      }
    })
    busiestDates.sort()
  }

  const totalNota = uniqueNotas.size
  const averageOrderValue =
    totalNota > 0 ? Math.round(totalIncome / totalNota) : 0

  return {
    totalNota,
    averageOrderValue,
    maxDailyNota,
    busiestDates,
  }
}

export function menuBarPercent(sold, maxSold) {
  return maxSold > 0 ? Math.round((sold / maxSold) * 100) : 0
}
