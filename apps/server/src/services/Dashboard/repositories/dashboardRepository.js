import prisma from '../../../utils/prisma.js'
import { buildDateRangeFilter } from '../../../utils/date.js'

export const findPenjualanSummaryRows = ({ startDate, endDate }) => {
  return prisma.penjualan.findMany({
    where: { tanggal: buildDateRangeFilter({ startDate, endDate }) },
    select: {
      idTransaksi: true,
      tanggal: true,
      totalTransaksi: true,
      createdAt: true,
    },
  })
}

export const findPengeluaranSummaryRows = ({ startDate, endDate }) => {
  return prisma.pengeluaran.findMany({
    where: { tanggal: buildDateRangeFilter({ startDate, endDate }) },
    select: {
      tanggal: true,
      total: true,
      createdAt: true,
    },
  })
}

export const findTopMenus = ({ startDate, endDate, sumberData } = {}, limit = 5) => {
  const tanggal = buildDateRangeFilter({ startDate, endDate })
  const penjualanWhere = {}
  if (tanggal) penjualanWhere.tanggal = tanggal
  if (sumberData) penjualanWhere.sumberData = sumberData

  return prisma.penjualanDetail.groupBy({
    by: ['namaMenu'],
    where: Object.keys(penjualanWhere).length > 0 ? { penjualan: penjualanWhere } : undefined,
    _sum: {
      jumlah: true,
      subtotal: true,
    },
    orderBy: [
      { _sum: { jumlah: 'desc' } },
      { _sum: { subtotal: 'desc' } },
      { namaMenu: 'asc' },
    ],
    take: limit,
  })
}

export const findRecentPenjualanItems = ({ startDate, endDate }, limit = 5) => {
  return prisma.penjualanDetail.findMany({
    where: {
      penjualan: { tanggal: buildDateRangeFilter({ startDate, endDate }) },
    },
    select: {
      idDetail: true,
      idTransaksi: true,
      namaMenu: true,
      jumlah: true,
      subtotal: true,
      penjualan: {
        select: {
          tanggal: true,
          createdAt: true,
        },
      },
    },
    orderBy: [
      { penjualan: { tanggal: 'desc' } },
      { penjualan: { createdAt: 'desc' } },
      { idDetail: 'desc' },
    ],
    take: limit,
  })
}

export const findRecentPengeluaranItems = ({ startDate, endDate }, limit = 5) => {
  return prisma.pengeluaran.findMany({
    where: { tanggal: buildDateRangeFilter({ startDate, endDate }) },
    select: {
      idPengeluaran: true,
      tanggal: true,
      namaItem: true,
      total: true,
      createdAt: true,
    },
    orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
    take: limit,
  })
}

export const findSentimentCounts = ({ startDate, endDate }) => {
  return prisma.ulasan.groupBy({
    by: ['sentimen'],
    where: { tanggalUlasan: buildDateRangeFilter({ startDate, endDate }) },
    _count: { _all: true },
  })
}
