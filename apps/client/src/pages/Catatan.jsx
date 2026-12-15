import { useState } from 'react'
import IncomeSection from '@/components/catatan/pemasukan/IncomeSection'
import ExpenseForm from '@/components/catatan/pengeluaran/ExpenseForm'
import PageHeader from '@/components/common/PageHeader'
import PillBar from '@/components/common/PillBar'
import Toast from '@/components/common/Toast'
import PageLayout from '@/components/layout/PageLayout'
import { useAlert } from '@/hooks/useAlert'
import {
  createPengeluaranRequest,
  createPenjualanRequest,
} from '@/apis/catatanApi'
import { runMutation } from '@/hooks/useRemoteData'

const CATATAN_TABS = [
  { label: 'Pemasukan', value: 'pemasukan' },
  { label: 'Pengeluaran', value: 'pengeluaran' },
]

function Catatan() {
  const [activeTab, setActiveTab] = useState('pemasukan')
  const { alert, showSuccess, showError, clearAlert } = useAlert()

  const handleTabChange = (nextTab) => {
    clearAlert()
    setActiveTab(nextTab)
  }

  const handleConfirmOrder = async (result) => {
    if (!result.ok) {
      showError('Pilih minimal 1 menu dan tanggal transaksi')
      return false
    }

    const saved = await runMutation(
      () => createPenjualanRequest(result.data),
      'Pesanan gagal disimpan',
    )
    if (!saved.ok) {
      showError(saved.error)
      return false
    }
    showSuccess('Pesanan berhasil disimpan')
    return true
  }

  const handleAddExpense = async (result) => {
    if (!result.ok) {
      showError('Lengkapi nama item dan harga pengeluaran')
      return false
    }

    const { tanggal, kategori, items } = result.data
    const saved = await runMutation(
      () => createPengeluaranRequest({ tanggal, kategori, items }),
      'Pengeluaran gagal disimpan',
    )
    if (!saved.ok) {
      showError(saved.error)
      return false
    }
    showSuccess('Pengeluaran berhasil disimpan')
    return true
  }

  return (
    <PageLayout
      fullHeight
      overlay={<Toast alert={alert} onClose={clearAlert} />}
    >
      <PageHeader
        title="Catatan"
        actions={
          <PillBar
            items={CATATAN_TABS}
            activeValue={activeTab}
            onChange={handleTabChange}
            ariaLabel="Jenis catatan"
          />
        }
      />

      {activeTab === 'pemasukan' ? (
        <IncomeSection
          onSubmit={handleConfirmOrder}
          onInteract={clearAlert}
        />
      ) : (
        <div className="flex-1 min-h-0">
          <ExpenseForm onSubmit={handleAddExpense} />
        </div>
      )}
    </PageLayout>
  )
}

export default Catatan
