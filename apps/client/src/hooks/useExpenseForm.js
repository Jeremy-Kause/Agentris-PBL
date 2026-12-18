import { useState } from 'react'
import { DEFAULT_CHANNEL } from '@/utils/channels'
import { getTodayLocalDate } from '@/utils/date'

function createEmptyRow() {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    item: '',
    harga: '',
  }
}

export function useExpenseForm() {
  const [tanggal, setTanggal] = useState(getTodayLocalDate)
  const [kategori, setKategori] = useState(DEFAULT_CHANNEL)
  const [rows, setRows] = useState(() => [createEmptyRow()])

  const updateRow = (id, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    )
  }

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyRow()])
  }

  const removeRow = (id) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((row) => row.id !== id)
    })
  }

  const clearItems = () => {
    setRows([createEmptyRow()])
  }

  const resetForm = () => {
    setRows([createEmptyRow()])
    setKategori(DEFAULT_CHANNEL)
  }

  const selectQuickItem = (label) => {
    setRows((prev) => {
      const emptyIndex = prev.findIndex((row) => row.item.trim() === '')
      if (emptyIndex !== -1) {
        return prev.map((row, idx) =>
          idx === emptyIndex ? { ...row, item: label } : row,
        )
      }
      return [...prev, { ...createEmptyRow(), item: label }]
    })
  }

  const filledItemCount = rows.filter((row) => row.item.trim() !== '').length
  const totalBelanja = rows.reduce((sum, row) => {
    const num = Number(row.harga)
    return Number.isFinite(num) && num > 0 ? sum + num : sum
  }, 0)

  const hasAnyItemInput =
    rows.length > 1 ||
    rows.some(
      (row) => row.item.trim() !== '' || String(row.harga).trim() !== '',
    )

  const validateAndBuildPayload = () => {
    const nonEmptyRows = rows.filter(
      (row) => row.item.trim() !== '' || String(row.harga).trim() !== '',
    )

    const hasInvalidRow = nonEmptyRows.some((row) => {
      const numericPrice = Number(row.harga)
      return (
        row.item.trim() === '' ||
        !Number.isFinite(numericPrice) ||
        numericPrice <= 0
      )
    })

    if (!tanggal || nonEmptyRows.length === 0 || hasInvalidRow) {
      return { ok: false }
    }

    const items = nonEmptyRows.map((row) => ({
      item: row.item.trim(),
      harga: Math.round(Number(row.harga)),
    }))

    return {
      ok: true,
      data: {
        tanggal,
        kategori,
        items,
        total: items.reduce((sum, row) => sum + row.harga, 0),
      },
    }
  }

  return {
    tanggal,
    setTanggal,
    kategori,
    setKategori,
    rows,
    filledItemCount,
    totalBelanja,
    hasAnyItemInput,
    addRow,
    updateRow,
    removeRow,
    selectQuickItem,
    clearItems,
    resetForm,
    validateAndBuildPayload,
  }
}
