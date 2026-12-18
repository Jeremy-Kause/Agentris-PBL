import EmptyState from '@/components/common/EmptyState'
import { cn } from '@/lib/utils'
import { getInitials } from '@/utils/user'

const ROLE_LABELS = {
  owner: 'Pemilik',
  staff: 'Staf',
}

function AccountList({ users = [], loading = false, error = null, currentUserId }) {
  if (error || loading || users.length === 0) {
    return (
      <EmptyState
        message={error || (loading ? 'Memuat daftar akun...' : 'Belum ada akun.')}
        className="rounded-2xl border border-border bg-card"
      />
    )
  }

  return (
    <ul
      aria-label="Daftar akun"
      className="divide-y divide-border rounded-2xl border border-border bg-card shadow-xs"
    >
      {users.map((account) => {
        const isOwner = account.role === 'owner'

        return (
          <li key={account.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-foreground select-none"
            >
              {account.initials || getInitials(account.nama)}
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-foreground">
                {account.nama}
                {account.id === currentUserId && (
                  <span className="font-normal text-muted-foreground"> (kamu)</span>
                )}
              </p>
              <p className="truncate text-sm text-muted-foreground">{account.email}</p>
            </div>

            <span
              className={cn(
                'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
                isOwner ? 'bg-foreground text-background' : 'bg-secondary text-foreground',
              )}
            >
              {ROLE_LABELS[account.role] ?? account.role}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export default AccountList
