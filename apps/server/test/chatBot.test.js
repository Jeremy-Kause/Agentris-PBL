import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { randomBytes } from 'node:crypto'

import {
  AIChatClientError,
  sendChatToAI,
} from '../src/services/ChatBot/utils/aiChatClient.js'
import { analyzeSentiment } from '../src/services/Ulasan/utils/sentimentClient.js'
import { createChatMessageHandlers } from '../src/services/ChatBot/controller/chatMessageController.js'
import { createChatConfirmationHandlers } from '../src/services/ChatBot/controller/chatConfirmationController.js'
import { createChatToolsHandlers } from '../src/services/ChatBot/controller/chatToolsController.js'
import {
  DRAFT_TTL_MS,
  describeDraft,
  editableFields,
} from '../src/services/ChatBot/utils/draftFormatter.js'
import { executeReadTool } from '../src/services/ChatBot/utils/readToolExecutor.js'
import { getToolsManifest } from '../src/services/ChatBot/utils/toolRegistry.js'
import { InvariantError } from '../src/exceptions/index.js'
import { authenticateInternalApiKey } from '../src/middlewares/internalAuth.js'
import errorHandler from '../src/middlewares/error.js'
import chatBotRoutes from '../src/services/ChatBot/routes/index.js'

const OWNER = { id: 'USR-001', role: 'owner' }
const mockKey = randomBytes(32).toString('hex')
const STAFF = { id: 'USR-002', role: 'staff' }

const EXPENSE_CALL = {
  type: 'tool_call',
  reply: 'Mohon konfirmasi catatan pengeluaran berikut.',
  intent: 'pengeluaran',
  confidence: 0.92,
  tool: {
    name: 'create_pengeluaran',
    arguments: {
      tanggal: '2026-12-18',
      items: [{ item: 'Ayam 2 kg', harga: 74000 }],
    },
  },
}

const MENUS = [
  { idMenu: 'M-SOTO', namaMenu: 'Soto Ayam', kategori: 'Soto', harga: 10000 },
  { idMenu: 'M-LELE', namaMenu: 'Penyetan Lele', kategori: 'Penyetan', harga: 15000 },
  { idMenu: 'M-TEH', namaMenu: 'Teh Es', kategori: 'Minuman', harga: 3000 },
]

const incomeCall = (items, unmatchedItems, sumberPesanan = 'GoFood') => ({
  type: 'tool_call',
  reply: 'Mohon konfirmasi catatan pemasukan berikut.',
  intent: 'pemasukan',
  confidence: 0.9,
  tool: {
    name: 'create_penjualan',
    arguments: { tanggal: '2026-12-18', sumberPesanan, items },
  },
  ...(unmatchedItems && { unmatchedItems }),
})

// AI Service tiruan: perilakunya ditentukan oleh isi pesan.
const mockAI = http.createServer(async (req, res) => {
  let body = ''
  for await (const chunk of req) body += chunk
  const { text } = JSON.parse(body)

  const send = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }

  if (req.headers['x-api-key'] !== mockKey) return send(401, {})
  if (req.url === '/sentiment') {
    return send(200, { results: [{ id: 'U1', sentiment: 'positif', confidence: 0.9 }] })
  }

  switch (text) {
    case 'lambat':
      setTimeout(() => send(200, { type: 'reply', reply: 'Telat' }), 400)
      return
    case 'kuota':
      return send(429, {
        error: { code: 'QUOTA_EXCEEDED', message: 'Kuota habis' },
      })
    case 'rusak':
      return send(503, {
        error: { code: 'INTERNAL_ERROR', message: 'Gangguan' },
      })
    case 'aneh':
      return send(200, { type: 'lain' })
    case 'belanja':
      return send(200, EXPENSE_CALL)
    case 'jual':
      return send(
        200,
        incomeCall(
          [{ menuId: 'M-SOTO', quantity: 2 }],
          [{ name: 'penyetan lele', quantity: 1 }],
        ),
      )
    case 'jual umum':
      return send(
        200,
        incomeCall([{ menuId: 'M-SOTO', quantity: 2 }], undefined, 'Umum'),
      )
    case 'jual asing':
      return send(200, incomeCall([], [{ name: 'nasi kucing', quantity: 3 }]))
    case 'jual rusak':
      return send(200, incomeCall([], [{ name: 'nasi kucing', quantity: 0 }]))
    default:
      return send(200, {
        type: 'reply',
        reply: 'Halo! Ada yang bisa dibantu?',
        intent: 'di_luar_konteks',
        confidence: 0.91,
      })
  }
})

let aiUrl

