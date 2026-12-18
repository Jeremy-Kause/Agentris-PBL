import ClientError from './ClientError.js'

class ServiceUnavailableError extends ClientError {
  constructor(message, data = undefined) {
    super(message, 503, data)
    this.name = 'ServiceUnavailableError'
  }
}

export default ServiceUnavailableError
