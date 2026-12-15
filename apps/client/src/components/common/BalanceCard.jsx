import { cn } from '@/lib/utils'
import { formatRupiah } from '@/utils/formatRupiah'

function BalanceCard({
  label,
  description,
  value,
  icon,
  iconClass,
  valueClass,
  loading = false,
  compact = false,
  className = '',
}) {
  return (
    // Mobile: ringkas, ikon di kanan sejajar label + nominal; `compact` tanpa ikon untuk kartu setengah lebar.
    // Mulai `md`: label + ikon di atas nominal.
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] content-between items-center rounded-2xl border border-border bg-card py-4 shadow-xs md:gap-x-3 md:gap-y-3 md:px-5 md:py-5',
        compact ? 'px-4 min-[360px]:max-md:grid-cols-1' : 'gap-x-3 px-5',
        className,
      )}
    >
      <p className="truncate text-sm font-semibold text-muted-foreground md:text-base">
        {label}
      </p>
      <div
        className={cn(
          'row-span-2 grid h-10 w-10 place-items-center rounded-xl md:row-span-1',
          compact && 'max-md:hidden',
          iconClass,
        )}
      >
        {icon}
      </div>

      <div className="min-w-0 md:col-span-2">
        {loading ? (
          <p className="flex h-8 items-center">
            <span className="sr-only">Memuat {label}</span>
            <span
              aria-hidden="true"
              className="h-6 w-32 max-w-full animate-pulse rounded-md bg-secondary"
            />
          </p>
        ) : (
          <p
            className={cn(
              'text-2xl font-extrabold tracking-tight tabular-nums md:truncate',
              compact && 'wrap-anywhere max-md:text-lg',
              valueClass,
            )}
          >
            {formatRupiah(value)}
          </p>
        )}
        <p className="mt-1 hidden truncate text-sm text-muted-foreground md:block">
          {description}
        </p>
      </div>
    </div>
  )
}

export default BalanceCard
