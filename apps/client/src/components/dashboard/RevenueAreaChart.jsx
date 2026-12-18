import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart'
import { formatCompactRupiah, formatRupiah } from '@/utils/formatRupiah'

const CHART_CONFIG = {
  pemasukan: {
    label: 'Pemasukan',
    color: 'var(--chart-1)',
  },
  pengeluaran: {
    label: 'Pengeluaran',
    color: 'var(--chart-2)',
  },
}

function RevenueAreaChart({ data = [] }) {
  const uid = useId().replace(/:/g, '')
  const incomeGradientId = `fillPemasukan-${uid}`
  const expenseGradientId = `fillPengeluaran-${uid}`

  return (
    <ChartContainer
      config={CHART_CONFIG}
      className="aspect-auto h-[280px] w-full"
    >
      <AreaChart
        accessibilityLayer
        data={data}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={incomeGradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-pemasukan)"
              stopOpacity={0.45}
            />
            <stop
              offset="95%"
              stopColor="var(--color-pemasukan)"
              stopOpacity={0.05}
            />
          </linearGradient>
          <linearGradient id={expenseGradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-pengeluaran)"
              stopOpacity={0.5}
            />
            <stop
              offset="95%"
              stopColor="var(--color-pengeluaran)"
              stopOpacity={0.05}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={28}
        />
        <YAxis
          width={52}
          tickLine={false}
          axisLine={false}
          tickFormatter={formatCompactRupiah}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(_, payload) =>
                payload?.[0]?.payload?.fullDate ?? ''
              }
              formatter={(value, name, item) => (
                <div className="flex flex-1 items-center justify-between gap-4 leading-none">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-muted-foreground">
                      {CHART_CONFIG[name]?.label ?? name}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatRupiah(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <Area
          dataKey="pemasukan"
          type="natural"
          fill={`url(#${incomeGradientId})`}
          stroke="var(--color-pemasukan)"
          strokeWidth={2}
        />
        <Area
          dataKey="pengeluaran"
          type="natural"
          fill={`url(#${expenseGradientId})`}
          stroke="var(--color-pengeluaran)"
          strokeWidth={2}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  )
}

export default RevenueAreaChart
