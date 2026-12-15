import { useEffect, useRef } from 'react'
import { ArrowUp } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from '@/components/ui/input-group'

function ChatInput({
  value = '',
  onChange,
  onSend,
  placeholder = 'Ketik pesan...',
  disabled = false,
  focusRequest = null,
}) {
  const fieldRef = useRef(null)
  const canSend = !disabled && value.trim().length > 0

  useEffect(() => {
    const field = fieldRef.current
    if (!focusRequest || !field) return
    field.focus()
    const end = field.value.length
    field.setSelectionRange(focusRequest.selectFrom ?? end, end)
  }, [focusRequest])

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!canSend) return
    onSend?.(value.trim())
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!canSend) return
      onSend?.(value.trim())
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <InputGroup className="rounded-xl bg-transparent has-[[data-slot=input-group-control]:focus-visible]:border-input has-[[data-slot=input-group-control]:focus-visible]:ring-0">
        <InputGroupTextarea
          ref={fieldRef}
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          className="min-h-10 max-h-28 px-3 py-2.5 text-sm pointer-coarse:text-base max-sm:min-h-12 max-sm:py-3 focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-none"
        />
        <InputGroupAddon align="inline-end" className="self-end pb-1.5 max-sm:pb-1">
          <InputGroupButton
            type="submit"
            size="icon-sm"
            disabled={!canSend}
            aria-label="Kirim pesan"
            className="rounded-full bg-foreground text-background hover:bg-foreground/85 disabled:opacity-40 max-sm:size-10 cursor-pointer"
          >
            <ArrowUp className="size-4" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}

export default ChatInput
