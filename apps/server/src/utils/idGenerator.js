import { customAlphabet } from 'nanoid'

const generateCode = customAlphabet('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', 8)

export const generatePrefixedId = (prefix) => `${prefix}-${generateCode()}`

export const generatePenjualanId = () => generatePrefixedId('PJ')

export const generateDetailId = (transaksiId, index) =>
  `${transaksiId}-${String(index + 1).padStart(2, '0')}`

export const generatePengeluaranId = () => generatePrefixedId('PG')

export const generateBatchId = () => generatePrefixedId('BATCH')

export const generateReviewId = () => generatePrefixedId('REV')
