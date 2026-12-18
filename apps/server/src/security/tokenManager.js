import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import AuthenticationError from '../exceptions/AuthenticationError.js'

const JWT_EXPECTED_ERRORS = new Set([
  'TokenExpiredError',
  'JsonWebTokenError',
  'NotBeforeError',
])

const logUnexpectedJwtError = (error) => {
  if (!JWT_EXPECTED_ERRORS.has(error?.name)) {
    console.error('Unexpected JWT verification error:', error)
  }
}

const TokenManager = {
  generateAccessToken: (payload) =>
    jwt.sign(payload, process.env.ACCESS_TOKEN_KEY, {
      expiresIn: process.env.ACCESS_TOKEN_AGE || '1h',
    }),
  // jwtid membuat token tetap unik walau pengguna login dua kali pada detik yang sama.
  generateRefreshToken: (payload) =>
    jwt.sign(payload, process.env.REFRESH_TOKEN_KEY, {
      jwtid: crypto.randomUUID(),
      expiresIn: process.env.REFRESH_TOKEN_AGE || '7d',
    }),
  verifyRefreshToken: (refreshToken) => {
    try {
      return jwt.verify(refreshToken, process.env.REFRESH_TOKEN_KEY)
    } catch (error) {
      logUnexpectedJwtError(error)
      throw new AuthenticationError('Refresh token tidak valid')
    }
  },
  verify: (accessToken, secret) => {
    try {
      return jwt.verify(accessToken, secret)
    } catch (error) {
      logUnexpectedJwtError(error)
      throw new AuthenticationError('Access token tidak valid')
    }
  },
}

export default TokenManager
