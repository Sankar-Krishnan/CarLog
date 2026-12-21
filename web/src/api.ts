export type VehicleType = 'Car' | 'Bike' | 'Scooter'
export type Fuel = 'Petrol' | 'Diesel' | 'CNG' | 'Electric'

export interface Vehicle {
  id: number
  name: string
  type: VehicleType
  fuel: Fuel
  registration: string | null
  odometerKm: number | null
  odometerAt: string | null
}

export interface NewVehicle {
  name: string
  type: VehicleType
  fuel: Fuel
  registration: string
  odometerKm: number
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json() as Promise<T>
}

export const listVehicles = () => request<Vehicle[]>('/api/vehicles')

export const createVehicle = (vehicle: NewVehicle) =>
  request<Vehicle>('/api/vehicles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vehicle),
  })
