import React, { useMemo, useState } from 'react'
import { SkipForward, Play, RotateCcw, CircleAlert } from 'lucide-react'
import { Pill, Ladder } from './Common.jsx'
import { fmt, fmtShort } from '../engine/clock.js'
import { LADDER_TOTAL, attemptsSpent } from '../engine/checks.js'
import { BOARD_ORDER, END, STAGE_BLURB, Stage } from '../engine/stages.js'
import { boardCounts } from '../engine/simulator.js'
import { callsInLastHour, CEILING_PER_HOUR } from '../engine/safety.js'

const KIND_LABEL = {
  arrived: 'Arrived',
  rule: 'Row fired',
  action: 'Action',
  stage: 'Stage',
  schedule: 'Scheduled',
  blocked: 'Blocked',
  ceiling: 'System ceiling',
  ladder: 'Ladder',
  gate: 'Gate',
  guard: 'Guard',
  review: 'Parked for review',
  idle: 'No opinion',
}

function LeadRow({ record, active, onSelect }) {
  const used = attemptsSpent(record)
  const ended = END.has(record.stage)
  return (
    <button className="lead-row" data-active={active} onClick={() => onSelect(record.id)}>
      <span>
        <span className="lead-name">{record.name}</span>{' '}
        <span className="tiny muted mono">{record.id}</span>
        <br />
        <span className="tiny muted">
          {record.nextAction === 'none'
            ? 'no further action — end state'
            : `next: ${record.nextAction} · ${fmtShort(record.nextActionAt)}`}
          <Ladder used={used} total={LADDER_TOTAL} />
        </span>
      </span>
      <span style={{ textAlign: 'right' }}>
        <Pill solid={record.stage === Stage.ATTENDED} dashed={ended}>{record.stage}</Pill>
      </span>
    </button>
  )
}

