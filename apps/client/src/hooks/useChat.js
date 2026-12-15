import { useContext } from 'react'
import { ChatContext } from '@/context/chatContext'

export function useChat() {
  const context = useContext(ChatContext)
  if (!context) {
    throw new Error('useChat harus dipakai di dalam <ChatProvider>')
  }
  return context
}
