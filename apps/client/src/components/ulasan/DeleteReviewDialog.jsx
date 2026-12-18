import Modal from '@/components/common/Modal'

function DeleteReviewDialog({ review, onCancel, onConfirm }) {
  if (!review) return null

  const displayName = review.namaPelanggan?.trim() || `Pengulas ${review.sumberLabel}`

  return (
    <Modal labelledBy="delete-review-title" onClose={onCancel} variant="dialog">
      <h2
        id="delete-review-title"
        className="text-xl font-bold text-foreground"
      >
        Hapus ulasan ini?
      </h2>

      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Ulasan dari <span className="font-semibold text-foreground">{displayName}</span>{' '}
        ({review.sumberLabel}) akan dihapus dan statistik sentimen akan diperbarui.
      </p>

      <blockquote className="mt-3 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground line-clamp-3">
        “{review.isiUlasan}”
      </blockquote>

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
          onClick={() => onConfirm?.(review.id)}
          className="flex-1 rounded-xl bg-destructive px-4 py-2.5 text-sm whitespace-nowrap pointer-coarse:min-h-11 sm:flex-none font-semibold text-destructive-foreground transition-opacity hover:opacity-90 cursor-pointer"
        >
          Ya, Hapus
        </button>
      </div>
    </Modal>
  )
}

export default DeleteReviewDialog
