import { cn } from '@/lib/utils'
import { handleInputChange } from '@/utils/handleInputChange'

function DateInput({
  id = 'transaction-date',
  label = 'Tanggal',
  value,
  onChange,
  layout = 'inline',
  className = '',
}) {
  const isStacked = layout === 'stacked'

  return (
    <div
      className={
        isStacked
          ? `flex min-w-0 flex-col gap-1.5 ${className}`
          : `flex items-center gap-2 ${className}`
      }
    >
      <label
        htmlFor={id}
        className={
          isStacked
            ? 'text-base font-semibold text-foreground'
            : 'text-base font-medium text-muted-foreground'
        }
      >
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={handleInputChange(onChange)}
        className={cn(
          'min-w-0 rounded-xl border border-border bg-card px-3.5 py-2.5 text-base text-foreground focus:border-foreground/50 focus:outline-none',
          isStacked ? 'w-full' : 'flex-1 sm:flex-none',
        )}
      />
    </div>
  )
}

export default DateInput
