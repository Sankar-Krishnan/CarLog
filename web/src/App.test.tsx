import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Fill, Vehicle } from './api'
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

beforeEach(() => {
  localStorage.clear()
  vehicles = []
  fills = []
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (input, init) => {
    const path = String(input)
    if (init?.method === 'POST' && path === '/api/vehicles') {
      vehicles = [car]
      return Response.json(car)
    }
    if (init?.method !== 'GET') return Response.json({})
    if (path === '/api/vehicles') return Response.json(vehicles)
    if (path.endsWith('/fills')) return Response.json(fills)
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
