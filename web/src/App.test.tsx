import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Vehicle } from './api'
import App from './App'

const car: Vehicle = {
  id: 1, name: 'Test car', type: 'Car', fuel: 'Petrol', registration: null,
  odometerKm: 52340, odometerAt: '2026-12-17T20:00:00+00:00',
}
const scooter: Vehicle = {
  ...car, id: 2, name: 'Test scooter', type: 'Scooter', fuel: 'Electric', odometerKm: 9860,
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  localStorage.clear()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

const respond = (body: unknown) => fetchMock.mockResolvedValueOnce(Response.json(body))

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

test('home shows the odometer and its date in Indian time', async () => {
  respond([car])
  open('/')
  // 20:00 UTC on the 17th is the 18th in India.
  expect(await screen.findByText('Odometer 52,340 km · 18 Dec')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mileage' })).toBeInTheDocument()
})

test('switching to an electric vehicle drops the Mileage tab and is remembered', async () => {
  respond([car, scooter])
  open('/vehicles')
  fireEvent.click(await screen.findByRole('button', { name: /Test scooter/ }))
  expect(screen.getByText(/maintenance only\. Fill-ups/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Mileage' })).not.toBeInTheDocument()
  expect(localStorage.getItem('selectedVehicleId')).toBe('2')
})

test('with no vehicles, home sends you to add one', async () => {
  respond([])
  open('/')
  expect(await screen.findByRole('link', { name: '+ Add vehicle' })).toBeInTheDocument()
})

test('adding a vehicle sends the typed values and selects it', async () => {
  respond([])
  open('/vehicles/new')
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Test car' } })
  fireEvent.change(screen.getByLabelText('Current odometer (km)'), { target: { value: '52,340' } })
  respond(car)
  fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))

  expect(await screen.findByText(/Odometer 52,340 km/)).toBeInTheDocument()
  expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
    name: 'Test car', type: 'Car', fuel: 'Petrol', registration: '', odometerKm: 52340,
  })
})

test('a fractional odometer is not sent', async () => {
  respond([])
  open('/vehicles/new')
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'x' } })
  fireEvent.change(screen.getByLabelText('Current odometer (km)'), { target: { value: '18.5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save vehicle' }))
  expect(screen.getByRole('alert')).toHaveTextContent('whole kilometres')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})
