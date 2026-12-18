import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

function OwnerRoute() {
  const { user } = useAuth()

  if (user?.role !== 'owner') {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

export default OwnerRoute
