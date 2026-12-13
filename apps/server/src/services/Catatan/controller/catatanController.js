import * as penjualanRepository from '../repositories/penjualanRepository.js'
import * as pengeluaranRepository from '../repositories/pengeluaranRepository.js'
import {
  flattenPengeluaranItems,
  flattenPenjualanItems,
} from '../utils/catatanFormatter.js'
import { validateDateRange } from '../../../utils/date.js'
import { calculateBalance, sortTransactionsDesc } from '../../../utils/transaction.js'
import response from '../../../utils/response.js'

export const getAllCatatan = async (req, res) => {
  const filter = req.validate ?? {}
  validateDateRange(filter.startDate, filter.endDate)

  const [penjualanList, pengeluaranList] = await Promise.all([
    penjualanRepository.findAllPenjualan(filter),
    pengeluaranRepository.findAllPengeluaran(filter),
  ])

  const pemasukanTotal = penjualanList.reduce((sum, p) => sum + p.totalTransaksi, 0)
  const pengeluaranTotal = pengeluaranList.reduce((sum, g) => sum + g.total, 0)

  const transactions = [
    ...flattenPenjualanItems(penjualanList),
    ...flattenPengeluaranItems(pengeluaranList),
  ].sort(sortTransactionsDesc)

  return response(res, 200, 'Daftar catatan berhasil diambil', {
    balance: calculateBalance(pemasukanTotal, pengeluaranTotal),
    transactions,
  })
}
