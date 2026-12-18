import { Minus, Plus } from 'lucide-react'
import { formatRupiah } from '@/utils/formatRupiah'

function MenuBasket({ name, price = 0, quantity = 1, onDecrease, onIncrease }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="text-base max-sm:line-clamp-2 sm:truncate font-semibold text-foreground">{name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {formatRupiah(price * quantity)}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onDecrease}
          aria-label={`Kurangi ${name}`}
          className="grid h-8 w-8 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary cursor-pointer"
        >
          <Minus className="h-4 w-4" />
        </button>

        <span className="min-w-5 text-center text-base font-bold text-foreground">
          {quantity}
        </span>

        <button
          type="button"
          onClick={onIncrease}
          aria-label={`Tambah ${name}`}
          className="grid h-8 w-8 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-full bg-secondary text-foreground transition-colors hover:bg-foreground hover:text-background cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export default MenuBasket
