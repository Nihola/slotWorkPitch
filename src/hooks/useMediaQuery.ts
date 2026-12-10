import { useEffect, useState } from 'react'
/** True while the media query matches. False where matchMedia is unavailable (tests, very old browsers). */
export function useMediaQuery(query: string) {
  const get = () => { try { return window.matchMedia(query).matches } catch { return false } }
  const [matches, setMatches] = useState(get)
  useEffect(() => {
    let mql: MediaQueryList
    try { mql = window.matchMedia(query) } catch { return }
    const on = () => setMatches(mql.matches)
    on(); mql.addEventListener('change', on)
    return () => mql.removeEventListener('change', on)
  }, [query])
  return matches
}
