import { Filter, Pencil, RotateCcw, UtensilsCrossed } from 'lucide-react'
import DropdownSelect from '@/components/common/DropdownSelect'
import EmptyState from '@/components/common/EmptyState'
import FilterChips from '@/components/common/FilterChips'
import Search from '@/components/common/Search'
import { MENU_STATUS_OPTIONS } from '@/hooks/useMenuManagement'
import { cn } from '@/lib/utils'
import { formatRupiah } from '@/utils/formatRupiah'

function MenuTable({
  menus = [],
  loading = false,
  error = null,
  categoryTabs = [],
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  hasActiveFilters,
  onResetFilters,
  onToggleActive,
  onEdit,
}) {
  return (
    <section aria-label="Daftar katalog menu" className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Search
            value={searchQuery}
            onChange={onSearchChange}
            placeholder="Cari nama menu atau kode..."
            className="flex-1 sm:w-auto md:w-auto"
          />

          <DropdownSelect
            value={statusFilter}
            onChange={onStatusFilterChange}
            options={MENU_STATUS_OPTIONS}
            ariaLabel="Filter status menu"
            icon={<Filter className="h-4 w-4" />}
            className="w-full min-w-48 shrink-0 sm:w-auto"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <FilterChips
            items={categoryTabs.map((category) => ({
              label: category,
              value: category,
            }))}
            value={categoryFilter}
            onChange={onCategoryFilterChange}
            ariaLabel="Filter kategori menu"
            className="max-sm:-mx-4 max-sm:w-screen max-sm:px-4"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filter</span>
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        {error || loading || menus.length === 0 ? (
          <EmptyState
            message={
              error ||
              (loading
                ? 'Memuat daftar menu...'
                : 'Tidak ada menu yang cocok dengan filter ini.')
            }
            className="min-h-48"
          />
        ) : (
          <div>
            <div className="hidden grid-cols-[1fr_140px_130px_140px_96px] items-center gap-4 border-b border-border bg-card px-6 py-3.5 text-sm font-semibold uppercase tracking-wide text-muted-foreground lg:grid">
              <span>Menu</span>
              <span>Kategori</span>
              <span className="text-right">Harga</span>
              <span className="text-center">Status Kasir</span>
              <span className="text-right">Aksi</span>
            </div>

            <ul className="divide-y divide-border">
              {menus.map((menu) => {
                const isActive = menu.aktif !== false
                return (
                  <li
                    key={menu.id}
                    className={cn(
                      'grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3.5 transition-colors hover:bg-background/50 lg:grid-cols-[1fr_140px_130px_140px_96px] lg:items-center lg:gap-4 lg:px-6 lg:py-4',
                      !isActive && 'bg-background/40',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="hidden h-12 w-12 shrink-0 place-items-center rounded-xl border border-border bg-background text-muted-foreground/60 sm:grid">
                        <UtensilsCrossed className="h-5 w-5" />
                      </div>

                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-base font-bold max-lg:line-clamp-2 lg:truncate',
                            isActive
                              ? 'text-foreground'
                              : 'text-muted-foreground line-through decoration-muted-foreground/50',
                          )}
                        >
                          {menu.name}
                        </p>
                        <p className="text-xs font-medium text-muted-foreground tabular-nums">
                          {menu.id}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 lg:block">
                      <span className="inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground">
                        {menu.kategori}
                      </span>

                      <span className="order-first text-base font-extrabold text-foreground tabular-nums lg:hidden">
                        {formatRupiah(menu.price)}
                      </span>
                    </div>

                    <span className="hidden text-right text-base font-bold text-foreground tabular-nums lg:block">
                      {formatRupiah(menu.price)}
                    </span>

                    <div className="col-span-2 flex items-center justify-between gap-3 lg:col-span-1 lg:justify-center">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          aria-label={`Ubah ketersediaan ${menu.name}`}
                          onClick={() => onToggleActive?.(menu)}
                          className={cn(
                            'touch-target relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                            isActive ? 'bg-emerald-600' : 'bg-secondary',
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block h-5 w-5 rounded-full bg-card shadow-xs transition-transform',
                              isActive ? 'translate-x-5.5' : 'translate-x-0.5',
                            )}
                          />
                        </button>
                        <span
                          className={cn(
                            'text-sm font-medium',
                            isActive
                              ? 'text-emerald-700'
                              : 'text-muted-foreground',
                          )}
                        >
                          {isActive ? 'Aktif' : 'Habis'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onEdit?.(menu)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary pointer-coarse:min-h-10 lg:hidden cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>

                    <div className="hidden justify-end lg:flex">
                      <button
                        type="button"
                        onClick={() => onEdit?.(menu)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-secondary cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}

export default MenuTable
