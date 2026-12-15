import { UtensilsCrossed } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRupiah } from '@/utils/formatRupiah'

function Menu({ name, price = 0, image, showImage, quantity = 0, onAdd }) {
  const shouldShowImage = showImage ?? Boolean(image)

  return (
    <button
      type="button"
      onClick={() => onAdd?.()}
      className={cn(
        'group flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-3.5 text-left transition-all hover:border-foreground/30 hover:shadow-sm active:scale-[0.99] sm:p-4 cursor-pointer select-none',
        quantity > 0 && 'max-lg:border-foreground/40',
      )}
    >
      {shouldShowImage && (
        <div className="mb-3 aspect-4/3 w-full overflow-hidden rounded-xl bg-background">
          {image ? (
            <img
              src={image}
              alt={name}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
              <UtensilsCrossed className="h-9 w-9" />
            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground sm:text-lg">
          {name}
        </h3>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="text-base font-extrabold text-foreground sm:text-lg">
            {formatRupiah(price)}
          </p>
          {/* Di bawah `lg` keranjang tidak terlihat, jadi jumlahnya ditandai di kartu menu. */}
          {quantity > 0 && (
            <span className="shrink-0 rounded-full bg-foreground px-2 py-0.5 text-xs font-bold text-background tabular-nums lg:hidden">
              {quantity}x
            </span>
          )}
        </div>
      </div>
    </button>
  )
}

export default Menu
