import { RotateCcw, Star, X } from 'lucide-react'
import DropdownSelect from '@/components/common/DropdownSelect'
import EmptyState from '@/components/common/EmptyState'
import Search from '@/components/common/Search'
import { SOURCE_FILTER_OPTIONS } from '@/utils/reviews'
import { cn } from '@/lib/utils'
import ReviewCard from './ReviewCard'

function ReviewList({
  reviews = [],
  loading = false,
  error = null,
  summary,
  sentimentFilter,
  onSentimentFilterChange,
  sourceFilter,
  onSourceFilterChange,
  ratingFilter,
  onClearRatingFilter,
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onResetFilters,
  canDelete = false,
  onRequestDelete,
}) {
  const sentimentTabs = [
    { label: 'Semua', value: 'semua', count: summary?.total ?? 0 },
    { label: 'Positif', value: 'positif', count: summary?.positif ?? 0 },
    { label: 'Negatif', value: 'negatif', count: summary?.negatif ?? 0 },
  ]

  return (
    <section aria-label="Daftar ulasan" className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter sentimen ulasan"
          className="flex w-full shrink-0 items-center gap-1 rounded-xl bg-secondary p-1 sm:inline-flex sm:w-auto sm:self-start"
        >
          {sentimentTabs.map(({ label, value, count }) => {
            const isActive = sentimentFilter === value
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSentimentFilterChange?.(value)}
                className={cn(
                  'inline-flex flex-auto items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition-colors pointer-coarse:min-h-10 sm:flex-none sm:px-3.5 cursor-pointer',
                  isActive
                    ? 'bg-foreground text-background shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{label}</span>
                <span
                  className={cn(
                    'tabular-nums',
                    isActive ? 'text-background/80' : 'text-muted-foreground',
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <Search
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Cari ulasan atau pelanggan"
          className="flex-1 sm:w-auto md:w-auto"
        />

        <DropdownSelect
          value={sourceFilter}
          onChange={onSourceFilterChange}
          options={SOURCE_FILTER_OPTIONS}
          ariaLabel="Filter sumber ulasan"
          className="w-full min-w-44 shrink-0 lg:w-auto"
        />
      </div>

      {(ratingFilter !== null || hasActiveFilters) && (
        <div className="flex flex-wrap items-center gap-2">
          {ratingFilter !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-sm font-medium text-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <span>Rating {ratingFilter} bintang</span>
              <button
                type="button"
                onClick={onClearRatingFilter}
                aria-label="Hapus filter rating"
                className="touch-target relative ml-0.5 rounded-full p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium text-muted-foreground transition-colors pointer-coarse:min-h-10 hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filter</span>
            </button>
          )}
        </div>
      )}

      {error || loading || reviews.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card shadow-xs">
          <EmptyState
            message={
              error ||
              (loading
                ? 'Memuat ulasan...'
                : 'Tidak ada ulasan yang cocok dengan filter ini.')
            }
            className="min-h-48"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:gap-4">
          {reviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              canDelete={canDelete}
              onRequestDelete={onRequestDelete}
            />
          ))}
        </div>
      )}
    </section>
  )
}

export default ReviewList
