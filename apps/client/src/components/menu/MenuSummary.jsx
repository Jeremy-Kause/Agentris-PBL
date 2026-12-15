import { CheckCircle2, EyeOff, UtensilsCrossed } from 'lucide-react'

function MenuSummary({ total = 0, aktifCount = 0, nonaktifCount = 0 }) {
  const cards = [
    {
      label: 'Total Menu',
      description: 'Seluruh item katalog warung',
      value: total,
      valueClass: 'text-foreground',
      iconClass: 'bg-secondary text-foreground',
      icon: UtensilsCrossed,
    },
    {
      label: 'Aktif di Kasir',
      description: 'Tersedia untuk dicatat',
      value: aktifCount,
      valueClass: 'text-emerald-700',
      iconClass: 'bg-emerald-50 text-emerald-700',
      icon: CheckCircle2,
    },
    {
      label: 'Nonaktif / Habis',
      description: 'Disembunyikan dari kasir',
      value: nonaktifCount,
      valueClass: 'text-muted-foreground',
      iconClass: 'bg-secondary text-muted-foreground',
      icon: EyeOff,
    },
  ]

  return (
    <section
      aria-label="Ringkasan katalog menu"
      className="grid grid-cols-3 gap-2.5 md:gap-6"
    >
      {cards.map(
        ({ label, description, value, valueClass, iconClass, icon: Icon }) => (
          <div
            key={label}
            className="flex flex-col justify-between rounded-2xl border border-border bg-card px-3 py-3.5 shadow-xs md:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-muted-foreground md:truncate md:text-base">
                {label}
              </p>
              <div
                className={`hidden h-10 w-10 shrink-0 place-items-center rounded-xl md:grid ${iconClass}`}
              >
                <Icon className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-1 md:mt-3">
              <p
                className={`text-base font-extrabold tracking-tight whitespace-nowrap tabular-nums md:text-2xl ${valueClass}`}
              >
                {value} menu
              </p>
              <p className="mt-1 hidden truncate text-sm text-muted-foreground md:block">
                {description}
              </p>
            </div>
          </div>
        ),
      )}
    </section>
  )
}

export default MenuSummary
