import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Message, MessageContent } from '@/components/ui/message'
import AssistantText from './AssistantText'

function BubbleChat({ content, role = 'user', children }) {
  const isUser = role === 'user'

  if (!isUser) {
    return (
      <Message align="start">
        <MessageContent className="gap-3">
          {content && <AssistantText content={content} />}
          {children}
        </MessageContent>
      </Message>
    )
  }

  return (
    <Message align="end">
      <MessageContent>
        <Bubble
          align="end"
          variant="muted"
          className="*:data-[slot=bubble-content]:bg-neutral-200/80 *:data-[slot=bubble-content]:text-foreground"
        >
          <BubbleContent className="whitespace-pre-wrap">
            {content}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  )
}

export default BubbleChat
