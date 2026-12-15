import { Link } from 'react-router-dom'
import AccountActions from '@/components/auth/AccountActions'
import PillBar from '@/components/common/PillBar'
import { useAuth } from '@/hooks/useAuth'
import { AUTH_GUARD_DISABLED } from '@/lib/authConfig'

const BASE_NAV_ITEMS = [
  { label: 'Dasbor', to: '/', end: true },
  { label: 'Catat', to: '/catat' },
  { label: 'Riwayat', to: '/riwayat' },
  { label: 'Ulasan', to: '/ulasan' },
]

const OWNER_NAV_ITEMS = [
  { label: 'Dasbor', to: '/', end: true },
  { label: 'Catat', to: '/catat' },
  { label: 'Riwayat', to: '/riwayat' },
  { label: 'Menu', to: '/menu' },
  { label: 'Ulasan', to: '/ulasan' },
]

function Navigation() {
  const { user } = useAuth()
  const isOwner = AUTH_GUARD_DISABLED ? true : user?.role === 'owner'
  const navItems = isOwner ? OWNER_NAV_ITEMS : BASE_NAV_ITEMS

  return (
    // Di mobile baris logo ikut tergulung, sedangkan bar navigasi tetap menempel di atas.
    <header className="sticky -top-16 z-30 w-full bg-background px-4 pt-4 pb-2 sm:px-6 md:static md:pb-4 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
        <div className="flex items-center justify-between md:justify-start">
          <Link
            to="/"
            className="font-brand text-2xl font-extrabold tracking-tight text-foreground select-none"
          >
            AGENTRIS
          </Link>

          <div className="md:hidden">
            <AccountActions />
          </div>
        </div>

        <div className="flex justify-center">
          <PillBar items={navItems} ariaLabel="Navigasi utama" />
        </div>

        <div className="hidden justify-end md:flex">
          <AccountActions />
        </div>
      </div>
    </header>
  )
}

export default Navigation
