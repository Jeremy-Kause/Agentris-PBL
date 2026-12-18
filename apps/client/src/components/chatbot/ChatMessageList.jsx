import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from '@/components/ui/message-scroller'
import BubbleChat from './BubbleChat'
import ChatConfirmation from './ChatConfirmation'
import ChatHistoryStatus from './ChatHistoryStatus'
import ChatManualLink from './ChatManualLink'

// Menggulir ke pesan tertentu setelah DOM dan pengamat ukuran scroller selesai bekerja.
function ScrollToMessage({ request }) {
  const { scrollToMessage } = useMessageScroller()

  useEffect(() => {
    if (!request) return undefined
    const frame = window.requestAnimationFrame(() => {
      scrollToMessage(request.messageId, { align: 'end' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [request, scrollToMessage])

  return null
}

function ChatMessageList({
  messages = [],
  isSending = false,
  history,
  scrollRequest,
  onConfirmDecision,
  onLoadOlder,
  onRetryHistory,
  onOpenManual,
}) {
  // Status riwayat ada di luar daftar pesan: scroller mengenali pesan baru dan pesan lama
  // dari urutan anak di dalam daftar, jadi daftar hanya boleh berisi pesan.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {history && (
        <ChatHistoryStatus
          status={history.status}
          hasMore={history.hasMore}
          canRetry={history.canRetry}
          onLoadOlder={onLoadOlder}
          onRetry={onRetryHistory}
        />
      )}

      <MessageScrollerProvider autoScroll>
        <ScrollToMessage request={scrollRequest} />
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent className="gap-3.5 p-4">
            {messages.map((msg) => (
              <MessageScrollerItem
                key={msg.id}
                messageId={msg.id}
                // Hanya pesan yang baru dikirim yang jadi titik scroll. Pesan riwayat dimuat
                // sekaligus, jadi scroller akan meloncat ke pesan riwayat paling atas.
                scrollAnchor={msg.role === 'user' && !msg.fromHistory}
              >
                <BubbleChat content={msg.content} role={msg.role}>
                  {msg.confirmation && (
                    <ChatConfirmation
                      tool={msg.confirmation.tool}
                      payload={msg.confirmation.payload}
                      title={msg.confirmation.title}
                      description={msg.confirmation.description}
                      summary={msg.confirmation.summary}
                      status={msg.confirmation.status}
                      onApprove={(payload) =>
                        onConfirmDecision?.(msg.id, true, payload)
                      }
                      onReject={() => onConfirmDecision?.(msg.id, false)}
                    />
                  )}
                  {msg.offerManual && <ChatManualLink onNavigate={onOpenManual} />}
                </BubbleChat>
              </MessageScrollerItem>
            ))}

            {isSending && (
              <MessageScrollerItem messageId="asisten-memproses">
                <BubbleChat role="assistant">
                  <p
                    role="status"
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    <Loader2 className="size-4 animate-spin" />
                    Asisten sedang memproses…
                  </p>
                </BubbleChat>
              </MessageScrollerItem>
            )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  )
}

export default ChatMessageList
