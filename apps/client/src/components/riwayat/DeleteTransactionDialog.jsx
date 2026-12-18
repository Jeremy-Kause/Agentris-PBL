import Modal from '@/components/common/Modal'
import { formatRupiah } from '@/utils/formatRupiah'

function DeleteTransactionDialog({ transaction, onCancel, onConfirm }) {
  if (!transaction) return null

  const isIncome = transaction.tipe === 'pemasukan'
  const total = isIncome
    ? (transaction.items ?? []).reduce(
        (sum, item) => sum + item.jumlah * item.hargaSatuan,
        0,
      )
    : transaction.totalHarga

  return (
    <Modal labelledBy="delete-tx-title" onClose={onCancel} variant="dialog">
      <h2
        id="delete-tx-title"
        className="text-xl font-bold text-foreground"
      >
        {isIncome ? 'Hapus nota ini?' : 'Hapus pengeluaran ini?'}
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Transaksi tanggal{' '}
        <strong className="text-foreground">{transaction.tanggal}</strong>{' '}
        senilai{' '}
        <strong className="text-foreground tabular-nums">
          {formatRupiah(total)}
        </strong>{' '}
        akan dihapus permanen. Saldo dan statistik dasbor akan otomatis
        diperbarui.
      </p>

      <div className="mt-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground">
        {isIncome ? (
          <ul className="space-y-1">
            {(transaction.items ?? []).map((item, idx) => (
              <li
                key={item.id || idx}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  {item.jumlah}x {item.namaItem}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatRupiah(item.jumlah * item.hargaSatuan)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-medium">
              {transaction.namaItem}
            </span>
            <span className="shrink-0 font-semibold tabular-nums">
              {formatRupiah(transaction.totalHarga)}
            </span>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm pointer-coarse:min-h-11 sm:flex-none font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          Batal
        </button>

        <button
          type="button"
          onClick={() => onConfirm?.(transaction)}
          className="flex-1 rounded-xl bg-destructive px-4 py-2.5 text-sm whitespace-nowrap pointer-coarse:min-h-11 sm:flex-none font-semibold text-destructive-foreground transition-opacity hover:opacity-90 cursor-pointer"
        >
          Ya, Hapus
        </button>
      </div>
    </Modal>
  )
}

export default DeleteTransactionDialog
