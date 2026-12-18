import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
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

function RevenueBarChart({ data = [] }) {
  return (
    <ChartContainer
      config={CHART_CONFIG}
      className="aspect-auto h-[280px] w-full"
    >
      <BarChart
        accessibilityLayer
        data={data}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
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
              labelFormatter={(_, payload) =>
                payload?.[0]?.payload?.fullDate ?? ''
              }
              formatter={(value, name, item) => (
                <div className="flex flex-1 items-center justify-between gap-4 leading-none">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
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
        <ChartLegend content={<ChartLegendContent />} />
        <Bar
          dataKey="pemasukan"
          fill="var(--color-pemasukan)"
          radius={4}
          maxBarSize={32}
        />
        <Bar
          dataKey="pengeluaran"
          fill="var(--color-pengeluaran)"
          radius={4}
          maxBarSize={32}
        />
      </BarChart>
    </ChartContainer>
  )
}

export default RevenueBarChart
