import { cn } from '@/lib/utils'

function QuickChips({
  items = [],
  selectedValue = '',
  onSelect,
  label = 'Pilihan cepat',
  className = '',
}) {
  if (items.length === 0) return null

  return (
    <div className="space-y-2">
      {label && <p className="text-sm font-medium text-muted-foreground">{label}</p>}
      <div className={cn(
          'no-scrollbar flex gap-2 overflow-x-auto overscroll-x-contain sm:flex-wrap sm:overflow-visible',
          className,
        )}>
        {items.map((item) => {
          const isSelected =
            selectedValue.trim().toLowerCase() === item.toLowerCase()

          return (
            <button
              key={item}
              type="button"
              onClick={() => onSelect?.(item)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors pointer-coarse:min-h-10 cursor-pointer ${
                isSelected
                  ? 'bg-foreground text-background'
                  : 'border border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              }`}
            >
              {item}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default QuickChips
