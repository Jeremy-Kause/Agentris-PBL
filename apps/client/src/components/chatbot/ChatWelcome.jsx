import { NotebookPen } from 'lucide-react'

function ChatWelcome() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-6 py-4 text-center">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-foreground short:hidden">
        <NotebookPen className="size-6" />
      </span>
      <div className="max-w-xs space-y-1">
        <p className="text-lg font-bold text-foreground">Mau catat apa hari ini?</p>
        <p className="text-sm text-muted-foreground">
          Tulis seperti ngobrol biasa. Kamu cek dulu sebelum catatannya disimpan.
        </p>
      </div>
    </div>
  )
}

export default ChatWelcome
