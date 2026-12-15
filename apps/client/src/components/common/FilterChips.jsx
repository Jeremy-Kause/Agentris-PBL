import { cn } from '@/lib/utils'

// Di mobile chip digeser menyamping dalam satu baris, mulai `sm` turun ke baris berikutnya.
function FilterChips({ items = [], value, onChange, ariaLabel, className = '' }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'no-scrollbar flex items-center gap-2 overflow-x-auto overscroll-x-contain sm:flex-wrap sm:overflow-visible',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = value === item.value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(item.value)}
            className={cn(
              'shrink-0 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-10 cursor-pointer',
              isActive
                ? 'bg-foreground text-background'
                : 'border border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

export default FilterChips
