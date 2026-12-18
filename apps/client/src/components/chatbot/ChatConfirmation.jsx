import { CircleCheck, CircleX, NotebookPen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace'

const STATUS_LABELS = {
  approved: 'Dikonfirmasi:',
  expired: 'Tidak berlaku:',
  failed: 'Gagal dicatat:',
}

function ChatConfirmation({
  title,
  description,
  summary,
  status = 'pending',
  onApprove,
  onReject,
}) {
  if (status === 'pending' || status === 'processing') {
    const isProcessing = status === 'processing'
    return (
      <Item
        variant="outline"
        size="sm"
        className="rounded-xl border-border bg-card"
      >
        <ItemMedia variant="icon" className="text-foreground">
          <NotebookPen />
        </ItemMedia>
        <ItemContent>
          <ItemTitle className="text-foreground">{title}</ItemTitle>
          {description && <ItemDescription>{description}</ItemDescription>}
        </ItemContent>
        <ItemActions className="basis-full justify-end pt-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isProcessing}
            onClick={onReject}
            className="pointer-coarse:h-11 pointer-coarse:flex-1 cursor-pointer"
          >
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isProcessing}
            onClick={onApprove}
            className="pointer-coarse:h-11 pointer-coarse:flex-1 cursor-pointer"
          >
            {isProcessing ? 'Memproses...' : 'Konfirmasi'}
          </Button>
        </ItemActions>
      </Item>
    )
  }

  const isApproved = status === 'approved'

  return (
    <Trace className="px-1">
      <TraceLine status={isApproved ? undefined : 'error'}>
        <TraceIcon className={isApproved ? 'text-emerald-600' : undefined}>
          {isApproved ? <CircleCheck /> : <CircleX />}
        </TraceIcon>
        <TraceTitle>
          {STATUS_LABELS[status] ?? 'Dibatalkan:'} {summary || title}
        </TraceTitle>
      </TraceLine>
    </Trace>
  )
}

export default ChatConfirmation
