import { useCallback, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { deleteReading, listReadings, saveReading, type Reading, type Vehicle } from '../api'
import { Actions, Field, Header, Message } from '../components/ui'
import { formatDay, parseKm } from '../format'
import { useLoad } from '../useLoad'
import { useVehicles } from '../vehicles/context'

/** Correcting or removing a manually entered odometer reading. */
export default function ReadingForm() {
  const { selected } = useVehicles()
  if (!selected) return <Navigate to="/" replace />
  return <Loaded key={selected.id} vehicle={selected} />
}

function Loaded({ vehicle }: { vehicle: Vehicle }) {
  const id = Number(useParams().id)
  const { data, failed } = useLoad(useCallback(() => listReadings(vehicle.id), [vehicle.id]))

  if (failed) return <Message>Could not load the reading. Reload to try again.</Message>
  if (!data) return <Message>Loading…</Message>

  const reading = data.find((r) => r.id === id)
  return reading ? <Form vehicle={vehicle} reading={reading} /> : <Navigate to="/" replace />
}

function Form({ vehicle, reading }: { vehicle: Vehicle; reading: Reading }) {
  const { refresh } = useVehicles()
  const navigate = useNavigate()
  const [odometer, setOdometer] = useState(reading.km.toLocaleString('en-IN'))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(change: () => Promise<unknown>, failure: string) {
    setError('')
    setBusy(true)
    try {
      await change()
      await refresh()
      navigate('/')
    } catch {
      setError(failure)
      setBusy(false)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const km = parseKm(odometer)
    if (km === null) return setError('Enter the odometer as whole kilometres.')
    run(() => saveReading(vehicle.id, reading.id, km), 'Could not save. Try again.')
  }

  function remove() {
    if (window.confirm('Delete this odometer reading?'))
      run(() => deleteReading(vehicle.id, reading.id), 'Could not delete. Try again.')
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-1 flex-col px-4">
      <Header back="Cancel" backTo="/" title="Edit odometer" />
      <main className="flex flex-1 flex-col gap-3">
        <p className="text-[13px] text-muted">
          {vehicle.name} · entered {formatDay(reading.readAt)}
        </p>
        <Field label="Odometer (km)" inputMode="numeric" value={odometer}
          onChange={(e) => setOdometer(e.target.value)} />
        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      </main>
      <Actions quiet="Delete" onQuiet={remove} busy={busy}>
        Save odometer
      </Actions>
    </form>
  )
}
