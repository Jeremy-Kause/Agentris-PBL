class ClientError extends Error {
  constructor(message, statusCode = 400, data = undefined) {
    super(message)
    this.statusCode = statusCode
    this.name = 'ClientError'
    this.data = data
  }
}

export default ClientError
