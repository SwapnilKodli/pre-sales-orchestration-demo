import React from 'react'
import CodePanel from './CodePanel.jsx'

/**
 * The parts of the work that a working demo cannot show: what broke, what the
 * breakage taught, and what the architecture still does not solve.
 *
 * Every incident here is described at the level of mechanism. No employer,
 * client, product name, identifier or rule text appears — the failure is the
 * transferable part, and the specifics are not mine to publish.
 */

const PRODUCTION = [
  {
    title: 'The idempotency key that discarded every outcome',
    symptom:
      'Call outcomes were fetched, deduped against a key built from the telephony platform’s own call identifier, and stored. Almost none were stored.',
    cause:
      'The platform reuses that identifier across retry attempts of the same call. The key was therefore unique per lead-and-campaign, not per event, so every outcome after the first looked like a duplicate and was dropped.',
    cost:
      'Silent for weeks. Worse than the lost data: every diagnostic run before the fix was measured on a pipeline that was throwing away its own results, so the numbers those runs produced were confidently wrong.',
    lesson:
      'An idempotency key must be unique per EVENT, never per entity — and a dedupe path needs a counter, because “dropped as duplicate” and “nothing arrived” are indistinguishable without one.',
  },
  {
    title: 'The closed loop that held leads perfectly still',
    symptom:
      'Around seventy leads sat in a retry state. Each was correctly scheduled. None was ever contacted again.',
    cause:
      'The retry state’s handler rescheduled the same retry state. A closed loop: valid next action, no exit.',
    cost:
      'The system’s central invariant — no live lead without a next action — passed the entire time. Every one of them had a next action. It simply never advanced them.',
    lesson:
      'Liveness is not progress. An invariant that checks a field is populated does not check that the value is changing. Assert on movement, not on presence.',
  },
  {
    title: 'The template that did not exist',
    symptom:
      'Five rules that sent a particular message stopped having any effect. Nothing errored.',
    cause:
      'The template had never been approved on the messaging provider. The send failed; the connector caught the failure, recorded it, and let the lead continue — exactly as designed, so the lead kept moving and no one noticed the message was missing.',
    cost:
      'Weeks of a cadence quietly missing one of its steps.',
    lesson:
      'Fail closed beats fail quiet. A connector that must never raise into the decision core still has to surface — recording a failure where only a log sees it is the same as swallowing it.',
  },
  {
    title: 'The watchdog that overruled a human five times',
    symptom:
      'An operator restarted the system. It stopped again. They restarted it. It stopped again. Five times.',
    cause:
      'A watchdog finding stayed live after the condition that raised it had passed, and the automated stop had no notion of a human decision being newer than itself.',
    cost:
      'Trust. An operator who cannot tell whether the machine is stopped because of a real condition or a stale one stops using the control.',
    lesson:
      'An automated stop must expire, and must defer to a more recent human decision. Automation that argues with an operator gets switched off entirely — and then it is protecting nothing.',
  },
]

const HERE = [
  {
    title: 'Pacing was bypassable by editing a table',
    found: 'Found here, by the fuzzer — 500 randomly mutated rulebooks.',
    symptom:
      'One record dialled three times in a day against a cap of two.',
    cause:
      'Per-day pacing counted ladder charges, and the charge came from the rule row. A row with cost 0 that still dialled made calling free, so the cap silently stopped existing.',
    lesson:
      'The guarantee was procedural — it relied on a convention that dialling rows carry a cost — when it needed to be structural. The dial now consumes a rung in the executor; a row’s cost is extra weight on top, and no edit to the table can reach it.',
  },
  {
    title: 'The guard refused the system’s own approved fact',
    found: 'Found here, by a property test over 20,000 generated drafts.',
    symptom:
      'Asked whether a lesson could be rescheduled, the assistant aborted its own answer.',
    cause:
      'One approved value in the fact sheet legitimately contains the word “free”. The commitment guard matched it and refused to send a fact the deterministic plane had itself retrieved.',
    lesson:
      'Over-blocking is not the safe failure it looks like: a guard that refuses correct answers gets switched off, and then it guards nothing. The fix grounds a commitment against the whole retrieved value rather than the word — because word-level grounding would have let an injected “free” straight through, which now has its own regression test.',
  },
]

const PRINCIPLES = [
  {
    rule: 'The model proposes. Code decides.',
    from:
      'A model returning one token from a closed set is a proposal; the set is checked in code, and an invented token is a refusal rather than a new behaviour. It never sends, schedules, or moves a stage.',
  },
  {
    rule: 'Fail closed, never fail quiet.',
    from: 'The template that did not exist. Silence is the failure mode that survives longest.',
  },
  {
    rule: 'Liveness is not progress.',
    from: 'The closed loop. Seventy leads satisfied the invariant and went nowhere.',
  },
  {
    rule: 'Unknown is not a pass.',
    from:
      'A fact no one asked about is not a yes. The booking gate drops to its cheaper tier on any unknown, because a wrong cautious call costs one call and a wrong confident one costs a vehicle and an afternoon.',
  },
  {
    rule: 'Structural beats procedural.',
    from:
      'The pacing bypass. If a guarantee depends on everyone remembering something, it is not a guarantee — it is a habit with good luck.',
  },
  {
    rule: 'Three states, no fourth.',
    from:
      'Every lead is qualified, disqualified, or in the funnel with a next touch scheduled. There is no quiet fourth state where records go to be forgotten, because that is where they actually go when it exists.',
  },
]

