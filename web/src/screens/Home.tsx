import { Link, Navigate } from 'react-router'
import BottomNav from '../components/BottomNav'
import LastFill from '../components/LastFill'
import Recent from '../components/Recent'
import { formatDay, formatKm } from '../format'
import { useVehicles } from '../vehicles/context'

export default function Home() {
  const { selected } = useVehicles()
  if (!selected) return <Navigate to="/vehicles" replace />

  const electric = selected.fuel === 'Electric'
  return (
    <>
      <header className="px-4 pt-5 pb-3">
        <h1 className="text-[22px] leading-tight font-bold">
          <Link to="/vehicles" className="inline-flex min-h-11 items-center gap-1.5">
            {selected.name} <span className="text-sm text-accent" aria-hidden="true">▾</span>
          </Link>
        </h1>
        {selected.odometerKm !== null && selected.odometerAt && (
          <p className="mt-1 text-sm text-muted">
            Odometer {formatKm(selected.odometerKm)} · {electric && 'updated '}
            {formatDay(selected.odometerAt)}
          </p>
        )}
      </header>
      <main className="flex flex-1 flex-col gap-3.5 px-4 pb-4">
        {!electric && (
          <Link to="/fill/capture"
            className="flex h-14 items-center justify-center rounded-card bg-accent text-base font-semibold text-white">
            Log fill-up
          </Link>
        )}
        {electric && (
          <p className="text-[13px] leading-snug text-muted">
            Electric: maintenance only. Fill-ups and mileage are not tracked.
          </p>
        )}
        {!electric && <LastFill key={`fill-${selected.id}`} vehicleId={selected.id} />}
        <Recent key={selected.id} vehicle={selected} />
      </main>
      <BottomNav electric={electric} />
    </>
  )
}
