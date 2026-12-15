import { useState } from 'react'
import IncomeSection from '@/components/catatan/pemasukan/IncomeSection'
import ExpenseForm from '@/components/catatan/pengeluaran/ExpenseForm'
import ChatPromptButton from '@/components/chatbot/ChatPromptButton'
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

const CHAT_HINTS = {
  pemasukan: 'terjual 3 soto',
  pengeluaran: 'beli ayam 2 kg',
}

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
      // Di desktop kotak catat selalu terlihat, jadi tombol chat tidak perlu menutupi tombol konfirmasi.
      chatButtonClassName="lg:hidden"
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
      >
        <ChatPromptButton>
          <span className="font-semibold text-foreground">Catat lewat chat:</span>{' '}
          {CHAT_HINTS[activeTab]}
        </ChatPromptButton>
      </PageHeader>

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
