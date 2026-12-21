export const formatKm = (km: number) => `${km.toLocaleString('en-IN')} km`

/** "18 Dec", in Indian time whatever the device is set to. */
export const formatDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))

/** Whole km from typed text such as "18,200"; null if it is not one. */
export function parseKm(text: string): number | null {
  const digits = text.replace(/[,\s]/g, '')
  if (!/^\d{1,7}$/.test(digits)) return null
  const km = Number(digits)
  return km <= 2_000_000 ? km : null
}

/** "2,204", or "2,204.20" when there are paise. */
export const formatAmount = (amount: number) =>
  amount.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })

export const formatRupees = (amount: number) => `₹${formatAmount(amount)}`

/** A positive number from typed text such as "2,204" or "21.4"; null if it is not one. */
export function parseDecimal(text: string, places: number): number | null {
  const plain = text.replace(/[,\s]/g, '')
  if (!new RegExp(`^\\d+(\\.\\d{1,${places}})?$`).test(plain)) return null
  return Number(plain) > 0 ? Number(plain) : null
}

// India has no daylight saving, so the offset is fixed.
const IST = '+05:30'

/** Value for a datetime-local input, showing Indian time. */
export const toIstInput = (date: Date) =>
  new Date(date.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16)

export const fromIstInput = (value: string) => `${value}:00${IST}`

export const formatLitres = (litres: number) =>
  `${litres.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 3 })} L`
