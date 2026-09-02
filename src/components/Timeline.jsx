import React, { useMemo } from 'react'
import { marksFor, runSpan, dayTicks } from './derive.js'
import { DAY, hourOf, WINDOW_OPEN_H, WINDOW_CLOSE_H, fmtShort } from '../engine/clock.js'
import { END } from '../engine/stages.js'

/**
 * THE RUN, ON A TIME AXIS.
 *
 * One lane per record, x = time. Everything drawn is something the engine
 * actually recorded. What a list cannot show and this can: work clustering at
 * the window open, the dead band overnight, the ceiling holding a batch, a
 * ladder emptying over three days, and a parked record's wake sitting weeks off
 * the right-hand edge.
 *
 * A wake scheduled beyond the run's span is drawn as an off-scale arrow rather
 * than by stretching the axis to fit it — stretching would compress every real
 * event into a few pixels to accommodate one that has not happened.
 */

const LANE_H = 19
const PAD_L = 104
const PAD_R = 22
const PAD_T = 20
const PAD_B = 16
const W = 720

export default function Timeline({ world, selectedId, onSelect }) {
  const span = useMemo(() => runSpan(world), [world])
  const ticks = useMemo(() => dayTicks(span), [span])
  const lanes = world.records

  const innerW = W - PAD_L - PAD_R
  const H = PAD_T + lanes.length * LANE_H + PAD_B
  const x = (t) => PAD_L + ((t - span.lo) / (span.hi - span.lo)) * innerW

  // Night bands: outside the contact window nothing may dial, and seeing the
  // gap is most of the point.
  const bands = []
  for (const d of ticks) {
    const closePrev = d - (24 - WINDOW_CLOSE_H) * (DAY / 24)
    const open = d + WINDOW_OPEN_H * (DAY / 24)
    const a = Math.max(closePrev, span.lo)
    const b = Math.min(open, span.hi)
    if (b > a) bands.push({ a, b })
  }

  return (
    <div>
      <div className="tablewrap" style={{ border: 0 }}>
        <svg
          className="tl"
          viewBox={`0 0 ${W} ${H}`}
          style={{ minWidth: 640 }}
          role="img"
          aria-label={`Run timeline. ${lanes.length} records, ${ticks.length} days. Marks show calls, messages, refusals and stage changes over time.`}
        >
          {bands.map((b, i) => (
            <rect key={`n${i}`} className="tl-night" x={x(b.a)} y={PAD_T} width={Math.max(0, x(b.b) - x(b.a))} height={H - PAD_T - PAD_B} />
          ))}

          {ticks.map((t) => (
            <g key={t}>
              <line className="tl-axis" x1={x(t)} y1={PAD_T - 6} x2={x(t)} y2={H - PAD_B} />
              <text className="tl-label" x={x(t) + 3} y={PAD_T - 9}>{fmtShort(t).replace(/ \d\d:\d\d$/, '')}</text>
            </g>
          ))}

          {lanes.map((r, i) => {
            const y = PAD_T + i * LANE_H
            const cy = y + LANE_H / 2
            const marks = marksFor(r)
            const future = r.nextActionAt
            const futureOn = future !== null && future <= span.hi && future >= span.lo
            const futureOff = future !== null && future > span.hi
            const sel = r.id === selectedId

            return (
              <g className="tl-row" key={r.id} data-sel={sel}>
                <rect className={i % 2 ? 'tl-lane-bg alt' : 'tl-lane-bg'} x={PAD_L} y={y} width={innerW} height={LANE_H} opacity="0.55" />
                {/* The lane itself is the control. It carries a tabindex and a
                    key handler because the timeline is the DEFAULT view, and a
                    default view that only responds to a mouse is not usable —
                    the record list is an alternative, not an excuse. */}
                <rect
                  className="tl-hit"
                  x={0} y={y} width={W} height={LANE_H}
                  tabIndex={0}
                  role="button"
                  aria-pressed={sel}
                  aria-label={`${r.name}, ${r.id}, stage ${r.stage}, ${marks.length} recorded events. Show event log.`}
                  onClick={() => onSelect(r.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onSelect(r.id) }
                  }}
                >
                  <title>{`${r.name} — ${r.stage}`}</title>
                </rect>
                <text className={`tl-name${END.has(r.stage) ? ' dim' : ''}`} x={6} y={cy + 3.5}>
                  {r.name.length > 15 ? `${r.name.slice(0, 14)}…` : r.name}
                </text>
                <line className="tl-axis" x1={PAD_L} y1={y + LANE_H} x2={W - PAD_R} y2={y + LANE_H} opacity="0.4" />

                {marks.map((m, j) => {
                  const mx = x(m.at)
                  if (m.type === 'dial') return <circle className="tl-mark tl-dial" key={j} cx={mx} cy={cy} r={3}><title>{m.text}</title></circle>
                  if (m.type === 'msg') return <circle className="tl-mark tl-msg" key={j} cx={mx} cy={cy} r={3}><title>{m.text}</title></circle>
                  if (m.type === 'block') return <rect className="tl-mark tl-block" key={j} x={mx - 1.5} y={cy - 5} width={3} height={10}><title>{m.text}</title></rect>
                  return (
                    <rect className="tl-mark tl-stage" key={j} x={mx - 3} y={cy - 3} width={6} height={6} transform={`rotate(45 ${mx} ${cy})`}>
                      <title>{m.text}</title>
                    </rect>
                  )
                })}

                {futureOn && (
                  <circle className="tl-mark tl-future" cx={x(future)} cy={cy} r={3.5}>
                    <title>{`next: ${r.nextAction} · ${fmtShort(future)}`}</title>
                  </circle>
                )}
                {futureOff && (
                  <g>
                    <path className="tl-offscale" d={`M ${W - PAD_R - 8} ${cy - 3.5} L ${W - PAD_R - 1} ${cy} L ${W - PAD_R - 8} ${cy + 3.5} Z`}>
                      <title>{`next: ${r.nextAction} · ${fmtShort(future)} — beyond this view`}</title>
                    </path>
                  </g>
                )}
              </g>
            )
          })}
        </svg>
      </div>

      <div className="legend">
        <span><i className="dial" /> call placed</span>
        <span><i className="msg" /> message sent</span>
        <span><i className="block" /> refused or held</span>
        <span><i className="stage" /> stage change</span>
        <span><i className="future" /> scheduled next</span>
        <span>▸ scheduled beyond this view</span>
        <span style={{ color: 'var(--g55)' }}>shaded band = outside the contact window</span>
      </div>
    </div>
  )
}
