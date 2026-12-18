import { useMemo, useState } from 'react'
import {
  createExpenseRow,
  createIncomeRow,
  isValidDate,
  isValidItemName,
  MAX_AMOUNT,
  parseHarga,
  toDraftForm,
} from '@/utils/chatDraft'

// State form draft chat. Total pemasukan dihitung dari harga menu terbaru;
// server menghitung ulang dan menolak simpan jika hasilnya berbeda.
export function useChatDraft(tool, payload, menus) {
  const isIncome = tool === 'create_penjualan'
  const [form, setForm] = useState(() => toDraftForm(tool, payload))

  const menuMap = useMemo(
    () => new Map(menus.map((menu) => [menu.id, menu])),
    [menus],
  )

  const lines = form.rows.map((row) => {
    if (isIncome) {
      const menu = row.menuId ? (menuMap.get(row.menuId) ?? null) : null
      return {
        ...row,
        menu,
        subtotal: menu ? menu.price * row.quantity : 0,
        valid: Boolean(menu),
      }
    }

    const harga = parseHarga(row.harga)
    return {
      ...row,
      subtotal: harga ?? 0,
      validName: isValidItemName(row.item),
      validHarga: harga !== null,
      valid: harga !== null && isValidItemName(row.item),
    }
  })

  const total = lines.reduce((sum, line) => sum + line.subtotal, 0)

  const canSave =
    lines.length > 0 &&
    lines.every((line) => line.valid) &&
    isValidDate(form.tanggal) &&
    total <= MAX_AMOUNT

  const setField = (field) => (value) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const updateRow = (key, changes) =>
    setForm((prev) => ({
      ...prev,
      rows: prev.rows.map((row) =>
        row.key === key ? { ...row, ...changes } : row,
      ),
    }))

  const removeRow = (key) =>
    setForm((prev) => ({
      ...prev,
      rows: prev.rows.filter((row) => row.key !== key),
    }))

  const addRow = () =>
    setForm((prev) => ({
      ...prev,
      rows: [...prev.rows, isIncome ? createIncomeRow() : createExpenseRow()],
    }))

  const toPayload = () => {
    if (isIncome) {
      return {
        tanggal: form.tanggal,
        sumberPesanan: form.channel,
        items: lines.map((line) => ({
          menuId: line.menuId,
          quantity: line.quantity,
        })),
        total,
      }
    }

    return {
      tanggal: form.tanggal,
      kategori: form.channel,
      items: lines.map((line) => ({
        item: line.item.trim(),
        harga: parseHarga(line.harga),
        ...(line.keterangan ? { keterangan: line.keterangan } : {}),
      })),
      total,
    }
  }

  return {
    isIncome,
    tanggal: form.tanggal,
    setTanggal: setField('tanggal'),
    channel: form.channel,
    setChannel: setField('channel'),
    lines,
    total,
    canSave,
    updateRow,
    removeRow,
    addRow,
    toPayload,
  }
}
