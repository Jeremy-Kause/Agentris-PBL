import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useCatatanData } from '@/hooks/useCatatanData'
import { useSalesPeriod } from '@/hooks/useSalesPeriod'
import { PERIOD_OPTIONS } from '@/utils/periodFilter'
import { buildAnalysisSummary } from '@/utils/analysisSummary'
import DropdownSelect from '@/components/common/DropdownSelect'
import DateRangeFilter from '@/components/common/DateRangeFilter'
import Balance from '@/components/common/Balance'
import Terlaris from '@/components/dashboard/Terlaris'

import { Link } from 'react-router-dom'
import PageLayout from '@/components/layout/PageLayout'
import PageHeader from '@/components/common/PageHeader'

// Never send account data to Community Cloud or another origin.
// A trusted reverse proxy must mount our private Streamlit at this fixed path.
const dashboard = import.meta.env.VITE_STREAMLIT_SAME_ORIGIN === 'true'
  ? window.location.origin + '/streamlit/'
  : null

export function AnalysisLink() {
  return (
    <Link
      to="/analisis"
      className="rounded-full border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
    >
      Analisis penjualan
    </Link>
  )
}

function SalesFrame({ summary }) {
  const frame = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (!dashboard) return
    const send = () => frame.current?.contentWindow?.postMessage(
      { type: 'agentris:summary', summary }, window.location.origin,
    )
    function receive(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return
      if (event.data?.type === 'agentris:ready') send()
      if (event.data?.type === 'agentris:shown') setShown(true)
    }
    window.addEventListener('message', receive)
    send()
    return () => window.removeEventListener('message', receive)
  }, [summary])

  return (
    <>
      {!shown && (
        <>
          <Balance {...summary.balance} loading={false} />
          <Terlaris items={summary.menus} loading={false} />
        </>
      )}
      {dashboard && (
        <>
          {!shown && (
            <p className="text-sm text-muted-foreground">
              Ringkasan warung tetap tersedia saat Streamlit dimuat. Jika tertidur,{' '}
              <a href={dashboard + '?mode=agentris'} target="_blank" rel="noopener noreferrer" className="underline">
                aktifkan Streamlit di tab baru
              </a> lalu kembali ke sini.
            </p>
          )}
          <iframe
            ref={frame}
            title="Dasbor penjualan Streamlit"
            src={dashboard + '?embed=true&mode=agentris'}
            referrerPolicy="no-referrer"
            className={shown ? 'h-[85dvh] min-h-[680px] w-full rounded-2xl border' : 'h-px w-full opacity-0'}
          />
        </>
      )}
    </>
  )
}

function SalesReport() {
  const filters = useSalesPeriod()
  const { transactions, loading, error, reload, range } = useCatatanData(filters)
  const summary = useMemo(() => buildAnalysisSummary(transactions), [transactions])
  const periodKey = range.start + '/' + range.end
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DropdownSelect
          value={filters.period}
          onChange={filters.setPeriod}
          options={PERIOD_OPTIONS}
          ariaLabel="Filter waktu"
          icon={<Calendar className="h-4 w-4" />}
        />
        <button type="button" className="text-sm font-semibold underline" onClick={reload}>
          Perbarui angka
        </button>
      </div>
      {filters.period === 'custom' && (
        <DateRangeFilter
          idPrefix="analisis"
          startDate={filters.startDate}
          endDate={filters.endDate}
          onStartDateChange={filters.setStartDate}
          onEndDateChange={filters.setEndDate}
        />
      )}
      {range.start && range.end && range.start > range.end ? (
        <p role="alert">Tanggal akhir harus sama atau setelah tanggal awal.</p>
      ) : error ? (
        <p role="alert">Catatan belum bisa dimuat. Coba perbarui angka.</p>
      ) : loading ? (
        <p role="status">Memuat catatan warung…</p>
      ) : transactions.length === 0 ? (
        <p role="status">Belum ada transaksi pada periode ini.</p>
      ) : (
        <SalesFrame key={periodKey} summary={summary} />
      )}
    </>
  )
}

export default function Analisis() {
  const { user } = useAuth()
  return (
    <PageLayout>
      <PageHeader
        title="Analisis penjualan"
        actions={<Link className="text-sm underline" to="/">Kembali ke dasbor</Link>}
      />
      <SalesReport key={user?.id} />
    </PageLayout>
  )
}
