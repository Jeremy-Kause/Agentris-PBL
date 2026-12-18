import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import AccountList from '@/components/akun/AccountList'
import StaffFormModal from '@/components/akun/StaffFormModal'
import PageHeader from '@/components/common/PageHeader'
import Toast from '@/components/common/Toast'
import PageLayout from '@/components/layout/PageLayout'
import { useAlert } from '@/hooks/useAlert'
import { useAuth } from '@/hooks/useAuth'
import { useUserAccounts } from '@/hooks/useUserAccounts'

function AkunPage() {
  const { user } = useAuth()
  const { alert, showSuccess, clearAlert } = useAlert()
  const [formOpen, setFormOpen] = useState(false)
  const { users, loading, error, addStaff } = useUserAccounts()

  const handleSaveStaff = async (payload) => {
    const result = await addStaff(payload)
    if (result.ok) {
      setFormOpen(false)
      showSuccess(`Akun staf "${result.data.nama}" berhasil dibuat`)
    }
    return result
  }

  return (
    <PageLayout
      overlay={
        <>
          <Toast alert={alert} onClose={clearAlert} />
          {formOpen && (
            <StaffFormModal onClose={() => setFormOpen(false)} onSave={handleSaveStaff} />
          )}
        </>
      }
    >
      <PageHeader
        title="Kelola Akun"
        actions={
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary pointer-coarse:min-h-11 px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:text-base cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Akun Staf</span>
          </button>
        }
      >
        <p className="text-sm text-muted-foreground sm:text-base">
          Hanya akun di daftar ini yang bisa masuk. Staf bisa mencatat transaksi, tetapi tidak bisa
          mengelola menu atau akun.
        </p>
      </PageHeader>

      <AccountList users={users} loading={loading} error={error} currentUserId={user?.id} />
    </PageLayout>
  )
}

export default AkunPage
