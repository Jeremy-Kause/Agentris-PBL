import * as ulasanRepository from '../repositories/ulasanRepository.js'
import { analyzeSentiment } from '../utils/sentimentClient.js'
import { buildUlasanSummary, formatUlasan } from '../utils/ulasanFormatter.js'
import { NotFoundError } from '../../../exceptions/index.js'
import { parseDateOnly, validateDateRange } from '../../../utils/date.js'
import { generateReviewId } from '../../../utils/idGenerator.js'
import response from '../../../utils/response.js'

export const getUlasan = async (req, res) => {
  const filter = req.validate ?? {}
  validateDateRange(filter.startDate, filter.endDate)

  const records = await ulasanRepository.findAllUlasan(filter)

  return response(res, 200, 'Daftar ulasan berhasil diambil', {
    summary: buildUlasanSummary(records),
    reviews: records.map(formatUlasan),
  })
}

export const addUlasan = async (req, res) => {
  const { reviews } = req.body

  const drafts = reviews.map((review) => ({
    idUlasan: generateReviewId(),
    sumber: review.sumber,
    namaPelanggan: review.namaPelanggan?.trim() || null,
    rating: review.rating ?? null,
    isiUlasan: review.isiUlasan,
    tanggalUlasan: parseDateOnly(review.tanggal),
  }))

  const sentiments = await analyzeSentiment(drafts)
  const records = drafts.map((draft) => ({
    ...draft,
    sentimen: sentiments.get(draft.idUlasan)?.sentimen ?? null,
    confidence: sentiments.get(draft.idUlasan)?.confidence ?? null,
  }))

  const created = await ulasanRepository.createManyUlasan(records)

  return response(res, 201, `${created.length} ulasan berhasil disimpan`, {
    saved: created.map(formatUlasan),
  })
}

export const deleteUlasan = async (req, res) => {
  const { id } = req.params
  const existing = await ulasanRepository.findUlasanById(id)
  if (!existing) {
    throw new NotFoundError(`Ulasan '${id}' tidak ditemukan`)
  }

  await ulasanRepository.deleteUlasanById(id)
  return response(res, 200, 'Ulasan berhasil dihapus')
}
