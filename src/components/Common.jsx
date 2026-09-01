import React from 'react'
import { Info } from 'lucide-react'

export function Section({ id, eyebrow, title, lede, children }) {
  return (
    <section id={id}>
      <div className="shell">
        {(eyebrow || title || lede) && (
          <div className="section-head">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <h2>{title}</h2>}
            {lede && <p className="lede">{lede}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}

export function HonestyLabel() {
  return (
    <div className="honesty">
      <Info size={15} strokeWidth={1.6} aria-hidden="true" />
      <span>
        <strong>Demonstration build.</strong> Synthetic data throughout; no production data, client
        information, or proprietary logic. Reconstructed to show the architecture.
      </span>
    </div>
  )
}

export function Pill({ children, solid = false, dashed = false }) {
  return (
    <span className={`pill${solid ? ' solid' : ''}${dashed ? ' end' : ''}`}>{children}</span>
  )
}

export function Ladder({ used, total }) {
  return (
    <span className="ladder" aria-label={`${used} of ${total} call attempts used`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`rung${i < used ? ' on' : ''}`} />
      ))}
    </span>
  )
}