before(async () => {
  await new Promise((resolve) => mockAI.listen(0, '127.0.0.1', resolve))
  aiUrl = `http://127.0.0.1:${mockAI.address().port}`
  process.env.AI_SERVICE_URL = aiUrl
  process.env.AI_INTERNAL_API_KEY = mockKey
})

after(() => {
  mockAI.closeAllConnections()
  mockAI.close()
})

const withTimeout = async (timeoutMs, fn) => {
  const previous = process.env.AI_SERVICE_TIMEOUT_MS
  process.env.AI_SERVICE_TIMEOUT_MS = String(timeoutMs)
  try {
    return await fn()
  } finally {
    if (previous === undefined) delete process.env.AI_SERVICE_TIMEOUT_MS
    else process.env.AI_SERVICE_TIMEOUT_MS = previous
  }
}

function createRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

// Meniru perilaku Express 5 yang meneruskan error handler async ke middleware errorHandler.
async function invokeHandler(handler, req) {
  const res = createRes()
  let thrownError = null

  try {
    await handler(req, res)
  } catch (error) {
    thrownError = error
    const originalError = console.error
    console.error = () => {}
    try {
      errorHandler(error, req, res, () => {})
    } finally {
      console.error = originalError
    }
  }

  return { res, thrownError }
}

// Pengganti tabel chat_logs dan repository di memori.
function createStore() {
  const logs = []
  const saved = []
  let seq = 0n
  let clock = Date.parse('2026-12-18T03:00:00.000Z')

  const deps = {
    now: () => clock,
    async createChatLog(data) {
      if (data.actionId && logs.some((log) => log.actionId === data.actionId)) {
        throw Object.assign(new Error('duplikat'), { code: 'P2002' })
      }
      seq += 1n
      const log = {
        id: seq,
        actionId: null,
        intent: null,
        confidence: null,
        responseType: 'reply',
        statusKonfirmasi: 'none',
        draftPayload: null,
        refTransaksiId: null,
        status: 'sukses',
        kodeError: null,
        durasiMs: null,
        createdAt: new Date(clock),
        ...data,
      }
      logs.push(log)
      return log
    },
    async findChatByActionId(actionId) {
      return logs.find((log) => log.actionId === actionId) ?? null
    },
    async updateChatConfirmationStatus(actionId, fromStatus, toStatus, data = {}) {
      const log = logs.find(
        (item) => item.actionId === actionId && item.statusKonfirmasi === fromStatus,
      )
      if (!log) return false
      Object.assign(log, data, { statusKonfirmasi: toStatus })
      return true
    },
    async findChatHistory(userId, { skip, take }) {
      return logs
        .filter((log) => log.userId === userId)
        .sort((a, b) => b.createdAt - a.createdAt || Number(b.id - a.id))
        .slice(skip, skip + take)
    },
    async countChatLogs(userId) {
      return logs.filter((log) => log.userId === userId).length
    },
    async createPengeluaran(records) {
      saved.push(...records)
      return records
    },
    async findActiveMenusByIds(ids) {
      return MENUS.filter((menu) => ids.includes(menu.idMenu))
    },
    async createPenjualan(record) {
      saved.push(record)
      return record
    },
  }

  return {
    logs,
    saved,
    deps,
    advance(ms) {
      clock += ms
    },
  }
}

async function send(store, text, user = OWNER) {
  const { sendMessage } = createChatMessageHandlers(store.deps)
  return invokeHandler(sendMessage, { user, body: { text } })
}

async function confirm(store, actionId, decision, user = OWNER, payload) {
  const { confirmAction } = createChatConfirmationHandlers(store.deps)
  return invokeHandler(confirmAction, {
    user,
    body: { actionId, decision, payload },
  })
}

const expectAIError = (code) => (error) =>
  error instanceof AIChatClientError && error.code === code

test('klien sentimen mengirim X-API-Key ke AI Service', async () => {
  const result = await analyzeSentiment([{ idUlasan: 'U1', isiUlasan: 'Enak' }])
  assert.deepEqual(result.get('U1'), { sentimen: 'positif', confidence: 0.9 })
})

