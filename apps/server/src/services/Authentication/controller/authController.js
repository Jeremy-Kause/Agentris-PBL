import bcrypt from 'bcryptjs'
import * as authRepository from '../repositories/authRepository.js'
import {
  clearAuthCookies,
  hashToken,
  resolveRefreshTokenExpiry,
  setAuthCookies,
} from '../utils/authHelpers.js'
import * as userRepository from '../../Users/repositories/userRepository.js'
import { formatUser } from '../../Users/utils/userFormatter.js'
import { AuthenticationError } from '../../../exceptions/index.js'
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  accessTokenCookieOptions,
} from '../../../security/cookieOptions.js'
import TokenManager from '../../../security/tokenManager.js'
import response from '../../../utils/response.js'

export const login = async (req, res) => {
  const { email, password } = req.validate

  const user = await userRepository.findUserByEmail(email)
  if (!user) {
    throw new AuthenticationError('Email atau password salah')
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash)
  if (!isPasswordValid) {
    throw new AuthenticationError('Email atau password salah')
  }

  const tokenPayload = { id: user.id, role: user.role }
  const accessToken = TokenManager.generateAccessToken(tokenPayload)
  const refreshToken = TokenManager.generateRefreshToken(tokenPayload)

  const decodedRefresh = TokenManager.verifyRefreshToken(refreshToken)
  const expiresAt = resolveRefreshTokenExpiry(decodedRefresh)

  await authRepository.createRefreshToken({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
  })

  setAuthCookies(res, accessToken, refreshToken)

  return response(res, 200, 'Login berhasil', {
    user: formatUser(user),
  })
}

export const refreshToken = async (req, res) => {
  const token = req.cookies?.[REFRESH_TOKEN_COOKIE] || req.validate?.refreshToken

  if (!token) {
    throw new AuthenticationError('Refresh token tidak ditemukan')
  }

  let payload
  try {
    payload = TokenManager.verifyRefreshToken(token)
  } catch {
    clearAuthCookies(res)
    throw new AuthenticationError('Refresh token tidak valid')
  }

  const storedToken = await authRepository.findRefreshTokenByHash(hashToken(token))

  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt <= new Date()) {
    clearAuthCookies(res)
    throw new AuthenticationError('Refresh token tidak valid atau telah dicabut')
  }

  const user = await userRepository.findUserById(payload.id)
  if (!user) {
    clearAuthCookies(res)
    throw new AuthenticationError('Pengguna tidak ditemukan')
  }

  const accessToken = TokenManager.generateAccessToken({
    id: user.id,
    role: user.role,
  })

  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, accessTokenCookieOptions())

  return response(res, 200, 'Token berhasil diperbarui')
}

export const logout = async (req, res) => {
  const token = req.cookies?.[REFRESH_TOKEN_COOKIE] || req.validate?.refreshToken

  if (token) {
    await authRepository.revokeRefreshTokenByHash(hashToken(token))
  }

  clearAuthCookies(res)

  return response(res, 200, 'Logout berhasil')
}
