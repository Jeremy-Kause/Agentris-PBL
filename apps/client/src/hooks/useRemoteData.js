import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '@/apis/axiosClient'

// Mengambil data dari API setiap kali `key` berubah; `reload` dipakai setelah mutasi.
export function useRemoteData(fetcher, key, initialData) {
  const [version, setVersion] = useState(0)
  const requestId = `${key}#${version}`
  const [state, setState] = useState({
    data: initialData,
    error: null,
    resolvedKey: null,
  })

  useEffect(() => {
    let cancelled = false

    fetcher()
      .then((data) => {
        if (!cancelled) setState({ data, error: null, resolvedKey: key })
      })
      .catch((error) => {
        if (!cancelled) {
          setState((prev) => ({
            // Data lama hanya dipertahankan bila masih untuk key yang sama (gagal reload).
            data: prev.resolvedKey === key ? prev.data : initialData,
            error: getErrorMessage(error, 'Gagal memuat data.'),
            resolvedKey: key,
          }))
        }
      })

    return () => {
      cancelled = true
    }
    // fetcher sengaja tidak dimasukkan: permintaan ulang dikendalikan lewat `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  const isResolved = state.resolvedKey === key

  return {
    // Saat key berganti (mis. periode baru) data key lama tidak ditampilkan,
    // supaya angka periode sebelumnya tidak terbaca sebagai angka periode baru.
    data: isResolved ? state.data : initialData,
    error: isResolved ? state.error : null,
    // Reload setelah mutasi tidak menampilkan status loading agar daftar tidak berkedip.
    loading: !isResolved,
    reload,
  }
}

// Membungkus pemanggilan API mutasi menjadi { ok, data } | { ok: false, error }.
export async function runMutation(request, fallbackMessage) {
  try {
    const data = await request()
    return { ok: true, data }
  } catch (error) {
    return { ok: false, error: getErrorMessage(error, fallbackMessage) }
  }
}
