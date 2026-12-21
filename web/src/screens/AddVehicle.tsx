import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { createVehicle, type Fuel, type VehicleType } from '../api'
import { parseKm } from '../format'
import { useVehicles } from '../vehicles/context'

const TYPES: VehicleType[] = ['Car', 'Bike', 'Scooter']
const FUELS: Fuel[] = ['Petrol', 'Diesel', 'CNG', 'Electric']
const field = 'h-11 w-full rounded-md border border-field bg-white px-2.5 text-base text-ink'
const label = 'block text-[13px] text-muted'

export default function AddVehicle() {
  const { add } = useVehicles()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [type, setType] = useState<VehicleType>('Car')
  const [fuel, setFuel] = useState<Fuel>('Petrol')
  const [registration, setRegistration] = useState('')
  const [odometer, setOdometer] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    const odometerKm = parseKm(odometer)
    if (!name.trim()) return setError('Enter a name.')
    if (odometerKm === null) return setError('Enter the odometer as whole kilometres.')

    setError('')
    setSaving(true)
    try {
      add(await createVehicle({ name, type, fuel, registration, odometerKm }))
      navigate('/')
    } catch {
      setError('Could not save. Try again.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="flex flex-1 flex-col px-4" noValidate>
      <header className="pt-3 pb-2">
        <Link to="/vehicles" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent">
          ‹ Vehicles
        </Link>
        <h1 className="text-[22px] font-bold">Add vehicle</h1>
      </header>
      <main className="flex flex-1 flex-col gap-3">
        <label className={label}>
          Name
          <input className={field} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset>
          <legend className="mb-1 text-[13px] text-muted">Type</legend>
          <div className="flex gap-2">
            {TYPES.map((t) => (
              <label
                key={t}
                className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md text-[15px] ${
                  t === type
                    ? 'border-[1.5px] border-accent bg-tint font-semibold'
                    : 'border border-field bg-white'
                }`}
              >
                <input type="radio" name="type" className="size-4.5 accent-accent"
                  checked={t === type} onChange={() => setType(t)} />
                {t}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={label}>
          Fuel
          <select className={field} value={fuel} onChange={(e) => setFuel(e.target.value as Fuel)}>
            {FUELS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          Registration number (optional)
          <input className={field} value={registration} maxLength={20}
            onChange={(e) => setRegistration(e.target.value)} />
        </label>
        <label className={label}>
          Current odometer (km)
          <input className={field} value={odometer} inputMode="numeric"
            onChange={(e) => setOdometer(e.target.value)} />
        </label>
        <p className="text-[13px] leading-snug text-muted">
          Parts start from a default list for the type, such as chain and sprocket for a bike.
        </p>
        <p className="text-[13px] leading-snug text-muted">
          Electric vehicles track maintenance only: no fill-ups and no mileage.
        </p>
        {error && (
          <p role="alert" className="text-sm font-semibold">{error}</p>
        )}
      </main>
      <div className="pt-3 pb-5">
        <button disabled={saving}
          className="h-12 w-full rounded-card bg-accent text-base font-semibold text-white disabled:opacity-60">
          {saving ? 'Saving…' : 'Save vehicle'}
        </button>
      </div>
    </form>
  )
}
