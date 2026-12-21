import { useEffect, useState } from 'react'

/**
 * The current time, refreshed on an interval so relative SLA labels stay correct while a
 * page is open. The clock is read here, in the UI, never in the domain.
 */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const handle = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(handle)
  }, [intervalMs])
  return now
}
