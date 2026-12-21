import BottomNav from '../components/BottomNav'
import { useVehicles } from '../vehicles/context'

/** Stands in for tabs whose slice is not built yet. Remove with the last of them. */
export default function ComingSoon() {
  const { selected } = useVehicles()
  return (
    <>
      <main className="flex-1 px-4 pt-5 text-[15px] text-muted">Not built yet.</main>
      <BottomNav electric={selected?.fuel === 'Electric'} />
    </>
  )
}