describe('aiChatClient', () => {
  const input = { text: 'halo', referenceDate: '2026-12-18', userRole: 'owner' }

  test('meneruskan respons AI beserta intent', async () => {
    const data = await sendChatToAI(input)
    assert.equal(data.type, 'reply')
    assert.equal(data.intent, 'di_luar_konteks')
  })

  test('AI lebih lambat dari batas waktu menjadi AI_TIMEOUT', async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: 'lambat' }, { timeoutMs: 100 }),
      expectAIError('AI_TIMEOUT'),
    )
  })

  test('HTTP 429 dari AI menjadi AI_QUOTA_EXCEEDED', async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: 'kuota' }),
      expectAIError('AI_QUOTA_EXCEEDED'),
    )
  })

  test('HTTP 5xx dan respons tidak dikenal menjadi AI_UNAVAILABLE', async () => {
    await assert.rejects(
      sendChatToAI({ ...input, text: 'rusak' }),
      expectAIError('AI_UNAVAILABLE'),
    )
    await assert.rejects(
      sendChatToAI({ ...input, text: 'aneh' }),
      expectAIError('AI_UNAVAILABLE'),
    )
  })

  test('AI mati menjadi AI_UNAVAILABLE', async () => {
    const closed = http.createServer()
    await new Promise((resolve) => closed.listen(0, '127.0.0.1', resolve))
    const { port } = closed.address()
    await new Promise((resolve) => closed.close(resolve))

    process.env.AI_SERVICE_URL = `http://127.0.0.1:${port}`
    try {
      await assert.rejects(sendChatToAI(input), expectAIError('AI_UNAVAILABLE'))
    } finally {
      process.env.AI_SERVICE_URL = aiUrl
    }
  })

  test('AI_INTERNAL_API_KEY kosong menjadi AI_UNAVAILABLE', async () => {
    const previous = process.env.AI_INTERNAL_API_KEY
    delete process.env.AI_INTERNAL_API_KEY
    try {
      await assert.rejects(sendChatToAI(input), expectAIError('AI_UNAVAILABLE'))
    } finally {
      process.env.AI_INTERNAL_API_KEY = previous
    }
  })
})

describe('authenticateInternalApiKey', () => {
  const createInternalReq = (apiKey) => ({
    get(header) {
      return header.toLowerCase() === 'x-api-key' ? apiKey : undefined
    },
  })

  const runAuth = (apiKey) => {
    const req = createInternalReq(apiKey)
    const res = createRes()
    let nextCalled = false

    try {
      authenticateInternalApiKey(req, res, () => {
        nextCalled = true
      })
    } catch (error) {
      errorHandler(error, req, res, () => {})
    }

    return { res, nextCalled }
  }

  test('menolak 503 ketika AI_INTERNAL_API_KEY belum dikonfigurasi', () => {
    const previous = process.env.AI_INTERNAL_API_KEY
    delete process.env.AI_INTERNAL_API_KEY
    try {
      const { res, nextCalled } = runAuth(mockKey)
      assert.equal(nextCalled, false)
      assert.equal(res.statusCode, 503)
      assert.equal(res.body.status, 'error')
    } finally {
      process.env.AI_INTERNAL_API_KEY = previous
    }
  })

  test('menolak 401 ketika header X-API-Key kosong atau salah', () => {
    const missing = runAuth(undefined)
    assert.equal(missing.nextCalled, false)
    assert.equal(missing.res.statusCode, 401)
    assert.equal(missing.res.body.status, 'fail')

    const invalid = runAuth('salah-kunci')
    assert.equal(invalid.nextCalled, false)
    assert.equal(invalid.res.statusCode, 401)
    assert.equal(invalid.res.body.status, 'fail')
  })

  test('memanggil next() ketika X-API-Key valid', () => {
    const { res, nextCalled } = runAuth(mockKey)
    assert.equal(nextCalled, true)
    assert.equal(res.statusCode, null)
  })
})

