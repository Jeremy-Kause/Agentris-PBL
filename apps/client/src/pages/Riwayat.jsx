import { useState } from 'react'
import { Calendar } from 'lucide-react'
import Balance from '@/components/common/Balance'
import DateRangeFilter from '@/components/common/DateRangeFilter'
import DropdownSelect from '@/components/common/DropdownSelect'
import PageHeader from '@/components/common/PageHeader'
import Toast from '@/components/common/Toast'
import PageLayout from '@/components/layout/PageLayout'
import DeleteTransactionDialog from '@/components/riwayat/DeleteTransactionDialog'
import EditTransactionModal from '@/components/riwayat/EditTransactionModal'
import Transaksi from '@/components/riwayat/Transaksi'
import { useAlert } from '@/hooks/useAlert'
import { useRiwayat } from '@/hooks/useRiwayat'
import { PERIOD_OPTIONS } from '@/utils/periodFilter'

function Riwayat() {
  const { alert, showSuccess, showError, clearAlert } = useAlert()
  const [editingTx, setEditingTx] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const {
    loading,
    error,
    period,
    setPeriod,
    typeFilter,
    setTypeFilter,
    channelFilter,
    setChannelFilter,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    balance,
    transactions,
    getEditableTransaction,
    updateIncomeNota,
    deleteIncomeNota,
    updateExpense,
    deleteExpense,
  } = useRiwayat()

  const handleOpenEdit = (row) => {
    const editable = getEditableTransaction(row)
    if (editable) {
      setEditingTx(editable)
    }
  }

  const handleSaveIncome = async (transaksiId, payload) => {
    const result = await updateIncomeNota(transaksiId, payload)
    if (!result.ok) {
      showError(result.error || 'Gagal menyimpan perubahan nota')
      return
    }
    setEditingTx(null)
    showSuccess('Nota berhasil diperbarui')
  }

  const handleSaveExpense = async (id, payload) => {
    const result = await updateExpense(id, payload)
    if (!result.ok) {
      showError(result.error || 'Gagal menyimpan perubahan pengeluaran')
      return
    }
    setEditingTx(null)
    showSuccess('Pengeluaran berhasil diperbarui')
  }

  const handleConfirmDelete = async (tx) => {
    const isIncome = tx.tipe === 'pemasukan'
    const result = isIncome
      ? await deleteIncomeNota(tx.transaksiId)
      : await deleteExpense(tx.id)

    if (!result.ok) {
      showError(result.error || 'Gagal menghapus transaksi')
      return
    }

    setPendingDelete(null)
    setEditingTx(null)
    showSuccess(
      isIncome ? 'Nota berhasil dihapus' : 'Pengeluaran berhasil dihapus',
    )
  }

  return (
    <PageLayout
      fullHeight
      overlay={
        <>
          <Toast alert={alert} onClose={clearAlert} />

          {editingTx && (
            <EditTransactionModal
              key={`${editingTx.tipe}-${editingTx.transaksiId || editingTx.id}`}
              transaction={editingTx}
              onClose={() => setEditingTx(null)}
              onSaveIncome={handleSaveIncome}
              onSaveExpense={handleSaveExpense}
              onRequestDelete={(tx) => setPendingDelete(tx)}
            />
          )}

          {pendingDelete && (
            <DeleteTransactionDialog
              key={`del-${pendingDelete.transaksiId || pendingDelete.id}`}
              transaction={pendingDelete}
              onCancel={() => setPendingDelete(null)}
              onConfirm={handleConfirmDelete}
            />
          )}
        </>
      }
    >
      <PageHeader
        title="Riwayat"
        actions={
          <DropdownSelect
            value={period}
            onChange={setPeriod}
            options={PERIOD_OPTIONS}
            ariaLabel="Filter periode"
            icon={<Calendar className="h-4 w-4" />}
          />
        }
      >
        {period === 'custom' && (
          <DateRangeFilter
            idPrefix="riwayat"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
          />
        )}
      </PageHeader>

      <div className="shrink-0">
        <Balance
          pemasukan={balance.pemasukan}
          pengeluaran={balance.pengeluaran}
          selisih={balance.selisih}
          loading={loading}
        />
      </div>

      <div className="flex-1 min-h-0">
        <Transaksi
          items={transactions}
          loading={loading}
          error={error}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          channelFilter={channelFilter}
          onChannelFilterChange={setChannelFilter}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onEdit={handleOpenEdit}
        />
      </div>
    </PageLayout>
  )
}

export default Riwayat
