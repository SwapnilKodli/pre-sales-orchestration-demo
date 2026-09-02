import React, { useLayoutEffect, useRef } from 'react'
import { Info } from 'lucide-react'

export function HonestyLabel() {
  return (
    <div className="honesty">
      <Info size={14} strokeWidth={1.7} aria-hidden="true" />
      <span>
        <strong>Demonstration build.</strong> Synthetic data throughout; no production data, client
        information, or proprietary logic. Reconstructed to show the architecture.
      </span>
    </div>
  )
}

export function Stage({ value, end = false, done = false }) {
  return (
    <span className="stage" data-end={end} data-done={done}>{value}</span>
  )
}

/** Consumed capacity, not decoration. Reads at a glance how much is left. */
export function Meter({ used, total, wide = false, label }) {
  return (
    <span className={`meter${wide ? ' wide' : ''}`} role="img" aria-label={label ?? `${used} of ${total} used`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-on={i < used} />
      ))}
    </span>
  )
}

export function Readout({ k, v }) {
  return (
    <span className="readout">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </span>
  )
}

const reduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Ticks to its value on first paint. Driven by requestAnimationFrame writing
 * straight to a ref — never React state per frame, which would re-render the
 * whole tree sixty times a second and lose the 60fps it is trying to buy.
 * Reduced motion lands on the final value immediately.
 */
export function CountUp({ to, duration = 240 }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return undefined

    // THE VALUE IS WRITTEN FIRST, ALWAYS. requestAnimationFrame does not fire in
    // a hidden or throttled tab, and the effect will not re-run on its own once
    // the tab is shown — so an animation-only counter sits at zero permanently
    // for anyone who loads the page in a background tab. The number is the
    // point; the count-up is decoration on top of a value that is already right.
    node.textContent = String(to)

    if (reduced() || duration === 0 || document.visibilityState !== 'visible') return undefined

    let raf = 0
    const start = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      node.textContent = String(Math.round(to * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else node.textContent = String(to)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      // a cancelled animation must still leave the true value behind
      node.textContent = String(to)
    }
  }, [to, duration])

  // No children: React never has text of its own here to reconcile against the
  // value written above.
  return <span ref={ref} className="num" />
}
