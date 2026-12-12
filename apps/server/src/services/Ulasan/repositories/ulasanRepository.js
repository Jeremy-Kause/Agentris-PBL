import prisma from '../../../utils/prisma.js'
import { buildDateRangeFilter } from '../../../utils/date.js'

export const findAllUlasan = ({ startDate, endDate, sentimen, sumber, search } = {}) => {
  const where = {}
  const tanggalUlasan = buildDateRangeFilter({ startDate, endDate })

  if (tanggalUlasan) where.tanggalUlasan = tanggalUlasan
  if (sentimen) where.sentimen = sentimen
  if (sumber) where.sumber = sumber
  if (search) {
    where.OR = [
      { isiUlasan: { contains: search, mode: 'insensitive' } },
      { namaPelanggan: { contains: search, mode: 'insensitive' } },
    ]
  }

  return prisma.ulasan.findMany({
    where,
    orderBy: [{ tanggalUlasan: 'desc' }, { createdAt: 'desc' }],
  })
}

export const createManyUlasan = (records) => {
  return prisma.$transaction(
    records.map((data) => prisma.ulasan.create({ data })),
  )
}

export const findUlasanById = (idUlasan) => {
  return prisma.ulasan.findUnique({ where: { idUlasan } })
}

export const deleteUlasanById = (idUlasan) => {
  return prisma.ulasan.delete({ where: { idUlasan } })
}