describe('POST /api/chat', () => {
  test('balasan biasa tersimpan satu baris dengan intent, status, dan durasi', async () => {
    const store = createStore()
    const { res } = await send(store, 'halo')

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.reply, 'Halo! Ada yang bisa dibantu?')
    assert.equal(store.logs.length, 1)

    const [log] = store.logs
    assert.equal(log.userId, OWNER.id)
    assert.equal(log.pesanUser, 'halo')
    assert.equal(log.intent, 'di_luar_konteks')
    assert.equal(log.confidence, 0.91)
    assert.equal(log.responseType, 'reply')
    assert.equal(log.status, 'sukses')
    assert.equal(log.balasanAi, 'Halo! Ada yang bisa dibantu?')
    assert.equal(typeof log.durasiMs, 'number')
  })

  test('draft transaksi disimpan di chat_logs dengan status pending', async () => {
    const store = createStore()
    const { res } = await send(store, 'belanja')
    const { confirmation } = res.body.data

    assert.equal(res.statusCode, 200)
    assert.match(confirmation.actionId, /^ACT-[0-9A-Z]{8}$/)
    assert.equal(confirmation.status, 'pending')
    assert.equal(confirmation.title, 'Tambah catatan pengeluaran?')

    const [log] = store.logs
    assert.equal(log.actionId, confirmation.actionId)
    assert.equal(log.intent, 'pengeluaran')
    assert.equal(log.responseType, 'confirmation')
    assert.equal(log.statusKonfirmasi, 'pending')
    assert.equal(log.draftPayload.tool, 'create_pengeluaran')
    assert.equal(log.draftPayload.payload.total, 74000)
  })

  test('AI timeout: 504 AI_TIMEOUT dan tercatat gagal', async () => {
    const store = createStore()
    const { res } = await withTimeout(100, () => send(store, 'lambat'))

    assert.equal(res.statusCode, 504)
    assert.equal(res.body.status, 'error')
    assert.equal(res.body.data.code, 'AI_TIMEOUT')
    assert.doesNotMatch(res.body.message, /AI Service|HTTP|ms\b/)

    const [log] = store.logs
    assert.equal(log.status, 'gagal')
    assert.equal(log.kodeError, 'AI_TIMEOUT')
    assert.equal(log.responseType, 'error')
    assert.equal(log.balasanAi, res.body.message)
  })

  test('kuota AI habis: 503 AI_QUOTA_EXCEEDED dan tercatat', async () => {
    const store = createStore()
    const { res } = await send(store, 'kuota')

    assert.equal(res.statusCode, 503)
    assert.equal(res.body.status, 'error')
    assert.equal(res.body.data.code, 'AI_QUOTA_EXCEEDED')
    assert.equal(store.logs[0].kodeError, 'AI_QUOTA_EXCEEDED')
  })

  test('AI bermasalah: 503 AI_UNAVAILABLE dan tercatat', async () => {
    const store = createStore()
    const { res } = await send(store, 'rusak')

    assert.equal(res.statusCode, 503)
    assert.equal(res.body.status, 'error')
    assert.equal(res.body.data.code, 'AI_UNAVAILABLE')
    assert.equal(store.logs[0].status, 'gagal')
  })

  test('error lain diteruskan ke error handler dan tetap tercatat', async () => {
    const store = createStore()
    store.deps.sendChatToAI = async () => {
      throw new Error('bug')
    }
    const { res, thrownError } = await send(store, 'halo')

    assert.equal(thrownError?.message, 'bug')
    assert.equal(res.statusCode, 500)
    assert.equal(res.body.status, 'error')
    assert.equal(store.logs[0].kodeError, 'SERVER_ERROR')
  })

  test('gagal menulis log tidak menggagalkan balasan', async () => {
    const store = createStore()
    store.deps.createChatLog = async () => {
      throw new Error('database mati')
    }
    const originalError = console.error
    console.error = () => {}
    try {
      const { res } = await send(store, 'halo')
      assert.equal(res.statusCode, 200)
    } finally {
      console.error = originalError
    }
  })
})

describe('POST /api/chat/confirm', () => {
  test('setuju: transaksi tersimpan, status approved, dan tidak bisa diulang', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'belanja')).res.body.data.confirmation

    const first = await confirm(store, actionId, 'approved')
    assert.equal(first.res.statusCode, 201)
    assert.equal(first.res.body.data.status, 'approved')
    assert.equal(store.logs[0].statusKonfirmasi, 'approved')
    assert.match(store.logs[0].refTransaksiId, /^PG-/)

    const second = await confirm(store, actionId, 'approved')
    assert.equal(second.res.statusCode, 409)
  })

  test('batal: status rejected', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'belanja')).res.body.data.confirmation

    const { res } = await confirm(store, actionId, 'rejected')
    assert.equal(res.statusCode, 200)
    assert.equal(store.logs[0].statusKonfirmasi, 'rejected')
  })

  test('draft milik pengguna lain ditolak 403', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'belanja')).res.body.data.confirmation

    const { res } = await confirm(store, actionId, 'approved', STAFF)
    assert.equal(res.statusCode, 403)
    assert.equal(store.logs[0].statusKonfirmasi, 'pending')
  })

  test('draft lewat 15 menit atau tidak dikenal mendapat 404', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'belanja')).res.body.data.confirmation
    store.advance(DRAFT_TTL_MS)

    assert.equal((await confirm(store, actionId, 'approved')).res.statusCode, 404)
    assert.equal((await confirm(store, 'ACT-TIDAKADA', 'approved')).res.statusCode, 404)
    assert.equal(store.logs[0].statusKonfirmasi, 'pending')
  })
})

