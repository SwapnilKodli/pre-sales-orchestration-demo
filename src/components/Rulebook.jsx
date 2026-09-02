import React, { useEffect, useRef } from 'react'
import { ArrowUp, ArrowDown, RotateCcw, Play } from 'lucide-react'
import { STOP_ROW, FALLBACK_ROW, STAGE_CHOICES, NEXT_CHOICES, AFTER_SENTINELS } from '../engine/rulebook.js'
import { CHECK_LABELS } from '../engine/checks.js'
import { BOARD_ORDER, END } from '../engine/stages.js'
import { outcomes } from './derive.js'
import { Stage } from './Common.jsx'
import CodePanel, { MATCHER_SOURCE } from './CodePanel.jsx'

/** A signed change against the default rulebook, or nothing when it did not move. */
function delta(base, now) {
  if (base === now) return null
  const d = now - base
  return <span className="outcome-delta">{base} → {now} ({d > 0 ? `+${d}` : d})</span>
}

const TIMES = [
  { v: '', label: 'any time' },
  { v: 'day', label: 'inside window' },
  { v: 'evening', label: 'outside window' },
]
const CHECKS = [{ v: '', label: '—' }, ...Object.keys(CHECK_LABELS).map((k) => ({ v: k, label: k }))]
const AFTERS = ['0', '30', '90', '180', '240', '1440', ...AFTER_SENTINELS]

function Locked({ rule, mark }) {
  return (
    <tr data-locked="true">
      <td className="mono">{mark}</td>
      <td style={{ minWidth: 200 }}>
        <strong>{rule.name}</strong>
        <br /><span className="faint">{rule.note}</span>
      </td>
      <td>{rule.stage}</td>
      <td className="mono">{rule.event}</td>
      <td>any</td>
      <td>—</td>
      <td className="mono">{rule.actions.join(', ') || '—'}</td>
      <td>{rule.moveTo}</td>
      <td>{rule.schedule}</td>
      <td>{String(rule.after ?? '—')}</td>
      <td>{rule.cost}</td>
      <td className="faint">locked</td>
    </tr>
  )
}

