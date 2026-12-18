import { Loader2 } from 'lucide-react'

function LoadingLine({ children }) {
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 px-4 pt-2.5 pb-1 text-sm text-muted-foreground"
    >
      <Loader2 className="size-4 animate-spin" />
      {children}
    </p>
  )
}

// Baris di atas daftar pesan: status memuat riwayat atau tombol pesan sebelumnya.
function ChatHistoryStatus({ status, hasMore, canRetry, onLoadOlder, onRetry }) {
  if (status === 'loading') {
    return <LoadingLine>Memuat riwayat chat…</LoadingLine>
  }

  if (status === 'loading-older') {
    return <LoadingLine>Memuat pesan sebelumnya…</LoadingLine>
  }

  if (status === 'error') {
    return (
      <p className="px-4 pt-2.5 pb-1 text-center text-sm text-muted-foreground">
        Riwayat chat belum bisa dimuat.{' '}
        {canRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="font-semibold text-foreground underline underline-offset-2 cursor-pointer"
          >
            Coba lagi
          </button>
        )}
      </p>
    )
  }

  if (hasMore) {
    return (
      <button
        type="button"
        onClick={onLoadOlder}
        className="mx-auto mt-2.5 rounded-full border border-border bg-background px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-10 cursor-pointer"
      >
        Lihat pesan sebelumnya
      </button>
    )
  }

  return null
}

export default ChatHistoryStatus
