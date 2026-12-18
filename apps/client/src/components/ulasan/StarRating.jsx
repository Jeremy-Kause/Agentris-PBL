import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

const SIZE_MAP = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
}

function StarRating({
  value = 0,
  size = 'sm',
  interactive = false,
  onChange,
  className = '',
}) {
  const iconSize = SIZE_MAP[size] ?? SIZE_MAP.sm
  const rounded = Math.round(value)

  if (interactive) {
    return (
      <div
        role="radiogroup"
        aria-label="Pilih rating bintang"
        className={cn('inline-flex items-center sm:gap-1', className)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= value
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${star} bintang`}
              onClick={() => onChange?.(star)}
              className="rounded-lg p-2 transition-transform sm:p-1 hover:scale-110 active:scale-95 cursor-pointer"
            >
              <Star
                className={cn(
                  iconSize,
                  isFilled
                    ? 'fill-amber-400 text-amber-500'
                    : 'fill-transparent text-muted-foreground/35',
                )}
              />
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      aria-label={`Rating ${value} dari 5`}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= rounded
        return (
          <Star
            key={star}
            className={cn(
              iconSize,
              isFilled
                ? 'fill-amber-400 text-amber-500'
                : 'fill-transparent text-muted-foreground/30',
            )}
          />
        )
      })}
    </div>
  )
}

export default StarRating
