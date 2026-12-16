import { ChatContext } from '@/context/chatContext'
import { useChatBot } from '@/hooks/useChatBot'

// Satu percakapan dipakai bersama oleh jendela chat, tombol melayang, dan kotak catat di halaman.
function ChatProvider({ children }) {
  const chat = useChatBot()

  return <ChatContext.Provider value={chat}>{children}</ChatContext.Provider>
}

export default ChatProvider
