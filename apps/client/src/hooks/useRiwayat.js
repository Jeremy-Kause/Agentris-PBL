import { useCallback, useMemo, useState } from 'react'
import {
  deletePengeluaranRequest,
  deletePenjualanRequest,
  updatePengeluaranRequest,
  updatePenjualanRequest,
} from '@/apis/catatanApi'
import { useCatatanData } from '@/hooks/useCatatanData'
import { runMutation } from '@/hooks/useRemoteData'
import { normalizeChannel } from '@/utils/channels'
import { resolvePeriodBounds } from '@/utils/periodFilter'
import { computeBalance } from '@/utils/transactionStats'

function getRowChannel(row) {
  return normalizeChannel(
    row.tipe === 'pengeluaran' ? row.kategori : row.sumberPesanan,
  )
}

function sortByDateDesc(a, b) {
  return (
    b.tanggal.localeCompare(a.tanggal) ||
    (b.jam ?? '').localeCompare(a.jam ?? '') ||
    (b.createdAt ?? '').localeCompare(a.createdAt ?? '') ||
    (b.transaksiId || b.id || '').localeCompare(a.transaksiId || a.id || '')
  )
}

function buildNotaEntries(transactions = []) {
  const incomeMap = new Map()
  const expenses = []

  transactions.forEach((row) => {
    if (row.tipe === 'pemasukan') {
      const notaId = row.transaksiId || row.id
      if (!incomeMap.has(notaId)) {
        incomeMap.set(notaId, {
          id: notaId,
          transaksiId: notaId,
          tanggal: row.tanggal,
          jam: row.jam || '',
          createdAt: row.createdAt || '',
          sumberPesanan: row.sumberPesanan || 'Umum',
          tipe: 'pemasukan',
          totalHarga: 0,
          jumlah: 0,
          items: [],
        })
      }
      const nota = incomeMap.get(notaId)
      nota.totalHarga += row.totalHarga
      nota.jumlah += row.jumlah
      nota.items.push(row)
    } else {
      expenses.push({
        ...row,
        transaksiId: row.transaksiId || row.id,
        items: [row],
      })
    }
  })

  const incomeNotas = Array.from(incomeMap.values()).map((nota) => {
    const names = nota.items.map((item) => item.namaItem)
    const preview =
      names.length <= 2
        ? names.join(', ')
        : `${names.slice(0, 2).join(', ')} (+${names.length - 2})`
    return {
      ...nota,
      namaItem: preview,
    }
  })

  return [...incomeNotas, ...expenses].sort(sortByDateDesc)
}

