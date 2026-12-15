import { useState } from 'react'
import { useExpenseForm } from '@/hooks/useExpenseForm'
import ExpenseFormFooter from './ExpenseFormFooter'
import ExpenseFormHeader from './ExpenseFormHeader'
import ExpenseItemRow from './ExpenseItemRow'

function ExpenseForm({ onSubmit }) {
  const {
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
  } = useExpenseForm()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleFormSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const result = validateAndBuildPayload()
    if (!result.ok) {
      onSubmit?.(result)
      return
    }

    setIsSubmitting(true)
    const saved = await onSubmit?.(result)
    setIsSubmitting(false)

    if (saved) {
      resetForm()
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6"
    >
      <ExpenseFormHeader
        tanggal={tanggal}
        onTanggalChange={setTanggal}
        kategori={kategori}
        onKategoriChange={setKategori}
        hasAnyItemInput={hasAnyItemInput}
        onClearItems={clearItems}
        onAddRow={addRow}
        onSelectQuickItem={selectQuickItem}
      />

      <div className="flex-1 min-h-0 overflow-y-auto py-4 sm:pr-1">
        <div className="mb-2.5 hidden grid-cols-[1fr_240px_44px] gap-3 px-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
          <span>Item</span>
          <span>Harga</span>
          <span className="sr-only">Aksi</span>
        </div>

        <div className="space-y-5 sm:space-y-3">
          {rows.map((row, index) => (
            <ExpenseItemRow
              key={row.id}
              index={index}
              item={row.item}
              harga={row.harga}
              canRemove={rows.length > 1}
              onItemChange={(value) => updateRow(row.id, 'item', value)}
              onHargaChange={(value) => updateRow(row.id, 'harga', value)}
              onRemove={() => removeRow(row.id)}
            />
          ))}
        </div>
      </div>

      <ExpenseFormFooter
        filledItemCount={filledItemCount}
        totalBelanja={totalBelanja}
        isSubmitting={isSubmitting}
      />
    </form>
  )
}

export default ExpenseForm
