import Joi from 'joi'
import { CHANNELS, DEFAULT_CHANNEL, SUMBER_DATA } from '../../../utils/channels.js'
import { dateOnlySchema } from '../../../utils/validation.js'

const channelSchema = Joi.string().trim().valid(...CHANNELS)

export const catatanQuerySchema = Joi.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  sumberData: Joi.string().valid(...SUMBER_DATA).optional(),
  // Pembeli pada pemasukan, kategori pada pengeluaran.
  kanal: channelSchema.optional(),
})

// Daftar penjualan dan pengeluaran bisa dibagi per halaman.
// Tanpa page dan limit, semua catatan dalam filter dikirim sekaligus.
export const catatanListQuerySchema = catatanQuerySchema.keys({
  page: Joi.number().integer().min(1).optional(),
  limit: Joi.number().integer().min(1).max(100).optional(),
})

export const addPenjualanSchema = Joi.object({
  tanggal: dateOnlySchema.required(),
  sumberPesanan: channelSchema.default(DEFAULT_CHANNEL),
  items: Joi.array()
    .items(
      Joi.object({
        menuId: Joi.string().trim().max(20).required(),
        quantity: Joi.number().integer().min(1).required(),
      }),
    )
    .min(1)
    .required(),
})

// Item lama dikirim dengan idDetail agar harga historisnya tetap dipakai;
// item baru dikirim dengan menuId dan memakai harga menu saat ini.
export const updatePenjualanSchema = Joi.object({
  tanggal: dateOnlySchema.required(),
  sumberPesanan: channelSchema.default(DEFAULT_CHANNEL),
  items: Joi.array()
    .items(
      Joi.object({
        idDetail: Joi.string().trim().max(30).optional(),
        menuId: Joi.string().trim().max(20).optional(),
        quantity: Joi.number().integer().min(1).required(),
      }).or('idDetail', 'menuId'),
    )
    .min(1)
    .required(),
})

export const addPengeluaranSchema = Joi.object({
  tanggal: dateOnlySchema.required(),
  kategori: channelSchema.default(DEFAULT_CHANNEL),
  items: Joi.array()
    .items(
      Joi.object({
        item: Joi.string().trim().min(1).max(150).required(),
        harga: Joi.number().integer().min(1).required(),
        keterangan: Joi.string().trim().allow('', null).optional(),
      }),
    )
    .min(1)
    .required(),
})

export const updatePengeluaranSchema = Joi.object({
  tanggal: dateOnlySchema.required(),
  kategori: channelSchema.required(),
  item: Joi.string().trim().min(1).max(150).required(),
  harga: Joi.number().integer().min(1).required(),
  keterangan: Joi.string().trim().allow('', null).optional(),
})
