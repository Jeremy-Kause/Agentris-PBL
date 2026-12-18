import { Bot } from 'lucide-react'
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { cn } from '@/lib/utils'

function ChatWindow({
  id,
  title = 'Asisten Agentris',
  headerAction,
  children,
  footer,
  className = '',
}) {
  return (
    <Card
      id={id}
      className={cn(
        'flex h-full min-h-0 w-full flex-col gap-0 rounded-2xl border border-border bg-card py-0 shadow-xs ring-0',
        className,
      )}
    >
      <CardHeader className="shrink-0 items-center border-b border-border px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
            <Bot className="size-5" />
          </span>
          <CardTitle className="truncate font-brand text-base font-bold text-foreground">
            {title}
          </CardTitle>
        </div>
        {headerAction && (
          <CardAction className="self-center">{headerAction}</CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-1 min-h-0 flex-col overflow-hidden p-0">
        {children}
      </CardContent>

      {footer && (
        <CardFooter className="shrink-0 border-t-0 bg-transparent px-4 pt-1 pb-4">
          {footer}
        </CardFooter>
      )}
    </Card>
  )
}

export default ChatWindow
