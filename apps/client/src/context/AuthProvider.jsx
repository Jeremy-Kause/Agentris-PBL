import { useCallback, useEffect, useMemo, useState } from 'react'
import { setSessionExpiredHandler } from '@/apis/axiosClient'
import {
  getProfileRequest,
  loginRequest,
  logoutRequest,
  refreshRequest,
} from '@/apis/authApi'
import { AUTH_GUARD_DISABLED } from '@/lib/authConfig'
// Impor lewat alias '@/' (bukan './') agar Vite tidak memuat dua salinan context di Windows.
import { AuthContext } from '@/context/authContext'

// status: 'checking' saat memvalidasi sesi cookie di backend, lalu 'authenticated' atau 'guest'.
function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (AUTH_GUARD_DISABLED ? 'guest' : 'checking'))
  const [sessionExpired, setSessionExpired] = useState(false)

  const clearSession = useCallback(() => {
    setUser(null)
    setStatus('guest')
  }, [])

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null)
      setStatus('guest')
      setSessionExpired(true)
    })
    return () => setSessionExpiredHandler(null)
  }, [])

  useEffect(() => {
    if (AUTH_GUARD_DISABLED) return undefined

    let active = true

    const loadSession = async () => {
      try {
        const profile = await getProfileRequest()
        if (!active) return
        setUser(profile)
        setStatus('authenticated')
      } catch (error) {
        if (!active) return
        if (error.response?.status === 401) {
          try {
            await refreshRequest()
            const profile = await getProfileRequest()
            if (!active) return
            setUser(profile)
            setStatus('authenticated')
            return
          } catch {
            // Refresh gagal; pengguna tetap dianggap belum masuk.
          }
        }
        if (active) {
          clearSession()
        }
      }
    }

    loadSession()

    return () => {
      active = false
    }
  }, [clearSession])

  const login = useCallback(async (credentials) => {
    const result = await loginRequest(credentials)
    setUser(result.user)
    setStatus('authenticated')
    setSessionExpired(false)
    return result.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      // Sesi lokal tetap diakhiri walaupun server gagal menghapus cookie sesi.
    } finally {
      clearSession()
    }
  }, [clearSession])

  const clearSessionExpired = useCallback(() => setSessionExpired(false), [])

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      sessionExpired,
      login,
      logout,
      clearSessionExpired,
    }),
    [user, status, sessionExpired, login, logout, clearSessionExpired],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
