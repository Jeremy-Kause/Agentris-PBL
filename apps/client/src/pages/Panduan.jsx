import { LifeBuoy } from 'lucide-react'
import PageHeader from '@/components/common/PageHeader'
import PageLayout from '@/components/layout/PageLayout'
import Emphasis from '@/components/panduan/Emphasis'
import GuideExamples from '@/components/panduan/GuideExamples'
import GuideSection from '@/components/panduan/GuideSection'
import { useAuth } from '@/hooks/useAuth'
import { AUTH_GUARD_DISABLED } from '@/lib/authConfig'
import { GUIDE_SECTIONS, TROUBLESHOOTING } from '@/utils/panduan'

const TROUBLESHOOTING_SECTION = {
  id: 'kalau-ada-masalah',
  icon: LifeBuoy,
  title: 'Kalau ada masalah',
  summary: 'Chat tidak menjawab, aplikasi lambat, atau salah catat.',
}

function PanduanPage() {
  const { user } = useAuth()
  const isOwner = AUTH_GUARD_DISABLED ? true : user?.role === 'owner'
  const sections = GUIDE_SECTIONS.filter((section) => !section.ownerOnly || isOwner)

  return (
    <PageLayout>
      <PageHeader title="Panduan">
        <p className="text-sm text-muted-foreground sm:text-base">
          Cara singkat memakai Agentris. Ketuk topik untuk melihat langkah-langkahnya.
        </p>
      </PageHeader>

      <div className="flex flex-col gap-3">
        {sections.map((section, index) => (
          <GuideSection key={section.id} section={section} defaultOpen={index === 0}>
            {section.withExamples && <GuideExamples />}
          </GuideSection>
        ))}

        <GuideSection section={TROUBLESHOOTING_SECTION}>
          <dl className="space-y-4">
            {TROUBLESHOOTING.map(({ problem, solution }) => (
              <div key={problem}>
                <dt className="text-base font-semibold text-foreground">{problem}</dt>
                <dd className="mt-0.5 text-base leading-relaxed text-muted-foreground">
                  <Emphasis text={solution} />
                </dd>
              </div>
            ))}
          </dl>
        </GuideSection>
      </div>
    </PageLayout>
  )
}

export default PanduanPage
