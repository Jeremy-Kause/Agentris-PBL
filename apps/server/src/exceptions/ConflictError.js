import ClientError from './ClientError.js'

class ConflictError extends ClientError {
  constructor(message = 'Terjadi konflik data') {
    super(message, 409)
    this.name = 'ConflictError'
  }
}

export default ConflictError
