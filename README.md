# Autonomous Pre-Sales Orchestration — demonstration build

A reconstruction of a lead-to-appointment orchestration architecture, running entirely in the
browser on synthetic data.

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
```

The dev server serves the app under its base path, not at the server root — open the URL the CLI
prints. `npm run build` produces `dist/`.

## Constraints this build holds to

- **No backend, no API calls, no keys, and zero network requests.** The simulation, the rulebook
  and the guards all run in the page; the two fonts are bundled with it.
- **No committed data.** Every record is generated at runtime from a fixed seed, so the same run
  reproduces exactly.
- **There is no model here.** The composer in the language plane is a stand-in that reproduces two
  failure modes — complying with an instruction hidden in an inbound message, and stating a figure
  it was never given. The guards that catch both are the real mechanism, and they are the point.

## Deployment

Pushing to `main` builds and publishes to GitHub Pages. `vite.config.js` sets
`base: process.env.VITE_BASE ?? '/pre-sales-orchestration-demo/'` — set `VITE_BASE=/` if you serve
it from a domain root instead.
