import ClientError from './ClientError.js'

class TooManyRequestsError extends ClientError {
  constructor(message = 'Terlalu banyak permintaan') {
    super(message, 429)
    this.name = 'TooManyRequestsError'
  }
}

export default TooManyRequestsError
