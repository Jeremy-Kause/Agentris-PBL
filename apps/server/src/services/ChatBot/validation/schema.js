import Joi from 'joi'
import { SUMBER_DATA } from '../../../utils/channels.js'
import { dateOnlySchema } from '../../../utils/validation.js'

export const MAX_INT = 2147483647

export const chatMessageSchema = Joi.object({
  text: Joi.string().trim().min(1).max(500).required(),
})

export const chatConfirmSchema = Joi.object({
  actionId: Joi.string().trim().min(1).max(36).required(),
  decision: Joi.string().valid('approved', 'rejected').required(),
  // Draft hasil edit pengguna. Isinya divalidasi ulang di controller sesuai jenis draft.
  payload: Joi.object({
    total: Joi.number().integer().min(0).required(),
  })
    .unknown(true)
    .optional(),
})

export const chatHistoryQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
})

export const toolExecuteSchema = Joi.object({
  tool: Joi.string().trim().min(1).required(),
  arguments: Joi.object().default({}),
  userRole: Joi.string().valid('owner', 'staff').default('staff'),
})

export const getMenusArgsSchema = Joi.object({
  search: Joi.string().trim().min(1).max(150).optional(),
  kategori: Joi.string().trim().min(1).max(100).optional(),
})

export const getTransactionsArgsSchema = Joi.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
  tipe: Joi.string().valid('semua', 'pemasukan', 'pengeluaran').default('semua'),
  sumberData: Joi.string().valid(...SUMBER_DATA).optional(),
  limit: Joi.number().integer().min(1).max(50).default(20),
})

export const getSentimentSummaryArgsSchema = Joi.object({
  startDate: dateOnlySchema.optional(),
  endDate: dateOnlySchema.optional(),
})

// Menu yang disebut pengguna tetapi tidak cocok dengan daftar menu (dikirim AI Service).
export const unmatchedItemsSchema = Joi.array()
  .items(
    Joi.object({
      name: Joi.string().trim().min(1).max(150).required(),
      quantity: Joi.number().integer().min(1).max(MAX_INT).required(),
    }),
  )
  .max(20)
