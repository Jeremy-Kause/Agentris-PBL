import { useState } from 'react'
import { getErrorMessage } from '@/apis/axiosClient'
import { confirmChatRequest, sendChatRequest } from '@/apis/chatApi'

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

export function useChatBot() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [isSending, setIsSending] = useState(false)

  const toggleOpen = () => setIsOpen((prev) => !prev)
  const close = () => setIsOpen(false)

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
      const data = await sendChatRequest(trimmed)
      appendAssistant(data.reply, {
        confirmation: data.confirmation ?? null,
      })
    } catch (error) {
      appendAssistant(getChatErrorMessage(error))
    } finally {
      setIsSending(false)
    }
  }

  const setConfirmationStatus = (messageId, status) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === messageId
          ? { ...msg, confirmation: { ...msg.confirmation, status } }
          : msg,
      ),
    )
  }

  const handleConfirmDecision = async (messageId, approved) => {
    const target = messages.find((msg) => msg.id === messageId)
    if (!target?.confirmation || target.confirmation.status !== 'pending') {
      return
    }

    // Kunci tombol agar konfirmasi tidak terkirim dua kali.
    setConfirmationStatus(messageId, 'processing')

    try {
      const data = await confirmChatRequest(
        target.confirmation.actionId,
        approved ? 'approved' : 'rejected',
      )
      setConfirmationStatus(messageId, data.status)
      appendAssistant(data.reply)
    } catch (error) {
      // 404 di sini berarti draft tidak bisa dipakai lagi (kedaluwarsa, server restart, atau menu dinonaktifkan).
      if (error?.response?.status === 404) {
        setConfirmationStatus(messageId, 'expired')
        appendAssistant(
          'Draft ini sudah tidak berlaku. Kirim ulang pesannya untuk membuat draft baru.',
        )
        return
      }
      setConfirmationStatus(messageId, 'pending')
      appendAssistant(getChatErrorMessage(error))
    }
  }

  return {
    isOpen,
    toggleOpen,
    close,
    input,
    setInput,
    messages,
    isSending,
    handleSend,
    handleConfirmDecision,
  }
}
