import { NotebookPen } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Jalan pintas ke halaman Catat saat asisten tidak bisa dipakai.
function ChatManualLink({ onNavigate }) {
  return (
    <Link
      to="/catat"
      onClick={onNavigate}
      className={cn(
        buttonVariants({ variant: 'outline', size: 'sm' }),
        'w-fit pointer-coarse:h-11',
      )}
    >
      <NotebookPen />
      Catat manual
    </Link>
  )
}

export default ChatManualLink
