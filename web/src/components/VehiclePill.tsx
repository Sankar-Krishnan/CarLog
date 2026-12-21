import { Link } from 'react-router'

export default function VehiclePill({ name }: { name: string }) {
  return (
    <Link to="/vehicles"
      className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-accent bg-white px-3.5 text-sm font-semibold text-accent">
      {name} <span aria-hidden="true">▾</span>
    </Link>
  )
}
