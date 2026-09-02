import React from 'react'
import { Stage, Meter } from './Common.jsx'
import { KIND_LABEL, REFUSAL_KINDS, gateState, GATE_STATE_TEXT, census } from './derive.js'
import { fmt, fmtShort } from '../engine/clock.js'
import { LADDER_TOTAL, attemptsSpent } from '../engine/checks.js'
import { END, STAGE_BLURB, Stage as S } from '../engine/stages.js'
import { GATE_LABELS } from '../engine/seed.js'

/**
 * The record inspector: the full event log, newest first. Refusals are drawn by
 * INVERSION — the single visual language for "the system said no" — because
 * they are the entries that carry the argument, and a monochrome palette has no
 * colour to spend on them.
 */
export default function Inspector({ world, record, onJumpToRule }) {
  if (!record) {
    const parked = world.records.filter((r) => r.stage === S.PARKED && r.nextActionAt)
    const c = census(world)
    return (
      <>
        <div className="insp-head">
          <p className="eyebrow" style={{ marginBottom: 6 }}>No enquiry is ever dropped</p>
          <p className="small" style={{ marginBottom: 8 }}>
            <strong>{c.scheduled}</strong> of {c.total} records still carry a scheduled next action.
            {c.ended > 0 && <> <strong>{c.ended}</strong> reached an end stage, where doing nothing
              is the correct answer.</>}
            {c.resting > 0 && <> <strong>{c.resting}</strong> spent the contact ladder — outreach
              stops, the record and its whole history stay.</>}
          </p>
          {parked.map((p) => (
            <p className="micro muted" key={p.id} style={{ marginBottom: 4 }}>
              <strong>{p.name}</strong> is parked — {p.wakeReason}. Next touch{' '}
              <span className="mono">{fmt(p.nextActionAt)}</span>.
            </p>
          ))}
          {parked.length === 0 && (
            <p className="micro muted" style={{ marginBottom: 0 }}>
              Run on until someone says “not right now” — a parked record keeps a wake time, so it
              comes back rather than going quiet.
            </p>
          )}
        </div>
        <div className="insp-head" style={{ borderBottom: 0 }}>
          <p className="micro faint" style={{ marginBottom: 0 }}>
            Select any lane or row to read its full event log — every transition, its timestamp, and
            the rule row that fired.
          </p>
        </div>
      </>
    )
  }

  const used = attemptsSpent(record)

  return (
    <>
      <div className="insp-head">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
          <div>
            <strong>{record.name}</strong>
            <div className="micro mono faint">{record.id} · {record.phone}</div>
          </div>
          <Stage value={record.stage} end={END.has(record.stage)} done={record.stage === S.ATTENDED} />
        </div>
        <p className="micro muted" style={{ margin: '8px 0 8px' }}>
          {record.locality} · {record.localityKm} km · {STAGE_BLURB[record.stage]}
        </p>
        <div className="micro" style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 8 }}>
          <span className="faint">ladder</span>
          <Meter used={used} total={LADDER_TOTAL} label={`${used} of ${LADDER_TOTAL} rungs used`} />
          <span className="mono faint">{used}/{LADDER_TOTAL}</span>
        </div>
        <div className="gates">
          {record.gates.map((g) => {
            const s = gateState(g)
            return (
              <div className="gate-step" key={g.key}>
                <span className="gate-dot" data-s={s} />
                <span>
                  <span className="faint">{GATE_LABELS[g.key]}</span>{' '}
                  {g.answer ? <strong>{g.answer}</strong> : <em className="faint">{GATE_STATE_TEXT[s]}</em>}
                </span>
              </div>
            )
          })}
        </div>
        {record.tier && (
          <p className="micro muted" style={{ margin: '8px 0 0' }}>
            booking tier <strong>{record.tier}</strong>
            {record.tierReasons.length > 0 && ` — ${record.tierReasons.join('; ')}`}
          </p>
        )}
      </div>

      <div className="log">
        {[...record.history].reverse().map((h, i) => (
          <div
            className="log-item"
            key={`${h.at}-${i}`}
            data-kind={h.kind}
            data-refusal={REFUSAL_KINDS.has(h.kind)}
            data-rule={h.rule ?? undefined}
          >
            <span className="log-when">{fmtShort(h.at)}</span>
            <span>
              <span className="log-kind">{KIND_LABEL[h.kind] ?? h.kind}</span> — {h.text}
              {h.rule && (
                <>
                  <br />
                  <button className="log-ref" onClick={() => onJumpToRule(h.rule)}>
                    row: {h.rule}
                  </button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
    </>
  )
}
