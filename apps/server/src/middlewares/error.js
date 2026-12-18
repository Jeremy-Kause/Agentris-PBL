import response from '../utils/response.js'
import { ClientError } from '../exceptions/index.js'

// eslint-disable-next-line no-unused-vars
const ErrorHandler = (err, req, res, next) => {
  if (err instanceof ClientError) {
    return response(res, err.statusCode, err.message, err.data)
  }

  if (err.isJoi) {
    return response(res, 400, err.details?.[0]?.message || 'Validasi input gagal')
  }

  if (err.name === 'MulterError') {
    const statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    return response(res, statusCode, err.message)
  }

  const status = err.statusCode || err.status || 500
  const message = err.message || 'Internal Server Error'

  console.error('Unhandled error', err)
  return response(res, status, message)
}

export default ErrorHandler
