import { buildDateRangeFilter } from '../../../utils/date.js'

export const buildCatatanWhere = ({ startDate, endDate, sumberData } = {}) => {
  const where = {}
  const tanggal = buildDateRangeFilter({ startDate, endDate })

  if (tanggal) {
    where.tanggal = tanggal
  }
  if (sumberData) {
    where.sumberData = sumberData
  }

  return where
}
