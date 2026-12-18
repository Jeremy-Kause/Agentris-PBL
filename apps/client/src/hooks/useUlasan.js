import { useMemo, useState } from 'react'
import { createUlasanRequest, deleteUlasanRequest } from '@/apis/ulasanApi'
import { runMutation } from '@/hooks/useRemoteData'
import { useUlasanData } from '@/hooks/useUlasanData'
import { getTodayLocalDate } from '@/utils/date'
import { resolvePeriodBounds } from '@/utils/periodFilter'
import { computeSentimentSummary } from '@/utils/reviews'

export function useUlasan() {
  const [period, setPeriod] = useState('bulan')
  const [startDate, setStartDate] = useState(() => resolvePeriodBounds('bulan').start)
  const [endDate, setEndDate] = useState(() => resolvePeriodBounds('bulan').end)
  const [sentimentFilter, setSentimentFilter] = useState('semua')
  const [sourceFilter, setSourceFilter] = useState('semua')
  const [ratingFilter, setRatingFilter] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  const {
    reviews: periodReviews,
    loading,
    error,
    reload,
  } = useUlasanData({ period, startDate, endDate })

  const summary = useMemo(() => {
    const sentiment = computeSentimentSummary(periodReviews)
    const { total } = sentiment

    const ratedReviews = periodReviews.filter(
      (r) => typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5,
    )
    const ratedCount = ratedReviews.length
    const unratedCount = total - ratedCount
    const averageRating =
      ratedCount > 0
        ? ratedReviews.reduce((sum, r) => sum + r.rating, 0) / ratedCount
        : 0

    const ratingDistribution = [5, 4, 3, 2, 1].map((star) => {
      const count = ratedReviews.filter((r) => r.rating === star).length
      const percentage =
        ratedCount > 0 ? Math.round((count / ratedCount) * 100) : 0
      return { star, count, percentage }
    })

    return {
      ...sentiment,
      ratedCount,
      unratedCount,
      averageRating,
      ratingDistribution,
    }
  }, [periodReviews])

  const filteredReviews = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return [...periodReviews]
      .filter((review) => {
        if (sentimentFilter !== 'semua' && review.sentimen !== sentimentFilter) {
          return false
        }
        if (sourceFilter !== 'semua' && review.sumber !== sourceFilter) {
          return false
        }
        if (ratingFilter !== null && review.rating !== ratingFilter) {
          return false
        }
        if (query) {
          const nama = (review.namaPelanggan || '').toLowerCase()
          const isi = (review.isiUlasan || '').toLowerCase()
          const sumber = (review.sumberLabel || '').toLowerCase()
          if (
            !nama.includes(query) &&
            !isi.includes(query) &&
            !sumber.includes(query)
          ) {
            return false
          }
        }
        return true
      })
      .sort(
        (a, b) =>
          b.tanggal.localeCompare(a.tanggal) ||
          (b.createdAt || '').localeCompare(a.createdAt || '') ||
          b.id.localeCompare(a.id),
      )
  }, [
    periodReviews,
    sentimentFilter,
    sourceFilter,
    ratingFilter,
    searchQuery,
  ])

  const hasActiveFilters =
    sentimentFilter !== 'semua' ||
    sourceFilter !== 'semua' ||
    ratingFilter !== null ||
    searchQuery.trim().length > 0

  const toggleSentimentFilter = (nextSentiment) => {
    setSentimentFilter((current) =>
      current === nextSentiment ? 'semua' : nextSentiment,
    )
  }

  const toggleRatingFilter = (star) => {
    setRatingFilter((current) => (current === star ? null : star))
  }

  const resetFilters = () => {
    setSentimentFilter('semua')
    setSourceFilter('semua')
    setRatingFilter(null)
    setSearchQuery('')
  }

  const addReview = async ({ sumber, namaPelanggan, rating, isiUlasan, tanggal }) => {
    const result = await runMutation(
      () =>
        createUlasanRequest({
          sumber,
          namaPelanggan: namaPelanggan?.trim() || null,
          rating: typeof rating === 'number' ? rating : null,
          isiUlasan: isiUlasan.trim(),
          tanggal: tanggal || getTodayLocalDate(),
        }),
      'Gagal menyimpan ulasan',
    )
    if (result.ok) reload()
    return result
  }

  const deleteReview = async (id) => {
    const result = await runMutation(
      () => deleteUlasanRequest(id),
      'Gagal menghapus ulasan',
    )
    if (result.ok) reload()
    return result
  }

  return {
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
    reviews: filteredReviews,
    addReview,
    deleteReview,
  }
}
