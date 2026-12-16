import EmptyState from '@/components/common/EmptyState'
import { cn } from '@/lib/utils'
import { getUnlabeledSentimentNote } from '@/utils/reviews'

function ReviewStats({
  summary,
  loading = false,
  activeSentiment = 'semua',
  onToggleSentiment,
}) {
  const {
    total = 0,
    positif = 0,
    negatif = 0,
    positifPct = 0,
    negatifPct = 0,
  } = summary ?? {}
  const unlabeledNote = getUnlabeledSentimentNote(summary)

  const sentimentTiles = [
    {
      key: 'positif',
      label: 'Positif',
      pct: positifPct,
      count: positif,
      surfaceClass: 'bg-emerald-50/90 hover:bg-emerald-50',
      activeRingClass: 'ring-2 ring-emerald-600/40',
      textClass: 'text-emerald-700',
    },
    {
      key: 'negatif',
      label: 'Negatif',
      pct: negatifPct,
      count: negatif,
      surfaceClass: 'bg-rose-50/90 hover:bg-rose-50',
      activeRingClass: 'ring-2 ring-rose-500/40',
      textClass: 'text-rose-700',
    },
  ]

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <h2 className="text-lg font-bold text-foreground sm:text-xl">
          Analisis Sentimen AI
        </h2>
        <span className="text-xs font-medium text-muted-foreground">
          Klik kartu untuk filter
        </span>
      </div>

      {loading || total === 0 ? (
        <EmptyState
          message={
            loading
              ? 'Memuat statistik ulasan...'
              : 'Belum ada statistik ulasan pada periode ini.'
          }
          className="mt-4"
        />
      ) : (
        <div className="mt-4 flex flex-1 sm:mt-5 flex-col justify-between gap-4">
          {unlabeledNote && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {unlabeledNote}
            </p>
          )}

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            {positifPct > 0 && (
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${positifPct}%` }}
                title={`Positif: ${positifPct}%`}
              />
            )}
            {negatifPct > 0 && (
              <div
                className="h-full bg-rose-500 transition-all duration-300"
                style={{ width: `${negatifPct}%` }}
                title={`Negatif: ${negatifPct}%`}
              />
            )}
          </div>

          <div className="grid flex-1 grid-cols-2 gap-3 sm:gap-3.5">
            {sentimentTiles.map(
              ({
                key,
                label,
                pct,
                count,
                surfaceClass,
                activeRingClass,
                textClass,
              }) => {
                const isActive = activeSentiment === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggleSentiment?.(key)}
                    aria-pressed={isActive}
                    className={cn(
                      'flex flex-col justify-center rounded-xl px-4 py-3.5 text-left sm:px-5 sm:py-4 transition-all cursor-pointer',
                      surfaceClass,
                      isActive && activeRingClass,
                    )}
                  >
                    <p
                      className={cn(
                        'text-sm font-semibold tabular-nums',
                        textClass,
                      )}
                    >
                      {label} · {count}
                    </p>
                    <p
                      className={cn(
                        'mt-1.5 text-3xl font-extrabold tracking-tight tabular-nums',
                        textClass,
                      )}
                    >
                      {pct}%
                    </p>
                  </button>
                )
              },
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default ReviewStats
