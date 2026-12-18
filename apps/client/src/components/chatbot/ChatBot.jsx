import { useId } from 'react'
import { X } from 'lucide-react'
import Toast from '@/components/common/Toast'
import { Button } from '@/components/ui/button'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'
import { CHAT_SUGGESTIONS } from '@/utils/constants'
import ChatInput from './ChatInput'
import ChatMessageList from './ChatMessageList'
import ChatSuggestions from './ChatSuggestions'
import ChatToggleButton from './ChatToggleButton'
import ChatWelcome from './ChatWelcome'
import ChatWindow from './ChatWindow'

function ChatBot({ buttonClassName = '' }) {
  const windowId = useId()
  const {
    isOpen,
    toggleOpen,
    close,
    input,
    setInput,
    messages,
    isSending,
    handleSend,
    handleConfirmDecision,
    focusRequest,
    history,
    loadOlderHistory,
    retryHistory,
    scrollRequest,
    alert,
    clearAlert,
  } = useChat()

  const showWelcome =
    messages.length === 0 && !['loading', 'error'].includes(history.status)

  return (
    // Di HP jendela chat memenuhi layar, di layar lebih besar mengambang di atas tombolnya.
    <div
      data-scroll-lock={isOpen ? 'chat' : undefined}
      className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-8 sm:bottom-8 lg:right-10 lg:bottom-8"
    >
      {isOpen && (
        <ChatWindow
          id={windowId}
          className="fixed inset-0 h-dvh rounded-none border-0 shadow-2xl animate-in fade-in slide-in-from-bottom-3 duration-200 sm:not-short:static sm:not-short:h-[720px] sm:not-short:max-h-[calc(100dvh-7rem)] sm:not-short:w-[500px] sm:not-short:rounded-2xl sm:not-short:border lg:not-short:w-[560px]"
          headerAction={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={close}
              aria-label="Tutup jendela chatbot"
              className="rounded-full text-muted-foreground hover:text-foreground max-sm:size-11 cursor-pointer"
            >
              <X className="size-5 sm:size-4" />
            </Button>
          }
          footer={
            <div className="flex w-full min-w-0 flex-col gap-2.5">
              <ChatSuggestions items={CHAT_SUGGESTIONS} onSelect={handleSend} />
              <ChatInput
                value={input}
                onChange={setInput}
                onSend={handleSend}
                disabled={isSending}
                focusRequest={focusRequest}
              />
            </div>
          }
        >
          {showWelcome ? (
            <ChatWelcome />
          ) : (
            <ChatMessageList
              messages={messages}
              isSending={isSending}
              history={history}
              scrollRequest={scrollRequest}
              onConfirmDecision={handleConfirmDecision}
              onLoadOlder={loadOlderHistory}
              onRetryHistory={retryHistory}
              onOpenManual={close}
            />
          )}
        </ChatWindow>
      )}

      <Toast alert={alert} onClose={clearAlert} />

      <ChatToggleButton
        isOpen={isOpen}
        onClick={toggleOpen}
        controlsId={windowId}
        className={cn(buttonClassName, isOpen && 'max-sm:hidden short:hidden')}
      />
    </div>
  )
}

export default ChatBot
