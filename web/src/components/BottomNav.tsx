import { NavLink } from 'react-router'

const icon = (d: string, size = 22, width = 1.8) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const tab = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center justify-center gap-1 text-xs ${
    isActive ? 'font-semibold text-accent' : 'text-muted'
  }`

/** Electric vehicles have no Mileage tab. */
export default function BottomNav({ electric }: { electric: boolean }) {
  return (
    <nav className="sticky bottom-0 flex h-16 flex-none border-t border-line bg-white">
      <NavLink to="/" end className={tab}>
        {icon('M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z')}
        Home
      </NavLink>
      <NavLink to="/add" className="flex flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold text-accent">
        <span className="flex h-7 w-11 items-center justify-center rounded-full bg-accent text-white">
          {icon('M12 5v14M5 12h14', 20, 2.2)}
        </span>
        Add
      </NavLink>
      <NavLink to="/service" className={tab}>
        {icon('M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01')}
        Service
      </NavLink>
      {!electric && (
        <NavLink to="/mileage" className={tab}>
          {icon('M3 3v18h18M7 15l4-5 3 3 5-7')}
          Mileage
        </NavLink>
      )}
    </nav>
  )
}
