import { formatRupiah } from '../../../utils/currency.js'
import { formatLongDateId } from '../../../utils/dateFormatter.js'

// Draft konfirmasi berlaku 15 menit sejak dibuat.
export const DRAFT_TTL_MS = 15 * 60 * 1000

export const getDraftExpiry = (log) =>
  new Date(log.createdAt).getTime() + DRAFT_TTL_MS

function formatDraftItem(tool, item) {
  if (tool === 'create_pengeluaran') {
    return `${item.item} (${formatRupiah(item.harga)})`
  }

  return `${item.quantity}x ${item.name} (${formatRupiah(item.subtotal)})`
}

/**
 * Menyusun judul, deskripsi, dan ringkasan kartu konfirmasi dari isi draft.
 */
export function describeDraft(tool, payload) {
  const isExpense = tool === 'create_pengeluaran'
  const title = isExpense
    ? 'Tambah catatan pengeluaran?'
    : 'Tambah catatan pemasukan?'
  const parts = payload.items.map((item) => formatDraftItem(tool, item))

  if (!isExpense) {
    for (const item of payload.unknownItems ?? []) {
      parts.push(`${item.quantity}x ${item.name} (belum dikenali)`)
    }
  }

  const summary = isExpense
    ? `Catatan pengeluaran (${formatRupiah(payload.total)})`
    : `Catatan pemasukan (${formatRupiah(payload.total)})`
  const channel = isExpense ? payload.kategori : payload.sumberPesanan

  return {
    title,
    description:
      `${parts.join(', ')} | Tanggal: ${payload.tanggal}` +
      ` | Kanal: ${channel ?? 'Umum'}`,
    summary,
  }
}

/**
 * Bagian draft yang bisa diubah pengguna, untuk mendeteksi apakah draft AI diedit.
 */
export function editableFields(tool, payload) {
  if (tool === 'create_pengeluaran') {
    return JSON.stringify([
      payload.tanggal,
      payload.kategori,
      payload.items.map((item) => [item.item, item.harga, item.keterangan ?? null]),
    ])
  }

  return JSON.stringify([
    payload.tanggal,
    payload.sumberPesanan,
    payload.items.map((item) => [item.menuId, item.quantity]),
    payload.unknownItems ?? [],
  ])
}

/**
 * Bentuk kartu konfirmasi yang dikirim ke Frontend, seragam untuk chat dan riwayat.
 */
export function toConfirmation(log, now) {
  const draft = log.draftPayload ?? {}
  const expiresAt = getDraftExpiry(log)
  const status =
    log.statusKonfirmasi === 'pending' && now >= expiresAt
      ? 'expired'
      : log.statusKonfirmasi

  return {
    actionId: log.actionId,
    tool: draft.tool,
    method: draft.method,
    targetEndpoint: draft.targetEndpoint,
    title: draft.title,
    description: draft.description,
    summary: draft.summary,
    payload: draft.payload,
    status,
    expiresAt: new Date(expiresAt).toISOString(),
  }
}

/**
 * Menyusun balasan dan ringkasan hasil transaksi setelah konfirmasi disetujui.
 */
export function formatConfirmationReply(tool, payload, result) {
  const tanggal = formatLongDateId(payload.tanggal)
  const items = payload.items
    .map((item) => `- ${formatDraftItem(tool, item)}`)
    .join('\n')

  if (tool === 'create_penjualan') {
    return {
      reply:
        `Pemasukan berhasil dicatat untuk ${tanggal}:\n\n` +
        `${items}\n\n` +
        `Total pemasukan: ${formatRupiah(payload.total)}.`,
      resultSummary: {
        idTransaksi: result.idTransaksi,
        tanggal: payload.tanggal,
        totalTransaksi: result.totalTransaksi,
      },
    }
  }

  return {
    reply:
      `Pengeluaran berhasil dicatat untuk ${tanggal}:\n\n` +
      `${items}\n\n` +
      `Total pengeluaran: ${formatRupiah(payload.total)}.`,
    resultSummary: {
      idPengeluaran: result.map((item) => item.idPengeluaran),
      batchId: result[0]?.batchId ?? null,
      tanggal: payload.tanggal,
      totalPengeluaran: result.reduce((sum, item) => sum + item.total, 0),
    },
  }
}
