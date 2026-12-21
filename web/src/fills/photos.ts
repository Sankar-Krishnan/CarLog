import type { FillDraft } from '../api'

/** Data URLs of the two photos, as resized on this device. */
export interface Photos {
  pump?: string
  odometer?: string
}

/** Handed from the capture screen to the review screen. Nothing is saved yet. */
export interface Scan {
  photos: Photos
  draft: FillDraft
}
