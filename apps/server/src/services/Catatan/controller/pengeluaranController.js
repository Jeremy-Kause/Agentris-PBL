import * as pengeluaranRepository from '../repositories/pengeluaranRepository.js'
import { formatPengeluaran } from '../utils/catatanFormatter.js'
import { NotFoundError } from '../../../exceptions/index.js'
import { formatTimeWib, parseDateOnly, validateDateRange } from '../../../utils/date.js'
import { generateBatchId, generatePengeluaranId } from '../../../utils/idGenerator.js'
import { buildPaginationMeta, resolvePagination } from '../utils/catatanQuery.js'
import response from '../../../utils/response.js'

export const addPengeluaran = async (req, res) => {
  const { tanggal, kategori, items } = req.body
  const userId = req.user?.id ?? null

  const batchId = items.length > 1 ? generateBatchId() : null

  const records = items.map((item) => ({
    idPengeluaran: generatePengeluaranId(),
    batchId,
    userId,
    tanggal: parseDateOnly(tanggal),
    namaItem: item.item,
    kategori,
    keterangan: item.keterangan || null,
    total: item.harga,
    sumberData: 'aplikasi',
  }))

  const created = await pengeluaranRepository.createPengeluaran(records)
  const totalBelanja = created.reduce((sum, r) => sum + r.total, 0)
  const jam = formatTimeWib(created[0].createdAt)

  return response(res, 201, 'Pengeluaran berhasil disimpan', {
    batchId,
    tanggal,
    jam,
    kategori,
    sumberData: 'aplikasi',
    totalItem: created.length,
    totalBelanja,
    records: created.map(formatPengeluaran),
  })
}

export const getPengeluaran = async (req, res) => {
  const { page, limit, ...filter } = req.validate ?? {}
  validateDateRange(filter.startDate, filter.endDate)

  const paging = resolvePagination({ page, limit })

  if (paging) {
    const [records, summary] = await Promise.all([
      pengeluaranRepository.findAllPengeluaran(filter, paging),
      pengeluaranRepository.summarizePengeluaran(filter),
    ])
    const total = summary._count._all

    return response(res, 200, 'Daftar pengeluaran berhasil diambil', {
      totalPengeluaran: summary._sum.total ?? 0,
      totalItem: total,
      pengeluaran: records.map(formatPengeluaran),
      pagination: buildPaginationMeta(paging, total),
    })
  }

  const records = await pengeluaranRepository.findAllPengeluaran(filter)
  const totalPengeluaran = records.reduce((sum, r) => sum + r.total, 0)

  return response(res, 200, 'Daftar pengeluaran berhasil diambil', {
    totalPengeluaran,
    totalItem: records.length,
    pengeluaran: records.map(formatPengeluaran),
  })
}

export const updatePengeluaran = async (req, res) => {
  const { id } = req.params
  const { tanggal, kategori, item, harga, keterangan } = req.body

  const existing = await pengeluaranRepository.findPengeluaranById(id)
  if (!existing) {
    throw new NotFoundError(`Pengeluaran '${id}' tidak ditemukan`)
  }

  const updated = await pengeluaranRepository.updatePengeluaranById(id, {
    tanggal: parseDateOnly(tanggal),
    kategori,
    namaItem: item,
    total: harga,
    keterangan: keterangan || null,
  })
  return response(res, 200, 'Pengeluaran berhasil diperbarui', formatPengeluaran(updated))
}

export const deletePengeluaran = async (req, res) => {
  const { id } = req.params
  const existing = await pengeluaranRepository.findPengeluaranById(id)
  if (!existing) {
    throw new NotFoundError(`Pengeluaran '${id}' tidak ditemukan`)
  }

  await pengeluaranRepository.deletePengeluaranById(id)
  return response(res, 200, 'Pengeluaran berhasil dihapus')
}
