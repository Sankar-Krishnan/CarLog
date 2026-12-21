import { createContext, useContext } from 'react'
import type { Vehicle } from '../api'

export interface Vehicles {
  vehicles: Vehicle[]
  /** The vehicle every screen shows. Undefined only when there are none. */
  selected: Vehicle | undefined
  select: (id: number) => void
  add: (vehicle: Vehicle) => void
  /** Re-reads the vehicles, so odometers are current after a change. */
  refresh: () => Promise<void>
}

export const VehiclesContext = createContext<Vehicles | null>(null)

export function useVehicles() {
  const value = useContext(VehiclesContext)
  if (!value) throw new Error('useVehicles needs VehiclesProvider')
  return value
}
