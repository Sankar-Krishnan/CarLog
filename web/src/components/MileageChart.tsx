import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface Point {
  day: string
  kmPerLitre: number
}

/** A single series, so no legend: the card title names it and the fill list is its table. */
export default function MileageChart({ points }: { points: Point[] }) {
  const values = points.map((p) => p.kmPerLitre)
  // Round outwards to a half, leaving air above and below the line.
  const low = Math.floor((Math.min(...values) - 0.3) * 2) / 2
  const high = Math.ceil((Math.max(...values) + 0.3) * 2) / 2
  const tick = { fontSize: 11, fill: 'var(--color-muted)' }

  return (
    <ResponsiveContainer width="100%" height={120}>
      <LineChart data={points} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-divider)" />
        <XAxis dataKey="day" tick={tick} tickLine={false} axisLine={false}
          padding={{ left: 14, right: 14 }} interval="preserveStartEnd" />
        <YAxis domain={[low, high]} ticks={[low, (low + high) / 2, high]} width={34}
          tick={tick} tickLine={false} axisLine={false}
          tickFormatter={(v: number) => (v === low || v === high ? v.toFixed(1) : '')} />
        <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} km/l`, '']} separator="" />
        <Line type="linear" dataKey="kmPerLitre" stroke="var(--color-accent)" strokeWidth={2}
          dot={{ r: 4, fill: 'var(--color-accent)', strokeWidth: 0 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