export function useRiwayat() {
  const [period, setPeriod] = useState('bulan')
  const [typeFilter, setTypeFilter] = useState('semua')
  const [channelFilter, setChannelFilter] = useState('semua')
  const [viewMode, setViewMode] = useState('nota')
  const [searchQuery, setSearchQuery] = useState('')
  const [startDate, setStartDate] = useState(() => resolvePeriodBounds('bulan').start)
  const [endDate, setEndDate] = useState(() => resolvePeriodBounds('bulan').end)

  const {
    transactions: periodTransactions,
    loading,
    error,
    reload,
  } = useCatatanData({ period, startDate, endDate })
  const allTransactions = periodTransactions

  const balance = useMemo(
    () => computeBalance(periodTransactions),
    [periodTransactions],
  )

  const typeFiltered = useMemo(
    () =>
      periodTransactions.filter(
        (item) =>
          (typeFilter === 'semua' || item.tipe === typeFilter) &&
          (channelFilter === 'semua' || getRowChannel(item) === channelFilter),
      ),
    [periodTransactions, typeFilter, channelFilter],
  )

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const matched = query
      ? typeFiltered.filter((row) => {
          const item = (row.namaItem || '').toLowerCase()
          const nota = (row.transaksiId || row.id || '').toLowerCase()
          const channel = (
            (row.tipe === 'pengeluaran' ? row.kategori : row.sumberPesanan) ||
            ''
          ).toLowerCase()
          const note = (row.keterangan || '').toLowerCase()
          return (
            item.includes(query) ||
            nota.includes(query) ||
            channel.includes(query) ||
            note.includes(query)
          )
        })
      : typeFiltered

    return [...matched].sort(sortByDateDesc)
  }, [typeFiltered, searchQuery])

  const groupedNotas = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const allNotas = buildNotaEntries(typeFiltered)
    if (!query) return allNotas

    return allNotas.filter((entry) => {
      const code = (entry.transaksiId || entry.id || '').toLowerCase()
      const channel = (
        (entry.tipe === 'pengeluaran' ? entry.kategori : entry.sumberPesanan) ||
        ''
      ).toLowerCase()
      const note = (entry.keterangan || '').toLowerCase()
      const itemMatch = entry.items.some((sub) =>
        (sub.namaItem || '').toLowerCase().includes(query),
      )
      return (
        code.includes(query) ||
        channel.includes(query) ||
        note.includes(query) ||
        itemMatch
      )
    })
  }, [typeFiltered, searchQuery])

  const transactions = viewMode === 'nota' ? groupedNotas : filteredItems

  // Ambil seluruh item satu nota dari data penuh (bukan hasil filter) saat akan diedit
  const getEditableTransaction = useCallback(
    (row) => {
      if (!row) return null
      if (row.tipe === 'pengeluaran') {
        const latest = allTransactions.find(
          (item) => item.tipe === 'pengeluaran' && item.id === row.id,
        )
        return latest ? { ...latest } : { ...row }
      }

      const notaId = row.transaksiId || row.id
      const notaItems = allTransactions.filter(
        (item) =>
          item.tipe === 'pemasukan' && (item.transaksiId || item.id) === notaId,
      )
      if (notaItems.length === 0) return null

      return {
        tipe: 'pemasukan',
        transaksiId: notaId,
        tanggal: notaItems[0].tanggal,
        jam: notaItems[0].jam || '',
        sumberPesanan: notaItems[0].sumberPesanan || 'Umum',
        highlightItemId: row.items ? null : row.id,
        items: notaItems.map((item) => ({
          id: item.id,
          menuId: item.menuId ?? null,
          namaItem: item.namaItem,
          jumlah: item.jumlah,
          hargaSatuan:
            item.hargaSatuan ??
            (item.jumlah > 0
              ? Math.round(item.totalHarga / item.jumlah)
              : item.totalHarga),
        })),
      }
    },
    [allTransactions],
  )

  const withReload = async (request, fallbackMessage) => {
    const result = await runMutation(request, fallbackMessage)
    if (result.ok) reload()
    return result
  }

  // Item lama dikirim dengan idDetail (harga historis), item baru dengan menuId.
  const updateIncomeNota = (transaksiId, { tanggal, sumberPesanan, items }) =>
    withReload(
      () =>
        updatePenjualanRequest(transaksiId, {
          tanggal,
          sumberPesanan,
          items: items.map((item) =>
            item.isNew
              ? { menuId: item.menuId, quantity: item.jumlah }
              : { idDetail: item.id, quantity: item.jumlah },
          ),
        }),
      'Gagal menyimpan perubahan nota',
    )

  const deleteIncomeNota = (transaksiId) =>
    withReload(() => deletePenjualanRequest(transaksiId), 'Gagal menghapus nota')

  const updateExpense = (id, { tanggal, namaItem, kategori, totalHarga, keterangan }) =>
    withReload(
      () =>
        updatePengeluaranRequest(id, {
          tanggal,
          kategori,
          item: namaItem,
          harga: totalHarga,
          keterangan,
        }),
      'Gagal menyimpan perubahan pengeluaran',
    )

  const deleteExpense = (id) =>
    withReload(() => deletePengeluaranRequest(id), 'Gagal menghapus pengeluaran')

  return {
    loading,
    error,
    period,
    setPeriod,
    typeFilter,
    setTypeFilter,
    channelFilter,
    setChannelFilter,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    balance,
    transactions,
    getEditableTransaction,
    updateIncomeNota,
    deleteIncomeNota,
    updateExpense,
    deleteExpense,
  }
}
