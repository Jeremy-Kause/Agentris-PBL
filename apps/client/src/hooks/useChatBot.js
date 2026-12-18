import { useRef, useState } from 'react'
import { getErrorMessage } from '@/apis/axiosClient'
import {
  confirmChatRequest,
  getChatHistoryRequest,
  sendChatRequest,
} from '@/apis/chatApi'
import { useAlert } from '@/hooks/useAlert'
import { notifyTransactionsChanged } from '@/utils/transactionEvents'

const HISTORY_PAGE_SIZE = 20

let messageSeq = 0
const nextId = (prefix) => {
  messageSeq += 1
  return `${prefix}-${Date.now()}-${messageSeq}`
}

function getChatErrorMessage(error) {
  if (error?.response?.status === 404) {
    return 'Asisten AI belum aktif di server. Silakan catat transaksi lewat halaman Catatan.'
  }
  return getErrorMessage(error, 'Asisten sedang tidak dapat merespons.')
}

// Saat asisten tidak bisa dipakai, tawarkan jalan pintas ke pencatatan manual.
function shouldOfferManual(error) {
  const status = error?.response?.status
  const code = error?.response?.data?.data?.code
  return (
    !error?.response ||
    status === 404 ||
    status >= 500 ||
    (typeof code === 'string' && code.startsWith('AI_'))
  )
}

// Riwayat dari server (terbaru dulu) diubah menjadi pasangan pesan pengguna dan asisten.
function toHistoryMessages(chats) {
  return [...chats].reverse().flatMap((chat) => [
    { id: `user-${chat.id}`, role: 'user', content: chat.pesanUser, fromHistory: true },
    {
      id: `assistant-${chat.id}`,
      role: 'assistant',
      fromHistory: true,
      content: chat.balasanAi,
      confirmation: chat.confirmation ?? null,
      offerManual: chat.status === 'gagal',
    },
  ])
}

