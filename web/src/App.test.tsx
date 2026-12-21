import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Fill, FillDraft, FillMileage, MileageReport, Vehicle } from './api'
import App from './App'

const car: Vehicle = {
  id: 1, name: 'Test car', type: 'Car', fuel: 'Petrol', registration: null,
  odometerKm: 52340, odometerAt: '2026-12-17T20:00:00+00:00',
}
const scooter: Vehicle = {
  ...car, id: 2, name: 'Test scooter', type: 'Scooter', fuel: 'Electric', odometerKm: 9860,
}

const fetchMock = vi.fn<typeof fetch>()
let vehicles: Vehicle[]
let fills: Fill[]
let report: MileageReport
let draft: FillDraft | null

// Resizing needs a real canvas.
vi.mock('./resizePhoto', () => ({
  resizePhoto: (file: File) => Promise.resolve(`data:image/jpeg;base64,${file.name}`),
}))

beforeEach(() => {
  localStorage.clear()
  vehicles = []
  fills = []
  draft = null
  report = { averageKmPerLitre: null, costPerKm: null, spendLast30Days: 0, fills: [] }
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (input, init) => {
    const path = String(input)
    if (init?.method === 'POST' && path === '/api/vehicles') {
      vehicles = [car]
      return Response.json(car)
    }
    if (path.endsWith('/decode'))
      return draft ? Response.json(draft) : new Response(null, { status: 502 })
    if (init?.method !== 'GET') return Response.json({})
    if (path === '/api/vehicles') return Response.json(vehicles)
    if (path.endsWith('/fills')) return Response.json(fills)
    if (path.endsWith('/mileage')) return Response.json(report)
    return Response.json([])
  })
  vi.stubGlobal('fetch', fetchMock)
})

/** The body and path of the first request that changed something. */
const sent = () => {
  const [path, init] = fetchMock.mock.calls.find(([, i]) => i?.method !== 'GET')!
  return { path, method: init!.method, body: init!.body ? JSON.parse(String(init!.body)) : undefined }
}

const fill: Fill = {
  id: 7, filledAt: '2026-12-18T06:00:00+00:00', odometerKm: 52340,
  litres: 21.9, ratePerLitre: 103, amount: 2256, isFullTank: true,
}

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

