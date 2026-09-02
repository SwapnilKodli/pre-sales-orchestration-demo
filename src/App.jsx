import React, { useEffect, useMemo, useRef, useState } from 'react'
import { SkipForward, Play, RotateCcw } from 'lucide-react'
import { HonestyLabel, Readout, Stage, Meter, CountUp } from './components/Common.jsx'
import Timeline from './components/Timeline.jsx'
import Inspector from './components/Inspector.jsx'
import ArchMap from './components/ArchMap.jsx'
import Pipeline from './components/Pipeline.jsx'
import Rulebook from './components/Rulebook.jsx'
import Reflection from './components/Reflection.jsx'
import { buildWorld } from './engine/seed.js'
import { DEFAULT_RULES } from './engine/rulebook.js'
import { step, runMany, boardCounts, nextDue } from './engine/simulator.js'
import { fmt, fmtShort } from './engine/clock.js'
import { CEILING_PER_HOUR, callsInLastHour } from './engine/safety.js'
import { LADDER_TOTAL, attemptsSpent } from './engine/checks.js'
import { END, BOARD_ORDER, Stage as S } from './engine/stages.js'
import { census, outcomes, humanHours, gapLabel, MINUTES_PER_TOUCH } from './components/derive.js'

const SEED = 20310303

const VIEWS = [['timeline', 'Timeline'], ['list', 'Records'], ['map', 'Architecture']]

/**
 * A replay is a fixed budget of passes, not "run until nothing is left". A
 * snapshot mid-flight is the honest comparison: it shows where records ARE,
 * including the ones deliberately parked with a wake weeks away.
 */
const REPLAY_PASSES = 120

/**
 * The console never opens empty. A blank first frame is the worst possible
 * first impression for a demo whose whole claim is that it runs, so it boots
 * mid-run at an interesting state and Reset goes back to zero for anyone who
 * wants to watch it from the beginning.
 */
const BOOT_PASSES = 40

function blank() {
  const w = buildWorld(SEED)
  w.unmatched = 0
  return w
}
const booted = (rules) => runMany(blank(), rules, BOOT_PASSES)

