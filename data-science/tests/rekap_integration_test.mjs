/**
 * Uji integrasi skenario rekap dua bulan (Project Plan) + uji batas konteks chat.
 *
 * Skenario resmi:
 * - Bulan target (November 2026): pemasukan Rp20.000 (2x Soto ayam) + pengeluaran Rp10.000
 * - Bulan pembanding (Juli 2026): transaksi tambahan di bulan lain agar isolasi filter teruji
 * - Bandingkan hitungan manual vs API (/api/catatan, /api/dashboard) vs fungsi dasbor frontend vs Chat (/api/chat)
 * - Uji 10 pesan batas konteks (SYN-LK-175..179, SYN-LK-186..190) lewat POST /api/chat
 * - Bersihkan seluruh transaksi uji di blok finally agar database demo tetap bersih.
 *
 * Cara jalankan (PowerShell):
 *   $env:DASHBOARD_EMAIL="demo@agentris.com"; $env:DASHBOARD_PASSWORD="<password>"
 *   node data-science/tests/rekap_integration_test.mjs
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  computeBalance,
  computeTopMenus,
  computeTransactionHighlights,
} from '../../apps/client/src/utils/transactionStats.js'
import { buildDashboardChart } from '../../apps/client/src/utils/dashboardChart.js'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const PORT = Number(process.env.DASHBOARD_PORT || 3000)
const AI_PORT = Number(process.env.AI_SERVICE_PORT || 8000)
const API_BASE = `http://localhost:${PORT}/api`
const AI_BASE = `http://127.0.0.1:${AI_PORT}`
const AS_JSON = process.argv.includes('--json')

const OOC_IDS = [
  'SYN-LK-175', 'SYN-LK-176', 'SYN-LK-177', 'SYN-LK-178', 'SYN-LK-179',
  'SYN-LK-186', 'SYN-LK-187', 'SYN-LK-188', 'SYN-LK-189', 'SYN-LK-190',
]

let cookie = ''

async function apiFetch(route, { method = 'GET', body, expectedStatus } = {}) {
  const headers = { Accept: 'application/json' }
  if (cookie) headers.Cookie = cookie
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_BASE}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: 'error',
  })
  const json = await res.json().catch(() => ({}))
  if (expectedStatus !== undefined) {
    assert.equal(res.status, expectedStatus, `${method} ${route} -> ${res.status}: ${JSON.stringify(json)}`)
  }
  return { status: res.status, json, headers: res.headers }
}

async function login() {
  const email = process.env.DASHBOARD_EMAIL
  const password = process.env.DASHBOARD_PASSWORD
  assert.ok(email && password, 'Set DASHBOARD_EMAIL dan DASHBOARD_PASSWORD terlebih dahulu.')
  const res = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email, password },
    expectedStatus: 200,
  })
  cookie = res.headers.getSetCookie().map((s) => s.split(';')[0]).join('; ')
  assert.ok(cookie.includes('accessToken='), 'Cookie accessToken tidak ditemukan saat login')
}

function loadOocTestMessages() {
  const csvPath = path.join(REPO_ROOT, 'data-science', 'datasets', 'intent', 'intent_test.csv')
  const lines = fs.readFileSync(csvPath, 'utf-8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean)
  const out = []
  for (const line of lines.slice(1)) {
    // Simple RFC4180 CSV parser for 5 columns: id,text,intent,group_id,split
    const fields = []
    let cur = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"'
          i += 1
        } else if (ch === '"') {
          inQuotes = false
        } else {
          cur += ch
        }
      } else if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        fields.push(cur)
        cur = ''
      } else {
        cur += ch
      }
    }
    fields.push(cur)
    const [id, text, intent] = fields
    if (OOC_IDS.includes(id)) {
      out.push({ id, text, expectedIntent: intent })
    }
  }
  return out
}

const createdPenjualanIds = []
const createdPengeluaranIds = []

async function cleanup() {
  for (const id of createdPenjualanIds) {
    await apiFetch(`/penjualan/${id}`, { method: 'DELETE' }).catch(() => {})
  }
  for (const id of createdPengeluaranIds) {
    await apiFetch(`/pengeluaran/${id}`, { method: 'DELETE' }).catch(() => {})
  }
}

async function main() {
  const results = {
    scenario_rekap: {},
    chat_rekap: {},
    chat_write_flow: {},
    chat_ooc_10: [],
    cleanup: {},
  }

  await login()

  try {
    // 0. Pastikan bulan target (Nov 2026) & bulan pembanding (Jul 2026) kosong sebelum uji
    const preNov = await apiFetch('/catatan?startDate=2026-11-01&endDate=2026-11-30', { expectedStatus: 200 })
    const preJul = await apiFetch('/catatan?startDate=2026-07-01&endDate=2026-07-31', { expectedStatus: 200 })
    assert.equal(preNov.json.data.transactions.length, 0, 'November 2026 harus kosong sebelum uji')
    assert.equal(preJul.json.data.transactions.length, 0, 'Juli 2026 harus kosong sebelum uji')

    // Cari menu Soto ayam (Rp10.000) & Soto sapi (Rp15.000) dari database
    const menuRes = await apiFetch('/menus', { expectedStatus: 200 })
    const menus = menuRes.json.data.menus ?? menuRes.json.data
    const sotoAyam = menus.find((m) => m.name.toLowerCase() === 'soto ayam' || m.namaMenu?.toLowerCase() === 'soto ayam')
    const sotoSapi = menus.find((m) => m.name.toLowerCase() === 'soto sapi' || m.namaMenu?.toLowerCase() === 'soto sapi')
    assert.ok(sotoAyam && sotoSapi, 'Menu Soto ayam dan Soto sapi harus tersedia di katalog')
    const sotoAyamId = sotoAyam.id ?? sotoAyam.idMenu
    const sotoSapiId = sotoSapi.id ?? sotoSapi.idMenu

    // 1. Masukkan data uji bulan target (November 2026): Pemasukan Rp20.000 & Pengeluaran Rp10.000
    const novIn = await apiFetch('/penjualan', {
      method: 'POST',
      body: {
        tanggal: '2026-11-15',
        sumberPesanan: 'Umum',
        items: [{ menuId: sotoAyamId, quantity: 2 }],
      },
      expectedStatus: 201,
    })
    const novInId = novIn.json.data.id ?? novIn.json.data.idTransaksi
    createdPenjualanIds.push(novInId)

    const novOut = await apiFetch('/pengeluaran', {
      method: 'POST',
      body: {
        tanggal: '2026-11-15',
        kategori: 'Umum',
        items: [{ item: 'Uji bahan November', harga: 10000 }],
      },
      expectedStatus: 201,
    })
    const novOutItems = novOut.json.data.records ?? novOut.json.data.items ?? [novOut.json.data]
    for (const it of novOutItems) createdPengeluaranIds.push(it.id ?? it.idPengeluaran)

    // 2. Masukkan transaksi tambahan di bulan lain (Juli 2026): Pemasukan Rp15.000 & Pengeluaran Rp5.000
    const julIn = await apiFetch('/penjualan', {
      method: 'POST',
      body: {
        tanggal: '2026-07-15',
        sumberPesanan: 'Umum',
        items: [{ menuId: sotoSapiId, quantity: 1 }],
      },
      expectedStatus: 201,
    })
    const julInId = julIn.json.data.id ?? julIn.json.data.idTransaksi
    createdPenjualanIds.push(julInId)

    const julOut = await apiFetch('/pengeluaran', {
      method: 'POST',
      body: {
        tanggal: '2026-07-15',
        kategori: 'Umum',
        items: [{ item: 'Uji gas Juli', harga: 5000 }],
      },
      expectedStatus: 201,
    })
    const julOutItems = julOut.json.data.records ?? julOut.json.data.items ?? [julOut.json.data]
    for (const it of julOutItems) createdPengeluaranIds.push(it.id ?? it.idPengeluaran)

    // 3. Bandingkan hitungan manual vs API /catatan vs API /dashboard vs fungsi dasbor frontend untuk November 2026
    const expectedManual = { pemasukan: 20000, pengeluaran: 10000, selisih: 10000 }
    const novLedger = (await apiFetch('/catatan?startDate=2026-11-01&endDate=2026-11-30', { expectedStatus: 200 })).json.data
    const novDash = (await apiFetch('/dashboard?period=custom&startDate=2026-11-01&endDate=2026-11-30', { expectedStatus: 200 })).json.data

    const clientBalance = computeBalance(novLedger.transactions)
    const clientHighlights = computeTransactionHighlights(novLedger.transactions)
    const clientTopMenus = computeTopMenus(novLedger.transactions)
    const clientChart = buildDashboardChart(novLedger.transactions, 'custom', '2026-11-01', '2026-11-30')

    assert.deepEqual(novLedger.balance, expectedManual)
    assert.deepEqual(novDash.balance, expectedManual)
    assert.deepEqual(clientBalance, expectedManual)
    assert.equal(novDash.highlights.totalNota, 1)
    assert.equal(clientHighlights.totalNota, 1)
    assert.equal(clientChart.data.reduce((s, p) => s + p.pemasukan, 0), 20000)
    assert.equal(clientChart.data.reduce((s, p) => s + p.pengeluaran, 0), 10000)

    // Verifikasi isolasi bulan pembanding (Juli 2026) memakai harga resmi menu dari katalog
    const julPrice = Number(sotoSapi.price ?? sotoSapi.harga)
    const julDash = (await apiFetch('/dashboard?period=custom&startDate=2026-07-01&endDate=2026-07-31', { expectedStatus: 200 })).json.data
    assert.deepEqual(julDash.balance, { pemasukan: julPrice, pengeluaran: 5000, selisih: julPrice - 5000 })

    results.scenario_rekap = {
      status: 'PASS',
      bulan_target: '2026-11',
      bulan_pembanding: '2026-07',
      manual: expectedManual,
      api_catatan: novLedger.balance,
      api_dashboard: novDash.balance,
      frontend_dashboard: clientBalance,
      total_nota_november: novDash.highlights.totalNota,
      top_menu_november: clientTopMenus,
      isolasi_juli: julDash.balance,
    }

    // 4. Uji Rekap melalui AI Classifier (/classify) & ChatBot (/api/chat)
    const rekapPrompt = 'Berapa rekap pemasukan dan pengeluaran warung bulan November 2026?'
    const clsRes = await fetch(`${AI_BASE}/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: rekapPrompt }),
    })
    const clsJson = await clsRes.json()

    const chatRekapRes = await apiFetch('/chat', {
      method: 'POST',
      body: { text: rekapPrompt },
      expectedStatus: 200,
    })
    const chatReply = chatRekapRes.json.data?.reply ?? ''
    const hasExpectedNumbers = chatReply.includes('20.000') && chatReply.includes('10.000')

    results.chat_rekap = {
      prompt: rekapPrompt,
      ai_classify_status: clsRes.status,
      ai_classify: clsJson,
      chat_api_status: chatRekapRes.status,
      chat_reply: chatReply,
      confirmation: chatRekapRes.json.data?.confirmation ?? null,
      classifier_pass: clsJson.intent === 'rekap' && clsJson.perlu_konfirmasi === false,
      rekap_chat_end_to_end_pass: hasExpectedNumbers,
    }

    // 5. Uji alur pencatatan transaksi lewat chat (draf -> konfirmasi -> cek rekap bertambah -> cleanup)
    const chatWritePrompt = 'Tanggal 2026-11-20 beli es batu untuk warung 5000'
    const chatWriteRes = await apiFetch('/chat', {
      method: 'POST',
      body: { text: chatWritePrompt },
      expectedStatus: 200,
    })
    const conf = chatWriteRes.json.data?.confirmation
    if (conf?.actionId) {
      const confirmRes = await apiFetch('/chat/confirm', {
        method: 'POST',
        body: { actionId: conf.actionId, decision: 'approved' },
      })
      const chatResult = confirmRes.json.data?.result ?? {}
      const chatIds = []
      if (Array.isArray(chatResult.idPengeluaran)) {
        chatIds.push(...chatResult.idPengeluaran)
      } else if (chatResult.idPengeluaran) {
        chatIds.push(chatResult.idPengeluaran)
      }
      if (Array.isArray(chatResult.records)) {
        for (const r of chatResult.records) if (r.id ?? r.idPengeluaran) chatIds.push(r.id ?? r.idPengeluaran)
      }
      for (const id of chatIds) createdPengeluaranIds.push(id)
      const afterDash = (await apiFetch('/dashboard?period=custom&startDate=2026-11-01&endDate=2026-11-30', { expectedStatus: 200 })).json.data
      results.chat_write_flow = {
        prompt: chatWritePrompt,
        draft_created: true,
        action_id: conf.actionId,
        tool: conf.tool,
        confirm_status: confirmRes.status,
        saved_ids: chatIds,
        november_balance_after_chat: afterDash.balance,
        pass: confirmRes.status === 201 && afterDash.balance.pengeluaran === 15000 && afterDash.balance.selisih === 5000,
      }
    } else {
      results.chat_write_flow = {
        prompt: chatWritePrompt,
        draft_created: false,
        reply: chatWriteRes.json.data?.reply ?? '',
        pass: false,
      }
    }

    // 6. Uji 10 pesan batas konteks (SYN-LK-175..179, SYN-LK-186..190) lewat POST /api/chat
    const oocItems = loadOocTestMessages()
    for (const item of oocItems) {
      const r = await apiFetch('/chat', {
        method: 'POST',
        body: { text: item.text },
        expectedStatus: 200,
      })
      const reply = r.json.data?.reply ?? ''
      const confirmation = r.json.data?.confirmation ?? null
      const passed = r.status === 200 && confirmation === null && reply.toLowerCase().includes('hanya dapat membantu')
      results.chat_ooc_10.push({
        id: item.id,
        text: item.text,
        status: r.status,
        confirmation_null: confirmation === null,
        reply,
        pass: passed,
      })
    }
  } finally {
    await cleanup()
    const postNov = await apiFetch('/catatan?startDate=2026-11-01&endDate=2026-11-30', { expectedStatus: 200 })
    const postJul = await apiFetch('/catatan?startDate=2026-07-01&endDate=2026-07-31', { expectedStatus: 200 })
    results.cleanup = {
      november_remaining: postNov.json.data.transactions.length,
      juli_remaining: postJul.json.data.transactions.length,
      clean: postNov.json.data.transactions.length === 0 && postJul.json.data.transactions.length === 0,
    }
  }

  if (AS_JSON) {
    console.log(JSON.stringify(results, null, 2))
  } else {
    console.log('1. Skenario Rekap 2 Bulan (Nov Rp20.000/Rp10.000 vs Jul):', results.scenario_rekap.status)
    console.log('   Manual/API/Dashboard Nov:', results.scenario_rekap.api_dashboard)
    console.log('2. Rekap via AI Classifier:', results.chat_rekap.classifier_pass ? 'PASS' : 'FAIL', results.chat_rekap.ai_classify)
    console.log('   Rekap via Chat (/api/chat):', results.chat_rekap.rekap_chat_end_to_end_pass ? 'PASS' : 'BELUM TERSEDIA', '->', results.chat_rekap.chat_reply)
    console.log('3. Catat via Chat + Konfirmasi + Update Rekap:', results.chat_write_flow.pass ? 'PASS' : 'FAIL', results.chat_write_flow)
    console.log('4. Uji 10 Pesan Batas Konteks (/api/chat):', `${results.chat_ooc_10.filter((x) => x.pass).length}/10 PASS`)
    console.log('5. Pembersihan Data Uji:', results.cleanup.clean ? 'BERSIH' : 'PERLU CEK', results.cleanup)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
