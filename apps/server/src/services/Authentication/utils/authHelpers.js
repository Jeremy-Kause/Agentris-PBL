import crypto from 'node:crypto'
import {
  ACCESS_TOKEN_COOKIE,
  DEFAULT_REFRESH_TOKEN_MS,
  REFRESH_TOKEN_COOKIE,
  accessTokenCookieOptions,
  clearAccessTokenCookieOptions,
  clearRefreshTokenCookieOptions,
  refreshTokenCookieOptions,
} from '../../../security/cookieOptions.js'
import { parseDurationToMs } from '../../../utils/duration.js'

export const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex')

export const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, accessTokenCookieOptions())
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, refreshTokenCookieOptions())
}

export const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_TOKEN_COOKIE, clearAccessTokenCookieOptions())
  res.clearCookie(REFRESH_TOKEN_COOKIE, clearRefreshTokenCookieOptions())
}

export const resolveRefreshTokenExpiry = (decodedRefresh) => {
  if (decodedRefresh?.exp) {
    return new Date(decodedRefresh.exp * 1000)
  }

  const fallbackMs = parseDurationToMs(
    process.env.REFRESH_TOKEN_AGE,
    DEFAULT_REFRESH_TOKEN_MS,
  )
  return new Date(Date.now() + fallbackMs)
}
