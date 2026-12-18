import { ShoppingBag, X } from 'lucide-react'
import DropdownSelect from '@/components/common/DropdownSelect'
import EmptyState from '@/components/common/EmptyState'
import { cn } from '@/lib/utils'
import { CHANNEL_OPTIONS } from '@/utils/channels'
import { formatRupiah } from '@/utils/formatRupiah'
import MenuBasket from './MenuBasket'

function Basket({
  items = [],
  totalItems = 0,
  totalPrice = 0,
  onIncrease,
  onDecrease,
  orderSource,
  onOrderSourceChange,
  isSubmitting = false,
  onConfirm,
  onReset,
  onClose,
  titleId,
  className = '',
}) {
  return (
    <aside
      className={cn(
        'flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs short:overflow-y-auto',
        className,
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border pb-3.5">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-foreground" />
          <h2 id={titleId} className="text-xl font-bold text-foreground">
            Pesanan
          </h2>
        </div>

        <div className="flex items-center gap-4">
          {totalItems > 0 && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="touch-target relative text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Hapus semua
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pesanan"
              className="-my-2 -mr-2 grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 short:flex-none short:overflow-visible">
        {items.length === 0 ? (
          <EmptyState message="Belum ada pesanan. Klik menu untuk menambahkan." />
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => (
              <MenuBasket
                key={item.id}
                name={item.name}
                price={item.price}
                quantity={item.quantity}
                onDecrease={() => onDecrease?.(item.id)}
                onIncrease={() => onIncrease?.(item.id)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-auto shrink-0 space-y-2.5 border-t border-border pt-3.5 text-base">
        {onOrderSourceChange && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Sumber pesanan</span>
            <DropdownSelect
              value={orderSource}
              onChange={onOrderSourceChange}
              options={CHANNEL_OPTIONS}
              ariaLabel="Pilih sumber pesanan"
              className="min-w-36"
            />
          </div>
        )}

        <div className="flex items-center justify-between text-muted-foreground">
          <span>Total item</span>
          <span className="text-lg font-bold text-foreground">{totalItems} item</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-base font-semibold text-foreground">Harga total</span>
          <span className="text-xl font-extrabold text-foreground">
            {formatRupiah(totalPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={totalItems === 0 || isSubmitting}
          onClick={onConfirm}
          className="mt-2 w-full rounded-xl bg-primary py-3 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {isSubmitting ? 'Menyimpan...' : 'Konfirmasi Pesanan'}
        </button>
      </div>
    </aside>
  )
}

export default Basket
