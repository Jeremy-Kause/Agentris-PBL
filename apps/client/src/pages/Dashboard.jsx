import { Calendar } from 'lucide-react'
import Alert from '@/components/common/Alert'
import Balance from '@/components/common/Balance'
import DateRangeFilter from '@/components/common/DateRangeFilter'
import DropdownSelect from '@/components/common/DropdownSelect'
import PageHeader from '@/components/common/PageHeader'
import RecentTransactions from '@/components/dashboard/RecentTransactions'
import RevenueChart from '@/components/dashboard/RevenueChart'
import ReviewSentiment from '@/components/dashboard/ReviewSentiment'
import Terlaris from '@/components/dashboard/Terlaris'
import PageLayout from '@/components/layout/PageLayout'
import { useAuth } from '@/hooks/useAuth'
import { useDashboard } from '@/hooks/useDashboard'
import { PERIOD_OPTIONS } from '@/utils/periodFilter'

function Dashboard() {
  const { user } = useAuth()
  const {
    loading,
    reviewsLoading,
    error,
    period,
    setPeriod,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    balance,
    highlights,
    chartData,
    chartType,
    topMenus,
    recentTransactions,
    sentiment,
  } = useDashboard()

  return (
    <PageLayout>
      <PageHeader
        title={user?.nama ? `Halo, ${user.nama}` : 'Halo'}
        actions={
          <DropdownSelect
            value={period}
            onChange={setPeriod}
            options={PERIOD_OPTIONS}
            ariaLabel="Filter waktu"
            icon={<Calendar className="h-4 w-4" />}
            className="w-full sm:w-auto"
          />
        }
      >
        {period === 'custom' && (
          <DateRangeFilter
            idPrefix="dashboard"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
          />
        )}
      </PageHeader>

      {error && <Alert type="error" message={error} />}

      <Balance
        pemasukan={balance.pemasukan}
        pengeluaran={balance.pengeluaran}
        selisih={balance.selisih}
        loading={loading}
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <RevenueChart
            data={chartData}
            chartType={chartType}
            highlights={highlights}
            loading={loading}
          />
        </div>

        <div className="lg:col-span-1">
          <Terlaris items={topMenus} loading={loading} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <RecentTransactions
            items={recentTransactions}
            isToday={period === 'hari'}
            loading={loading}
          />
        </div>

        <div className="lg:col-span-1">
          <ReviewSentiment sentiment={sentiment} loading={reviewsLoading} />
        </div>
      </div>
    </PageLayout>
  )
}

export default Dashboard
