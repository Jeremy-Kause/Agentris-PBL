import { useState } from 'react'
import { Calendar, Plus } from 'lucide-react'
import DateRangeFilter from '@/components/common/DateRangeFilter'
import DropdownSelect from '@/components/common/DropdownSelect'
import PageHeader from '@/components/common/PageHeader'
import Toast from '@/components/common/Toast'
import PageLayout from '@/components/layout/PageLayout'
import AddReviewModal from '@/components/ulasan/AddReviewModal'
import DeleteReviewDialog from '@/components/ulasan/DeleteReviewDialog'
import RatingSummary from '@/components/ulasan/RatingSummary'
import ReviewList from '@/components/ulasan/ReviewList'
import ReviewStats from '@/components/ulasan/ReviewStats'
import { useAlert } from '@/hooks/useAlert'
import { useAuth } from '@/hooks/useAuth'
import { useUlasan } from '@/hooks/useUlasan'
import { AUTH_GUARD_DISABLED } from '@/lib/authConfig'
import { PERIOD_OPTIONS } from '@/utils/periodFilter'

const SENTIMENT_LABELS = {
  positif: 'Positif',
  negatif: 'Negatif',
  netral: 'Netral',
}

function Ulasan() {
  const { user } = useAuth()
  const { alert, showSuccess, showError, clearAlert } = useAlert()
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)

  const {
    loading,
    error,
    period,
    setPeriod,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    sentimentFilter,
    setSentimentFilter,
    toggleSentimentFilter,
    sourceFilter,
    setSourceFilter,
    ratingFilter,
    setRatingFilter,
    toggleRatingFilter,
    searchQuery,
    setSearchQuery,
    hasActiveFilters,
    resetFilters,
    summary,
    reviews,
    addReview,
    deleteReview,
  } = useUlasan()

  const canDelete = AUTH_GUARD_DISABLED ? true : user?.role === 'owner'

  const handleAddReview = async (payload) => {
    const result = await addReview(payload)
    if (!result.ok) return result

    setIsAddOpen(false)
    const label = SENTIMENT_LABELS[result.data.sentimen]
    showSuccess(
      label
        ? `Ulasan ditambahkan (Sentimen: ${label})`
        : 'Ulasan ditambahkan. Sentimen belum dianalisis karena layanan AI belum tersedia.',
    )
    return result
  }

  const handleConfirmDelete = async (id) => {
    const result = await deleteReview(id)
    if (!result.ok) {
      showError(result.error)
      return
    }
    setPendingDelete(null)
    showSuccess('Ulasan berhasil dihapus')
  }

  return (
    <PageLayout
      overlay={
        <>
          <Toast alert={alert} onClose={clearAlert} />

          {isAddOpen && (
            <AddReviewModal
              onClose={() => setIsAddOpen(false)}
              onSubmit={handleAddReview}
            />
          )}

          <DeleteReviewDialog
            review={pendingDelete}
            onCancel={() => setPendingDelete(null)}
            onConfirm={handleConfirmDelete}
          />
        </>
      }
    >
      <PageHeader
        title="Ulasan"
        actions={
          <div className="flex w-full items-center gap-2.5 sm:w-auto sm:gap-3">
            <DropdownSelect
              value={period}
              onChange={setPeriod}
              options={PERIOD_OPTIONS}
              ariaLabel="Filter periode ulasan"
              icon={<Calendar className="h-4 w-4" />}
              className="min-w-0 flex-1 sm:min-w-40 sm:flex-none"
            />

            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 whitespace-nowrap pointer-coarse:min-h-11 sm:flex-none sm:px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:text-base cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Ulasan</span>
            </button>
          </div>
        }
      >
        {period === 'custom' && (
          <DateRangeFilter
            idPrefix="ulasan"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
          />
        )}
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <RatingSummary
            averageRating={summary.averageRating}
            total={summary.total}
            ratedCount={summary.ratedCount}
            unratedCount={summary.unratedCount}
            distribution={summary.ratingDistribution}
            activeStar={ratingFilter}
            onSelectStar={toggleRatingFilter}
            loading={loading}
          />
        </div>

        <div className="lg:col-span-7">
          <ReviewStats
            summary={summary}
            loading={loading}
            activeSentiment={sentimentFilter}
            onToggleSentiment={toggleSentimentFilter}
          />
        </div>
      </div>

      <ReviewList
        reviews={reviews}
        loading={loading}
        error={error}
        summary={summary}
        sentimentFilter={sentimentFilter}
        onSentimentFilterChange={setSentimentFilter}
        sourceFilter={sourceFilter}
        onSourceFilterChange={setSourceFilter}
        ratingFilter={ratingFilter}
        onClearRatingFilter={() => setRatingFilter(null)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        canDelete={canDelete}
        onRequestDelete={setPendingDelete}
      />
    </PageLayout>
  )
}

export default Ulasan
