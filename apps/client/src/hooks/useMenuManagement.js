import { useMemo, useState } from 'react'
import {
  createMenuRequest,
  deleteMenuRequest,
  updateMenuRequest,
} from '@/apis/menuApi'
import { useMenus } from '@/hooks/useMenus'
import { runMutation } from '@/hooks/useRemoteData'

export const MENU_STATUS_OPTIONS = [
  { label: 'Semua Status', value: 'semua' },
  { label: 'Aktif di Kasir', value: 'aktif' },
  { label: 'Nonaktif / Habis', value: 'nonaktif' },
]

export function useMenuManagement() {
  const { menus, loading, error, reload } = useMenus()
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('Semua')
  const [statusFilter, setStatusFilter] = useState('semua')

  const categories = useMemo(
    () =>
      Array.from(
        new Set(menus.map((item) => item.kategori).filter(Boolean)),
      ),
    [menus],
  )

  const categoryTabs = useMemo(() => ['Semua', ...categories], [categories])

  const effectiveCategory = categoryTabs.includes(categoryFilter)
    ? categoryFilter
    : 'Semua'

  const summary = useMemo(() => {
    const total = menus.length
    const aktifCount = menus.filter((item) => item.aktif !== false).length
    const nonaktifCount = total - aktifCount
    return { total, aktifCount, nonaktifCount }
  }, [menus])

  const filteredMenus = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return menus.filter((item) => {
      if (
        effectiveCategory !== 'Semua' &&
        item.kategori !== effectiveCategory
      ) {
        return false
      }
      if (statusFilter === 'aktif' && item.aktif === false) {
        return false
      }
      if (statusFilter === 'nonaktif' && item.aktif !== false) {
        return false
      }
      if (query) {
        const name = (item.name || '').toLowerCase()
        const id = (item.id || '').toLowerCase()
        const kategori = (item.kategori || '').toLowerCase()
        if (
          !name.includes(query) &&
          !id.includes(query) &&
          !kategori.includes(query)
        ) {
          return false
        }
      }
      return true
    })
  }, [menus, effectiveCategory, statusFilter, searchQuery])

  const hasActiveFilters =
    effectiveCategory !== 'Semua' ||
    statusFilter !== 'semua' ||
    searchQuery.trim().length > 0

  const resetFilters = () => {
    setCategoryFilter('Semua')
    setStatusFilter('semua')
    setSearchQuery('')
  }

  const withReload = async (request, fallbackMessage) => {
    const result = await runMutation(request, fallbackMessage)
    if (result.ok) reload()
    return result
  }

  const addMenu = (payload) =>
    withReload(() => createMenuRequest(payload), 'Gagal menambahkan menu')

  const updateMenu = (id, updates) =>
    withReload(() => updateMenuRequest(id, updates), 'Gagal memperbarui menu')

  const toggleMenuActive = (menu) =>
    updateMenu(menu.id, { aktif: menu.aktif === false })

  const deleteMenu = (id) =>
    withReload(() => deleteMenuRequest(id), 'Gagal menghapus menu')

  return {
    loading,
    error,
    menus: filteredMenus,
    allCategories: categories,
    categoryTabs,
    summary,
    searchQuery,
    setSearchQuery,
    categoryFilter: effectiveCategory,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    hasActiveFilters,
    resetFilters,
    addMenu,
    updateMenu,
    toggleMenuActive,
    deleteMenu,
  }
}
