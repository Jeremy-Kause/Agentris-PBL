import { Loader2 } from 'lucide-react'

function SessionLoader() {
  return (
    <div
      role="status"
      className="flex min-h-dvh items-center justify-center gap-2 text-muted-foreground"
    >
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="text-sm">Memeriksa sesi...</span>
    </div>
  )
}

export default SessionLoader
