import { useEffect, useState } from 'react'

/** Runs `load` when it changes; wrap it in useCallback. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; failed: boolean; of?: () => Promise<T> }>({
    failed: false,
  })

  useEffect(() => {
    let stale = false
    load().then(
      (data) => !stale && setState({ data, failed: false, of: load }),
      () => !stale && setState({ failed: true, of: load }),
    )
    return () => {
      stale = true
    }
  }, [load])

  // Never hand out what an earlier `load` returned, such as another vehicle's records.
  return state.of === load ? state : { data: undefined, failed: false }
}
