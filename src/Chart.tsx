import { useEffect, useRef } from 'react'
import { init, use } from 'echarts/core'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, BarChart } from 'echarts/charts'
import { value, years, short, type Atlas, type Metric } from './model'
import { lineColors } from './model'
use([GridComponent, TooltipComponent, CanvasRenderer, LineChart, BarChart])
export default function Chart({
  a,
  world,
  ids,
  metric,
  year,
  dark,
}: {
  a: Atlas
  world: boolean
  ids: string[]
  metric: Metric
  year: number
  dark: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const chart = init(ref.current!)
    const dates = years(a, world, metric),
      multi = dates.length > 1
    chart.setOption({
      animationDuration: 350,
      color: lineColors,
      grid: { top: 15, left: 5, right: 18, bottom: 4, containLabel: true },
      tooltip: { trigger: 'axis', confine: true },
      xAxis: {
        type: 'category',
        axisLabel: { color: dark ? '#bec9dc' : '#64748b' },
        data: multi ? dates : ids.map((id) => short(a.regions[id].name)),
      },
      yAxis: {
        type: 'value',
        scale: multi,
        axisLabel: { color: dark ? '#bec9dc' : '#64748b' },
        splitLine: { lineStyle: { color: dark ? '#344357' : '#e7ecf4' } },
      },
      series: multi
        ? ids.map((id) => ({
            name: a.regions[id].name,
            type: 'line',
            symbol: 'circle',
            showSymbol: dates.length < 15,
            data: dates.map((y) => value(a, id, metric, y) ?? null),
          }))
        : [
            {
              type: 'bar',
              barMaxWidth: 45,
              colorBy: 'data',
              data: ids.map((id) => value(a, id, metric, year) ?? null),
            },
          ],
    })
    const o = new ResizeObserver(() => chart.resize())
    o.observe(ref.current!)
    return () => {
      o.disconnect()
      chart.dispose()
    }
  }, [a, world, ids.join(), metric, year, dark])
  return <div ref={ref} className="h-52" />
}