describe('Draft dengan menu tak dikenal dan draft hasil edit', () => {
  const editedIncome = {
    tanggal: '2026-12-18',
    sumberPesanan: 'GoFood',
    items: [
      { menuId: 'M-SOTO', quantity: 2 },
      { menuId: 'M-LELE', quantity: 1 },
    ],
    total: 35000,
  }

  test('menu tak dikenal ikut di draft dan ditandai', async () => {
    const store = createStore()
    const { res } = await send(store, 'jual')

    const { confirmation } = res.body.data
    assert.equal(confirmation.status, 'pending')
    assert.deepEqual(confirmation.payload.unknownItems, [
      { name: 'penyetan lele', quantity: 1 },
    ])
    assert.equal(confirmation.payload.total, 20000)
    assert.match(confirmation.description, /1x penyetan lele \(belum dikenali\)/)
  })

  test('semua menu tak dikenal tetap menjadi draft; data AI tidak valid dibalas teks', async () => {
    const store = createStore()
    const asing = (await send(store, 'jual asing')).res.body.data.confirmation
    assert.deepEqual(asing.payload.items, [])
    assert.equal(asing.payload.unknownItems[0].name, 'nasi kucing')

    const rusak = (await send(store, 'jual rusak')).res.body.data
    assert.equal(rusak.confirmation, null)
    assert.match(rusak.reply, /belum valid/)
  })

  test('tidak bisa disimpan selama masih ada menu tak dikenal', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'jual')).res.body.data.confirmation

    const tanpaEdit = await confirm(store, actionId, 'approved')
    assert.equal(tanpaEdit.res.statusCode, 400)
    assert.match(tanpaEdit.res.body.message, /belum dikenali/)

    const masihAda = await confirm(store, actionId, 'approved', OWNER, {
      ...editedIncome,
      unknownItems: [{ name: 'penyetan lele', quantity: 1 }],
    })
    assert.equal(masihAda.res.statusCode, 400)

    assert.equal(store.logs[0].statusKonfirmasi, 'pending')
    assert.equal(store.saved.length, 0)
  })

  test('hasil edit disimpan, draft AI asli tetap tercatat', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'jual')).res.body.data.confirmation

    const { res } = await confirm(store, actionId, 'approved', OWNER, editedIncome)
    assert.equal(res.statusCode, 201)
    assert.match(res.body.data.reply, /1x Penyetan Lele/)
    assert.equal(res.body.data.result.totalTransaksi, 35000)

    const [record] = store.saved
    assert.equal(record.totalTransaksi, 35000)
    assert.equal(record.sumberPesanan, 'GoFood')
    assert.equal(record.sumberData, 'chat')
    assert.equal(record.details.create.length, 2)

    const log = store.logs[0]
    assert.equal(log.statusKonfirmasi, 'approved')
    assert.equal(log.draftPayload.edited, true)
    assert.equal(log.draftPayload.payload.total, 35000)
    assert.equal(log.draftPayload.payload.unknownItems, undefined)
    assert.equal(log.draftPayload.originalPayload.unknownItems[0].name, 'penyetan lele')
    assert.match(log.draftPayload.summary, /^Catatan pemasukan \(Rp\s35\.000\)$/)
  })

  test('total berbeda dari hitungan server ditolak 409 dan draft tetap bisa disimpan', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'jual')).res.body.data.confirmation

    const salah = await confirm(store, actionId, 'approved', OWNER, {
      ...editedIncome,
      total: 30000,
    })
    assert.equal(salah.res.statusCode, 409)
    assert.equal(store.logs[0].statusKonfirmasi, 'pending')

    const benar = await confirm(store, actionId, 'approved', OWNER, editedIncome)
    assert.equal(benar.res.statusCode, 201)
  })

  test('isian tidak valid atau menu tidak tersedia ditolak 400 tanpa mengunci draft', async () => {
    const store = createStore()
    const { actionId } = (await send(store, 'jual')).res.body.data.confirmation

    const cases = [
      { ...editedIncome, items: [{ menuId: 'M-HAPUS', quantity: 1 }], total: 0 },
      { ...editedIncome, items: [{ menuId: 'M-SOTO', quantity: 0 }] },
      { ...editedIncome, items: [] },
      { ...editedIncome, sumberPesanan: 'Tokopedia' },
      { ...editedIncome, total: undefined },
    ]

    for (const payload of cases) {
      const { res } = await confirm(store, actionId, 'approved', OWNER, payload)
      assert.equal(res.statusCode, 400, JSON.stringify(payload))
    }

    assert.equal(store.logs[0].statusKonfirmasi, 'pending')
    assert.equal(store.saved.length, 0)
  })

  test('draft pengeluaran bisa diedit; tanpa perubahan tidak ditandai edited', async () => {
    const store = createStore()
    const first = (await send(store, 'belanja')).res.body.data.confirmation

    const edited = await confirm(store, first.actionId, 'approved', OWNER, {
      tanggal: '2026-12-17',
      kategori: 'Umum',
      items: [
        { item: 'Ayam 2 kg', harga: 70000 },
        { item: 'Gas elpiji', harga: 22000 },
      ],
      total: 92000,
    })
    assert.equal(edited.res.statusCode, 201)
    assert.deepEqual(
      store.saved.map((item) => [item.namaItem, item.total]),
      [['Ayam 2 kg', 70000], ['Gas elpiji', 22000]],
    )
    assert.equal(store.logs[0].draftPayload.edited, true)

    const second = (await send(store, 'belanja')).res.body.data.confirmation
    const unchanged = await confirm(store, second.actionId, 'approved', OWNER, {
      tanggal: '2026-12-18',
      kategori: 'Umum',
      items: [{ item: 'Ayam 2 kg', harga: 74000 }],
      total: 74000,
    })
    assert.equal(unchanged.res.statusCode, 201)
    assert.equal(store.logs[1].draftPayload.edited, undefined)
  })

  test('describeDraft & editableFields menampilkan dan mendeteksi edit sumberPesanan', async () => {
    const basePayload = {
      tanggal: '2026-12-18',
      sumberPesanan: 'Umum',
      items: [
        { menuId: 'M-SOTO', name: 'Soto Ayam', quantity: 2, price: 10000, subtotal: 20000 },
      ],
      total: 20000,
    }
    const changedPayload = { ...basePayload, sumberPesanan: 'GoFood' }

    assert.match(describeDraft('create_penjualan', basePayload).description, /Kanal: Umum$/)
    assert.match(describeDraft('create_penjualan', changedPayload).description, /Kanal: GoFood$/)
    assert.notEqual(
      editableFields('create_penjualan', basePayload),
      editableFields('create_penjualan', changedPayload),
    )

    const store = createStore()
    const { actionId } = (await send(store, 'jual umum')).res.body.data.confirmation

    const { res } = await confirm(store, actionId, 'approved', OWNER, {
      tanggal: '2026-12-18',
      sumberPesanan: 'GoFood',
      items: [{ menuId: 'M-SOTO', quantity: 2 }],
      total: 20000,
    })

    assert.equal(res.statusCode, 201)
    assert.equal(store.saved[0].sumberPesanan, 'GoFood')
    assert.equal(store.logs[0].draftPayload.edited, true)
    assert.equal(store.logs[0].draftPayload.originalPayload.sumberPesanan, 'Umum')
    assert.equal(store.logs[0].draftPayload.payload.sumberPesanan, 'GoFood')
    assert.match(store.logs[0].draftPayload.description, /Kanal: GoFood$/)
  })
})

