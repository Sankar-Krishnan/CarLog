import { useCallback } from 'react'
import { Link } from 'react-router'
import { getMileage } from '../api'
import { formatDay, formatKm, formatLitres, formatRupees } from '../format'
import { useLoad } from '../useLoad'
import PartialChip from './PartialChip'

export default function LastFill({ vehicleId }: { vehicleId: number }) {
  const { data, failed } = useLoad(useCallback(() => getMileage(vehicleId), [vehicleId]))

  if (failed) return <p className="text-sm text-muted">Could not load the last fill.</p>
  // The report is in odometer order; "last" means latest in time.
  const last = data?.fills.reduce<(typeof data.fills)[number] | undefined>(
    (a, b) => (a && Date.parse(a.filledAt) >= Date.parse(b.filledAt) ? a : b),
    undefined,
  )
  if (!last) return null
  const { span } = last

  return (
    <section className="rounded-card border border-line bg-white p-3.5">
      <p className="text-[13px] text-muted">Last fill · {formatDay(last.filledAt)}</p>
      {span && (
        <p className="mt-1.5 flex items-baseline gap-2">
          <span className="text-[32px] font-bold">{span.kmPerLitre.toFixed(1)}</span>
          <span className="text-[15px] text-muted">km/l</span>
        </p>
      )}
      {!last.isFullTank && (
        <p className="mt-1.5">
          <PartialChip />
        </p>
      )}
      <p className="mt-1 text-sm text-muted">
        {span
          ? `${formatKm(span.km)} on ${formatLitres(span.litres)} · ${formatRupees(span.amount)}`
          : `${formatLitres(last.litres)} · ${formatRupees(last.amount)}`}
      </p>
      <Link to="/mileage" className="mt-2.5 inline-block min-h-6 text-sm font-semibold text-accent">
        Open mileage ›
      </Link>
    </section>
  )
}
