import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { menuBarPercent, computeBalance, computeTopMenus, computeTransactionHighlights } from '../../apps/client/src/utils/transactionStats.js'
import { buildDashboardChart } from '../../apps/client/src/utils/dashboardChart.js'
import { resolvePeriodBounds, filterItemsByPeriod } from '../../apps/client/src/utils/periodFilter.js'
import { resolvePeriodRange } from '../../apps/server/src/services/Dashboard/utils/periodResolver.js'
import { buildChart } from '../../apps/server/src/services/Dashboard/utils/chartBuilder.js'
import { buildBalance, buildHighlights } from '../../apps/server/src/services/Dashboard/utils/summaryBuilder.js'

const reference = fileURLToPath(new URL('./dashboard_reference.py', import.meta.url))
const { items, cases } = JSON.parse(execFileSync('python', [reference], { maxBuffer: 4_000_000 }))
const live = process.argv.includes('--api')
const port = Number(process.env.DASHBOARD_PORT || 3000)
const base = 'http://localhost:' + port + '/api/'
let cookie

async function request(path, status = 200) {
  const res = await fetch(base + path, { headers: { cookie }, redirect: 'error' })
  assert.equal(res.status, status, path)
  return (await res.json()).data
}

async function login() {
  const { DASHBOARD_EMAIL: email, DASHBOARD_PASSWORD: password } = process.env
  assert.ok(email && password, 'Isi DASHBOARD_EMAIL dan DASHBOARD_PASSWORD akun demo lokal')
  const res = await fetch(base + 'auth/login', {
    method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(res.status, 200)
  cookie = res.headers.getSetCookie().map(s => s.split(';')[0]).join('; ')
  for (const query of ['startDate=2026-02-30&endDate=2026-03-01',
    'startDate=2026-08-02&endDate=2026-08-01', 'startDate=2026-08-01']) {
    await request('dashboard?period=custom&' + query, 400)
  }
}

function checkChart(rows, type, expected) {
  assert.equal(type, expected.kind)
  const values = rows.map(r => [r.pemasukan, r.pengeluaran])
  if (expected.start === expected.end) {
    assert.equal(rows.length, expected.balance.pemasukan || expected.balance.pengeluaran ? 4 : 0)
    for (const i of [0, 1]) {
      assert.equal(values.reduce((sum, pair) => sum + pair[i], 0), expected.points[expected.start][i])
    }
  } else {
    assert.deepEqual(rows.map(r => r.key ?? r.tanggal ?? r.monthKey), Object.keys(expected.points))
    assert.deepEqual(values, Object.values(expected.points))
  }
}

function checkClient(rows, expected) {
  assert.deepEqual(computeBalance(rows), expected.balance)
  assert.deepEqual(computeTransactionHighlights(rows), expected.highlights)
  assert.deepEqual(computeTopMenus(rows), expected.top)
  const chart = buildDashboardChart(rows, 'custom', expected.start, expected.end)
  checkChart(chart.data, chart.type, expected)
  return chart.data.map(r => [r.pemasukan, r.pengeluaran])
}

function checkServer(rows, filter, expected) {
  const receipts = new Map()
  const costs = []
  for (const row of rows) {
    const tanggal = new Date(row.tanggal)
    const createdAt = tanggal
    if (row.tipe === 'pengeluaran') costs.push({ tanggal, createdAt, total: row.totalHarga })
    else {
      const id = row.transaksiId
      const nota = receipts.get(id) ?? { tanggal, createdAt, totalTransaksi: 0 }
      nota.totalTransaksi += row.totalHarga
      receipts.set(id, nota)
    }
  }
  const sales = [...receipts.values()]
  assert.deepEqual(buildBalance(sales, costs), expected.balance)
  assert.deepEqual(buildHighlights(sales), expected.highlights)
  const chart = buildChart({ ...filter, penjualanRows: sales, pengeluaranRows: costs })
  checkChart(chart.series, chart.type, expected)
}

async function checkApi(filter, expected, rows) {
  const query = new URLSearchParams(filter)
  const dashboard = await request('dashboard?' + query)
  query.delete('period')
  const ledger = await request('catatan?' + query)
  assert.deepEqual(dashboard.filter, filter)
  assert.deepEqual(dashboard.balance, expected.balance)
  assert.deepEqual(ledger.balance, expected.balance)
  assert.equal(ledger.transactions.length, rows.length)
  const byId = new Map(rows.map(row => [row.id, row]))
  for (const entry of ledger.transactions) {
    const original = byId.get(entry.id)
    assert.ok(original, 'ID tidak dikenal atau ganda: ' + entry.id)
    for (const key of Object.keys(original)) assert.equal(entry[key], original[key], entry.id + ' ' + key)
    byId.delete(entry.id)
  }
  assert.equal(byId.size, 0)
  assert.deepEqual(dashboard.highlights, expected.highlights)
  assert.deepEqual(dashboard.topMenus, expected.top.map((r, i) => ({ ...r, rank: i + 1 })))
  const points = checkClient(ledger.transactions, expected)
  checkChart(dashboard.chart.series, dashboard.chart.type, expected)
  assert.deepEqual(dashboard.chart.series.map(r => [r.pemasukan, r.pengeluaran]), points)
}

function calendarMonths() {
  const months = [
    ['2024-02-15T08:00:00Z', '2024-02', 29],
    ['2026-02-28T16:59:59Z', '2026-02', 28],
    ['2026-02-28T17:00:00Z', '2026-03', 31],
    ['2026-04-12T08:00:00Z', '2026-04', 30],
    ['2026-12-31T16:59:59Z', '2026-12', 31],
    ['2026-12-31T17:00:00Z', '2027-01', 31],
  ]
  for (const [instant, month, days] of months) {
    const now = new Date(instant)
    const period = 'bulan'
    const start = month + '-01'
    const end = month + '-' + days
    const filter = { period, startDate: start, endDate: end }
    assert.deepEqual(resolvePeriodBounds(period, '', '', now), { start, end })
    assert.deepEqual(resolvePeriodRange({ period }, now), filter)
    const rows = [
      { tanggal: start, tipe: 'pemasukan', totalHarga: 10000 },
      { tanggal: end, tipe: 'pengeluaran', totalHarga: 3500 },
    ]
    const web = buildDashboardChart(rows, period, start, end)
    const api = buildChart({
      ...filter,
      penjualanRows: [{ tanggal: new Date(start), totalTransaksi: 10000 }],
      pengeluaranRows: [{ tanggal: new Date(end), total: 3500 }],
    })
    for (const points of [web.data, api.series]) {
      assert.equal(points.length, days)
      assert.equal(points[0].pemasukan, 10000)
      assert.equal(points.at(-1).pengeluaran, 3500)
      assert.equal(points.reduce((sum, p) => sum + p.pemasukan - p.pengeluaran, 0), 6500)
    }
  }
}

function boundaries() {
  const now = new Date('2026-12-31T17:00:00Z')
  for (const [period, start] of Object.entries({
    hari: '2027-01-01', minggu: '2026-12-26', tahun: '2027-01-01',
  })) {
    const end = '2027-01-01'
    assert.deepEqual(resolvePeriodBounds(period, '', '', now), { start, end })
    assert.deepEqual(resolvePeriodRange({ period }, now), { period, startDate: start, endDate: end })
  }
  const day = '2024-02-29'
  const rows = ['00:00','10:59','11:00','14:59','15:00','17:59','18:00','23:59']
    .map((jam, i) => ({ jam, tanggal: day, tipe: 'pemasukan', totalHarga: 2 ** i, id: i + 1 }))
  const sales = rows.map(r => ({ createdAt: new Date(day + 'T' + r.jam + ':00+07:00'), totalTransaksi: r.totalHarga }))
  const api = buildChart({ period: 'hari', startDate: day, endDate: day, penjualanRows: sales, pengeluaranRows: [] })
  for (const series of [api.series, buildDashboardChart(rows, 'hari', day, day).data]) {
    assert.deepEqual(series.map(r => r.pemasukan), [3, 12, 48, 192])
  }
  assert.equal(computeTransactionHighlights(rows.slice(0, 2)).averageOrderValue, 2)
  assert.equal(buildHighlights(sales.slice(0, 2).map(s => ({ ...s, tanggal: new Date(day) }))).averageOrderValue, 2)
  assert.equal(computeBalance([{ tipe: 'pengeluaran', totalHarga: 500 }]).selisih, -500)
  assert.equal(buildBalance([], [{ total: 500 }]).selisih, -500)
}

calendarMonths()
boundaries()
assert.equal(menuBarPercent(327, 350), 93)
assert.equal(menuBarPercent(350, 350), 100)
assert.equal(menuBarPercent(0, 0), 0)
assert.deepEqual(computeBalance(items), { pemasukan: 26490000, pengeluaran: 10622000, selisih: 15868000 })
assert.equal(computeTransactionHighlights(items).totalNota, 1148)
if (live) await login()
for (const expected of cases) {
  const filter = { period: 'custom', startDate: expected.start, endDate: expected.end }
  try {
    const rows = filterItemsByPeriod(items, filter)
    checkClient(rows, expected)
    checkServer(rows, filter, expected)
    if (live) await checkApi(filter, expected, rows)
  } catch (error) {
    console.error(filter)
    throw error
  }
}
console.log('Lulus:', cases.length, 'periode,', items.length, 'baris.', live ? 'API lokal teruji.' : 'Tanpa API.')
