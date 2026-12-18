import { ACCESS_TOKEN_COOKIE } from '../security/cookieOptions.js'
import TokenManager from '../security/tokenManager.js'
import response from '../utils/response.js'

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.split('Bearer ')[1].trim()
    : null
  const token = req.cookies?.[ACCESS_TOKEN_COOKIE] || bearerToken

  if (token) {
    try {
      const user = TokenManager.verify(token, process.env.ACCESS_TOKEN_KEY)
      req.user = user
      return next()
    } catch (error) {
      return response(res, 401, error.message)
    }
  }

  return response(res, 401, 'Unauthorized')
}

function authorizeRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return response(res, 403, 'Kamu tidak memiliki izin untuk melakukan aksi ini')
    }
    return next()
  }
}

export { authenticateToken, authorizeRole }
export default authenticateToken
