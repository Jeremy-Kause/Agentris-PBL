import EmptyState from '@/components/common/EmptyState'
import Panel from '@/components/common/Panel'
import { formatShortDate } from '@/utils/date'
import { formatRupiah } from '@/utils/formatRupiah'
import RevenueAreaChart from './RevenueAreaChart'
import RevenueBarChart from './RevenueBarChart'

function formatBusiestDates(dates = []) {
  if (dates.length === 0) return '-'
  const formatted = dates.slice(0, 3).map((d) => formatShortDate(d))
  const suffix = dates.length > 3 ? ` (+${dates.length - 3})` : ''
  return `${formatted.join(', ')}${suffix}`
}

function RevenueChart({
  data = [],
  chartType = 'bar',
  highlights,
  loading = false,
}) {
  const {
    totalNota = 0,
    averageOrderValue = 0,
    maxDailyNota = 0,
    busiestDates = [],
  } = highlights ?? {}

  return (
    <Panel title="Pemasukan & Pengeluaran">
      {loading || data.length === 0 ? (
        <EmptyState
          message={
            loading
              ? 'Memuat data transaksi...'
              : 'Belum ada data transaksi pada periode ini.'
          }
          className="h-[280px]"
        />
      ) : (
        <div className="flex flex-col gap-4">
          {totalNota > 0 && (
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-background px-4 py-3 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Total Nota Penjualan
                </p>
                <p className="mt-0.5 text-sm font-bold text-foreground tabular-nums">
                  {totalNota} nota
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Rata-rata per Nota
                </p>
                <p className="mt-0.5 text-sm font-bold text-foreground tabular-nums">
                  {formatRupiah(averageOrderValue)}
                </p>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Hari Transaksi Tertinggi
                </p>
                <p
                  className="mt-0.5 truncate text-sm font-bold text-foreground tabular-nums"
                  title={`${busiestDates.map((d) => formatShortDate(d)).join(', ')} (${maxDailyNota} nota)`}
                >
                  {formatBusiestDates(busiestDates)} · {maxDailyNota} nota
                </p>
              </div>
            </div>
          )}

          {chartType === 'area' ? (
            <RevenueAreaChart data={data} />
          ) : (
            <RevenueBarChart data={data} />
          )}
        </div>
      )}
    </Panel>
  )
}

export default RevenueChart
