import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import SessionLoader from './SessionLoader'

// Halaman login hanya untuk pengguna yang belum masuk.
function GuestRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return <SessionLoader />
  }

  if (status === 'authenticated') {
    const target = location.state?.from?.pathname || '/'
    return <Navigate to={target} replace />
  }

  return <Outlet />
}

export default GuestRoute
