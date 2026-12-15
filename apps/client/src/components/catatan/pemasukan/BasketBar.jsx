import { ChevronUp, ShoppingBag } from 'lucide-react'
import { formatRupiah } from '@/utils/formatRupiah'

// Ringkasan pesanan yang selalu terlihat di mobile/tablet; ruang di kanannya untuk tombol chatbot.
function BasketBar({ totalItems, totalPrice, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      data-basket-bar
      className="fixed right-22 bottom-4 left-4 z-30 flex h-14 items-center gap-3 rounded-2xl bg-foreground px-4 text-left text-background shadow-lg animate-in fade-in slide-in-from-bottom-4 duration-200 sm:right-28 sm:bottom-8 sm:left-6 lg:hidden cursor-pointer"
    >
      <ShoppingBag className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1 tabular-nums">
        <span className="block text-xs text-background/75">
          Pesanan · {totalItems} item
        </span>
        <span className="block truncate text-base leading-tight font-bold">
          {formatRupiah(totalPrice)}
        </span>
      </span>
      <ChevronUp className="h-5 w-5 shrink-0" />
    </button>
  )
}

export default BasketBar
