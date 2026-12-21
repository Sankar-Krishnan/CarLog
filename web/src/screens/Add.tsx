import { Link, Navigate } from 'react-router'
import BottomNav from '../components/BottomNav'
import { useVehicles } from '../vehicles/context'

const card = 'block min-h-30 rounded-[10px] border-[1.5px] border-accent bg-white px-4 py-4.5'
const title = 'block text-xl font-bold text-accent'
const detail = 'mt-1.5 block text-[15px] leading-snug text-muted'

export default function Add() {
  const { selected } = useVehicles()
  if (!selected) return <Navigate to="/vehicles" replace />
  const electric = selected.fuel === 'Electric'

  return (
    <>
      <header className="px-4 pt-5 pb-3">
        <h1 className="text-[22px] leading-tight font-bold">What do you want to add?</h1>
      </header>
      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-2">
        {!electric && (
          <Link to="/fill/capture" className={card}>
            <span className={title}>Log a fill-up</span>
            <span className={detail}>
              Photograph the pump display and the odometer. Litres, amount and km are read for you.
            </span>
          </Link>
        )}
        <Link to="/invoice" className={card}>
          <span className={title}>Add a service invoice</span>
          <span className={detail}>
            Upload the PDF, or photograph a paper bill. Each part and its cost is picked out.
          </span>
        </Link>
        <p className="text-[13px] leading-snug text-muted">
          You always check what was read before anything is saved.
        </p>
      </main>
      <BottomNav electric={electric} />
    </>
  )
}
