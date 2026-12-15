import { Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatMediumDate } from '@/utils/date'
import { getInitials } from '@/utils/user'
import StarRating from './StarRating'

const SENTIMENT_BADGE = {
  positif: {
    label: 'Positif',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  negatif: {
    label: 'Negatif',
    className: 'border-rose-200 bg-rose-50 text-rose-600',
  },
  netral: {
    label: 'Netral',
    className: 'border-border bg-secondary text-foreground',
  },
}

const PENDING_BADGE = {
  label: 'Belum dianalisis',
  className: 'border-border bg-background text-muted-foreground',
}

function ReviewCard({ review, canDelete = false, onRequestDelete }) {
  const {
    namaPelanggan,
    sumberLabel,
    rating,
    isiUlasan,
    sentimen,
    confidence,
    tanggal,
  } = review

  const displayName = namaPelanggan?.trim() || `Pengulas ${sumberLabel}`
  const badge = SENTIMENT_BADGE[sentimen] ?? PENDING_BADGE
  const isNegative = sentimen === 'negatif'
  const hasRating = typeof rating === 'number' && rating >= 1 && rating <= 5
  const confidencePct =
    typeof confidence === 'number' ? Math.round(confidence * 100) : null

  return (
    <article
      className={cn(
        'rounded-2xl border border-border bg-card p-4 shadow-xs sm:py-5 transition-colors hover:border-foreground/20 sm:px-6',
        isNegative && 'border-l-[3px] border-l-rose-500',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-foreground select-none"
          >
            {getInitials(displayName)}
          </span>

          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-foreground">
              {displayName}
            </h3>
            <p className="text-sm text-muted-foreground">
              {formatMediumDate(tanggal)} · {sumberLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 max-sm:flex-1 max-sm:justify-between">
          <span
            title={
              confidencePct !== null
                ? `Keyakinan klasifikasi sentimen AI: ${confidencePct}%`
                : undefined
            }
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums',
              badge.className,
            )}
          >
            <span>{badge.label}</span>
            {confidencePct !== null && <span>{confidencePct}%</span>}
          </span>

          {canDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete?.(review)}
              aria-label={`Hapus ulasan dari ${displayName}`}
              title="Hapus ulasan"
              className="grid h-9 w-9 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-xl text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2">
        {hasRating ? (
          <>
            <StarRating value={rating} size="sm" />
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {rating}/5
            </span>
          </>
        ) : (
          <span className="text-sm font-medium text-muted-foreground">
            Tanpa rating
          </span>
        )}
      </div>

      <p className="mt-2.5 text-base leading-relaxed text-foreground">
        {isiUlasan}
      </p>
    </article>
  )
}

export default ReviewCard