test('home shows the odometer and its date in Indian time', async () => {
  vehicles = [car]
  open('/')
  // 20:00 UTC on the 17th is the 18th in India.
  expect(await screen.findByText('Odometer 52,340 km · 18 Dec')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mileage' })).toBeInTheDocument()
})

test('switching to an electric vehicle drops the Mileage tab and is remembered', async () => {
  vehicles = [car, scooter]
  open('/vehicles')
  fireEvent.click(await screen.findByRole('button', { name: /Test scooter/ }))
  expect(screen.getByText(/maintenance only\. Fill-ups/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Mileage' })).not.toBeInTheDocument()
  expect(localStorage.getItem('selectedVehicleId')).toBe('2')
})

test('with no vehicles, home sends you to add one', async () => {
  open('/')
  expect(await screen.findByRole('link', { name: '+ Add vehicle' })).toBeInTheDocument()
})

test('adding a vehicle sends the typed values and selects it', async () => {
  open('/vehicles/new')
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Test car' } })
  fireEvent.change(screen.getByLabelText('Current odometer (km)'), { target: { value: '52,340' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

  expect(await screen.findByText(/Odometer 52,340 km/)).toBeInTheDocument()
  expect(sent().body).toEqual({
    name: 'Test car', type: 'Car', fuel: 'Petrol', registration: '', odometerKm: 52340,
  })
})

test('a fractional odometer is not sent', async () => {
  open('/vehicles/new')
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'x' } })
  fireEvent.change(screen.getByLabelText('Current odometer (km)'), { target: { value: '18.5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))
  expect(screen.getByRole('alert')).toHaveTextContent('whole kilometres')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

test('a typed fill-up is checked, then saved in Indian time', async () => {
  vehicles = [car]
  fills = [fill]
  open('/fill/new')
  await screen.findByLabelText('Litres')
  type('Date', '2026-12-20T20:55')
  type('Odometer (km)', '52,720')
  type('Litres', '21.4')
  type('Rate (₹/L)', '103.00')
  type('Amount (₹)', '2,204')
  expect(screen.getByText('OK · 380 km since the last fill (18 Dec)')).toBeInTheDocument()
  expect(screen.getByText('OK · litres × rate matches the amount')).toBeInTheDocument()
  expect(fetchMock.mock.calls.every(([, i]) => i?.method === 'GET')).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Save fill-up' }))

  expect(await screen.findByRole('link', { name: 'Log fill-up' })).toBeInTheDocument()
  expect(sent()).toEqual({
    path: '/api/vehicles/1/fills',
    method: 'POST',
    body: {
      filledAt: '2026-12-20T20:55:00+05:30', odometerKm: 52720, litres: 21.4,
      ratePerLitre: 103, amount: 2204, isFullTank: true,
    },
  })
})

test('a recent fill-up opens for editing and can be deleted after confirming', async () => {
  vehicles = [car]
  fills = [fill]
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  open('/')
  fireEvent.click(await screen.findByRole('link', { name: /Fill-up · ₹2,256/ }))
  const button = await screen.findByRole('button', { name: 'Delete' })
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-18T11:30')

  fireEvent.click(button)
  expect(fetchMock.mock.calls.every(([, i]) => i?.method === 'GET')).toBe(true)

  confirm.mockReturnValue(true)
  fireEvent.click(button)
  await screen.findByRole('link', { name: 'Log fill-up' })
  expect(sent()).toMatchObject({ path: '/api/vehicles/1/fills/7', method: 'DELETE' })
})

test('an electric vehicle is not offered a fill-up', async () => {
  vehicles = [scooter]
  open('/add')
  expect(await screen.findByRole('link', { name: /Add a service invoice/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Log a fill-up/ })).not.toBeInTheDocument()
})

const row = (id: number, day: number, more: Partial<FillMileage>): FillMileage => ({
  ...fill, id, filledAt: `2026-12-${day}T06:00:00+00:00`, span: null, ...more,
})
const span = { km: 390, litres: 21.9, amount: 2256, kmPerLitre: 17.808 }

test('mileage shows the figures, and marks partial and baseline fills', async () => {
  vehicles = [car]
  report = {
    averageKmPerLitre: 18.31, costPerKm: 5.62, spendLast30Days: 4563,
    fills: [row(3, 18, { span }), row(2, 12, { isFullTank: false }), row(1, 10, {})],
  }
  open('/mileage')
  expect(await screen.findByText('18.3')).toBeInTheDocument()
  expect(screen.getByText('₹5.6')).toBeInTheDocument()
  expect(screen.getByText('₹4,563')).toBeInTheDocument()
  expect(screen.getByText('17.8 km/l')).toBeInTheDocument()
  expect(screen.getByText('partial')).toBeInTheDocument()
  expect(screen.getByText('—')).toBeInTheDocument()
})

test('home shows the latest fill by date with its span', async () => {
  vehicles = [car]
  report = { ...report, fills: [row(1, 10, {}), row(3, 18, { span })] }
  open('/')
  expect(await screen.findByText('Last fill · 18 Dec')).toBeInTheDocument()
  expect(screen.getByText('390 km on 21.9 L · ₹2,256')).toBeInTheDocument()
})

test('a fill-up opened from mileage returns there', async () => {
  vehicles = [car]
  fills = [fill]
  report = { ...report, fills: [row(7, 18, {})] }
  open('/mileage')
  fireEvent.click(await screen.findByRole('link', { name: /52,340 km/ }))
  fireEvent.click(await screen.findByRole('link', { name: '‹ Cancel' }))
  expect(await screen.findByRole('heading', { name: 'Mileage' })).toBeInTheDocument()
})

const pick = (section: string, name: string) =>
  fireEvent.change(
    within(screen.getByRole('region', { name: section })).getByLabelText('Choose from library'),
    { target: { files: [new File(['x'], name, { type: 'image/jpeg' })] } },
  )

test('photos are read into a review screen, and nothing is saved until confirmed', async () => {
  vehicles = [car]
  fills = [fill]
  draft = { litres: 21.4, ratePerLitre: 103, amount: 2204, odometerKm: 52720, warnings: [] }
  open('/fill/capture')
  expect(await screen.findByRole('button', { name: 'Read photos' })).toBeDisabled()
  pick('1 · Pump display', 'PUMP')
  pick('2 · Odometer', 'ODO')
  await screen.findByRole('img', { name: '2 · Odometer' })
  fireEvent.click(screen.getByRole('button', { name: 'Read photos' }))

  expect(await screen.findByRole('heading', { name: 'Check the readings' })).toBeInTheDocument()
  expect(await screen.findByText('read: 21.4 L, ₹2,204')).toBeInTheDocument()
  expect(screen.getByText('read: 52,720 km')).toBeInTheDocument()
  expect(screen.getByLabelText('Amount (₹)')).toHaveValue('2,204')
  expect(screen.getByLabelText('Odometer (km)')).toHaveValue('52,720')
  const writes = fetchMock.mock.calls.filter(([, i]) => i?.method !== 'GET')
  expect(writes.map(([path]) => path)).toEqual(['/api/vehicles/1/fills/decode'])
  expect(JSON.parse(String(writes[0][1]!.body))).toEqual({ pump: { data: 'PUMP' }, odometer: { data: 'ODO' } })

  fireEvent.click(screen.getByRole('link', { name: '‹ Retake photos' }))
  expect(await screen.findByRole('img', { name: '1 · Pump display' })).toBeInTheDocument()
})

test('unread values are left blank with a warning', async () => {
  vehicles = [car]
  draft = {
    litres: null, ratePerLitre: 103, amount: 2204.2, odometerKm: null,
    warnings: ['could not read the litres, type it in'],
  }
  open('/fill/capture')
  await screen.findByRole('button', { name: 'Read photos' })
  pick('1 · Pump display', 'PUMP')
  await screen.findByRole('img', { name: '1 · Pump display' })
  fireEvent.click(screen.getByRole('button', { name: 'Read photos' }))

  expect(await screen.findByText('Check · could not read the litres, type it in')).toBeInTheDocument()
  expect(screen.getByLabelText('Litres')).toHaveValue('')
  expect(screen.getByLabelText('Amount (₹)')).toHaveValue('2,204.20')
  expect(screen.getByText('not added')).toBeInTheDocument()
})

test('when reading fails, the fill-up can still be typed', async () => {
  vehicles = [car]
  open('/fill/capture')
  await screen.findByRole('button', { name: 'Read photos' })
  pick('1 · Pump display', 'PUMP')
  await screen.findByRole('img', { name: '1 · Pump display' })
  fireEvent.click(screen.getByRole('button', { name: 'Read photos' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not read the photos')

  fireEvent.click(screen.getByRole('link', { name: 'Type it instead' }))
  expect(await screen.findByLabelText('Litres')).toHaveValue('')
})
