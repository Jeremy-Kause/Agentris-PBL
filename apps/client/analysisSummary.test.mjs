import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAnalysisSummary } from './src/utils/analysisSummary.js'

const sale = {
  tipe: 'pemasukan', transaksiId: 'private-id', namaPembeli: 'private-name',
  tanggal: '2026-12-17', namaItem: 'Soto ayam', jumlah: 2, totalHarga: 20000,
}

test('two items share one receipt and expenses never count as sales', () => {
  const report = buildAnalysisSummary([
    sale,
    { ...sale, namaItem: 'Teh es', jumlah: 1, totalHarga: 3000 },
    { ...sale, tipe: 'pengeluaran', totalHarga: 10000 },
  ])
  assert.deepEqual(report.balance, { pemasukan: 23000, pengeluaran: 10000, selisih: 13000 })
  assert.equal(report.highlights.totalNota, 1)
  assert.equal(report.highlights.averageOrderValue, 23000)
  assert.equal(report.menus[0].sold, 2)
  assert.deepEqual(report.days, [{ day: sale.tanggal, total: 23000 }])
  assert.deepEqual(report.channels, [{ name: 'Umum', total: 23000 }])
  assert.doesNotMatch(JSON.stringify(report), /private-/)
})

test('a new response never inherits earlier sales', () => {
  assert.equal(buildAnalysisSummary([sale]).balance.selisih, 20000)
  assert.equal(buildAnalysisSummary([]).balance.selisih, 0)
  assert.equal(buildAnalysisSummary([{ ...sale, tipe: 'pengeluaran' }]).balance.selisih, -20000)
})
