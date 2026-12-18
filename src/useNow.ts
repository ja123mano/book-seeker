import { useEffect, useState } from 'react'

/**
 * The current time, for figures that depend on which day it is. It is state,
 * not a call made while rendering, and it is refreshed every minute and each
 * time the app comes back to the screen: an installed app can stay open for
 * days, and "today" must not stay on the day it was opened.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return now
}
