import { Filter } from 'lucide-react'
import DropdownSelect from '@/components/common/DropdownSelect'
import FilterChips from '@/components/common/FilterChips'
import Panel from '@/components/common/Panel'
import Search from '@/components/common/Search'
import { cn } from '@/lib/utils'
import { CHANNEL_FILTER_OPTIONS } from '@/utils/channels'
import TransaksiList from './TransaksiList'

const TYPE_FILTERS = [
  { label: 'Semua', value: 'semua' },
  { label: 'Pemasukan', value: 'pemasukan' },
  { label: 'Pengeluaran', value: 'pengeluaran' },
]

const VIEW_MODES = [
  { label: 'Per Nota', value: 'nota' },
  { label: 'Per Item', value: 'item' },
]

function Transaksi({
  items = [],
  loading = false,
  error = null,
  typeFilter = 'semua',
  onTypeFilterChange,
  channelFilter = 'semua',
  onChannelFilterChange,
  viewMode = 'nota',
  onViewModeChange,
  searchQuery = '',
  onSearchChange,
  onEdit,
}) {
  return (
    <Panel
      title="Riwayat Transaksi"
      action={
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <div
            role="tablist"
            aria-label="Mode tampilan riwayat"
            className="flex w-full items-center gap-1 rounded-xl bg-secondary p-1 sm:inline-flex sm:w-auto"
          >
            {VIEW_MODES.map(({ label, value }) => {
              const isActive = viewMode === value
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onViewModeChange?.(value)}
                  className={cn(
                    'flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors pointer-coarse:min-h-10 sm:flex-none cursor-pointer',
                    isActive
                      ? 'bg-foreground text-background shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>

          <DropdownSelect
            value={typeFilter}
            onChange={onTypeFilterChange}
            options={TYPE_FILTERS}
            ariaLabel="Filter jenis transaksi"
            icon={<Filter className="h-4 w-4" />}
            className="w-full min-w-36 sm:w-auto"
          />
        </div>
      }
      contentClassName="flex flex-col sm:overflow-hidden"
    >
      <div className="mb-3 flex shrink-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Search
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Cari menu, belanja, atau kanal..."
          className="w-full sm:w-full md:w-full lg:w-96"
        />

        <FilterChips
          items={CHANNEL_FILTER_OPTIONS}
          value={channelFilter}
          onChange={onChannelFilterChange}
          ariaLabel="Filter kanal"
          className="max-sm:-mx-5 max-sm:px-5"
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto sm:px-2 sm:pb-4 lg:pb-20">
        <TransaksiList
          items={items}
          emptyMessage={
            error || (loading ? 'Memuat riwayat transaksi...' : undefined)
          }
          viewMode={viewMode}
          onEdit={onEdit}
        />
      </div>
    </Panel>
  )
}

export default Transaksi
