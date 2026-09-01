import React from 'react'
import { ArrowUp, ArrowDown, RotateCcw, Play } from 'lucide-react'
import { Pill } from './Common.jsx'
import { STOP_ROW, FALLBACK_ROW, STAGE_CHOICES, NEXT_CHOICES, AFTER_SENTINELS } from '../engine/rulebook.js'
import { CHECK_LABELS } from '../engine/checks.js'
import { BOARD_ORDER, END } from '../engine/stages.js'

const TIME_CHOICES = [
  { v: '', label: 'any time' },
  { v: 'day', label: 'inside the window' },
  { v: 'evening', label: 'outside the window' },
]

const CHECK_CHOICES = [{ v: '', label: '—' }, ...Object.keys(CHECK_LABELS).map((k) => ({ v: k, label: k }))]

const IN_MIN_CHOICES = ['0', '30', '90', '180', '240', '1440', ...AFTER_SENTINELS]

function LockedRow({ rule, position }) {
  return (
    <tr data-locked="true">
      <td className="mono tiny">{position}</td>
      <td>
        <strong>{rule.name}</strong>
        <br />
        <span className="tiny muted">{rule.note}</span>
      </td>
      <td className="tiny">{rule.stage}</td>
      <td className="tiny">{rule.event}</td>
      <td className="tiny">any time</td>
      <td className="tiny">—</td>
      <td className="tiny">{rule.actions.join(', ') || '—'}</td>
      <td className="tiny">{rule.moveTo}</td>
      <td className="tiny">{rule.schedule}</td>
      <td className="tiny">{String(rule.after ?? '—')}</td>
      <td className="tiny">{rule.cost}</td>
      <td className="tiny muted">locked</td>
    </tr>
  )
}

