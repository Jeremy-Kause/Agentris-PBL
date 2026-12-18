import { parseDurationToMs } from '../utils/duration.js'

// Token TIDAK pernah disimpan atau dibaca oleh JavaScript di apps/client.
export const ACCESS_TOKEN_COOKIE = 'accessToken'
export const REFRESH_TOKEN_COOKIE = 'refreshToken'

export const DEFAULT_ACCESS_TOKEN_MS = 60 * 60 * 1000
export const DEFAULT_REFRESH_TOKEN_MS = 7 * 24 * 60 * 60 * 1000

const isProduction = () => process.env.NODE_ENV === 'production'

const baseOptions = () => ({
  httpOnly: true,
  secure: isProduction(),
  // Vercel (FE) & Render (BE) beda domain saat production → wajib 'none' + secure.
  sameSite: isProduction() ? 'none' : 'lax',
  path: '/',
})

export const accessTokenCookieOptions = () => ({
  ...baseOptions(),
  maxAge: parseDurationToMs(process.env.ACCESS_TOKEN_AGE, DEFAULT_ACCESS_TOKEN_MS),
})

export const refreshTokenCookieOptions = () => ({
  ...baseOptions(),
  path: '/api/auth',
  maxAge: parseDurationToMs(process.env.REFRESH_TOKEN_AGE, DEFAULT_REFRESH_TOKEN_MS),
})

export const clearAccessTokenCookieOptions = () => baseOptions()

export const clearRefreshTokenCookieOptions = () => ({
  ...baseOptions(),
  path: '/api/auth',
})

export { parseDurationToMs }