export default function Rulebook({
  rules, onChange, onReplay, onResetRules, baseline, current, baselineOutcome, currentOutcome,
  dirty, firedRule, focusRule,
}) {
  const bodyRef = useRef(null)

  // Jumping from a log entry: scroll the named row into view. The flash itself
  // is CSS keyframes keyed on data-fired, so nothing animates from state.
  useEffect(() => {
    if (!focusRule || !bodyRef.current) return
    const el = bodyRef.current.querySelector(`[data-name="${CSS.escape(focusRule)}"]`)
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focusRule])

  const set = (id, key, value) => onChange(rules.map((r) => (r.id === id ? { ...r, [key]: value } : r)))

  const move = (i, delta) => {
    const next = rules.slice()
    const t = i + delta
    if (t < 0 || t >= next.length) return
    const [row] = next.splice(i, 1)
    next.splice(t, 0, row)
    onChange(next)
  }

  const presets = [
    { label: 'turn off the night fork', apply: () => onChange(rules.map((r) => (r.id === 'r_evening' ? { ...r, off: true } : r))) },
    { label: 'make a decline cost three rungs', apply: () => onChange(rules.map((r) => (r.id === 'r_declined' ? { ...r, cost: 3 } : r))) },
    { label: 'allow ruling someone out before asking', apply: () => onChange(rules.map((r) => (r.id === 'r_out_of_area' ? { ...r, requires: null } : r))) },
    { label: 'retire instead of parking', apply: () => onChange(rules.map((r) => (r.id === 'r_not_now' ? { ...r, moveTo: 'EXHAUSTED' } : r))) },
    { label: 'let a decline end the conversation', apply: () => onChange(rules.map((r) => (r.id === 'r_declined' ? { ...r, moveTo: 'EXHAUSTED', schedule: 'none' } : r))) },
    { label: 'drop the row that honours a stated time', apply: () => onChange(rules.map((r) => (r.id === 'r_stated_time' ? { ...r, off: true } : r))) },
  ]

  const changed = BOARD_ORDER.filter((s) => (baseline[s] ?? 0) !== (current[s] ?? 0))
  const sameOutcome =
    baselineOutcome.booked === currentOutcome.booked &&
    baselineOutcome.kept === currentOutcome.kept

  return (
    <div>
      <div className="chips">
        {presets.map((p) => (
          <button key={p.label} className="chip" onClick={p.apply}>{p.label}</button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 'var(--s2)', flexWrap: 'wrap', alignItems: 'center', marginBottom: 'var(--s3)' }}>
        <button className="btn solid" onClick={onReplay}><Play size={13} strokeWidth={1.8} aria-hidden="true" /> Replay the board</button>
        <button className="btn ghost" onClick={onResetRules}><RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" /> Restore defaults</button>
        {dirty && <span className="micro faint">edited — the tally below already reflects it</span>}
      </div>

      <div className="tablewrap" ref={bodyRef}>
        <table>
          <thead>
            <tr>
              <th>#</th><th>row</th><th>stage</th><th>event</th><th>time</th>
              <th>also requires</th><th>does</th><th>then stage</th><th>then next</th>
              <th>in</th><th>extra cost</th><th>order</th>
            </tr>
          </thead>
          <tbody>
            <Locked rule={STOP_ROW} mark="↑" />
            {rules.map((r, i) => (
              <tr key={r.id} data-off={!!r.off} data-name={r.name} data-fired={firedRule === r.name || undefined}>
                <td className="mono">{i + 1}</td>
                <td style={{ minWidth: 200 }}>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!r.off}
                      onChange={(e) => set(r.id, 'off', !e.target.checked)}
                      aria-label={`enable row ${r.name}`} style={{ marginTop: 3 }} />
                    <span>
                      <strong>{r.name}</strong>
                      {r.note && <><br /><span className="faint">{r.note}</span></>}
                    </span>
                  </label>
                </td>
                <td>{r.stage}</td>
                <td className="mono">{r.event}</td>
                <td>
                  <select value={r.timeOfDay ?? ''} onChange={(e) => set(r.id, 'timeOfDay', e.target.value || null)}
                    aria-label={`time of day for ${r.name}`}>
                    {TIMES.map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}
                  </select>
                </td>
                <td>
                  <select value={r.requires ?? ''} onChange={(e) => set(r.id, 'requires', e.target.value || null)}
                    aria-label={`predicate for ${r.name}`}>
                    {CHECKS.map((c) => <option key={c.v} value={c.v}>{c.label}</option>)}
                  </select>
                </td>
                <td className="mono">{r.actions.join(', ') || '—'}</td>
                <td>
                  <select value={r.moveTo} onChange={(e) => set(r.id, 'moveTo', e.target.value)}
                    aria-label={`target stage for ${r.name}`}>
                    {STAGE_CHOICES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td>
                  <select value={r.schedule} onChange={(e) => set(r.id, 'schedule', e.target.value)}
                    aria-label={`next event for ${r.name}`}>
                    {NEXT_CHOICES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td>
                  <select value={String(r.after ?? '0')}
                    onChange={(e) => { const v = e.target.value; set(r.id, 'after', /^\d+$/.test(v) ? Number(v) : v) }}
                    aria-label={`delay for ${r.name}`}>
                    {AFTERS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td>
                  <input type="number" min="0" max="4" style={{ width: 46 }} value={r.cost}
                    aria-label={`extra cost for ${r.name}`}
                    onChange={(e) => set(r.id, 'cost', Math.max(0, Math.min(4, Number(e.target.value) || 0)))} />
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`move ${r.name} up`}>
                    <ArrowUp size={12} strokeWidth={1.9} aria-hidden="true" />
                  </button>{' '}
                  <button className="iconbtn" onClick={() => move(i, 1)} disabled={i === rules.length - 1} aria-label={`move ${r.name} down`}>
                    <ArrowDown size={12} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            <Locked rule={FALLBACK_ROW} mark="↓" />
          </tbody>
        </table>
      </div>

      <div className="outcome-panel">
        <p className="eyebrow" style={{ marginBottom: 10 }}>What these rows produce, over 120 passes</p>
        <div className="outcome-row">
          <span className="outcome-fig">
            <span className="n">{currentOutcome.booked}</span>
            <span className="k">appointments booked</span>
            {delta(baselineOutcome.booked, currentOutcome.booked)}
          </span>
          <span className="outcome-fig">
            <span className="n">{currentOutcome.kept}</span>
            <span className="k">kept</span>
            {delta(baselineOutcome.kept, currentOutcome.kept)}
          </span>
          <span className="outcome-fig">
            <span className="n">{currentOutcome.touches}</span>
            <span className="k">outreach actions</span>
            {delta(baselineOutcome.touches, currentOutcome.touches)}
          </span>
        </div>
        {sameOutcome ? (
          <p className="small muted" style={{ margin: '0 0 var(--s4)' }}>
            These rows book the same number of appointments as the default. Not every rule change is
            a revenue lever — this one moves where records end up without moving the outcome, and
            saying so is more useful than implying otherwise.
          </p>
        ) : (
          <p className="small" style={{ margin: '0 0 var(--s4)' }}>
            Same fourteen enquiries, same seed, same clock. The only difference is the rows.
          </p>
        )}
        <p className="eyebrow" style={{ marginBottom: 8 }}>And where the fourteen end up</p>
        <div style={{ marginBottom: 8 }}>
          {BOARD_ORDER.filter((s) => (current[s] ?? 0) > 0).map((s) => (
            <span key={s} style={{ display: 'inline-block', marginRight: 6, marginBottom: 6 }}>
              <Stage value={`${s} ${current[s]}`} end={END.has(s)} />
            </span>
          ))}
        </div>
        {changed.length > 0 ? (
          <p className="small" style={{ marginBottom: 0 }}>
            Different from the default rulebook at:{' '}
            {changed.map((s) => `${s} ${baseline[s] ?? 0} → ${current[s] ?? 0}`).join(' · ')}.
          </p>
        ) : (
          <p className="small faint" style={{ marginBottom: 0 }}>
            Identical to the default rulebook. Edit a row to move these numbers.
          </p>
        )}
      </div>

      <p className="note">
        The rulebook is data, not code. Order is load-bearing — the first matching row wins — which is
        why the two structural rows cannot be moved: the stop row must outrank everything, and the
        catch-all must stay reachable by anything no one anticipated. The cost column is extra weight
        only; a dial always consumes one rung, so no edit here can make calling free.
      </p>

      <CodePanel
        summary="Show the code shape — the matcher"
        code={MATCHER_SOURCE}
        caption="This is the running matcher, not an excerpt. Synthetic rules, real architecture."
      />
    </div>
  )
}
