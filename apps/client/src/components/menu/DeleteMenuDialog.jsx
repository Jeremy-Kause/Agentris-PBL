import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import TextInput from '@/components/auth/TextInput'
import Modal from '@/components/common/Modal'

function DeleteMenuDialog({ menu, onCancel, onDeactivateInstead, onConfirm }) {
  const [confirmText, setConfirmText] = useState('')

  if (!menu) return null

  const isMatched =
    confirmText.trim().toLowerCase() === menu.name.trim().toLowerCase()
  const isCurrentlyActive = menu.aktif !== false

  return (
    <Modal labelledBy="delete-menu-title" onClose={onCancel} variant="dialog">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div>
          <h2
            id="delete-menu-title"
            className="text-xl font-bold text-foreground"
          >
            Hapus menu?
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Menu <strong className="text-foreground">{menu.name}</strong> (
            {menu.id}) akan dihapus dari katalog. Kalau menu ini sudah pernah
            terjual, menu hanya dinonaktifkan supaya riwayat transaksi tetap
            tersambung.
          </p>
        </div>
      </div>

      {isCurrentlyActive && (
        <div className="mt-4 rounded-xl border border-border bg-background p-3.5">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Lebih aman menonaktifkan menu agar tidak tampil di kasir tanpa
            menghapusnya.
          </p>
          <button
            type="button"
            onClick={() => onDeactivateInstead?.(menu)}
            className="mt-2.5 w-full rounded-xl bg-secondary px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-foreground hover:text-background cursor-pointer"
          >
            Nonaktifkan Saja (Tandai Habis)
          </button>
        </div>
      )}

      <div className="mt-4 space-y-2">
        <label
          htmlFor="confirm-delete-menu"
          className="block text-sm text-muted-foreground"
        >
          Ketik <strong className="text-foreground">{menu.name}</strong> untuk
          mengonfirmasi penghapusan:
        </label>
        <TextInput
          id="confirm-delete-menu"
          type="text"
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          placeholder={menu.name}
          autoComplete="off"
        />
      </div>

      <div className="mt-5 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm pointer-coarse:min-h-11 sm:flex-none font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          Batal
        </button>

        <button
          type="button"
          disabled={!isMatched}
          onClick={() => onConfirm?.(menu)}
          className="flex-1 rounded-xl bg-destructive px-4 py-2.5 text-sm whitespace-nowrap pointer-coarse:min-h-11 sm:flex-none font-semibold text-destructive-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          Hapus Menu
        </button>
      </div>
    </Modal>
  )
}

export default DeleteMenuDialog
