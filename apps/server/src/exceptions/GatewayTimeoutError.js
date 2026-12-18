import ClientError from './ClientError.js'

class GatewayTimeoutError extends ClientError {
  constructor(message, data = undefined) {
    super(message, 504, data)
    this.name = 'GatewayTimeoutError'
  }
}

export default GatewayTimeoutError
