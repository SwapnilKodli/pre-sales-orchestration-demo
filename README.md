# Autonomous Pre-Sales Orchestration — demonstration build

**Browser-based reconstruction of Project NOBODY**, an autonomous pre-sales orchestration system I designed during my Revspot internship. In this synthetic demonstration, an enquiry arrives, and a machine
carries it to a booked appointment — deciding when to call, when to stay quiet, when to give up, and
when to say nothing at all, with no person in the loop.

This repository is a reconstruction of its architecture, rebuilt from scratch on synthetic data and
running entirely in the browser. The demo is a rebuild. The thinking is not.

The simulation demonstrates a path from enquiry to booked appointment without human orchestration; it does not establish production-wide automation or adoption. On the production system this reconstructs,
analysis of recorded calls investigated behaviours associated with site-visit
commitment — one of them is a rulebook row here; the other is deliberately out of scope, because it
is a commercial commitment, and commercial commitments are facts rather than phrasing.

Everything the page counts is counted from the run: appointments booked, appointments kept, outreach
actions, and the median gap between an enquiry arriving and first contact. Editing a rulebook row
and replaying shows what those rows *produce*, not only where records end up — the same mechanic,
read as a business lever. The one assumed number anywhere is three minutes of human attention per
outreach, and it is labelled as an assumption where it is used.

> **Demonstration build.** Synthetic data throughout; no production data, client information, or
> proprietary logic. Reconstructed to show the architecture.

## What it demonstrates

Three interactive pieces, on an invented driving school that books trial lessons from web-form
enquiries and qualifies on licence status, preferred timing, and location within a service radius:

1. **The board** — fourteen synthetic enquiries moving through a twelve-stage machine. You drive
   the clock: each pass advances to the next scheduled moment and processes exactly one record.
   Every record's log shows every transition, its timestamp, and the row that fired.
2. **The rulebook** — sixteen editable rows plus two locked structural rows. Edit one, replay from
   the start, and the tally moves. Behaviour is data; changing it is an edit, not a release.
3. **The two-plane boundary** — a deterministic plane that owns timing, permission and facts, and a
   language plane that owns only phrasing. Try a prompt injection, or ask for a figure the fact
   sheet does not carry, and watch where it stops.

## Architecture

```
src/engine/
  stages.js         the state machine: stages, the three named sets, the guard sets
  rulebook.js       behaviour as ordered data rows; two locked structural rows
  checks.js         the named predicates, the finite call ladder, the facts floor
  safety.js         the gate: may we contact this person, on this channel, now?
  clock.js          the one clock, the contact window, the scheduling sentinels
  simulator.js      the loop and the executor — match, gate, fire, move, schedule
  knowledge.js      the fact sheet; retrieval only, and deliberately incomplete
  languagePlane.js  lane planning, the output guards, the stand-in composer
  seed.js           synthetic records generated from a fixed seed
src/components/     the page
```

## Running it

```bash
npm install && npm run dev
npm test          # the stress suite
```

The dev server serves the app under its base path, not at the server root — open the URL the CLI
prints. `npm run build` produces `dist/`.

## Tests

`npm test` runs `tests/stress.test.js` — 39 tests over determinism, the gate
invariants, 500 fuzzed rulebooks, a degenerate empty rulebook, 200 seeds, 20,000
generated drafts, and an adversarial inbound corpus.

The suite draws a line between two kinds of property. **Rulebook-dependent**
outcomes — where records end up — may change freely; that is the whole claim of
behaviour-as-data. **Gate invariants** must hold for *any* rulebook, including
one an editor could produce by accident: never call outside the window, never
exceed the system ceiling, never dial a spent ladder, never act on someone who
opted out, never walk a record backwards, never leave a live record with nothing
scheduled, never send an ungrounded fact. If a rule row can break one of those,
the guarantee was procedural rather than structural — and that is the bug. Two
were found and fixed this way; see the commit history.

## What broke, and what it changed

The page carries six failures written up at the level of mechanism — four from the production
system, two found in this repository by the test suite, with the fixes for both in the commit
history. Every one of them was silence rather than a crash: an idempotency key built from an
identifier the upstream platform reused, so every outcome after the first was discarded for weeks; a
retry state that rescheduled itself, holding about seventy leads perfectly still while the central
"no live lead without a next action" invariant passed the whole time; a message template that had
never been approved, failing quietly inside a connector designed never to raise; an automated stop
that overruled five consecutive human restarts.

Six principles sit alongside them, each traced to the incident that produced it — the model
proposes and code decides, fail closed rather than quiet, liveness is not progress, unknown is not a
pass, structural beats procedural, three states and no fourth.

## What this architecture does not solve

Coverage has to be modelled in advance, so a question outside the fact sheet becomes an aborted
message rather than an answer. Ordered rules are legible at sixteen rows and get harder to reason
about as the table grows, because a row's meaning depends on every row above it and there is no
conflict detection. The store-as-scheduler is one indexed column — right at thousands of records,
wrong at millions. A fixed seed proves the run is deterministic, which is not the same as proving it
is correct. And the system cannot tell whether a refusal was *right*: a lead it disqualified never
reaches a human, so it never produces an outcome to learn from, which makes the most expensive
failure — a good lead quietly killed — the one the data is structurally incapable of showing.

## Constraints this build holds to

- **No backend, no API calls, no keys, and zero network requests.** The simulation, the rulebook
  and the guards all run in the page; the two fonts are bundled with it.
- **No committed data.** Every record is generated at runtime from a fixed seed, so the same run
  reproduces exactly.
- **There is no model here.** The composer in the language plane is a stand-in that reproduces two
  failure modes — complying with an instruction hidden in an inbound message, and stating a figure
  it was never given. The guards that catch both are the real mechanism, and they are the point.

## Publication boundaries

This is a standalone synthetic demonstration, not the original employer code or a production deployment. Review ownership, employment agreements, historical commits and any employer-derived details before publishing its source. Synthetic data alone does not establish disclosure rights.

## Deployment

Pushing to `main` builds and publishes to GitHub Pages. `vite.config.js` sets
`base: process.env.VITE_BASE ?? '/pre-sales-orchestration-demo/'` — set `VITE_BASE=/` if you serve
it from a domain root instead.
