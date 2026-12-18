import prisma from '../../../utils/prisma.js'
import { buildCatatanWhere } from '../utils/catatanQuery.js'

export const findMenusByIds = (menuIds) => {
  return prisma.menu.findMany({
    where: {
      idMenu: { in: menuIds },
    },
  })
}

export const createPenjualan = (data) => {
  return prisma.penjualan.create({
    data,
    include: { details: true },
  })
}

export const findAllPenjualan = (filter = {}, { skip, take } = {}) => {
  return prisma.penjualan.findMany({
    where: buildCatatanWhere(filter, 'sumberPesanan'),
    include: { details: { orderBy: { idDetail: 'asc' } } },
    // idTransaksi sebagai penentu terakhir supaya urutan antarhalaman tetap stabil.
    orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }, { idTransaksi: 'desc' }],
    skip,
    take,
  })
}

// Jumlah nota dan total pemasukan dalam filter, untuk daftar yang dibagi per halaman.
export const summarizePenjualan = (filter = {}) => {
  return prisma.penjualan.aggregate({
    where: buildCatatanWhere(filter, 'sumberPesanan'),
    _count: { _all: true },
    _sum: { totalTransaksi: true },
  })
}

export const findPenjualanById = (idTransaksi) => {
  return prisma.penjualan.findUnique({
    where: { idTransaksi },
    include: { details: { orderBy: { idDetail: 'asc' } } },
  })
}

// Detail nota dibangun ulang dalam satu transaksi agar total & detail selalu konsisten.
export const replacePenjualan = (idTransaksi, { details, ...data }) => {
  return prisma.$transaction(async (tx) => {
    await tx.penjualanDetail.deleteMany({ where: { idTransaksi } })
    return tx.penjualan.update({
      where: { idTransaksi },
      data: { ...data, details: { create: details } },
      include: { details: { orderBy: { idDetail: 'asc' } } },
    })
  })
}

export const deletePenjualanById = (idTransaksi) => {
  return prisma.penjualan.delete({ where: { idTransaksi } })
}
