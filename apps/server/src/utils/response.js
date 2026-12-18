const response = (res, statusCode = 200, message = 'Success', data = undefined) => {
  const payload = {
    status: statusCode < 400 ? 'success' : statusCode < 500 ? 'fail' : 'error',
    message,
  }

  if (data !== undefined) {
    payload.data = data
  }

  return res.status(statusCode).json(payload)
}

export default response
