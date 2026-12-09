import prisma from '../../../utils/prisma.js'
import { buildCatatanWhere } from '../utils/catatanQuery.js'

export const createPengeluaran = (records) => {
  return prisma.$transaction(
    records.map((record) => prisma.pengeluaran.create({ data: record })),
  )
}

export const findAllPengeluaran = (filter = {}) => {
  return prisma.pengeluaran.findMany({
    where: buildCatatanWhere(filter),
    orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
  })
}

export const findPengeluaranById = (idPengeluaran) => {
  return prisma.pengeluaran.findUnique({ where: { idPengeluaran } })
}

export const updatePengeluaranById = (idPengeluaran, data) => {
  return prisma.pengeluaran.update({ where: { idPengeluaran }, data })
}

export const deletePengeluaranById = (idPengeluaran) => {
  return prisma.pengeluaran.delete({ where: { idPengeluaran } })
}
