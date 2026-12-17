const events = new EventTarget()

export function notifyTransactionsChanged() {
  events.dispatchEvent(new Event('change'))
}

export function subscribeToTransactions(listener) {
  events.addEventListener('change', listener)
  return () => events.removeEventListener('change', listener)
}
