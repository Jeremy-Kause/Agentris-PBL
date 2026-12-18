import { useCallback, useState } from 'react'

const STORAGE_PREFIX = 'agentris:onboarding-selesai:'

function hasFinished(key) {
  try {
    return window.localStorage.getItem(key) === '1'
  } catch {
    // Penyimpanan browser tidak bisa dipakai; jangan tampilkan berulang kali.
    return true
  }
}

// Pengenalan singkat tampil sekali untuk setiap akun di setiap perangkat.
export function useOnboarding(userId) {
  const key = `${STORAGE_PREFIX}${userId ?? 'tamu'}`
  const [open, setOpen] = useState(() => !hasFinished(key))

  const finish = useCallback(() => {
    try {
      window.localStorage.setItem(key, '1')
    } catch {
      // Abaikan: pengenalan cukup ditutup untuk sesi ini.
    }
    setOpen(false)
  }, [key])

  return { open, finish }
}
