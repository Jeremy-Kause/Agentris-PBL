import prisma from '../../../utils/prisma.js'
import { buildCatatanWhere } from '../utils/catatanQuery.js'

export const createPengeluaran = (records) => {
  return prisma.$transaction(
    records.map((record) => prisma.pengeluaran.create({ data: record })),
  )
}

export const findAllPengeluaran = (filter = {}, { skip, take } = {}) => {
  return prisma.pengeluaran.findMany({
    where: buildCatatanWhere(filter, 'kategori'),
    // idPengeluaran sebagai penentu terakhir supaya urutan antarhalaman tetap stabil.
    orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }, { idPengeluaran: 'desc' }],
    skip,
    take,
  })
}

// Jumlah catatan dan total pengeluaran dalam filter, untuk daftar yang dibagi per halaman.
export const summarizePengeluaran = (filter = {}) => {
  return prisma.pengeluaran.aggregate({
    where: buildCatatanWhere(filter, 'kategori'),
    _count: { _all: true },
    _sum: { total: true },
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
