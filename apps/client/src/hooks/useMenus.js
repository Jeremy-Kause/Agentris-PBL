import { useMemo } from 'react'
import { getMenusRequest } from '@/apis/menuApi'
import { useRemoteData } from '@/hooks/useRemoteData'

const EMPTY = []

export function useMenus() {
  const { data, loading, error, reload } = useRemoteData(
    () => getMenusRequest(),
    'menus',
    EMPTY,
  )

  const activeMenus = useMemo(
    () => data.filter((item) => item.aktif !== false),
    [data],
  )

  return { menus: data, activeMenus, loading, error, reload }
}
