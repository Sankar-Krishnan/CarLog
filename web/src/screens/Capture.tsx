import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { decodeFill, type Vehicle } from '../api'
import { Header } from '../components/ui'
import VehiclePill from '../components/VehiclePill'
import type { Photos, Scan } from '../fills/photos'
import { resizePhoto } from '../resizePhoto'
import { useVehicles } from '../vehicles/context'

export default function Capture() {
  const { selected } = useVehicles()
  if (!selected || selected.fuel === 'Electric') return <Navigate to="/" replace />
  return <Screen key={selected.id} vehicle={selected} />
}

function Screen({ vehicle }: { vehicle: Vehicle }) {
  const navigate = useNavigate()
  // "Retake photos" comes back with the earlier ones.
  const earlier = (useLocation().state as { photos?: Photos } | null)?.photos
  const [photos, setPhotos] = useState<Photos>(earlier ?? {})
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  // A reading that finishes after leaving this screen must not pull the user back.
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  async function choose(slot: keyof Photos, file: File) {
    setError('')
    try {
      const photo = await resizePhoto(file)
      setPhotos((p) => ({ ...p, [slot]: photo }))
    } catch {
      setError('Could not open that photo.')
    }
  }

  async function read() {
    setError('')
    setReading(true)
    try {
      const draft = await decodeFill(vehicle.id, photos)
      if (here.current) navigate('/fill/new', { state: { scan: { photos, draft } satisfies Scan } })
    } catch {
      setError('Could not read the photos. Try again, or type the fill-up.')
      setReading(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col px-4">
      <Header back="Cancel" backTo="/" title="Log fill-up" />
      <main className="flex flex-1 flex-col gap-2">
        <VehiclePill name={`For: ${vehicle.name}`} />
        <Slot title="1 · Pump display" hint="Photo of litres, amount and rate"
          photo={photos.pump} onChoose={(f) => choose('pump', f)} />
        <Slot title="2 · Odometer" hint="Photo of the km reading"
          photo={photos.odometer} onChoose={(f) => choose('odometer', f)} />
        <p className="text-[13px] leading-snug text-muted">
          Take the photos after you finish filling, away from the dispenser.
        </p>
        <Link to="/fill/new" className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-accent">
          Type it instead
        </Link>
        {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      </main>
      <div className="pt-3 pb-5">
        <button onClick={read} disabled={reading || (!photos.pump && !photos.odometer)}
          className="h-12 w-full rounded-card bg-accent text-base font-semibold text-white disabled:opacity-60">
          {reading ? 'Reading…' : 'Read photos'}
        </button>
      </div>
    </div>
  )
}

function Slot({ title, hint, photo, onChoose }: {
  title: string
  hint: string
  photo?: string
  onChoose: (file: File) => void
}) {
  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Cleared so that picking the same file again still fires.
    e.target.value = ''
    if (file) onChoose(file)
  }
  const button = 'flex h-11 flex-1 cursor-pointer items-center justify-center rounded-card border bg-white text-[15px] focus-within:outline-2 focus-within:outline-accent'

  return (
    <section aria-label={title}>
      <h2 className="mb-1.5 text-base font-bold">{title}</h2>
      <div className="flex h-30 items-center justify-center overflow-hidden rounded-card border-[1.5px] border-dashed border-field bg-chip/60 text-sm text-muted">
        {photo ? <img src={photo} alt={title} className="h-full w-full object-contain" /> : hint}
      </div>
      <div className="mt-2 flex gap-3">
        <label className={`${button} border-accent font-semibold text-accent`}>
          Take photo
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={picked} />
        </label>
        <label className={`${button} border-field`}>
          Choose from library
          <input type="file" accept="image/*" className="sr-only" onChange={picked} />
        </label>
      </div>
    </section>
  )
}
