import { buildDateRangeFilter } from '../../../utils/date.js'

const DEFAULT_PAGE_SIZE = 20

// channelField: kolom kanal di tabel terkait (sumberPesanan atau kategori).
export const buildCatatanWhere = (
  { startDate, endDate, sumberData, kanal } = {},
  channelField,
) => {
  const where = {}
  const tanggal = buildDateRangeFilter({ startDate, endDate })

  if (tanggal) {
    where.tanggal = tanggal
  }
  if (sumberData) {
    where.sumberData = sumberData
  }
  if (kanal && channelField) {
    where[channelField] = kanal
  }

  return where
}

// Mengembalikan null bila page dan limit tidak dikirim (semua data dikirim).
export const resolvePagination = ({ page, limit } = {}) => {
  if (page === undefined && limit === undefined) return null

  const currentPage = page ?? 1
  const pageSize = limit ?? DEFAULT_PAGE_SIZE

  return {
    page: currentPage,
    limit: pageSize,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  }
}

export const buildPaginationMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
})