describe('GET /api/chat/history', () => {
  test('riwayat milik pengguna, terbaru dulu, dengan pagination', async () => {
    const store = createStore()
    await send(store, 'halo')
    store.advance(1000)
    await send(store, 'belanja')
    store.advance(1000)
    await send(store, 'rusak')
    await send(store, 'halo', STAFF)

    const { getChatHistory } = createChatMessageHandlers(store.deps)
    const { res } = await invokeHandler(getChatHistory, {
      user: OWNER,
      validate: { page: 1, limit: 2 },
    })

    const { chats, pagination } = res.body.data
    assert.equal(res.statusCode, 200)
    assert.deepEqual(pagination, { page: 1, limit: 2, total: 3, totalPages: 2 })
    assert.deepEqual(
      chats.map((chat) => chat.pesanUser),
      ['rusak', 'belanja'],
    )
    assert.equal(chats[0].status, 'gagal')
    assert.equal(chats[0].kodeError, 'AI_UNAVAILABLE')
    assert.equal(typeof chats[0].id, 'string')
    assert.equal(chats[1].confirmation.status, 'pending')

    const page2 = await invokeHandler(getChatHistory, {
      user: OWNER,
      validate: { page: 2, limit: 2 },
    })
    assert.deepEqual(
      page2.res.body.data.chats.map((chat) => chat.pesanUser),
      ['halo'],
    )
  })

  test('draft pending yang kedaluwarsa tampil sebagai expired', async () => {
    const store = createStore()
    await send(store, 'belanja')
    store.advance(DRAFT_TTL_MS + 1)

    const { getChatHistory } = createChatMessageHandlers(store.deps)
    const { res } = await invokeHandler(getChatHistory, {
      user: OWNER,
      validate: { page: 1, limit: 20 },
    })
    assert.equal(res.body.data.chats[0].confirmation.status, 'expired')
  })
})

