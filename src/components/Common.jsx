import React, { useEffect, useRef, useState } from 'react'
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
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined
    if (reduced() || duration === 0) {
      node.textContent = String(to)
      return undefined
    }
    let raf = 0
    const start = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      node.textContent = String(Math.round(to * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, duration])
  return <span ref={ref} className="num">0</span>
}
