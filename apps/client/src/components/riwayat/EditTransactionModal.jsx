import { useMemo, useState } from 'react'
import { Minus, Plus, Trash2, X } from 'lucide-react'
import FormField from '@/components/auth/FormField'
import TextInput from '@/components/auth/TextInput'
import DateInput from '@/components/common/DateInput'
import DropdownSelect from '@/components/common/DropdownSelect'
import Modal from '@/components/common/Modal'
import { useMenus } from '@/hooks/useMenus'
import { cn } from '@/lib/utils'
import { CHANNEL_OPTIONS, normalizeChannel } from '@/utils/channels'
import { formatRupiah } from '@/utils/formatRupiah'

function EditTransactionModal({
  transaction,
  onClose,
  onSaveIncome,
  onSaveExpense,
  onRequestDelete,
}) {
  const { activeMenus } = useMenus()
  const menuOptions = useMemo(
    () =>
      activeMenus.map((menu) => ({
        value: menu.id,
        label: `${menu.name} (${formatRupiah(menu.price)})`,
      })),
    [activeMenus],
  )

  const isIncome = transaction?.tipe === 'pemasukan'

  const [tanggal, setTanggal] = useState(transaction?.tanggal ?? '')
  const [sumberPesanan, setSumberPesanan] = useState(() =>
    normalizeChannel(transaction?.sumberPesanan),
  )
  const [kategori, setKategori] = useState(() =>
    normalizeChannel(transaction?.kategori),
  )
  const [notaItems, setNotaItems] = useState(() =>
    isIncome
      ? (transaction?.items ?? []).map((item) => ({ ...item }))
      : [],
  )
  const [pickedMenuId, setPickedMenuId] = useState('')
  const selectedMenuId = pickedMenuId || activeMenus[0]?.id || ''

  const [namaItem, setNamaItem] = useState(transaction?.namaItem ?? '')
  const [nominal, setNominal] = useState(
    !isIncome && transaction?.totalHarga !== undefined
      ? String(transaction.totalHarga)
      : '',
  )
  const [keterangan, setKeterangan] = useState(transaction?.keterangan ?? '')
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!transaction) return null

  const totalNota = notaItems.reduce(
    (sum, item) => sum + item.jumlah * item.hargaSatuan,
    0,
  )
  const totalNotaQty = notaItems.reduce((sum, item) => sum + item.jumlah, 0)

  const handleUpdateQty = (index, delta) => {
    setNotaItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item
        const nextQty = Math.max(1, item.jumlah + delta)
        return { ...item, jumlah: nextQty }
      }),
    )
  }

  const handleRemoveNotaItem = (index) => {
    if (notaItems.length <= 1) return
    setNotaItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleAddMenuToNota = () => {
    const menu = activeMenus.find((m) => m.id === selectedMenuId)
    if (!menu) return

    setNotaItems((prev) => {
      // Hanya item baru yang digabung; item lama memakai harga historis yang bisa berbeda.
      const existingIndex = prev.findIndex(
        (item) => item.isNew && item.menuId === menu.id,
      )
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, jumlah: item.jumlah + 1 }
            : item,
        )
      }
      return [
        ...prev,
        {
          id: `new-${Date.now()}`,
          isNew: true,
          menuId: menu.id,
          namaItem: menu.name,
          jumlah: 1,
          hargaSatuan: menu.price,
        },
      ]
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const nextErrors = {}
    if (!tanggal) {
      nextErrors.tanggal = 'Tanggal transaksi wajib diisi.'
    }

    if (isIncome) {
      if (notaItems.length === 0) {
        nextErrors.items = 'Nota harus memiliki minimal 1 item.'
      }
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors)
        return
      }

      setIsSubmitting(true)
      await onSaveIncome?.(transaction.transaksiId, {
        tanggal,
        sumberPesanan,
        items: notaItems,
      })
      setIsSubmitting(false)
      return
    }

    if (!namaItem.trim()) {
      nextErrors.namaItem = 'Nama item pengeluaran wajib diisi.'
    }
    const parsedNominal = Number(nominal)
    if (!nominal || !Number.isFinite(parsedNominal) || parsedNominal < 1) {
      nextErrors.nominal = 'Nominal pengeluaran minimal Rp1.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    await onSaveExpense?.(transaction.id, {
      tanggal,
      namaItem: namaItem.trim(),
      kategori,
      totalHarga: Math.round(parsedNominal),
      keterangan: keterangan.trim(),
    })
    setIsSubmitting(false)
  }

  return (
    <Modal labelledBy="edit-tx-title" onClose={onClose} className="max-w-lg">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              id="edit-tx-title"
              className="truncate text-xl font-bold text-foreground"
            >
              {isIncome ? 'Edit Nota' : 'Edit Pengeluaran'}
            </h2>
            <span
              className={cn(
                'inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                isIncome
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700',
              )}
            >
              {isIncome ? 'Masuk' : 'Keluar'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form edit transaksi"
          className="touch-target relative -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground sm:mr-0 transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-1 min-h-0 flex-col"
      >
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          <div>
            <DateInput
              id="edit-tx-date"
              label="Tanggal transaksi"
              layout="stacked"
              value={tanggal}
              onChange={(value) => {
                setTanggal(value)
                setErrors((prev) => ({ ...prev, tanggal: undefined }))
              }}
            />
            {errors.tanggal && (
              <p className="mt-1 text-sm text-destructive">{errors.tanggal}</p>
            )}
          </div>

          {isIncome ? (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-foreground">
                  Sumber pesanan
                </span>
                <DropdownSelect
                  value={sumberPesanan}
                  onChange={setSumberPesanan}
                  options={CHANNEL_OPTIONS}
                  ariaLabel="Pilih sumber pesanan"
                  align="start"
                  className="w-full"
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                  <span className="text-sm font-semibold text-foreground">
                    Rincian Item Nota ({totalNotaQty} porsi)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Harga satuan historis dipertahankan
                  </span>
                </div>

                <div className="space-y-2.5">
                  {notaItems.map((item, index) => {
                    const isHighlighted =
                      transaction.highlightItemId &&
                      item.id === transaction.highlightItemId
                    return (
                      <div
                        key={item.id || `${item.namaItem}-${index}`}
                        className={cn(
                          'flex items-center justify-between gap-x-3 gap-y-2 rounded-xl border p-3.5 max-sm:flex-wrap',
                          isHighlighted
                            ? 'border-foreground/35 bg-secondary/50'
                            : 'border-border bg-background/50',
                        )}
                      >
                        <div className="min-w-0 flex-1 max-sm:basis-full">
                          <p className="truncate text-sm font-bold text-foreground">
                            {item.namaItem}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            @ {formatRupiah(item.hargaSatuan)} · Subtotal{' '}
                            <span className="font-semibold text-foreground">
                              {formatRupiah(item.jumlah * item.hargaSatuan)}
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 max-sm:w-full">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(index, -1)}
                            disabled={item.jumlah <= 1}
                            aria-label={`Kurangi ${item.namaItem}`}
                            className="grid h-8 w-8 place-items-center rounded-full pointer-coarse:h-10 pointer-coarse:w-10 border border-border bg-card text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>

                          <span className="min-w-6 text-center text-sm font-bold text-foreground tabular-nums">
                            {item.jumlah}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleUpdateQty(index, 1)}
                            aria-label={`Tambah ${item.namaItem}`}
                            className="grid h-8 w-8 place-items-center rounded-full pointer-coarse:h-10 pointer-coarse:w-10 bg-secondary text-foreground transition-colors hover:bg-foreground hover:text-background cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveNotaItem(index)}
                            disabled={notaItems.length <= 1}
                            aria-label={`Hapus ${item.namaItem} dari nota`}
                            title={
                              notaItems.length <= 1
                                ? 'Minimal 1 item per nota — gunakan Hapus Nota untuk menghapus seluruh nota'
                                : 'Hapus item'
                            }
                            className="ml-auto grid h-8 w-8 place-items-center rounded-lg pointer-coarse:h-10 pointer-coarse:w-10 sm:ml-1 text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {menuOptions.length > 0 && (
                  <div className="rounded-xl border border-dashed border-border bg-background/40 p-3">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                      Tambah menu ke nota ini
                    </p>
                    <div className="flex items-center gap-2">
                      <DropdownSelect
                        value={selectedMenuId}
                        onChange={setPickedMenuId}
                        options={menuOptions}
                        ariaLabel="Pilih menu tambahan"
                        align="start"
                        className="min-w-0 flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleAddMenuToNota}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-secondary px-3.5 py-2.5 text-sm font-semibold pointer-coarse:min-h-11 text-foreground transition-colors hover:bg-foreground hover:text-background cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Tambah</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl bg-background px-4 py-3">
                  <span className="text-sm font-semibold text-muted-foreground">
                    Total Nota Baru
                  </span>
                  <span className="text-xl font-extrabold text-emerald-700 tabular-nums">
                    {formatRupiah(totalNota)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-foreground">
                  Kategori pengeluaran
                </span>
                <DropdownSelect
                  value={kategori}
                  onChange={setKategori}
                  options={CHANNEL_OPTIONS}
                  ariaLabel="Pilih kategori pengeluaran"
                  align="start"
                  className="w-full"
                />
              </div>

              <FormField
                id="edit-expense-item"
                label="Nama item belanja / biaya"
                error={errors.namaItem}
              >
                <TextInput
                  id="edit-expense-item"
                  type="text"
                  value={namaItem}
                  onChange={(event) => {
                    setNamaItem(event.target.value)
                    setErrors((prev) => ({ ...prev, namaItem: undefined }))
                  }}
                  placeholder="Contoh: Ayam 2 kilo"
                  maxLength={150}
                  aria-invalid={Boolean(errors.namaItem)}
                />
              </FormField>

              <FormField
                id="edit-expense-price"
                label="Nominal pengeluaran"
                error={errors.nominal}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base font-medium text-muted-foreground">
                    Rp
                  </span>
                  <input
                    id="edit-expense-price"
                    type="number"
                    min="1"
                    step="100"
                    inputMode="numeric"
                    value={nominal}
                    onChange={(event) => {
                      setNominal(event.target.value)
                      setErrors((prev) => ({ ...prev, nominal: undefined }))
                    }}
                    placeholder="50000"
                    aria-invalid={Boolean(errors.nominal)}
                    className="w-full rounded-xl border border-border bg-card py-3 pr-4 pl-11 text-base text-foreground tabular-nums placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none aria-invalid:border-destructive"
                  />
                </div>
              </FormField>

              <FormField
                id="edit-expense-note"
                label="Keterangan"
                hint="Opsional — mis. Belanja pasar pagi."
              >
                <textarea
                  id="edit-expense-note"
                  rows={3}
                  value={keterangan}
                  onChange={(event) => setKeterangan(event.target.value)}
                  placeholder="Catatan tambahan pengeluaran..."
                  className="w-full resize-none rounded-xl border border-border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none"
                />
              </FormField>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2.5 border-t border-border px-5 py-3.5 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={() => onRequestDelete?.(transaction)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2.5 pointer-coarse:min-h-11 sm:px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span className="max-sm:sr-only">
                {isIncome ? 'Hapus Nota' : 'Hapus'}
              </span>
          </button>

          <div className="flex flex-1 items-center gap-2.5 sm:flex-none">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold pointer-coarse:min-h-11 sm:flex-none text-muted-foreground transition-colors hover:text-foreground sm:text-base cursor-pointer"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-[2] rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold whitespace-nowrap pointer-coarse:min-h-11 sm:flex-none sm:px-5 text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 sm:text-base cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default EditTransactionModal
