import { useEffect, useState } from 'react'

export function useAlert(duration = 4000) {
  const [alert, setAlert] = useState(null)

  useEffect(() => {
    if (!alert) return undefined
    const timer = setTimeout(() => setAlert(null), duration)
    return () => clearTimeout(timer)
  }, [alert, duration])

  const showSuccess = (message) => setAlert({ type: 'success', message })
  const showError = (message) => setAlert({ type: 'error', message })
  const clearAlert = () => setAlert(null)

  return { alert, showSuccess, showError, clearAlert }
}
