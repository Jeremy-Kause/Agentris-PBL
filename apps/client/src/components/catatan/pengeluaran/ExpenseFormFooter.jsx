import { formatRupiah } from '@/utils/formatRupiah'

function ExpenseFormFooter({ filledItemCount, totalBelanja, isSubmitting = false }) {
  return (
    <div className="mt-auto shrink-0 border-t border-border pt-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <div>
            <p className="text-base text-muted-foreground">Jumlah item</p>
            <p className="text-xl font-bold text-foreground">
              {filledItemCount} item
            </p>
          </div>

          <div>
            <p className="text-base text-muted-foreground">Total belanjaan</p>
            <p className="text-2xl font-extrabold text-foreground">
              {formatRupiah(totalBelanja)}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={filledItemCount === 0 || isSubmitting}
          className="w-full rounded-xl bg-primary px-8 py-3 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto cursor-pointer"
        >
          {isSubmitting ? 'Menyimpan...' : 'Konfirmasi Pengeluaran'}
        </button>
      </div>
    </div>
  )
}

export default ExpenseFormFooter
