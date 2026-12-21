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