function Incident({ item, index }) {
  return (
    <div className="incident">
      <p className="incident-n mono">{String(index + 1).padStart(2, '0')}</p>
      <div>
        <h3>{item.title}</h3>
        {item.found && <p className="micro faint" style={{ marginBottom: 8 }}>{item.found}</p>}
        <dl className="incident-dl">
          <dt>Symptom</dt><dd>{item.symptom}</dd>
          <dt>Cause</dt><dd>{item.cause}</dd>
          {item.cost && <><dt>Cost</dt><dd>{item.cost}</dd></>}
          <dt>What it changed</dt><dd>{item.lesson}</dd>
        </dl>
      </div>
    </div>
  )
}

export default function Reflection() {
  return (
    <>
      <section style={{ paddingTop: 'var(--s8)' }}>
        <p className="eyebrow">What broke</p>
        <h2 style={{ marginBottom: 'var(--s3)' }}>Six failures, and what each one cost</h2>
        <p className="small muted" style={{ maxWidth: '66ch', marginBottom: 'var(--s6)' }}>
          Four from the production system this demo reconstructs, described at the level of
          mechanism. Two from this repository, found by the test suite you can run yourself — the
          fixes for both are in the commit history. Every one of them was silence rather than a
          crash, which is the pattern worth internalising: the failures that survive longest are the
          ones that look like nothing happening.
        </p>

        <p className="eyebrow">In production</p>
        <div className="incidents">
          {PRODUCTION.map((it, i) => <Incident key={it.title} item={it} index={i} />)}
        </div>

        <p className="eyebrow" style={{ marginTop: 'var(--s6)' }}>Here, by the suite</p>
        <div className="incidents">
          {HERE.map((it, i) => <Incident key={it.title} item={it} index={i + PRODUCTION.length} />)}
        </div>

        <CodePanel
          summary="Show the code shape — the invariant that catches the pacing bypass"
          code={`// per-day pacing: count real dials, not ladder charges — a decline costs
// an extra rung, so charges per day legitimately exceed the dial cap.
for (const r of w.records) {
  const byDay = new Map()
  for (const h of r.history) {
    if (h.kind !== 'action' || !h.text.startsWith('Call placed')) continue
    const d = Math.floor(h.at / DAY)
    byDay.set(d, (byDay.get(d) ?? 0) + 1)
  }
  for (const [d, n] of byDay) {
    assert.ok(n <= LADDER_PER_DAY,
      \`\${label}: \${r.id} dialled \${n} times on day \${d} (cap \${LADDER_PER_DAY})\`)
  }
}`}
          caption="From the running stress suite. It asserts after every pass, not only at the end — a violation that is later repaired still happened."
        />
      </section>

      <section style={{ paddingTop: 'var(--s8)' }}>
        <p className="eyebrow">Principles</p>
        <h2 style={{ marginBottom: 'var(--s3)' }}>Six rules, each bought with an incident</h2>
        <p className="small muted" style={{ maxWidth: '66ch', marginBottom: 'var(--s5)' }}>
          None of these are opinions I arrived at by reading. Each one is the residue of something
          that went wrong.
        </p>
        <ol className="principles">
          {PRINCIPLES.map((p) => (
            <li key={p.rule}>
              <strong>{p.rule}</strong>
              <span>{p.from}</span>
            </li>
          ))}
        </ol>
      </section>

      <section style={{ paddingTop: 'var(--s8)' }}>
        <p className="eyebrow">Limits</p>
        <h2 style={{ marginBottom: 'var(--s3)' }}>What this architecture does not solve</h2>
        <div className="callout" style={{ marginTop: 'var(--s4)' }}>
          <p>
            Coverage has to be modelled in advance, so a question outside the fact sheet becomes an
            aborted message rather than an answer — safe, but it caps how far the conversational
            surface can stretch without a person extending the sheet. Ordered rules are legible at
            sixteen rows and get harder to reason about as the table grows, because the meaning of a
            row depends on every row above it; past a certain size you want conflict detection, and
            there isn’t any. The store-as-scheduler is one indexed column, which is right at
            thousands of records and wrong at millions — it does not fan out. A fixed seed proves
            the run is deterministic, which is not the same as proving it is correct.
          </p>
          <p style={{ marginBottom: 0 }}>
            And the hardest one, which no amount of engineering inside the system can reach: it
            cannot tell whether a refusal was <em>right</em>. A lead the machine disqualified never
            reaches a human, so it never produces an outcome to learn from. Every quality signal
            available is measured downstream of the machine’s own gate, which means the most
            expensive failure — the good lead it quietly killed — is the one failure the data is
            structurally incapable of showing. Closing that needs a label from outside the funnel,
            not a cleverer model inside it.
          </p>
        </div>
      </section>
    </>
  )
}
