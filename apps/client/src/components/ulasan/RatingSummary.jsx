import { Star } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import { cn } from '@/lib/utils'
import StarRating from './StarRating'

function RatingSummary({
  averageRating = 0,
  total = 0,
  ratedCount = 0,
  unratedCount = 0,
  distribution = [],
  activeStar = null,
  onSelectStar,
  loading = false,
}) {
  const formattedAvg = averageRating.toFixed(1).replace('.', ',')

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-bold text-foreground sm:text-xl">
        Rating Pelanggan
      </h2>

      {loading || ratedCount === 0 ? (
        <EmptyState
          message={
            loading
              ? 'Memuat rating pelanggan...'
              : 'Belum ada ulasan ber-rating pada periode ini.'
          }
          className="mt-4"
        />
      ) : (
        <div className="mt-4 flex flex-1 flex-col gap-4 sm:mt-5 sm:flex-row sm:items-center sm:gap-7">
          <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-start sm:justify-center sm:gap-2.5">
            <span className="text-4xl leading-none font-extrabold tracking-tight text-foreground tabular-nums sm:text-5xl">
              {formattedAvg}
            </span>

            <div>
              <StarRating value={averageRating} size="sm" />

              <p className="text-sm text-muted-foreground tabular-nums sm:mt-2">
                {total} ulasan
              </p>
              {unratedCount > 0 && (
                <p className="text-xs text-muted-foreground/80 tabular-nums">
                  {unratedCount} tanpa rating
                </p>
              )}
            </div>
          </div>

          <ul
            className="flex-1 space-y-2 pointer-coarse:space-y-0"
            aria-label="Distribusi rating bintang"
          >
            {distribution.map(({ star, count, percentage }) => {
              const isActive = activeStar === star
              return (
                <li key={star}>
                  <button
                    type="button"
                    onClick={() => onSelectStar?.(star)}
                    aria-pressed={isActive}
                    title={`Filter ulasan bintang ${star}`}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-2 py-1 text-left transition-colors pointer-coarse:min-h-10 cursor-pointer',
                      isActive
                        ? 'bg-secondary ring-1 ring-foreground/25'
                        : 'hover:bg-background',
                    )}
                  >
                    <span className="flex w-8 shrink-0 items-center justify-end gap-0.5 text-sm font-semibold text-foreground tabular-nums">
                      {star}
                      <Star className="h-3 w-3 fill-foreground text-foreground" />
                    </span>

                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          isActive ? 'bg-foreground' : 'bg-amber-500',
                        )}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>

                    <span className="w-6 shrink-0 text-right text-sm font-medium text-muted-foreground tabular-nums">
                      {count}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}

export default RatingSummary
