import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '@/components/common/Modal'
import { useAuth } from '@/hooks/useAuth'
import { useOnboarding } from '@/hooks/useOnboarding'
import { cn } from '@/lib/utils'
import { ONBOARDING_STEPS } from '@/utils/panduan'
import Emphasis from './Emphasis'

function OnboardingDialog({ onFinish }) {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const { icon: Icon, title, text } = ONBOARDING_STEPS[step]
  const isLast = step === ONBOARDING_STEPS.length - 1

  const openGuide = () => {
    onFinish()
    navigate('/panduan')
  }

  return (
    <Modal labelledBy="onboarding-title" onClose={onFinish} variant="dialog">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">
          {step + 1} dari {ONBOARDING_STEPS.length}
        </p>
        {!isLast && (
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-10 cursor-pointer"
          >
            Lewati
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center text-center">
        <span className="grid size-14 place-items-center rounded-full bg-secondary text-foreground">
          <Icon className="size-7" />
        </span>
        <h2 id="onboarding-title" className="mt-4 text-xl font-bold text-foreground">
          {title}
        </h2>
        <p className="mt-2 text-base leading-relaxed text-muted-foreground">
          <Emphasis text={text} />
        </p>
      </div>

      <div className="mt-5 flex justify-center gap-1.5" aria-hidden="true">
        {ONBOARDING_STEPS.map((item, index) => (
          <span
            key={item.title}
            className={cn(
              'h-1.5 rounded-full transition-all',
              index === step ? 'w-6 bg-foreground' : 'w-1.5 bg-border',
            )}
          />
        ))}
      </div>

      <div className="mt-6 flex gap-2.5">
        {isLast ? (
          <button
            type="button"
            onClick={openGuide}
            className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-foreground transition-colors hover:bg-muted cursor-pointer"
          >
            Buka Panduan
          </button>
        ) : (
          step > 0 && (
            <button
              type="button"
              onClick={() => setStep((current) => current - 1)}
              className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              Kembali
            </button>
          )
        )}
        <button
          type="button"
          onClick={isLast ? onFinish : () => setStep((current) => current + 1)}
          className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
        >
          {isLast ? 'Mulai mencatat' : 'Lanjut'}
        </button>
      </div>
    </Modal>
  )
}

function Onboarding() {
  const { user } = useAuth()
  const { open, finish } = useOnboarding(user?.id)

  return open ? <OnboardingDialog onFinish={finish} /> : null
}

export default Onboarding
