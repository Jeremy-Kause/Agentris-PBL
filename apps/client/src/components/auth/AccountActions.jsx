import { useState } from 'react'
import { Loader2, LogOut } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { getInitials } from '@/utils/user'

function AccountActions() {
  const { user, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)

  const nama = user?.nama ?? 'Pengguna'
  const initials = user?.initials || getInitials(nama)

  const handleLogout = async () => {
    setLoggingOut(true)
    await logout()
  }

  return (
    <div className="flex items-center gap-2">
      <span
        aria-label={`Profil ${nama}`}
        title={nama}
        className="grid h-10 w-10 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-full bg-foreground text-sm font-semibold text-background select-none"
      >
        {initials}
      </span>

      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        aria-label="Keluar"
        title="Keluar"
        className="grid h-10 w-10 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60 cursor-pointer"
      >
        {loggingOut ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="h-4 w-4" />
        )}
      </button>
    </div>
  )
}

export default AccountActions
