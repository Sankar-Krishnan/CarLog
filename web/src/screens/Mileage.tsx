import { lazy, Suspense, useCallback } from 'react'
import { Link, Navigate } from 'react-router'
import { getMileage, type MileageReport, type Vehicle } from '../api'
import BottomNav from '../components/BottomNav'
import PartialChip from '../components/PartialChip'
import { Message } from '../components/ui'
import VehiclePill from '../components/VehiclePill'
import { formatDay, formatKm, formatLitres, formatRupees } from '../format'
import { useLoad } from '../useLoad'
import { useVehicles } from '../vehicles/context'

// The chart library is large; only this screen needs it.
const MileageChart = lazy(() => import('../components/MileageChart'))

/** How many recent figures the trend line shows. */
const CHART_POINTS = 10

export default function Mileage() {
  const { selected } = useVehicles()
  if (!selected || selected.fuel === 'Electric') return <Navigate to="/" replace />
  return <Screen key={selected.id} vehicle={selected} />
}

function Screen({ vehicle }: { vehicle: Vehicle }) {
  const { data, failed } = useLoad(useCallback(() => getMileage(vehicle.id), [vehicle.id]))

  return (
    <>
      <header className="px-4 pt-5 pb-3">
        <h1 className="text-[22px] leading-tight font-bold">Mileage</h1>
      </header>
      <main className="flex flex-1 flex-col gap-3 px-4 pb-4">
        <VehiclePill name={vehicle.name} />
        {failed && <Message>Could not load the mileage. Reload to try again.</Message>}
        {!failed && !data && <Message>Loading…</Message>}
        {data && <Report report={data} />}
      </main>
      <BottomNav electric={false} />
    </>
  )
}

function Tile({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-card border border-line bg-white p-2.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-xl font-bold">{value}</dd>
      <dd className="text-xs text-muted">{unit}</dd>
    </div>
  )
}

function Report({ report }: { report: MileageReport }) {
  const { averageKmPerLitre, costPerKm, spendLast30Days, fills } = report
  // The report is newest first; the chart reads left to right.
  const points = fills
    .flatMap((f) => (f.span ? [{ day: formatDay(f.filledAt), kmPerLitre: f.span.kmPerLitre }] : []))
    .slice(0, CHART_POINTS)
    .reverse()

  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        <Tile label="Average" value={averageKmPerLitre?.toFixed(1) ?? '—'} unit="km/l" />
        <Tile label="Cost per km" value={costPerKm === null ? '—' : `₹${costPerKm.toFixed(1)}`} unit="fuel only" />
        <Tile label="Last 30 days" value={formatRupees(Math.round(spendLast30Days))} unit="fuel spend" />
      </dl>
      <section className="rounded-card border border-line bg-white px-3.5 py-3">
        <h2 className="mb-1.5 text-[15px] font-bold">km/l between full tanks</h2>
        {points.length > 0 ? (
          <Suspense fallback={<div className="h-30" />}>
            <MileageChart points={points} />
          </Suspense>
        ) : (
          <p className="text-sm text-muted">Needs two full-tank fills.</p>
        )}
      </section>
      <section>
        <h2 className="mb-2 text-[15px] font-bold">Fill-ups</h2>
        {fills.length === 0 ? (
          <p className="text-sm text-muted">No fill-ups yet.</p>
        ) : (
          <ul className="divide-y divide-divider rounded-card border border-line bg-white">
            {fills.map((f) => (
              <li key={f.id}>
                <Link to={`/fill/${f.id}`} state={{ from: '/mileage' }}
                  className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2.5">
                  <span>
                    <span className="block text-[15px] font-semibold">
                      {formatDay(f.filledAt)} · {formatKm(f.odometerKm)}
                    </span>
                    <span className="block text-[13px] text-muted">
                      {formatLitres(f.litres)} · {formatRupees(f.amount)}
                    </span>
                  </span>
                  {f.span ? (
                    <span className="font-bold">{f.span.kmPerLitre.toFixed(1)} km/l</span>
                  ) : f.isFullTank ? (
                    <span className="text-muted">—</span>
                  ) : (
                    <PartialChip />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
