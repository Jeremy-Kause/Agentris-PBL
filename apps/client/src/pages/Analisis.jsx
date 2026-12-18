import { ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageLayout from '@/components/layout/PageLayout'
import PageHeader from '@/components/common/PageHeader'

function dashboardUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value)
    const cloud = url.protocol === 'https:' && url.hostname.endsWith('.streamlit.app')
    const local = import.meta.env.DEV && url.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(url.hostname)
    if ((!cloud && !local) || url.username || url.password) return null
    return url.origin
  } catch {
    return null
  }
}

const dashboard = dashboardUrl(import.meta.env.VITE_STREAMLIT_URL)

export function AnalysisLink() {
  if (!dashboard) return null
  return (
    <Link
      to="/analisis"
      className="rounded-full border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
    >
      Analisis penjualan
    </Link>
  )
}

export default function Analisis() {
  return (
    <PageLayout>
      <PageHeader
        title="Analisis penjualan"
        actions={<Link className="text-sm underline" to="/">Kembali ke dasbor</Link>}
      />
      {dashboard ? (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
            <div className="max-w-2xl space-y-1 text-sm">
              <p>Streamlit memakai data simulasi atau berkas yang Anda unggah. Transaksi akun ini tetap terpisah.</p>
              <p className="text-muted-foreground">
                Jika dasbor tertidur atau gagal dimuat, buka di tab baru dan tunggu hingga aktif.
              </p>
            </div>
            <a
              href={dashboard}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-3 text-sm font-semibold text-background"
            >
              Buka di tab baru <ExternalLink size={16} aria-hidden="true" />
            </a>
          </section>
          <iframe
            title="Dasbor penjualan Streamlit"
            src={dashboard + '/?embed=true'}
            referrerPolicy="no-referrer"
            className="h-[85dvh] min-h-[600px] w-full rounded-2xl border bg-card"
          />
        </>
      ) : (
        <p role="status">Analisis Streamlit belum tersedia. Anda masih bisa melihat ringkasan di dasbor.</p>
      )}
    </PageLayout>
  )
}
