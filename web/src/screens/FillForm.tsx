import { useCallback, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { deleteFill, listFills, saveFill, type Fill, type Vehicle } from '../api'
import { Actions, Field, Header, Message } from '../components/ui'
import { checkFill } from '../fills/checks'
import type { Scan } from '../fills/photos'
import { formatAmount, formatKm, formatLitres, formatRupees, fromIstInput, parseDecimal, parseKm, toIstInput } from '../format'
import { useLoad } from '../useLoad'
import { useVehicles } from '../vehicles/context'

/** Reviewing what was read from photos, typing a fill-up, or editing a saved one. */
export default function FillForm() {
  const { selected } = useVehicles()
  if (!selected || selected.fuel === 'Electric') return <Navigate to="/" replace />
  return <Loaded key={selected.id} vehicle={selected} />
}

function Loaded({ vehicle }: { vehicle: Vehicle }) {
  const id = Number(useParams().id) || undefined
  const { data: fills, failed } = useLoad(useCallback(() => listFills(vehicle.id), [vehicle.id]))

  if (failed) return <Message>Could not load the fill-ups. Reload to try again.</Message>
  if (!fills) return <Message>Loading…</Message>

  const existing = fills.find((f) => f.id === id)
  if (id && !existing) return <Navigate to="/" replace />
  return <Form vehicle={vehicle} existing={existing} others={fills.filter((f) => f.id !== id)} />
}

function Form({ vehicle, existing, others }: { vehicle: Vehicle; existing?: Fill; others: Fill[] }) {
  const { refresh } = useVehicles()
  const navigate = useNavigate()
  // Go back to the screen the form was opened from.
  const state = useLocation().state as { from?: string; scan?: Scan } | null
  const from = state?.from ?? '/'
  const scan = existing ? undefined : state?.scan
  const draft = scan?.draft
  const [date, setDate] = useState(() => toIstInput(existing ? new Date(existing.filledAt) : new Date()))
  const [odometer, setOdometer] = useState((existing ?? draft)?.odometerKm?.toLocaleString('en-IN') ?? '')
  const [litres, setLitres] = useState((existing ?? draft)?.litres?.toString() ?? '')
  const [rate, setRate] = useState((existing ?? draft)?.ratePerLitre?.toFixed(2) ?? '')
  const [amount, setAmount] = useState(() => {
    const a = (existing ?? draft)?.amount
    return a == null ? '' : formatAmount(a)
  })
  const [full, setFull] = useState(existing?.isFullTank ?? true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const entered = {
    filledAt: date ? fromIstInput(date) : '',
    odometerKm: parseKm(odometer),
    litres: parseDecimal(litres, 3),
    ratePerLitre: parseDecimal(rate, 2),
    amount: parseDecimal(amount, 2),
  }
  const checks = [
    ...checkFill(entered, others),
    ...(draft?.warnings ?? []).map((text) => ({ ok: false, text })),
  ]

  async function run(change: () => Promise<unknown>, failure: string) {
    setError('')
    setBusy(true)
    try {
      await change()
      await refresh()
      navigate(from)
    } catch {
      setError(failure)
      setBusy(false)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const { filledAt, odometerKm, litres, ratePerLitre, amount } = entered
    if (!filledAt) return setError('Enter the date.')
    if (odometerKm === null) return setError('Enter the odometer as whole kilometres.')
    if (litres === null) return setError('Enter the litres.')
    if (ratePerLitre === null) return setError('Enter the rate per litre.')
    if (amount === null) return setError('Enter the amount.')
    const fill = { filledAt, odometerKm, litres, ratePerLitre, amount, isFullTank: full }
    run(() => saveFill(vehicle.id, fill, existing?.id), 'Could not save. Try again.')
  }

  function quiet() {
    if (!existing) return navigate(from)
    if (window.confirm('Delete this fill-up?'))
      run(() => deleteFill(vehicle.id, existing.id), 'Could not delete. Try again.')
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-1 flex-col px-4">
      {scan ? (
        <Header back="Retake photos" backTo="/fill/capture" backState={{ photos: scan.photos }}
          title="Check the readings" />
      ) : (
        <Header back="Cancel" backTo={from} title={existing ? 'Edit fill-up' : 'Log fill-up'} />
      )}
      <main className="flex flex-1 flex-col gap-3">
        {scan && <ReadPhotos scan={scan} />}
        <Field label="Date" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Odometer (km)" inputMode="numeric" value={odometer}
            onChange={(e) => setOdometer(e.target.value)} />
          <Field label="Litres" inputMode="decimal" value={litres}
            onChange={(e) => setLitres(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Rate (₹/L)" inputMode="decimal" value={rate}
            onChange={(e) => setRate(e.target.value)} />
          <Field label="Amount (₹)" inputMode="decimal" value={amount}
            onChange={(e) => setAmount(e.target.value)} />
        </div>
        <label className="flex min-h-11 items-center gap-2.5 text-[15px]">
          <input type="checkbox" className="size-5 accent-accent" checked={full}
            onChange={(e) => setFull(e.target.checked)} />
          Filled to a full tank
        </label>
        <p className="-mt-2 text-xs text-muted">
          Untick for a partial fill. Its litres count towards the next full tank.
        </p>
        {checks.length > 0 && (
          <ul className="rounded-card border border-accent bg-tint px-3 py-2.5 text-sm leading-normal">
            {checks.map((c) => (
              <li key={c.text} className={c.ok ? '' : 'font-semibold'}>
                {c.ok ? 'OK' : 'Check'} · {c.text}
              </li>
            ))}
          </ul>
        )}
        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      </main>
      <Actions quiet={existing ? 'Delete' : 'Discard'} onQuiet={quiet} busy={busy}>
        {existing ? 'Save changes' : 'Save fill-up'}
      </Actions>
    </form>
  )
}

function ReadPhotos({ scan }: { scan: Scan }) {
  const { litres, amount, odometerKm } = scan.draft
  const pump = [litres !== null && formatLitres(litres), amount !== null && formatRupees(amount)]
    .filter(Boolean)
    .join(', ')

  const box = (label: string, photo: string | undefined, read: string) => (
    <figure className="flex min-w-0 flex-col items-center gap-1 rounded-card border-[1.5px] border-dashed border-field bg-chip/60 p-2 text-center">
      {photo ? (
        <img src={photo} alt="" className="h-20 w-full rounded object-contain" />
      ) : (
        <div className="h-20" />
      )}
      <figcaption>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">
          {photo ? (read ? `read: ${read}` : 'not read') : 'not added'}
        </span>
      </figcaption>
    </figure>
  )

  return (
    <div className="grid grid-cols-2 gap-3">
      {box('Pump display photo', scan.photos.pump, pump)}
      {box('Odometer photo', scan.photos.odometer, odometerKm === null ? '' : formatKm(odometerKm))}
    </div>
  )
}
