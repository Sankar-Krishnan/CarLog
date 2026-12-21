import { Link, useNavigate } from 'react-router'
import type { Vehicle } from '../api'
import { formatKm } from '../format'
import { useVehicles } from '../vehicles/context'

function detail(v: Vehicle) {
  const last =
    v.fuel === 'Electric' ? 'maintenance only' : v.odometerKm !== null && formatKm(v.odometerKm)
  return [v.type, v.fuel, last].filter(Boolean).join(' · ')
}

export default function Vehicles() {
  const { vehicles, selected, select } = useVehicles()
  const navigate = useNavigate()

  return (
    <div className="flex flex-1 flex-col px-4">
      <header className="pt-3 pb-2">
        {selected ? (
          <Link to="/" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent">
            ‹ Back
          </Link>
        ) : (
          <div className="h-11" />
        )}
        <h1 className="text-[22px] font-bold">Vehicles</h1>
      </header>
      <main className="flex flex-col gap-3 pb-5">
        {vehicles.map((v) => {
          const current = v.id === selected?.id
          return (
            <button
              key={v.id}
              aria-pressed={current}
              className={`flex min-h-18 items-center justify-between gap-3 rounded-[10px] bg-white p-3.5 text-left ${
                current ? 'border-2 border-accent' : 'border border-line'
              }`}
              onClick={() => {
                select(v.id)
                navigate('/')
              }}
            >
              <span>
                <span className="block text-[17px] font-bold">{v.name}</span>
                <span className="mt-0.5 block text-[13px] text-muted">{detail(v)}</span>
              </span>
              {current ? (
                <span className="text-[13px] font-semibold text-accent">Selected</span>
              ) : (
                <span className="text-xl text-muted" aria-hidden="true">›</span>
              )}
            </button>
          )
        })}
        <Link
          to="/vehicles/new"
          className="flex h-12 items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-accent text-[15px] font-semibold text-accent"
        >
          + Add vehicle
        </Link>
        <p className="text-[13px] leading-snug text-muted">
          Each vehicle keeps its own fill-ups, invoices and parts. The screens show whichever one is
          selected.
        </p>
      </main>
    </div>
  )
}
