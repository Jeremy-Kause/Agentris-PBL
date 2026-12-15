import { formatRupiah } from '@/utils/formatRupiah'

function BalanceCard({
  label,
  description,
  value,
  icon,
  iconClass,
  valueClass,
  loading = false,
}) {
  return (
    // Mobile: ringkas, ikon di kanan sejajar label + nominal. Mulai `md`: label + ikon di atas nominal.
    <div className="grid grid-cols-[minmax(0,1fr)_auto] content-between items-center gap-x-3 rounded-2xl border border-border bg-card px-5 py-4 shadow-xs md:gap-y-3 md:py-5">
      <p className="truncate text-sm font-semibold text-muted-foreground md:text-base">
        {label}
      </p>
      <div
        className={`row-span-2 grid h-10 w-10 place-items-center rounded-xl md:row-span-1 ${iconClass}`}
      >
        {icon}
      </div>

      <div className="min-w-0 md:col-span-2">
        {loading ? (
          <p className="flex h-8 items-center">
            <span className="sr-only">Memuat {label}</span>
            <span
              aria-hidden="true"
              className="h-6 w-32 animate-pulse rounded-md bg-secondary"
            />
          </p>
        ) : (
          <p
            className={`truncate text-2xl font-extrabold tracking-tight tabular-nums ${valueClass}`}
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
