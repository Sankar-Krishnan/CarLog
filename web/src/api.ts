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

async function send(path: string, method = 'GET', body?: unknown): Promise<Response> {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response
}

const get = <T>(path: string) => send(path).then((r) => r.json() as Promise<T>)

export const listVehicles = () => get<Vehicle[]>('/api/vehicles')

export const createVehicle = (vehicle: NewVehicle) =>
  send('/api/vehicles', 'POST', vehicle).then((r) => r.json() as Promise<Vehicle>)

export interface FillInput {
  filledAt: string
  odometerKm: number
  litres: number
  ratePerLitre: number
  amount: number
  isFullTank: boolean
}

export interface Fill extends FillInput {
  id: number
}

/** A manually entered odometer reading. */
export interface Reading {
  id: number
  km: number
  readAt: string
}

const fills = (vehicleId: number) => `/api/vehicles/${vehicleId}/fills`
const odometer = (vehicleId: number) => `/api/vehicles/${vehicleId}/odometer`

export const listFills = (vehicleId: number) => get<Fill[]>(fills(vehicleId))

export const saveFill = (vehicleId: number, fill: FillInput, id?: number) =>
  send(id ? `${fills(vehicleId)}/${id}` : fills(vehicleId), id ? 'PUT' : 'POST', fill)

export const deleteFill = (vehicleId: number, id: number) =>
  send(`${fills(vehicleId)}/${id}`, 'DELETE')

export const listReadings = (vehicleId: number) => get<Reading[]>(odometer(vehicleId))

export const saveReading = (vehicleId: number, id: number, km: number) =>
  send(`${odometer(vehicleId)}/${id}`, 'PUT', { km })

export const deleteReading = (vehicleId: number, id: number) =>
  send(`${odometer(vehicleId)}/${id}`, 'DELETE')

export interface FillMileage extends Omit<Fill, 'ratePerLitre'> {
  /** Set on a full tank that has an earlier full tank to measure from. */
  span: { km: number; litres: number; amount: number; kmPerLitre: number } | null
}

export interface MileageReport {
  averageKmPerLitre: number | null
  costPerKm: number | null
  spendLast30Days: number
  /** Highest odometer first. */
  fills: FillMileage[]
}

export const getMileage = (vehicleId: number) =>
  get<MileageReport>(`/api/vehicles/${vehicleId}/mileage`)
