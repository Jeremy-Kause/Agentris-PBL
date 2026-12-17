import { useId, useMemo, useState } from 'react'
import DateInput from '@/components/common/DateInput'
import EmptyState from '@/components/common/EmptyState'
import FilterChips from '@/components/common/FilterChips'
import Modal from '@/components/common/Modal'
import Search from '@/components/common/Search'
import { useBasket } from '@/hooks/useBasket'
import { useMenus } from '@/hooks/useMenus'
import { DEFAULT_CHANNEL } from '@/utils/channels'
import { getTodayLocalDate } from '@/utils/date'
import Basket from './Basket'
import BasketBar from './BasketBar'
import MenuItems from './MenuItems'

function IncomeSection({ onSubmit, onInteract }) {
  const { activeMenus, loading, error } = useMenus()

  const categories = useMemo(
    () => [
      'Semua',
      ...Array.from(
        new Set(activeMenus.map((item) => item.kategori).filter(Boolean)),
      ),
    ],
    [activeMenus],
  )

  const [searchQuery, setSearchQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('Semua')
  const [transactionDate, setTransactionDate] = useState(getTodayLocalDate)
  const [orderSource, setOrderSource] = useState(DEFAULT_CHANNEL)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isBasketOpen, setIsBasketOpen] = useState(false)
  const basketTitleId = useId()
  const basket = useBasket(activeMenus)

  const effectiveCategory = categories.includes(activeCategory)
    ? activeCategory
    : 'Semua'

  const filteredMenus = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()
    return activeMenus.filter((item) => {
      if (
        effectiveCategory !== 'Semua' &&
        item.kategori !== effectiveCategory
      ) {
        return false
      }
      if (
        normalizedQuery &&
        !item.name.toLowerCase().includes(normalizedQuery)
      ) {
        return false
      }
      return true
    })
  }, [activeMenus, effectiveCategory, searchQuery])

  const handleIncrease = (id) => {
    onInteract?.()
    basket.increase(id)
  }

  const handleDecrease = (id) => {
    onInteract?.()
    basket.decrease(id)
  }

  const handleConfirmOrder = async () => {
    if (basket.items.length === 0 || !transactionDate) {
      onSubmit?.({ ok: false })
      return
    }

    setIsSubmitting(true)
    const saved = await onSubmit?.({
      ok: true,
      data: {
        tanggal: transactionDate,
        sumberPesanan: orderSource,
        items: basket.items.map((item) => ({
          menuId: item.id,
          quantity: item.quantity,
        })),
      },
    })
    setIsSubmitting(false)

    if (saved) {
      basket.reset()
      setOrderSource(DEFAULT_CHANNEL)
      setIsBasketOpen(false)
    }
  }

  const handleReset = () => {
    basket.reset()
    setIsBasketOpen(false)
  }

  const basketProps = {
    items: basket.items,
    totalItems: basket.totalItems,
    totalPrice: basket.totalPrice,
    onIncrease: handleIncrease,
    onDecrease: handleDecrease,
    orderSource,
    onOrderSourceChange: setOrderSource,
    isSubmitting,
    onConfirm: handleConfirmOrder,
    onReset: handleReset,
  }

  return (
    <div className="grid flex-1 min-h-0 grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="flex min-h-0 flex-col lg:col-span-2">
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <DateInput
            id="transaction-date"
            value={transactionDate}
            onChange={setTransactionDate}
            className="w-full sm:w-auto"
          />
          <Search value={searchQuery} onChange={setSearchQuery} />
        </div>

        <FilterChips
          items={categories.map((category) => ({
            label: category,
            value: category,
          }))}
          value={effectiveCategory}
          onChange={setActiveCategory}
          ariaLabel="Filter kategori menu"
          className="mb-4 shrink-0 max-sm:-mx-4 max-sm:px-4"
        />

        <div className="flex-1 min-h-0">
          {error || loading || filteredMenus.length === 0 ? (
            <EmptyState
              message={
                error ||
                (loading
                  ? 'Memuat daftar menu...'
                  : 'Belum ada menu aktif. Tambahkan lewat halaman Kelola Menu.')
              }
            />
          ) : (
            <MenuItems
              items={filteredMenus}
              quantities={basket.quantities}
              onAdd={handleIncrease}
            />
          )}
        </div>
      </div>

      <div className="hidden min-h-0 lg:col-span-1 lg:block">
        <Basket {...basketProps} />
      </div>

      {basket.totalItems > 0 && (
        <BasketBar
          totalItems={basket.totalItems}
          totalPrice={basket.totalPrice}
          onOpen={() => setIsBasketOpen(true)}
        />
      )}

      {isBasketOpen && (
        <Modal
          labelledBy={basketTitleId}
          onClose={() => setIsBasketOpen(false)}
        >
          <Basket
            {...basketProps}
            titleId={basketTitleId}
            onClose={() => setIsBasketOpen(false)}
            className="h-auto min-h-0 flex-1 rounded-none border-0 shadow-none"
          />
        </Modal>
      )}
    </div>
  )
}

export default IncomeSection