export default function LeadBoard({ world, onStep, onRun, onReset, canStep }) {
  const [selectedId, setSelectedId] = useState(null)
  const counts = useMemo(() => boardCounts(world), [world])
  const selected = world.records.find((r) => r.id === selectedId) ?? null

  const parked = world.records.filter(
    (r) => r.stage === Stage.PARKED && r.nextAction !== 'none' && r.nextActionAt,
  )
  const inFlight = world.records.filter((r) => r.nextAction !== 'none' && r.nextActionAt !== null)
  const stranded = world.records.filter(
    (r) => !END.has(r.stage) && (r.nextAction === 'none' || r.nextActionAt === null),
  )
  // Records that were parked at some point and have since been woken. The
  // property survives the state changing, which is the whole claim: parking is
  // a wait, not an exit.
  const rewoken = world.records.filter(
    (r) => r.stage !== Stage.PARKED && r.history.some((h) => h.rule === 'not right now — park with a wake trigger'),
  )

  return (
    <div>
      <div className="controls">
        <button className="btn primary" onClick={onStep} disabled={!canStep}>
          <SkipForward size={15} strokeWidth={1.7} /> Step
        </button>
        <button className="btn" onClick={() => onRun(40)} disabled={!canStep}>
          <Play size={15} strokeWidth={1.7} /> Run 40
        </button>
        <button className="btn ghost" onClick={onReset}>
          <RotateCcw size={15} strokeWidth={1.7} /> Reset
        </button>
        <span className="clock">clock {fmt(world.now)}</span>
        <span className="clock">
          ceiling {callsInLastHour(world, world.now)}/{CEILING_PER_HOUR} per hour
        </span>
        <span className="clock">pass {world.steps}</span>
      </div>

      <p className="hint" style={{ marginTop: 0, marginBottom: 18 }}>
        There is no timer. Each pass advances the clock to the next scheduled moment and processes
        exactly one record — so the same seed always produces the same run.
      </p>

      <div className="board">
        <div>
          <div className="lead-list">
            {world.records.map((r) => (
              <LeadRow key={r.id} record={r} active={r.id === selectedId} onSelect={setSelectedId} />
            ))}
          </div>

          <div className="card card-pad" style={{ marginTop: 16 }}>
            <p className="eyebrow" style={{ marginBottom: 10 }}>No enquiry is ever dropped</p>
            <p className="small" style={{ marginBottom: 10 }}>
              {inFlight.length} of {world.records.length} records still carry a scheduled next
              action; {world.records.length - inFlight.length} have reached an end stage, where doing
              nothing is the correct answer.
            </p>
            {parked.length > 0 ? (
              parked.map((p) => (
                <p key={p.id} className="small" style={{ marginBottom: 6 }}>
                  <strong>{p.name}</strong> is <Pill>PARKED</Pill> — {p.wakeReason}. Next touch{' '}
                  <span className="mono">{fmt(p.nextActionAt)}</span>.
                </p>
              ))
            ) : (
              <p className="small muted" style={{ marginBottom: 0 }}>
                Run the board until someone says “not right now” — a parked record keeps a wake time,
                so it comes back rather than going quiet.
              </p>
            )}
            {rewoken.length > 0 && (
              <p className="small" style={{ marginTop: 10, marginBottom: 0 }}>
                {rewoken.length} record(s) were parked earlier in this run and have since been woken
                — parking is a wait, not an exit.
              </p>
            )}
            {stranded.length > 0 && (
              <p className="small" style={{ marginTop: 10, marginBottom: 0 }}>
                <CircleAlert size={13} strokeWidth={1.7} style={{ verticalAlign: '-2px' }} />{' '}
                {stranded.length} record(s) in play without a next action — the guard reschedules
                these on the next pass.
              </p>
            )}
          </div>

          <div className="feed" style={{ marginTop: 16 }}>
            {world.feed.length === 0 && (
              <div className="feed-line muted">press Step to run the first pass</div>
            )}
            {world.feed.map((f, i) => (
              <div className="feed-line" key={i}>
                {fmtShort(f.at)} — {f.line}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="drawer">
            <div className="drawer-head">
              {selected ? (
                <>
                  <h3 style={{ marginBottom: 6 }}>{selected.name}</h3>
                  <p className="tiny muted mono" style={{ marginBottom: 10 }}>
                    {selected.id} · {selected.phone} · {selected.locality} ({selected.localityKm} km)
                  </p>
                  <p className="small" style={{ marginBottom: 8 }}>
                    <Pill>{selected.stage}</Pill>{' '}
                    <span className="muted">{STAGE_BLURB[selected.stage]}</span>
                  </p>
                  <p className="tiny muted" style={{ marginBottom: 0 }}>
                    Gates —{' '}
                    {selected.gates
                      .map(
                        (g) =>
                          `${g.key}: ${
                            g.answer
                              ? g.answer
                              : g.refused
                                ? 'declined twice, deferred'
                                : g.asks > 0
                                  ? `asked ${g.asks}×, no answer`
                                  : 'never asked'
                          }`,
                      )
                      .join(' · ')}
                    {selected.tier && ` — booking tier ${selected.tier}`}
                  </p>
                </>
              ) : (
                <>
                  <h3 style={{ marginBottom: 6 }}>Board</h3>
                  <p className="small muted" style={{ marginBottom: 12 }}>
                    Select an enquiry to read its full event log — every transition, its timestamp,
                    and the row that fired.
                  </p>
                  <div>
                    {BOARD_ORDER.filter((s) => counts[s] > 0).map((s) => (
                      <span key={s} style={{ display: 'inline-block', marginRight: 8, marginBottom: 8 }}>
                        <Pill dashed={END.has(s)}>
                          {s} {counts[s]}
                        </Pill>
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>

            {selected && (
              <div className="log">
                {[...selected.history].reverse().map((h, i) => (
                  <div className="log-item" key={i} data-kind={h.kind}>
                    <span className="log-when">{fmt(h.at)}</span>
                    <span>
                      <span className="log-kind">{KIND_LABEL[h.kind] ?? h.kind}</span> — {h.text}
                      {h.rule && <span className="log-rule">row: {h.rule}</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