export default function App() {
  const [world, setWorld] = useState(() => booted(DEFAULT_RULES))
  const [rules, setRules] = useState(DEFAULT_RULES)
  const [dirty, setDirty] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [view, setView] = useState('timeline')
  const tabRefs = useRef({})
  const [focusRule, setFocusRule] = useState(null)
  const rulebookRef = useRef(null)

  const baseline = useMemo(() => boardCounts(runMany(blank(), DEFAULT_RULES, REPLAY_PASSES)), [])
  const replayWorld = useMemo(() => runMany(blank(), rules, REPLAY_PASSES), [rules])
  const replayCounts = useMemo(() => boardCounts(replayWorld), [replayWorld])
  const baselineOutcome = useMemo(() => outcomes(runMany(blank(), DEFAULT_RULES, REPLAY_PASSES)), [])
  const replayOutcome = useMemo(() => outcomes(replayWorld), [replayWorld])

  const canStep = nextDue(world) !== null
  const counts = boardCounts(world)
  const o = outcomes(world)
  const selected = world.records.find((r) => r.id === selectedId) ?? null
  const firedRule = world.feed[0]
    ? world.records.find((r) => r.id === world.feed[0].id)?.history
      .filter((h) => h.at === world.feed[0].at && h.rule)
      .slice(-1)[0]?.rule ?? null
    : null

  // Pressing Step changes the board and says nothing. One polite live region
  // carries what the pass did, so the control is usable without sight of it.
  const announcement = world.feed[0]
    ? `Pass ${world.steps}. ${world.feed[0].line}`
    : 'Run reset. No passes yet.'

  const jumpToRule = (name) => {
    setFocusRule(name)
    rulebookRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Clear the focus flag once the jump has happened, so re-clicking the same
  // row scrolls again rather than being swallowed as an unchanged prop.
  useEffect(() => {
    if (!focusRule) return undefined
    const t = setTimeout(() => setFocusRule(null), 700)
    return () => clearTimeout(t)
  }, [focusRule])

  return (
    <>
      <a className="skip" href="#console-panel">Skip to the console</a>
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
      <div className="topbar">
        <span className="topbar-id">
          Autonomous Pre-Sales Orchestration <span>· demonstration build</span>
        </span>
        <span className="topbar-spacer" />
        <div className="topbar-meters">
          <Readout k="clock" v={fmt(world.now)} />
          <Readout k="pass" v={world.steps} />
          <span className="readout">
            <span className="k">ceiling</span>
            <Meter used={callsInLastHour(world, world.now)} total={CEILING_PER_HOUR}
              label={`${callsInLastHour(world, world.now)} of ${CEILING_PER_HOUR} calls this hour`} />
          </span>
        </div>
        <div className="transport">
          <button data-primary="true" onClick={() => setWorld((w) => step(w, rules).world)} disabled={!canStep}>
            <SkipForward size={13} strokeWidth={1.8} aria-hidden="true" /> Step
          </button>
          <button onClick={() => setWorld((w) => runMany(w, rules, 40))} disabled={!canStep}>
            <Play size={13} strokeWidth={1.8} aria-hidden="true" /> Run 40
          </button>
          <button onClick={() => { setWorld(blank()); setSelectedId(null) }}>
            <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" /> Reset
          </button>
        </div>
      </div>

      <main className="shell">
        <header className="hero">
          <div className="rule" />
          <h1>Autonomous Pre-Sales Orchestration</h1>
          <p className="thesis">
            An enquiry arrives, and a machine carries it to a booked appointment — deciding when to
            call, when to stay quiet, when to give up, and when to say nothing at all, without a
            person in the loop.
          </p>
          <p className="lede-claim">
            Zero human minutes from enquiry to booked appointment. On the production system this
            reconstructs, analysis of 2,050 recorded calls identified the two behaviours that most
            raise site-visit commitment — one of them is a rulebook row below; the other is
            deliberately out of scope here, because it is a commercial commitment, and commercial
            commitments are facts rather than phrasing.
          </p>
          <p className="small muted" style={{ maxWidth: '54ch', marginTop: 'var(--s4)', marginBottom: 0 }}>
            I designed and built this system, and it runs in production. What follows is a
            reconstruction of its architecture on synthetic data — the demo is a rebuild, the
            thinking behind it is not.
          </p>
        </header>

        {/* ── the machine stays, the argument scrolls ─────────────────── */}
        <div className="console-wrap">
          <div className="console">
            <div className="console-head">
              <div className="tabs" role="tablist" aria-label="console view">
                {VIEWS.map(([id, label], i) => (
                  <button
                    key={id}
                    ref={(el) => { tabRefs.current[id] = el }}
                    id={`tab-${id}`}
                    role="tab"
                    aria-selected={view === id}
                    aria-controls="console-panel"
                    /* roving tabindex: one stop for the whole group, arrows move
                       between tabs — the pattern a screen reader expects when it
                       is told these are tabs */
                    tabIndex={view === id ? 0 : -1}
                    onClick={() => setView(id)}
                    onKeyDown={(ev) => {
                      const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0
                      if (!d) return
                      ev.preventDefault()
                      const next = VIEWS[(i + d + VIEWS.length) % VIEWS.length][0]
                      setView(next)
                      tabRefs.current[next]?.focus()
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="topbar-spacer" />
              <span className="micro mono outcome-inline">
                <strong>{o.enquiries}</strong> enquiries · <strong>{o.booked}</strong> booked ·{' '}
                <strong>{o.kept}</strong> kept · <strong>0</strong> human minutes
              </span>
            </div>

            <div className="console-body">
              <div
                className="console-main"
                id="console-panel"
                role="tabpanel"
                aria-labelledby={`tab-${view}`}
                tabIndex={-1}
              >
                {view === 'timeline' && (
                  <Timeline world={world} selectedId={selectedId} onSelect={setSelectedId} />
                )}
                {view === 'list' && (
                  <div className="rows">
                    {world.records.map((r) => (
                      <button key={r.id} className="row" data-sel={r.id === selectedId}
                        onClick={() => setSelectedId(r.id)}>
                        <span>
                          <span className="row-name">{r.name}</span>{' '}
                          <span className="row-sub">{r.id}</span>
                          <br />
                          <span className="row-sub">
                            {r.nextAction === 'none'
                              ? 'no further action — end stage'
                              : `${r.nextAction} · ${fmtShort(r.nextActionAt)}`}
                            {'  '}
                            <Meter used={attemptsSpent(r)} total={LADDER_TOTAL} />
                          </span>
                        </span>
                        <Stage value={r.stage} end={END.has(r.stage)} done={r.stage === S.ATTENDED} />
                      </button>
                    ))}
                  </div>
                )}
                {view === 'map' && <ArchMap world={world} />}
              </div>

              <div className="console-side">
                <Inspector world={world} record={selected} onJumpToRule={jumpToRule} />
                <div className="feed">
                  {world.feed.length === 0 && <div className="faint">press Step to run a pass</div>}
                  {world.feed.slice(0, 8).map((f, i) => (
                    <div key={i}>{fmtShort(f.at)} — {f.line}</div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="commentary">
            <section>
              <p className="eyebrow">What you are looking at</p>
              <h2>A queue, a rulebook, and a gate</h2>
              <p>
                Every enquiry is one record with one column that matters: <em>when to look at this
                next</em>. A loop takes whichever record is due soonest, finds the first rule whose
                conditions hold, and does what that rule says.
              </p>
              <p>
                There is no timer. Each pass advances the clock to the next scheduled moment and
                processes exactly one record, so the same seed always produces the same run.
              </p>
              <HonestyLabel />
            </section>

            <section>
              <p className="eyebrow">What it changes</p>
              <h2>The work it did instead of a person</h2>
              <div className="stat-strip">
                <div className="stat"><span className="n"><CountUp to={o.booked} /></span><span className="k">appointments booked</span></div>
                <div className="stat"><span className="n"><CountUp to={o.kept} /></span><span className="k">kept</span></div>
                <div className="stat"><span className="n"><CountUp to={o.touches} /></span><span className="k">outreach actions</span></div>
                <div className="stat"><span className="n">0</span><span className="k">human minutes</span></div>
              </div>
              <p className="small" style={{ marginTop: 'var(--s3)' }}>
                Those {o.touches} outreach actions are counted from this run. At{' '}
                {MINUTES_PER_TOUCH} minutes of human attention each — dialling, waiting, writing the
                note — that is <strong>{humanHours(o.humanMinutes)}</strong> of somebody’s day. The
                three minutes is the only assumed number on this page; everything it multiplies was
                counted.
              </p>
            </section>

            <section>
              <p className="eyebrow">Speed to first touch</p>
              <h2>
                {o.contacted === 0
                  ? 'Nothing contacted yet'
                  : o.medianFirstTouch < 1
                    ? 'Contacted the minute they arrived'
                    : `${gapLabel(o.medianFirstTouch)} to first contact`}
              </h2>
              <p className="small">
                {o.contacted} of {o.enquiries} enquiries have been contacted so far. The median gap
                between an enquiry arriving and the first outreach going out is{' '}
                <strong>{gapLabel(o.medianFirstTouch)}</strong> — this is the number the whole
                category sells on, and it is measured here rather than claimed.
              </p>
              <p className="small" style={{ marginBottom: 0 }}>
                The slowest was <strong>{gapLabel(o.slowestFirstTouch)}</strong>, and that is the
                safety gate rather than a delay: the enquiry arrived after the contact window closed,
                so the call was queued for the morning instead of being placed at night. Speed is
                worth having right up to the point where it becomes a call somebody did not consent
                to receive.
              </p>
            </section>

            <section>
              <p className="eyebrow">Read the timeline</p>
              <h2>Time is the axis</h2>
              <p className="small">
                One lane per record. Shaded bands are hours outside the contact window, when nothing
                may dial — the gaps are the safety gate doing its job. A hollow ring is work already
                scheduled; an arrow at the right edge is a record parked with a wake so far out it
                sits beyond this view.
              </p>
              <p className="small">
                Refusals are drawn the same way everywhere on this page: inverted. Black means the
                system said no.
              </p>
            </section>

            <section>
              <p className="eyebrow">Where the numbers are</p>
              <h2>Current standing</h2>
              <div>
                {BOARD_ORDER.filter((s) => counts[s] > 0).map((s) => (
                  <span key={s} style={{ display: 'inline-block', marginRight: 6, marginBottom: 6 }}>
                    <Stage value={`${s} ${counts[s]}`} end={END.has(s)} />
                  </span>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* ── the centrepiece ──────────────────────────────────────────── */}
        <section style={{ paddingTop: 'var(--s8)' }}>
          <p className="eyebrow">The boundary</p>
          <h2 style={{ marginBottom: 'var(--s3)' }}>A model may phrase a fact. It may never source one.</h2>
          <p className="small muted" style={{ maxWidth: '62ch', marginBottom: 'var(--s5)' }}>
            Send the assistant something hostile, or ask it something the fact sheet cannot answer.
            Watch where it stops.
          </p>
          <Pipeline now={world.now} />
        </section>

        {/* ── the rulebook ─────────────────────────────────────────────── */}
        <section ref={rulebookRef} style={{ paddingTop: 'var(--s8)' }}>
          <p className="eyebrow">Behaviour as data</p>
          <h2 style={{ marginBottom: 'var(--s3)' }}>The rulebook</h2>
          <p className="small muted" style={{ maxWidth: '62ch', marginBottom: 'var(--s5)' }}>
            Edit a row, reorder it, or switch it off. Replay the board and watch where the fourteen
            records land instead.
          </p>
          <Rulebook
            rules={rules}
            onChange={(next) => { setRules(next); setDirty(true) }}
            onReplay={() => { setWorld(runMany(blank(), rules, REPLAY_PASSES)); setDirty(false) }}
            onResetRules={() => { setRules(DEFAULT_RULES); setWorld(booted(DEFAULT_RULES)); setDirty(false) }}
            baseline={baseline}
            current={replayCounts}
            baselineOutcome={baselineOutcome}
            currentOutcome={replayOutcome}
            dirty={dirty}
            firedRule={firedRule}
            focusRule={focusRule}
          />
        </section>

        {/* ── the decision ─────────────────────────────────────────────── */}
        <section style={{ paddingTop: 'var(--s8)' }}>
          <p className="eyebrow">The engineering decision</p>
          <div className="callout" style={{ marginTop: 'var(--s4)' }}>
            <h3>Why separate the language plane from the control plane?</h3>
            <p>
              A model that both retrieves and phrases will eventually state something plausible and
              wrong. Constraining it to phrase only facts the deterministic plane supplied makes
              ungrounded claims structurally impossible rather than statistically unlikely.
            </p>
            <div className="tradeoff">
              <p className="eyebrow" style={{ marginBottom: 6 }}>The trade-off</p>
              <p style={{ marginBottom: 0 }}>
                Every fact the system might need must be modelled in advance. The assistant cannot
                improvise, so coverage gaps surface as aborted messages rather than as confident
                errors. You trade a smooth answer you cannot trust for a visible gap you can fix.
              </p>
            </div>
          </div>
        </section>

        <Reflection />

        <section style={{ paddingTop: 'var(--s8)' }}>
          <p className="eyebrow">Results</p>
          <h2 style={{ marginBottom: 'var(--s4)' }}>What the production system is</h2>
          <p className="small muted" style={{ maxWidth: '64ch' }}>
            The system I built runs to ~30,000 lines, 43 test suites / ~2,600 assertions, and a
            78-row rulebook held as data. This demo reconstructs its architecture on synthetic data
            and holds it with 39 stress tests over determinism, the gate invariants, 500 fuzzed
            rulebooks and an adversarial inbound corpus.
          </p>
          <div style={{ marginTop: 'var(--s4)', maxWidth: 520 }}><HonestyLabel /></div>
        </section>
      </main>

      <footer>
        <div className="shell">
          <p style={{ marginBottom: 4 }}>Autonomous Pre-Sales Orchestration — demonstration build.</p>
          <p style={{ marginBottom: 0 }}>
            Northwind Driving School is invented for this page. All names, numbers, localities and
            outcomes are synthetic and generated in the browser from a fixed seed.
          </p>
        </div>
      </footer>
    </>
  )
}
