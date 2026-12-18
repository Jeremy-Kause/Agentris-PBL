import { useMemo } from 'react'
import { getUlasanRequest } from '@/apis/ulasanApi'
import { useRemoteData } from '@/hooks/useRemoteData'
import { resolvePeriodBounds } from '@/utils/periodFilter'
import { getSourceLabel } from '@/utils/reviews'

const EMPTY = { reviews: [] }

export function useUlasanData({ period, startDate, endDate }) {
  const { start, end } = resolvePeriodBounds(period, startDate, endDate)
  const isRangeValid = !start || !end || start <= end

  const { data, loading, error, reload } = useRemoteData(
    () =>
      isRangeValid
        ? getUlasanRequest({ startDate: start, endDate: end })
        : Promise.resolve(EMPTY),
    `${start}|${end}`,
    EMPTY,
  )

  const reviews = useMemo(
    () =>
      data.reviews.map((review) => ({
        ...review,
        sumberLabel: getSourceLabel(review.sumber),
      })),
    [data],
  )

  return { reviews, loading, error, reload }
}
