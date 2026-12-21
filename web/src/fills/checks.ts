import type { Fill } from '../api'
import { formatDay, formatKm, formatRupees } from '../format'

export interface Check {
  ok: boolean
  text: string
}

export interface Entered {
  filledAt: string
  odometerKm: number | null
  litres: number | null
  ratePerLitre: number | null
  amount: number | null
}

/** Sanity checks shown before saving. They warn; they never block. */
export function checkFill(entered: Entered, others: Fill[]): Check[] {
  const { odometerKm, litres, ratePerLitre, amount } = entered
  const at = Date.parse(entered.filledAt)
  const checks: Check[] = []

  if (odometerKm !== null && !Number.isNaN(at)) {
    const byTime = [...others].sort((a, b) => Date.parse(a.filledAt) - Date.parse(b.filledAt))
    const previous = byTime.findLast((f) => Date.parse(f.filledAt) < at)
    const next = byTime.find((f) => Date.parse(f.filledAt) > at)

    if (previous) {
      const distance = odometerKm - previous.odometerKm
      checks.push(
        distance > 0
          ? { ok: true, text: `${formatKm(distance)} since the last fill (${formatDay(previous.filledAt)})` }
          : {
              ok: false,
              text: `odometer is not above the last fill (${formatKm(previous.odometerKm)}, ${formatDay(previous.filledAt)})`,
            },
      )
    }
    if (next && odometerKm >= next.odometerKm)
      checks.push({
        ok: false,
        text: `odometer is not below the next fill (${formatKm(next.odometerKm)}, ${formatDay(next.filledAt)})`,
      })
  }

  if (litres !== null && ratePerLitre !== null && amount !== null) {
    // Pumps round what they display, so allow a rupee.
    const product = litres * ratePerLitre
    checks.push(
      Math.abs(product - amount) <= 1
        ? { ok: true, text: 'litres × rate matches the amount' }
        : { ok: false, text: `litres × rate is ${formatRupees(product)}, not ${formatRupees(amount)}` },
    )
  }
  return checks
}
