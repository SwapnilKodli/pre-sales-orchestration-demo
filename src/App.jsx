import React, { useMemo, useState } from 'react'
import { Section, HonestyLabel } from './components/Common.jsx'
import ArchitectureDiagram from './components/ArchitectureDiagram.jsx'
import LeadBoard from './components/LeadBoard.jsx'
import RulebookEditor from './components/RulebookEditor.jsx'
import TwoPlane from './components/TwoPlane.jsx'
import { buildWorld } from './engine/seed.js'
import { DEFAULT_RULES } from './engine/rulebook.js'
import { step, runMany, boardCounts, nextDue } from './engine/simulator.js'

const SEED = 20310303

/**
 * A replay is a fixed budget of passes, not "run until nothing is left". A
 * snapshot mid-flight is the honest comparison: it shows where records ARE,
 * including the ones deliberately parked with a wake weeks away.
 */
const REPLAY_PASSES = 120

function fresh() {
  const w = buildWorld(SEED)
  w.unmatched = 0
  return w
}

/** The default rulebook's own outcome, computed once, as the comparison point. */
function baselineCounts() {
  return boardCounts(runMany(fresh(), DEFAULT_RULES, REPLAY_PASSES))
}

export default function App() {
  const [world, setWorld] = useState(fresh)
  const [rules, setRules] = useState(DEFAULT_RULES)
  const [dirty, setDirty] = useState(false)
  const baseline = useMemo(baselineCounts, [])

  const canStep = nextDue(world) !== null

  const onStep = () => setWorld((w) => step(w, rules).world)
  const onRun = (n) => setWorld((w) => runMany(w, rules, n))
  const onReset = () => setWorld(fresh())

  const onChangeRules = (next) => {
    setRules(next)
    setDirty(true)
  }

  const onReplay = () => {
    setWorld(runMany(fresh(), rules, REPLAY_PASSES))
    setDirty(false)
  }

  const onResetRules = () => {
    setRules(DEFAULT_RULES)
    setWorld(runMany(fresh(), DEFAULT_RULES, REPLAY_PASSES))
    setDirty(false)
  }

  /**
   * The rulebook comparison is a like-for-like replay of the SAME budget under
   * the current rows — never the live board's own pass count, which would
   * compare a 40-pass snapshot against a 120-pass baseline and read as a
   * behaviour change that is really just a different amount of elapsed time.
   */
  const replayCounts = useMemo(
    () => boardCounts(runMany(fresh(), rules, REPLAY_PASSES)),
    [rules],
  )

  return (
    <>
      <header className="hero">
        <div className="shell">
          <div className="rule" />
          <p className="eyebrow">Demonstration build · reconstructed architecture</p>
          <h1>Autonomous Pre-Sales Orchestration</h1>
          <p className="hero-thesis">
            An enquiry arrives, and a machine carries it to a booked appointment — deciding when to
            call, when to stay quiet, when to give up, and when to say nothing at all, without a
            person in the loop.
          </p>
        </div>
      </header>

      <Section eyebrow="What this replaced" title="Fifteen to twenty people, per client">
        <p className="lede" style={{ marginBottom: 22 }}>
          This pipeline traditionally required 15–20 people per client. The demo runs it with none.
        </p>
        <div className="stat-row">
          <div className="stat">
            <span className="n">1</span>
            <span className="k">record store</span>
          </div>
          <div className="stat">
            <span className="n">16</span>
            <span className="k">rules, held as data</span>
          </div>
          <div className="stat">
            <span className="n">12</span>
            <span className="k">stages in the machine</span>
          </div>
          <div className="stat">
            <span className="n">0</span>
            <span className="k">people in the loop</span>
          </div>
        </div>
      </Section>

      <Section eyebrow="What it does" title="A queue, a rulebook, and a gate">
        <div className="two-col">
          <div>
            <p>
              Every enquiry is one record with one column that matters: <em>when to look at this
              next</em>. A loop takes whichever record is due soonest, finds the first rule whose
              conditions hold, and does what that rule says — place a call, send a message, ask one
              qualifying question, hold a slot, or wait.
            </p>
            <p>
              A call goes out on one pass. Its outcome comes back a few passes later, re-enters
              through the same door, and moves the record on. No one presses anything in between.
            </p>
          </div>
          <div>
            <p>
              The rules are rows in a table, not branches in code, so changing what the system does
              is an edit rather than a release. Whether an outreach may legally leave the building
              is decided somewhere else again, by a gate that treats every uncertain answer as a no.
            </p>
            <p>
              And a language model is allowed to write the sentences — but never to decide the
              moment, the channel, or what is true.
            </p>
          </div>
        </div>
      </Section>

      <Section
        eyebrow="Architecture"
        title="Who is allowed to decide what"
        lede="Four planes. The record store holds the queue, the decision core reads the rulebook, the safety gate decides whether anything may leave, and the language plane is handed facts and hands back words."
      >
        <ArchitectureDiagram />
      </Section>

      <Section
        eyebrow="Live demo · 1 of 3"
        title="The board"
        lede="Fourteen synthetic enquiries to a driving school, moving through the state machine. You drive the clock."
      >
        <div style={{ marginBottom: 22 }}>
          <HonestyLabel />
        </div>
        <LeadBoard
          world={world}
          onStep={onStep}
          onRun={onRun}
          onReset={onReset}
          canStep={canStep}
        />
      </Section>

      <Section
        eyebrow="Live demo · 2 of 3"
        title="The rulebook"
        lede="Edit a row, replay from the start, and watch where the fourteen records end up instead."
      >
        <RulebookEditor
          rules={rules}
          onChange={onChangeRules}
          onReplay={onReplay}
          onResetRules={onResetRules}
          baseline={baseline}
          current={replayCounts}
          dirty={dirty}
        />
      </Section>

      <Section
        eyebrow="Live demo · 3 of 3"
        title="The two-plane boundary"
        lede="Send the assistant something hostile, or ask it something the fact sheet cannot answer. Watch where it stops."
      >
        <TwoPlane now={world.now} />
      </Section>

      <Section eyebrow="The engineering decision">
        <div className="callout">
          <h3>Why separate the language plane from the control plane?</h3>
          <p>
            A model that both retrieves and phrases will eventually state something plausible and
            wrong. Constraining it to phrase only facts the deterministic plane supplied makes
            ungrounded claims structurally impossible rather than statistically unlikely.
          </p>
          <div className="tradeoff">
            <p className="eyebrow" style={{ marginBottom: 8 }}>The trade-off</p>
            <p style={{ marginBottom: 0 }}>
              Every fact the system might need must be modelled in advance. The assistant cannot
              improvise, so coverage gaps surface as aborted messages rather than as confident
              errors. You trade a smooth answer you cannot trust for a visible gap you can fix.
            </p>
          </div>
        </div>
      </Section>

      <Section eyebrow="Technical depth" title="Stack and the choices that mattered">
        <div className="two-col">
          <div>
            <p className="eyebrow">Stack</p>
            <ul className="bullets">
              <li>React and Vite. One extra runtime dependency, for icons.</li>
              <li>
                No backend, no API calls, no keys. The simulation, the rulebook and the guards all
                run in the page, and the page issues zero network requests — the fonts are bundled
                with it.
              </li>
              <li>
                All data is generated at runtime from a fixed seed, so every run of the board tells
                the same story. Nothing is committed as data.
              </li>
              <li>Deployed as static files from a build step in CI.</li>
            </ul>
          </div>
          <div>
            <p className="eyebrow">Choices</p>
            <ul className="bullets">
              <li>
                <strong>The store is the scheduler.</strong> One indexed due-at column instead of a
                queue. Fewer moving parts, and a record's whole future is legible in its own row —
                at the cost of fan-out, which this volume does not need.
              </li>
              <li>
                <strong>Ordered rows, first match wins.</strong> Ordering is load-bearing, which is
                a real hazard: a row moved is a behaviour change with no diff in the code. The two
                rows where position <em>is</em> the guarantee are locked in place.
              </li>
              <li>
                <strong>A dial always costs a rung.</strong> The executor records it, never the
                channel adapter and never the rule row — so one attempt cannot be counted twice, and
                no edit to the rulebook can make calling free. The row's cost is extra weight on top.
              </li>
              <li>
                <strong>Unknown is not a pass.</strong> The booking gate treats a fact no one asked
                about as unsatisfied, and drops to the cheaper tier.
              </li>
              <li>
                <strong>Every uncertain answer blocks.</strong> An unreadable switch, an
                unrecognised channel, a predicate that does not exist — all resolve to “do not
                contact”.
              </li>
            </ul>
          </div>
        </div>
      </Section>

      <Section eyebrow="Results" title="What the production system is">
        <p className="lede" style={{ marginBottom: 22 }}>
          In production: ~30,000 lines, 43 test suites / ~2,600 assertions, a 78-row rulebook held
          as data. This demo reconstructs the architecture on synthetic data.
        </p>
        <div className="stat-row">
          <div className="stat">
            <span className="n">~30k</span>
            <span className="k">lines</span>
          </div>
          <div className="stat">
            <span className="n">43</span>
            <span className="k">test suites</span>
          </div>
          <div className="stat">
            <span className="n">~2,600</span>
            <span className="k">assertions</span>
          </div>
          <div className="stat">
            <span className="n">78</span>
            <span className="k">rulebook rows</span>
          </div>
        </div>
        <div style={{ marginTop: 22 }}>
          <HonestyLabel />
        </div>
      </Section>

      <footer>
        <div className="shell">
          <p style={{ marginBottom: 6 }}>
            Autonomous Pre-Sales Orchestration — demonstration build.
          </p>
          <p style={{ marginBottom: 0 }}>
            Northwind Driving School is invented for this page. All names, numbers, localities and
            outcomes are synthetic and generated in the browser from a fixed seed.
          </p>
        </div>
      </footer>
    </>
  )
}