export function useChatBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const { alert, showSuccess, clearAlert } = useAlert()
  const [isSending, setIsSending] = useState(false)
  const [focusRequest, setFocusRequest] = useState(null)
  const [history, setHistory] = useState({ status: 'idle', page: 0, totalPages: 0 })
  const [scrollRequest, setScrollRequest] = useState(null)
  const historyRequestRef = useRef(null)
  const loadedChatIdsRef = useRef(new Set())

  const loadHistoryPage = async (page) => {
    const data = await getChatHistoryRequest({ page, limit: HISTORY_PAGE_SIZE })
    // Pesan baru menggeser halaman lama, jadi buang chat yang sudah tampil.
    const fresh = data.chats.filter((chat) => !loadedChatIdsRef.current.has(chat.id))
    fresh.forEach((chat) => loadedChatIdsRef.current.add(chat.id))
    setMessages((prev) => [...toHistoryMessages(fresh), ...prev])
    setHistory({ status: 'ready', page, totalPages: data.pagination.totalPages })
    // Setelah pesan lama dimuat, tampilkan pesan terbarunya supaya pengguna langsung melihatnya.
    if (page > 1 && fresh.length > 0) {
      setScrollRequest({ messageId: `assistant-${fresh[0].id}`, page })
    }
  }

  // Riwayat dimuat sekali, saat chat pertama kali dibuka atau dipakai di halaman ini.
  const ensureHistory = () => {
    if (!historyRequestRef.current) {
      setHistory((prev) => ({ ...prev, status: 'loading' }))
      historyRequestRef.current = loadHistoryPage(1).catch(() => {
        setHistory((prev) => ({ ...prev, status: 'error' }))
      })
    }
    return historyRequestRef.current
  }

  // Coba lagi hanya selama belum ada pesan baru, supaya pesan yang sama tidak tampil dua kali.
  const retryHistory = () => {
    if (messages.length > 0 || history.status !== 'error') return
    historyRequestRef.current = null
    ensureHistory()
  }

  const loadOlderHistory = async () => {
    if (history.status !== 'ready' || history.page >= history.totalPages) return
    setHistory((prev) => ({ ...prev, status: 'loading-older' }))
    try {
      await loadHistoryPage(history.page + 1)
    } catch {
      setHistory((prev) => ({ ...prev, status: 'ready' }))
    }
  }

  const toggleOpen = () => {
    setFocusRequest(null)
    if (!isOpen) ensureHistory()
    setIsOpen((prev) => !prev)
  }

  const close = () => {
    setFocusRequest(null)
    setIsOpen(false)
  }

  // Buka chat dan langsung siap mengetik. Pada contoh kalimat, teks setelah kata pertama
  // ikut terpilih supaya ketikan pengguna langsung menggantikannya.
  const openChat = (example = '') => {
    if (example) setInput(example)
    setFocusRequest({ selectFrom: example ? example.indexOf(' ') + 1 : null })
    ensureHistory()
    setIsOpen(true)
  }

  const appendAssistant = (content, extra = {}) => {
    setMessages((prev) => [
      ...prev,
      { id: nextId('assistant'), role: 'assistant', content, ...extra },
    ])
  }

  const handleSend = async (text) => {
    const trimmed = text.trim()
    if (!trimmed || isSending) return

    setMessages((prev) => [
      ...prev,
      { id: nextId('user'), role: 'user', content: trimmed },
    ])
    setInput('')
    setIsSending(true)

    try {
      // Riwayat diambil sebelum pesan baru tersimpan, supaya urutannya benar dan tidak dobel.
      await ensureHistory()
      const data = await sendChatRequest(trimmed)
      appendAssistant(data.reply, {
        confirmation: data.confirmation ?? null,
      })
    } catch (error) {
      appendAssistant(getChatErrorMessage(error), {
        offerManual: shouldOfferManual(error),
      })
    } finally {
      setIsSending(false)
    }
  }

  const updateConfirmation = (messageId, changes) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, confirmation: { ...msg.confirmation, ...changes } }
          : msg,
      ),
    )
  }

  const setConfirmationStatus = (messageId, status) =>
    updateConfirmation(messageId, { status })

  // payload diisi saat draft disimpan dari form edit.
  const handleConfirmDecision = async (messageId, approved, payload) => {
    const target = messages.find((msg) => msg.id === messageId)
    if (!target?.confirmation || target.confirmation.status !== 'pending') {
      return { ok: false }
    }

    // Kunci tombol agar konfirmasi tidak terkirim dua kali.
    setConfirmationStatus(messageId, 'processing')

    try {
      const data = await confirmChatRequest(
        target.confirmation.actionId,
        approved ? 'approved' : 'rejected',
        approved ? payload : undefined,
      )
      if (data.status === 'approved') {
        notifyTransactionsChanged()
        showSuccess(
          target.confirmation.tool === 'create_pengeluaran'
            ? 'Pengeluaran berhasil dicatat.'
            : 'Pemasukan berhasil dicatat.',
        )
      }
      updateConfirmation(messageId, {
        status: data.status,
        ...(data.summary ? { summary: data.summary } : {}),
      })
      appendAssistant(data.reply)
      return { ok: true }
    } catch (error) {
      const status = error?.response?.status
      // 404 di sini berarti draft tidak bisa dipakai lagi (kedaluwarsa atau menu dinonaktifkan).
      if (status === 404) {
        setConfirmationStatus(messageId, 'expired')
        appendAssistant(
          'Draft ini sudah tidak berlaku. Kirim ulang pesannya untuk membuat draft baru.',
        )
        return { ok: false, status }
      }
      setConfirmationStatus(messageId, 'pending')
      const message = getChatErrorMessage(error)
      // Isian draft yang ditolak server ditampilkan di form, bukan sebagai balasan chat.
      if (payload && (status === 400 || status === 409)) {
        return { ok: false, status, message }
      }
      appendAssistant(message)
      return { ok: false, status }
    }
  }

  return {
    isOpen,
    toggleOpen,
    openChat,
    close,
    focusRequest,
    input,
    setInput,
    messages,
    isSending,
    handleSend,
    handleConfirmDecision,
    history: {
      status: history.status,
      hasMore: history.status === 'ready' && history.page < history.totalPages,
      canRetry: history.status === 'error' && messages.length === 0,
    },
    loadOlderHistory,
    retryHistory,
    scrollRequest,
    alert,
    clearAlert,
  }
}
