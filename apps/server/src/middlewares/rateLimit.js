import { rateLimit } from 'express-rate-limit'
import { TooManyRequestsError } from '../exceptions/index.js'

const MINUTE_MS = 60 * 1000
const LOGIN_WINDOW_MS = 15 * MINUTE_MS
const LOGIN_MAX_FAILED_ATTEMPTS = 5

// Hanya respons 401 (email/password salah) yang dihitung, supaya login yang berhasil
// atau gangguan server tidak ikut mengunci pengguna.
export const loginRateLimiter = rateLimit({
  windowMs: LOGIN_WINDOW_MS,
  limit: LOGIN_MAX_FAILED_ATTEMPTS,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 401,
  handler: (req, res, next) => {
    const remainingMs = req.rateLimit.resetTime.getTime() - Date.now()
    const remainingMinutes = Math.max(1, Math.ceil(remainingMs / MINUTE_MS))

    next(
      new TooManyRequestsError(
        `Terlalu banyak percobaan login yang gagal. Coba lagi dalam ${remainingMinutes} menit.`,
      ),
    )
  },
})
