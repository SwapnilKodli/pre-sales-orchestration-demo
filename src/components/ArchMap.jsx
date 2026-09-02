import React, { useEffect, useRef, useState } from 'react'
import { lastPassTrace } from './derive.js'

/**
 * A MAP OF THE LIVE RUN, not an illustration.
 *
 * The node that lights is the node the pass just used, derived from the history
 * entries the engine stamped at the current instant. When a pass is refused the
 * mark stops AT the gate and goes no further — the refusal is drawn as the
 * absence of travel, which is what actually happened.
 *
 * Motion is CSS only: the mark's position is set once per pass and transitions
 * there. Nothing animates from React state per frame.
 */

const NODES = {
  store: {
    x: 8, y: 58, w: 132, h: 46,
    title: 'Record store', sub: 'due-at column = queue',
    body: 'One row per enquiry. The column that matters is when to look at this next. There is no separate queue: the store IS the scheduler, which is fewer moving parts and makes a record’s whole future legible in its own row.',
  },
  core: {
    x: 176, y: 58, w: 132, h: 46,
    title: 'Decision core', sub: 'first matching row wins',
    body: 'Reads the rulebook top to bottom and fires the first row whose conditions hold. It never invents behaviour — it looks a row up and follows it. Deliberately the dumbest component here.',
  },
  gate: {
    x: 344, y: 58, w: 132, h: 46,
    title: 'Safety gate', sub: 'uncertain → no',
    body: 'Decides whether an outreach may leave at all: opt-out, contact window, the finite ladder, the system ceiling. Every uncertain answer resolves to do-not-contact. Being unsure is never permission.',
  },
  out: {
    x: 512, y: 58, w: 132, h: 46,
    title: 'Connectors', sub: 'call · message',
    body: 'One adapter per channel, each re-checking the gate itself so a direct caller cannot slip past. The dial consumes a rung here, recorded by the executor — never by a rule row, which could be edited to zero.',
  },
  lang: {
    x: 512, y: 152, w: 132, h: 46, dashed: true,
    title: 'Language plane', sub: 'phrasing only',
    body: 'Handed facts, hands back words. It cannot select a template, a channel or a time, and every fact-shaped token it writes is checked against the retrieved allow-set before anything is sent.',
  },
}

const EDGES = [
  { from: 'store', to: 'core', id: 'store-core' },
  { from: 'core', to: 'gate', id: 'core-gate' },
  { from: 'gate', to: 'out', id: 'gate-out' },
  { from: 'gate', to: 'lang', id: 'gate-lang', dashed: true },
]

const cx = (n) => n.x + n.w / 2
const cy = (n) => n.y + n.h / 2

export default function ArchMap({ world }) {
  const [open, setOpen] = useState(null)
  const markRef = useRef(null)
  const trace = lastPassTrace(world)
  const live = new Set(trace.nodes)

  // Park the mark on the last node the pass reached. One position write per
  // pass; CSS carries it there. Refused passes stop at the gate.
  const end = trace.nodes.length ? trace.nodes[trace.nodes.length - 1] : null

  useEffect(() => {
    const el = markRef.current
    if (!el || !end) return
    const n = NODES[end]
    el.style.transform = `translate(${cx(n)}px, ${cy(n)}px)`
    el.style.opacity = '1'
  }, [end, world.steps])

  return (
    <div>
      <div className="map-scroll">
      <svg
        className="map"
        viewBox="0 0 660 214"
        style={{ minWidth: 520 }}
        role="img"
        aria-label="Architecture map. The record store feeds the decision core, which reads the rulebook; the safety gate decides whether anything may leave; connectors send. The language plane hangs off the gate and only ever phrases retrieved facts. Nodes highlight as the run uses them."
      >
        <defs>
          <marker id="arw" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
          </marker>
        </defs>

        {EDGES.map((e) => {
          const a = NODES[e.from]
          const b = NODES[e.to]
          const isLive = live.has(e.from) && live.has(e.to)
          const d = e.id === 'gate-lang'
            ? `M ${cx(a)} ${a.y + a.h} L ${cx(a)} ${cy(b)} L ${b.x - 4} ${cy(b)}`
            : `M ${a.x + a.w} ${cy(a)} L ${b.x - 4} ${cy(b)}`
          return (
            <path key={e.id} className={`edge${e.dashed ? ' dashed' : ''}`} data-live={isLive}
              d={d} markerEnd="url(#arw)" style={{ color: isLive ? '#000' : '#b0b0b0' }} />
          )
        })}

        {Object.entries(NODES).map(([id, n]) => (
          <g
            key={id}
            className="node"
            data-live={live.has(id)}
            data-sel={open === id}
            tabIndex={0}
            role="button"
            aria-pressed={open === id}
            aria-label={`${n.title}. ${n.sub}. Show detail.`}
            onClick={() => setOpen(open === id ? null : id)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setOpen(open === id ? null : id) }
            }}
          >
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="2"
              strokeDasharray={n.dashed ? '4 3' : undefined} />
            <text x={n.x + 10} y={n.y + 20}>{n.title}</text>
            <text className="sub" x={n.x + 10} y={n.y + 34}>{n.sub}</text>
          </g>
        ))}

        <circle ref={markRef} className="spark" r="4" cx="0" cy="0"
          style={{ opacity: 0, transform: 'translate(74px, 81px)', transition: 'transform var(--dur-slow) var(--ease), opacity var(--dur) var(--ease)' }} />

        <text x="8" y="14" className="sub" fill="#8a8a8a" fontSize="9.5" letterSpacing="1.4">
          {trace.recordId ? `LAST PASS · ${trace.recordId}` : 'IDLE'}
        </text>
        {trace.halted && (
          <text x="344" y="126" fontSize="9.5" fill="#000" fontWeight="600">refused here — went no further</text>
        )}
      </svg>
      </div>

      {open && (
        <div className="map-note">
          <strong>{NODES[open].title}</strong> — {NODES[open].body}
        </div>
      )}
      {!open && (
        <p className="micro faint" style={{ marginTop: 12, marginBottom: 0 }}>
          Nodes light as the run uses them. Click one for what it owns and why it was built that way.
        </p>
      )}
    </div>
  )
}
