import { expect, test } from 'vitest'
import type { Fill } from '../api'
import { checkFill } from './checks'

const at = (day: string, odometerKm: number): Fill => ({
  id: odometerKm, filledAt: `2026-12-${day}T10:00:00+05:30`, odometerKm,
  litres: 20, ratePerLitre: 100, amount: 2000, isFullTank: true,
})
const entered = {
  filledAt: '2026-12-15T10:00:00+05:30',
  odometerKm: 1500, litres: 20, ratePerLitre: 100, amount: 2000,
}

test('a back-dated fill is compared with its neighbours in time', () => {
  const checks = checkFill({ ...entered, odometerKm: 2500 }, [at('20', 2000), at('10', 1000)])
  expect(checks.map((c) => c.ok)).toEqual([true, false, true])
  expect(checks[0].text).toBe('1,500 km since the last fill (10 Dec)')
})

test('an odometer that went backwards is flagged', () => {
  expect(checkFill({ ...entered, odometerKm: 900 }, [at('10', 1000)])[0].ok).toBe(false)
})

test('an amount more than a rupee from litres × rate is flagged', () => {
  expect(checkFill({ ...entered, amount: 2001 }, [])[0].ok).toBe(true)
  expect(checkFill({ ...entered, amount: 2002 }, [])[0]).toEqual({
    ok: false,
    text: 'litres × rate is ₹2,000, not ₹2,002',
  })
})
