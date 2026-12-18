import { normalizeChannel } from '@/utils/channels'

// Jenis draft chat yang isinya bisa diubah pengguna sebelum disimpan.
export const EDITABLE_DRAFT_TOOLS = ['create_penjualan', 'create_pengeluaran']

// Batas nominal dan nama item sama dengan validasi server.
export const MAX_AMOUNT = 2147483647
const MAX_ITEM_LENGTH = 150

let rowSeq = 0

function nextRowKey() {
  rowSeq += 1
  return `draft-row-${rowSeq}`
}

export function isEditableDraft(confirmation) {
  return (
    EDITABLE_DRAFT_TOOLS.includes(confirmation?.tool) &&
    Boolean(confirmation?.payload)
  )
}

export function createIncomeRow({
  menuId = null,
  quantity = 1,
  unknownName = null,
} = {}) {
  return { key: nextRowKey(), menuId, quantity, unknownName }
}

export function createExpenseRow({ item = '', harga = '', keterangan = null } = {}) {
  return {
    key: nextRowKey(),
    item,
    harga: harga === '' || harga == null ? '' : String(harga),
    keterangan,
  }
}

// Isi awal form dari draft AI. Menu yang belum dikenali menjadi baris tanpa menu.
export function toDraftForm(tool, payload = {}) {
  if (tool === 'create_pengeluaran') {
    return {
      tanggal: payload.tanggal ?? '',
      channel: normalizeChannel(payload.kategori),
      rows: (payload.items ?? []).map((item) => createExpenseRow(item)),
    }
  }

  return {
    tanggal: payload.tanggal ?? '',
    channel: normalizeChannel(payload.sumberPesanan),
    rows: [
      ...(payload.items ?? []).map((item) =>
        createIncomeRow({ menuId: item.menuId, quantity: item.quantity }),
      ),
      ...(payload.unknownItems ?? []).map((item) =>
        createIncomeRow({ quantity: item.quantity, unknownName: item.name }),
      ),
    ],
  }
}

export function parseHarga(value) {
  const text = String(value ?? '').trim()
  if (!/^\d+$/.test(text)) return null
  const amount = Number(text)
  return amount >= 1 && amount <= MAX_AMOUNT ? amount : null
}

export function isValidItemName(value) {
  const text = String(value ?? '').trim()
  return text.length > 0 && text.length <= MAX_ITEM_LENGTH
}

export function isValidDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? '')
}
