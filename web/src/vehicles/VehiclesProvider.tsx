import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { listVehicles, type Vehicle } from '../api'
import { VehiclesContext } from './context'

const STORAGE_KEY = 'selectedVehicleId'

export default function VehiclesProvider({ children }: { children: ReactNode }) {
  const [vehicles, setVehicles] = useState<Vehicle[]>()
  const [failed, setFailed] = useState(false)
  const [selectedId, setSelectedId] = useState(() => Number(localStorage.getItem(STORAGE_KEY)))

  const load = useCallback(() => {
    listVehicles().then(setVehicles, () => setFailed(true))
  }, [])
  useEffect(load, [load])

  const select = useCallback((id: number) => {
    localStorage.setItem(STORAGE_KEY, String(id))
    setSelectedId(id)
  }, [])

  // A failed refresh keeps the list already on screen; the change itself has been saved.
  const refresh = useCallback(() => listVehicles().then(setVehicles, () => {}), [])

  if (failed)
    return (
      <div className="p-4">
        <p className="mb-3 text-[15px]">Could not load your vehicles.</p>
        <button
          className="h-12 rounded-card bg-accent px-6 font-semibold text-white"
          onClick={() => {
            setFailed(false)
            load()
          }}
        >
          Try again
        </button>
      </div>
    )
  // The first request after the database pauses can take a while.
  if (!vehicles) return <p className="p-4 text-[15px] text-muted">Loading…</p>

  return (
    <VehiclesContext
      value={{
        vehicles,
        selected: vehicles.find((v) => v.id === selectedId) ?? vehicles[0],
        select,
        add: (vehicle) => {
          setVehicles((list) => [...(list ?? []), vehicle])
          select(vehicle.id)
        },
        refresh,
      }}
    >
      {children}
    </VehiclesContext>
  )
}
