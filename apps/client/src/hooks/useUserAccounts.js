import { createStaffRequest, getUsersRequest } from '@/apis/userApi'
import { runMutation, useRemoteData } from '@/hooks/useRemoteData'

const EMPTY = []

export function useUserAccounts() {
  const { data, loading, error, reload } = useRemoteData(getUsersRequest, 'users', EMPTY)

  const addStaff = async (payload) => {
    const result = await runMutation(
      () => createStaffRequest(payload),
      'Gagal membuat akun staf',
    )
    if (result.ok) reload()
    return result
  }

  return { users: data, loading, error, addStaff }
}
