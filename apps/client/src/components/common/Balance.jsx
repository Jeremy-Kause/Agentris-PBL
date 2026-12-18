import { TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import BalanceCard from './BalanceCard'

function Balance({ pemasukan = 0, pengeluaran = 0, selisih, loading = false }) {
  const computedSelisih = selisih ?? pemasukan - pengeluaran
  const isNegative = computedSelisih < 0

  return (
    <section
      aria-label="Ringkasan saldo"
      aria-busy={loading}
      className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3 md:gap-6"
    >
      <BalanceCard
        compact
        loading={loading}
        label="Pemasukan"
        description="Total uang masuk"
        value={pemasukan}
        valueClass="text-emerald-700"
        iconClass="bg-emerald-50 text-emerald-700"
        icon={<TrendingUp className="h-5 w-5" />}
      />

      <BalanceCard
        compact
        loading={loading}
        label="Pengeluaran"
        description="Total biaya & belanja"
        value={pengeluaran}
        valueClass="text-rose-600"
        iconClass="bg-rose-50 text-rose-600"
        icon={<TrendingDown className="h-5 w-5" />}
      />

      <BalanceCard
        loading={loading}
        label="Sisa Pemasukan"
        description="Pemasukan dikurangi pengeluaran"
        value={computedSelisih}
        valueClass={isNegative ? 'text-rose-600' : 'text-foreground'}
        iconClass="bg-secondary text-foreground"
        icon={<Wallet className="h-5 w-5" />}
        className="min-[360px]:max-md:col-span-2"
      />
    </section>
  )
}

export default Balance
