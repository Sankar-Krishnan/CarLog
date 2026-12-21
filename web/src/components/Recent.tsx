import { useCallback } from 'react'
import { Link } from 'react-router'
import { listFills, listReadings, type Vehicle } from '../api'
import { formatDay, formatKm, formatRupees } from '../format'
import { useLoad } from '../useLoad'

export default function Recent({ vehicle }: { vehicle: Vehicle }) {
  const { id, fuel } = vehicle
  const load = useCallback(async () => {
    const [fills, readings] = await Promise.all([
      fuel === 'Electric' ? [] : listFills(id),
      listReadings(id),
    ])
    return [
      ...fills.map((f) => ({ to: `/fill/${f.id}`, at: f.filledAt, text: `Fill-up · ${formatRupees(f.amount)}` })),
      ...readings.map((r) => ({ to: `/odometer/${r.id}`, at: r.readAt, text: `Odometer updated · ${formatKm(r.km)}` })),
    ]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 3)
  }, [id, fuel])
  const { data, failed } = useLoad(load)

  if (failed) return <p className="text-sm text-muted">Could not load recent activity.</p>
  if (!data?.length) return null

  return (
    <section>
      <h2 className="mb-2 text-base font-bold">Recent</h2>
      <ul className="divide-y divide-divider rounded-card border border-line bg-white">
        {data.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-3 text-sm">
              <span>{item.text}</span>
              <span className="text-muted">{formatDay(item.at)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