describe('readToolExecutor & chatToolsController', () => {
  test('getToolsManifest tidak lagi menyertakan get_recap dan memakai sumberPesanan', () => {
    const manifest = getToolsManifest()
    const names = manifest.tools.map((tool) => tool.name)
    assert.equal(names.includes('get_recap'), false)
    assert.deepEqual(names, [
      'get_menus',
      'get_transactions',
      'get_sentiment_summary',
      'create_penjualan',
      'create_pengeluaran',
    ])

    const createPenjualan = manifest.tools.find((t) => t.name === 'create_penjualan')
    assert.ok(createPenjualan.parameters.properties.sumberPesanan)
    assert.equal(createPenjualan.parameters.properties.namaPembeli, undefined)
  })

  test('get_menus mengembalikan daftar menu aktif sesuai filter', async () => {
    let receivedFilter = null
    const result = await executeReadTool(
      'get_menus',
      { search: 'Soto', kategori: 'Soto' },
      'staff',
      {
        findActiveMenus: async (filter) => {
          receivedFilter = filter
          return [MENUS[0]]
        },
      },
    )

    assert.deepEqual(receivedFilter, { search: 'Soto', kategori: 'Soto' })
    assert.deepEqual(result, {
      total: 1,
      menus: [{ id: 'M-SOTO', name: 'Soto Ayam', kategori: 'Soto', price: 10000 }],
    })
  })

  test('get_transactions meneruskan sumberData ke semua query dan mengintegrasikan findTopMenus', async () => {
    const calls = []
    const result = await executeReadTool(
      'get_transactions',
      { startDate: '2026-12-01', endDate: '2026-12-18', sumberData: 'chat', limit: 10 },
      'owner',
      {
        findAllPenjualan: async (filter) => {
          calls.push(['penjualan', filter])
          return [
            {
              idTransaksi: 'PJ-1',
              tanggal: new Date('2026-12-18T00:00:00.000Z'),
              createdAt: new Date('2026-12-18T05:00:00.000Z'),
              sumberPesanan: 'GoFood',
              totalTransaksi: 35000,
              details: [
                {
                  idDetail: 'PJ-1-01',
                  idMenu: 'M-SOTO',
                  namaMenu: 'Soto Ayam',
                  jumlah: 2,
                  hargaSatuan: 10000,
                  subtotal: 20000,
                },
                {
                  idDetail: 'PJ-1-02',
                  idMenu: 'M-LELE',
                  namaMenu: 'Penyetan Lele',
                  jumlah: 1,
                  hargaSatuan: 15000,
                  subtotal: 15000,
                },
              ],
            },
          ]
        },
        findAllPengeluaran: async (filter) => {
          calls.push(['pengeluaran', filter])
          return [
            {
              idPengeluaran: 'PG-1',
              tanggal: new Date('2026-12-18T00:00:00.000Z'),
              createdAt: new Date('2026-12-18T03:00:00.000Z'),
              namaItem: 'Ayam 2 kg',
              kategori: 'Umum',
              keterangan: null,
              total: 74000,
            },
          ]
        },
        findTopMenus: async (filter, limit) => {
          calls.push(['topMenus', filter, limit])
          return [
            { namaMenu: 'Soto Ayam', _sum: { jumlah: 2, subtotal: 20000 } },
            { namaMenu: 'Penyetan Lele', _sum: { jumlah: 1, subtotal: 15000 } },
          ]
        },
      },
    )

    const expectedFilter = {
      startDate: '2026-12-01',
      endDate: '2026-12-18',
      sumberData: 'chat',
    }
    assert.deepEqual(calls, [
      ['penjualan', expectedFilter],
      ['pengeluaran', expectedFilter],
      ['topMenus', expectedFilter, 5],
    ])
    assert.deepEqual(result.balance, {
      pemasukan: 35000,
      pengeluaran: 74000,
      selisih: -39000,
    })
    assert.equal(result.totalNota, 1)
    assert.equal(result.averageOrderValue, 35000)
    assert.deepEqual(result.topMenus, [
      { rank: 1, name: 'Soto Ayam', sold: 2, revenue: 20000 },
      { rank: 2, name: 'Penyetan Lele', sold: 1, revenue: 15000 },
    ])
    assert.equal(result.totalReturned, 3)
  })

  test('executeReadTool menerapkan default Joi untuk args undefined dan menolak null dengan InvariantError', async () => {
    const store = createStore()
    let capturedFilter = null
    const deps = {
      ...store.deps,
      findAllPenjualan: async (filter) => {
        capturedFilter = filter
        return []
      },
      findAllPengeluaran: async () => [],
      findTopMenus: async () => [],
    }

    const result = await executeReadTool('get_transactions', undefined, 'owner', deps)
    assert.deepEqual(capturedFilter, {
      startDate: undefined,
      endDate: undefined,
      sumberData: undefined,
    })
    assert.deepEqual(result, {
      periode: { startDate: null, endDate: null },
      balance: { pemasukan: 0, pengeluaran: 0, selisih: 0 },
      totalNota: 0,
      averageOrderValue: 0,
      topMenus: [],
      totalReturned: 0,
      transactions: [],
    })

    await assert.rejects(
      executeReadTool('get_transactions', null, 'owner', deps),
      (err) => err instanceof InvariantError,
    )
  })

  test('get_sentiment_summary menghitung dominan dan tie-breaking ke netral', async () => {
    const dominant = await executeReadTool('get_sentiment_summary', {}, 'staff', {
      findAllUlasan: async () => [
        { sentimen: 'positif', rating: 5 },
        { sentimen: 'positif', rating: 4 },
        { sentimen: 'negatif', rating: 2 },
      ],
    })
    assert.equal(dominant.dominantSentiment, 'positif')
    assert.equal(dominant.total, 3)

    const tied = await executeReadTool('get_sentiment_summary', {}, 'staff', {
      findAllUlasan: async () => [
        { sentimen: 'positif', rating: 5 },
        { sentimen: 'negatif', rating: 1 },
      ],
    })
    assert.equal(tied.dominantSentiment, 'netral')

    const empty = await executeReadTool('get_sentiment_summary', {}, 'staff', {
      findAllUlasan: async () => [{ sentimen: null, rating: null }],
    })
    assert.equal(empty.dominantSentiment, null)
  })

  test('chatToolsController menolak WRITE tool, role tidak sah, dan tool tak dikenal', async () => {
    const { executeReadTool: runToolHandler, getToolsManifest: manifestHandler } =
      createChatToolsHandlers({
        findActiveMenus: async () => MENUS,
      })

    const manifestRes = createRes()
    manifestHandler({}, manifestRes)
    assert.equal(manifestRes.statusCode, 200)
    assert.equal(manifestRes.body.data.tools.length, 5)

    const writeAttempt = await invokeHandler(runToolHandler, {
      body: { tool: 'create_penjualan', arguments: {}, userRole: 'owner' },
    })
    assert.equal(writeAttempt.res.statusCode, 403)
    assert.equal(writeAttempt.res.body.status, 'fail')

    const roleAttempt = await invokeHandler(runToolHandler, {
      body: { tool: 'get_menus', arguments: {}, userRole: 'guest' },
    })
    assert.equal(roleAttempt.res.statusCode, 403)

    const unknownAttempt = await invokeHandler(runToolHandler, {
      body: { tool: 'get_recap', arguments: {}, userRole: 'owner' },
    })
    assert.equal(unknownAttempt.res.statusCode, 404)

    const invalidDateAttempt = await invokeHandler(runToolHandler, {
      body: {
        tool: 'get_transactions',
        arguments: { startDate: '2026-12-20', endDate: '2026-12-10' },
        userRole: 'owner',
      },
    })
    assert.equal(invalidDateAttempt.res.statusCode, 400)
    assert.equal(invalidDateAttempt.res.body.status, 'fail')

    const okAttempt = await invokeHandler(runToolHandler, {
      body: { tool: 'get_menus', arguments: {}, userRole: 'staff' },
    })
    assert.equal(okAttempt.res.statusCode, 200)
    assert.equal(okAttempt.res.body.data.result.total, 3)
  })
})

describe('ChatBot routes sanity check', () => {
  test('mendaftarkan endpoint ChatBot dan semua handler memiliki maksimal 3 parameter', () => {
    const routeLayers = chatBotRoutes.stack.filter((layer) => layer.route)
    const paths = routeLayers.map((layer) => ({
      path: layer.route.path,
      methods: Object.keys(layer.route.methods),
    }))

    assert.deepEqual(paths, [
      { path: '/chat', methods: ['post'] },
      { path: '/chat/confirm', methods: ['post'] },
      { path: '/chat/history', methods: ['get'] },
      { path: '/chat/tools', methods: ['get'] },
      { path: '/chat/tools/execute', methods: ['post'] },
    ])

    for (const layer of routeLayers) {
      for (const stackItem of layer.route.stack) {
        assert.ok(
          stackItem.handle.length <= 3,
          `Handler di ${layer.route.path} tidak boleh memiliki 4 parameter`,
        )
      }
    }
  })
})
