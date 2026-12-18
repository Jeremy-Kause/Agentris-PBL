import { timingSafeEqual } from 'node:crypto'
import { AuthenticationError, ServiceUnavailableError } from '../exceptions/index.js'

export function authenticateInternalApiKey(req, res, next) {
  const expectedKey = process.env.AI_INTERNAL_API_KEY
  const providedKey = req.get('X-API-Key')

  // Menolak akses jika konfigurasi belum tersedia
  if (!expectedKey || !expectedKey.trim()) {
    throw new ServiceUnavailableError('Layanan internal belum dikonfigurasi')
  }

  // Memastikan API key dikirim
  if (!providedKey) {
    throw new AuthenticationError('Internal API Key diperlukan')
  }

  const expected = Buffer.from(expectedKey)
  const provided = Buffer.from(providedKey)

  // Membandingkan API key secara aman
  const isValid =
    expected.length === provided.length && timingSafeEqual(expected, provided)

  if (!isValid) {
    throw new AuthenticationError('Internal API Key tidak valid')
  }

  return next()
}
