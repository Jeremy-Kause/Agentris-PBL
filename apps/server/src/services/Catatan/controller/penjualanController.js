import * as penjualanRepository from '../repositories/penjualanRepository.js'
import { findMenusByIds } from '../../Menus/repositories/menuRepository.js'
import { formatPenjualan } from '../utils/catatanFormatter.js'
import {
  buildNewPenjualanDetails,
  buildUpdatedPenjualanDetails,
  extractMenuIds,
  extractNewMenuIds,
} from '../utils/penjualanBuilder.js'
import { NotFoundError } from '../../../exceptions/index.js'
import { parseDateOnly, validateDateRange } from '../../../utils/date.js'
import { generatePenjualanId } from '../../../utils/idGenerator.js'
import { buildPaginationMeta, resolvePagination } from '../utils/catatanQuery.js'
import response from '../../../utils/response.js'

export const addPemasukan = async (req, res) => {
  const { tanggal, sumberPesanan, items } = req.body
  const userId = req.user?.id ?? null
  const idTransaksi = generatePenjualanId()

  const menus = await findMenusByIds(extractMenuIds(items))
  const { details, totalTransaksi } = buildNewPenjualanDetails(idTransaksi, items, menus)

  const created = await penjualanRepository.createPenjualan({
    idTransaksi,
    userId,
    tanggal: parseDateOnly(tanggal),
    sumberPesanan,
    totalTransaksi,
    sumberData: 'aplikasi',
    details: { create: details },
  })

  return response(res, 201, 'Pesanan berhasil disimpan', formatPenjualan(created))
}

export const getPemasukan = async (req, res) => {
  const { page, limit, ...filter } = req.validate ?? {}
  validateDateRange(filter.startDate, filter.endDate)

  const paging = resolvePagination({ page, limit })

  if (paging) {
    const [records, summary] = await Promise.all([
      penjualanRepository.findAllPenjualan(filter, paging),
      penjualanRepository.summarizePenjualan(filter),
    ])
    const total = summary._count._all

    return response(res, 200, 'Daftar pemasukan berhasil diambil', {
      totalPemasukan: summary._sum.totalTransaksi ?? 0,
      totalTransaksi: total,
      pemasukan: records.map(formatPenjualan),
      pagination: buildPaginationMeta(paging, total),
    })
  }

  const records = await penjualanRepository.findAllPenjualan(filter)
  const totalPemasukan = records.reduce((sum, r) => sum + r.totalTransaksi, 0)

  return response(res, 200, 'Daftar pemasukan berhasil diambil', {
    totalPemasukan,
    totalTransaksi: records.length,
    pemasukan: records.map(formatPenjualan),
  })
}

export const getPenjualanById = async (req, res) => {
  const record = await penjualanRepository.findPenjualanById(req.params.id)
  if (!record) {
    throw new NotFoundError(`Transaksi '${req.params.id}' tidak ditemukan`)
  }
  return response(res, 200, 'Detail pemasukan berhasil diambil', formatPenjualan(record))
}

export const updatePemasukan = async (req, res) => {
  const { id } = req.params
  const { tanggal, sumberPesanan, items } = req.body

  const existing = await penjualanRepository.findPenjualanById(id)
  if (!existing) {
    throw new NotFoundError(`Transaksi '${id}' tidak ditemukan`)
  }

  const newMenuIds = extractNewMenuIds(items)
  const menus = newMenuIds.length
    ? await findMenusByIds(newMenuIds)
    : []

  const { details, totalTransaksi } = buildUpdatedPenjualanDetails(
    id,
    items,
    existing.details,
    menus,
  )

  const updated = await penjualanRepository.replacePenjualan(id, {
    tanggal: parseDateOnly(tanggal),
    sumberPesanan,
    totalTransaksi,
    details,
  })

  return response(res, 200, 'Nota berhasil diperbarui', formatPenjualan(updated))
}

export const deletePemasukan = async (req, res) => {
  const { id } = req.params
  const existing = await penjualanRepository.findPenjualanById(id)
  if (!existing) {
    throw new NotFoundError(`Transaksi '${id}' tidak ditemukan`)
  }

  await penjualanRepository.deletePenjualanById(id)
  return response(res, 200, 'Nota berhasil dihapus')
}
