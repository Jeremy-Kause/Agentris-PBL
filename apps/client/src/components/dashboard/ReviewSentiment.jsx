import { Link } from 'react-router-dom'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import EmptyState from '@/components/common/EmptyState'
import Panel from '@/components/common/Panel'
import { getUnlabeledSentimentNote } from '@/utils/reviews'

function ReviewSentiment({ sentiment, loading = false }) {
  const {
    total = 0,
    positif = 0,
    negatif = 0,
    positifPct = 0,
    negatifPct = 0,
  } = sentiment ?? {}
  const unlabeledNote = getUnlabeledSentimentNote(sentiment)

  return (
    <Panel
      as="aside"
      title="Sentimen Ulasan"
      action={
        <Link
          to="/ulasan"
          className="touch-target relative text-sm font-semibold text-primary hover:underline"
        >
          Lihat semua
        </Link>
      }
    >
      {loading ? (
        <EmptyState message="Memuat ulasan..." />
      ) : total === 0 ? (
        <EmptyState message="Belum ada ulasan pada periode ini." />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Klasifikasi biner AI</span>
            <span className="tabular-nums">{total} ulasan</span>
          </div>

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

          {unlabeledNote && (
            <p className="-mt-2 text-xs text-muted-foreground tabular-nums">
              {unlabeledNote}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between text-emerald-700">
                <span className="text-sm font-semibold">Positif</span>
                <ThumbsUp className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {positifPct}%
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {positif} ulasan
              </p>
            </div>

            <div className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between text-rose-600">
                <span className="text-sm font-semibold">Negatif</span>
                <ThumbsDown className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {negatifPct}%
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {negatif} ulasan
              </p>
            </div>
          </div>
        </div>
      )}
    </Panel>
  )
}

export default ReviewSentiment
