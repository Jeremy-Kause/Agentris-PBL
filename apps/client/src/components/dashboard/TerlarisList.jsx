import { menuBarPercent } from '@/utils/transactionStats'
import EmptyState from '@/components/common/EmptyState'
import TerlarisItem from './TerlarisItem'

function TerlarisList({ items = [], limit = 5, loading = false }) {
  if (loading || items.length === 0) {
    return (
      <EmptyState
        message={
          loading
            ? 'Memuat data penjualan...'
            : 'Belum ada data penjualan pada periode ini.'
        }
      />
    )
  }

  const topItems = items.slice(0, limit)
  const maxSold = Math.max(...topItems.map((item) => item.sold), 1)

  return (
    <ol className="divide-y divide-border/70">
      {topItems.map((item, index) => (
        <TerlarisItem
          key={item.name}
          rank={index + 1}
          name={item.name}
          sold={item.sold}
          percentage={menuBarPercent(item.sold, maxSold)}
        />
      ))}
    </ol>
  )
}

export default TerlarisList
