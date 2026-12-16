import { useId } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useChat } from '@/hooks/useChat'
import { CHAT_EXAMPLES } from '@/utils/constants'
import ChatPromptButton from './ChatPromptButton'

const QUICK_ACTIONS = [
  {
    label: 'Catat penjualan',
    example: CHAT_EXAMPLES.pemasukan,
    icon: TrendingUp,
    iconClass: 'text-emerald-700',
  },
  {
    label: 'Catat belanja',
    example: CHAT_EXAMPLES.pengeluaran,
    icon: TrendingDown,
    iconClass: 'text-rose-600',
  },
]

function ChatQuickEntry() {
  const { openChat } = useChat()
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-6"
    >
      <div>
        <h2 id={titleId} className="text-lg font-bold text-foreground sm:text-xl">
          Mau catat apa hari ini?
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Tulis seperti chat biasa, cek, lalu simpan.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-2.5 md:flex-row md:items-center">
        <ChatPromptButton
          className="bg-background md:flex-1"
          arrowClassName="bg-primary text-primary-foreground"
        >
          Contoh: terjual 3 soto ayam
        </ChatPromptButton>

        <div className="grid grid-cols-2 gap-2.5 md:flex md:shrink-0">
          {QUICK_ACTIONS.map(({ label, example, icon: Icon, iconClass }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              onClick={() => openChat(example)}
              className="h-11 gap-1.5 rounded-xl border-border bg-card px-2 text-sm font-semibold text-foreground hover:bg-muted sm:px-4 cursor-pointer"
            >
              <Icon className={`size-4 max-[359px]:hidden ${iconClass}`} />
              {label}
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}

export default ChatQuickEntry
