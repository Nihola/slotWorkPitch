import { useEffect, useRef, useState } from 'react'

export const prefersReducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
/** No number animation when motion is reduced, or in a simulated DOM (tests read final values). */
const skipAnimation = () => prefersReducedMotion() || typeof requestAnimationFrame === 'undefined' || /jsdom/i.test(navigator.userAgent)

/**
 * Adds `is-visible` to the element (with the `.reveal` class) the first time it scrolls into view.
 * Without IntersectionObserver (old browsers, tests) the content is simply shown.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) { el.classList.add('is-visible'); return }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target) }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

/** Counts from the previous value to `target` with an ease-out curve. Jumps straight there when motion is reduced. */
export function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(() => skipAnimation() ? target : 0)
  const from = useRef(0)
  useEffect(() => {
    if (skipAnimation()) { setValue(target); from.current = target; return }
    const start = performance.now(), a = from.current
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(a + (target - a) * eased))
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = target
    }
    raf = requestAnimationFrame(tick)
    // Browsers pause animation frames in background tabs; never leave a wrong number on screen.
    const settle = setTimeout(() => { cancelAnimationFrame(raf); setValue(target); from.current = target }, duration + 100)
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); from.current = target }
  }, [target, duration])
  return value
}