export default function RulebookEditor({
  rules, onChange, onReplay, onResetRules, baseline, current, dirty,
}) {
  const set = (id, key, value) =>
    onChange(rules.map((r) => (r.id === id ? { ...r, [key]: value } : r)))

  const move = (index, delta) => {
    const next = rules.slice()
    const target = index + delta
    if (target < 0 || target >= next.length) return
    const [row] = next.splice(index, 1)
    next.splice(target, 0, row)
    onChange(next)
  }

  const presets = [
    {
      label: 'turn off the night fork',
      apply: () => onChange(rules.map((r) => (r.id === 'r_evening' ? { ...r, off: true } : r))),
    },
    {
      label: 'make a decline cost three rungs',
      apply: () => onChange(rules.map((r) => (r.id === 'r_declined' ? { ...r, cost: 3 } : r))),
    },
    {
      label: 'allow ruling someone out before asking them anything',
      apply: () => onChange(rules.map((r) => (r.id === 'r_out_of_area' ? { ...r, requires: null } : r))),
    },
    {
      label: 'retire instead of parking',
      apply: () =>
        onChange(rules.map((r) => (r.id === 'r_not_now' ? { ...r, moveTo: 'EXHAUSTED' } : r))),
    },
  ]

  const changed = BOARD_ORDER.filter((s) => (baseline[s] ?? 0) !== (current[s] ?? 0))

  return (
    <div>
      <div className="chips">
        {presets.map((p) => (
          <button key={p.label} className="btn chip" onClick={p.apply}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="controls">
        <button className="btn primary" onClick={onReplay}>
          <Play size={15} strokeWidth={1.7} /> Replay from the start with these rows
        </button>
        <button className="btn ghost" onClick={onResetRules}>
          <RotateCcw size={15} strokeWidth={1.7} /> Restore the default rulebook
        </button>
        {dirty && <span className="clock">edited — the tally below already reflects it</span>}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>row</th>
              <th>stage</th>
              <th>event</th>
              <th>time</th>
              <th>also requires</th>
              <th>does</th>
              <th>then stage</th>
              <th>then next</th>
              <th>in</th>
              <th>extra cost</th>
              <th>order</th>
            </tr>
          </thead>
          <tbody>
            <LockedRow rule={STOP_ROW} position="↑" />
            {rules.map((r, i) => (
              <tr key={r.id} data-off={!!r.off}>
                <td className="mono tiny">{i + 1}</td>
                <td style={{ minWidth: 190 }}>
                  <label style={{ display: 'flex', gap: 7, alignItems: 'flex-start', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={!r.off}
                      onChange={(e) => set(r.id, 'off', !e.target.checked)}
                      aria-label={`enable row ${r.name}`}
                      style={{ marginTop: 4 }}
                    />
                    <span>
                      <strong>{r.name}</strong>
                      {r.note && <><br /><span className="tiny muted">{r.note}</span></>}
                    </span>
                  </label>
                </td>
                <td className="tiny">{r.stage}</td>
                <td className="tiny mono">{r.event}</td>
                <td>
                  <select value={r.timeOfDay ?? ''} onChange={(e) => set(r.id, 'timeOfDay', e.target.value || null)}>
                    {TIME_CHOICES.map((c) => (
                      <option key={c.v} value={c.v}>{c.label}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select value={r.requires ?? ''} onChange={(e) => set(r.id, 'requires', e.target.value || null)}>
                    {CHECK_CHOICES.map((c) => (
                      <option key={c.v} value={c.v}>{c.label}</option>
                    ))}
                  </select>
                </td>
                <td className="tiny mono">{r.actions.join(', ') || '—'}</td>
                <td>
                  <select value={r.moveTo} onChange={(e) => set(r.id, 'moveTo', e.target.value)}>
                    {STAGE_CHOICES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select value={r.schedule} onChange={(e) => set(r.id, 'schedule', e.target.value)}>
                    {NEXT_CHOICES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    value={String(r.after ?? '0')}
                    onChange={(e) => {
                      const v = e.target.value
                      set(r.id, 'after', /^\d+$/.test(v) ? Number(v) : v)
                    }}
                  >
                    {IN_MIN_CHOICES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    type="number" min="0" max="4" style={{ width: 52 }}
                    value={r.cost}
                    onChange={(e) => set(r.id, 'cost', Math.max(0, Math.min(4, Number(e.target.value) || 0)))}
                  />
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="move row up">
                    <ArrowUp size={13} strokeWidth={1.8} />
                  </button>{' '}
                  <button
                    className="icon-btn" onClick={() => move(i, 1)}
                    disabled={i === rules.length - 1} aria-label="move row down"
                  >
                    <ArrowDown size={13} strokeWidth={1.8} />
                  </button>
                </td>
              </tr>
            ))}
            <LockedRow rule={FALLBACK_ROW} position="↓" />
          </tbody>
        </table>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <p className="eyebrow" style={{ marginBottom: 10 }}>
          Where the fourteen records stand after 120 passes under these rows
        </p>
        <div style={{ marginBottom: 10 }}>
          {BOARD_ORDER.filter((s) => (current[s] ?? 0) > 0).map((s) => (
            <span key={s} style={{ display: 'inline-block', marginRight: 8, marginBottom: 8 }}>
              <Pill dashed={END.has(s)}>{s} {current[s]}</Pill>
            </span>
          ))}
        </div>
        {changed.length > 0 ? (
          <p className="small" style={{ marginBottom: 0 }}>
            Different from the default rulebook at:{' '}
            {changed.map((s) => `${s} ${baseline[s] ?? 0} → ${current[s] ?? 0}`).join(' · ')}.
          </p>
        ) : (
          <p className="small muted" style={{ marginBottom: 0 }}>
            Identical to the default rulebook. Edit a row and replay to move these numbers.
          </p>
        )}
      </div>

      <p className="caption">
        The rulebook is data, not code. Changing behaviour means editing a row, not shipping a
        deploy. Order is load-bearing — the first matching row wins — which is why the two
        structural rows above and below cannot be moved: the stop row must outrank everything, and
        the catch-all must be reachable by anything no one anticipated. The cost column is EXTRA
        weight only — a dial always consumes one rung whatever a row says, so no edit here can make
        calling free.
      </p>
    </div>
  )
}
