import ChatBot from '@/components/chatbot/ChatBot'
import ChatProvider from '@/context/ChatProvider'
import Onboarding from '@/components/panduan/Onboarding'
import { cn } from '@/lib/utils'
import Navigation from './Navigation'

function PageLayout({
  children,
  fullHeight = false,
  mainClassName = '',
  overlay = null,
  chatButtonClassName = '',
}) {
  return (
    <ChatProvider>
      <div
        className={
          fullHeight
            ? 'flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden'
            : 'flex min-h-dvh flex-col'
        }
      >
        <Navigation />

        <main
          className={cn(
            'mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pt-2 sm:gap-6 sm:px-6 lg:px-8',
            fullHeight ? 'flex-1 min-h-0 pb-24 lg:pb-6' : 'pb-24',
            mainClassName,
          )}
        >
          {children}
        </main>

        {overlay}
        <ChatBot buttonClassName={chatButtonClassName} />
        <Onboarding />
      </div>
    </ChatProvider>
  )
}

export default PageLayout
