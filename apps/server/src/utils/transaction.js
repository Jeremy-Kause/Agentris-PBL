export const calculateBalance = (pemasukan, pengeluaran) => ({
  pemasukan,
  pengeluaran,
  selisih: pemasukan - pengeluaran,
})

export const sortTransactionsDesc = (a, b) => {
  if (b.tanggal !== a.tanggal) {
    return b.tanggal.localeCompare(a.tanggal)
  }
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
}
