/**
 * SYNTHETIC ENQUIRIES — generated at runtime from a fixed seed.
 *
 * Nothing here is real and nothing is committed as data. Names, numbers and
 * localities are invented; every number is the reserved-looking +91-99999-xxxxx
 * shape so it cannot dial anything. The same seed always produces the same run,
 * which is what makes the board reproducible without a clock or a network.
 *
 * Each record also carries a short SCRIPT of what the far end does — the demo's
 * stand-in for outcomes that, in a real deployment, arrive back asynchronously
 * from the telephony platform some passes after the call went out.
 */

import { Stage } from './stages.js'
import { EPOCH, HOUR, MIN, DAY, nextMorning } from './clock.js'

/** Small deterministic PRNG. Same seed, same sequence, every time. */
export function makeRng(seed) {
  let a = seed >>> 0
  return function rng() {
    a += 0x6d2b79f5
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST = [
  'Aarav', 'Divya', 'Rohit', 'Meera', 'Kabir', 'Ananya', 'Ishaan', 'Tara',
  'Nikhil', 'Sanya', 'Varun', 'Lakshmi', 'Aditya', 'Riya', 'Karthik', 'Nisha',
]
const LAST = [
  'Rao', 'Menon', 'Iyer', 'Bhat', 'Naidu', 'Shetty', 'Pillai', 'Kulkarni',
  'Reddy', 'Hegde', 'Varma', 'Nair', 'Desai', 'Prabhu', 'Achar', 'Kamath',
]

/**
 * Invented localities with an invented distance from the invented branch.
 * The service radius below is the only thing that makes any of them matter.
 */
export const LOCALITIES = [
  { name: 'Hombegowda Rise', km: 4 },
  { name: 'Kadamba Cross', km: 7 },
  { name: 'Nilgiri Enclave', km: 9 },
  { name: 'Sarayu Park', km: 11 },
  { name: 'Bhadra Extension', km: 13 },
  { name: 'Chandana Halli', km: 16 },
  { name: 'Marula Nagar', km: 17 },
  { name: 'Kalyani Ridge', km: 31 },
]

export const SERVICE_RADIUS_KM = 18

export const GATE_KEYS = ['licence', 'timing', 'area']

export const GATE_LABELS = {
  licence: 'Licence status',
  timing: 'Preferred timing',
  area: 'Pick-up locality',
}

const LICENCE_ANSWERS = ['learner permit held', 'no permit yet', 'permit expired']
const TIMING_ANSWERS = ['weekday mornings', 'weekday evenings', 'weekend mornings', 'Saturday only']

function phone(rng) {
  let tail = ''
  for (let i = 0; i < 5; i += 1) tail += Math.floor(rng() * 10)
  return `+91-99999-${tail}`
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)]
}

/**
 * The scripts. Each is a plain list of what comes back, consumed in order.
 * Written out rather than randomised so the board always demonstrates every
 * branch of the machine — including the ones that are supposed to be rare.
 */
const NEVER = ['no_answer', 'no_answer', 'no_answer', 'no_answer', 'no_answer', 'no_answer']

const SCRIPTS = [
  { key: 'books_cleanly', outcomes: ['no_answer', 'spoke', 'spoke'], attendance: [true] },
  { key: 'books_cleanly', outcomes: ['spoke', 'spoke'], attendance: [true] },
  { key: 'names_own_time', outcomes: ['spoke', 'stated_time'], attendance: [true] },
  // misses the first slot, is re-booked, and keeps the second
  { key: 'misses_then_keeps', outcomes: ['spoke', 'spoke', 'spoke'], attendance: [false, true] },
  { key: 'parks', outcomes: ['no_answer', 'spoke', 'not_now'], attendance: [], wakeInDays: 24,
    wakeReason: 'asked us to try again once their exams are over' },
  // the first report arrives before anyone has asked them anything, so the
  // mandatory-probe requirement refuses it and sends the record back round
  { key: 'out_of_radius', outcomes: ['out_of_area', 'spoke', 'out_of_area'], attendance: [] },
  { key: 'stops', outcomes: ['declined', 'stop'], attendance: [] },
  { key: 'never_answers', outcomes: NEVER, attendance: [] },
  { key: 'declines_then_talks', outcomes: ['declined', 'spoke', 'spoke'], attendance: [true] },
  { key: 'slow_burn', outcomes: ['no_answer', 'declined', 'spoke', 'spoke'], attendance: [true] },
  { key: 'books_cleanly', outcomes: ['spoke', 'spoke'], attendance: [true] },
  // an event the rulebook has no row for — the catch-all's reason to exist
  { key: 'unrecognised', outcomes: ['spoke', 'callback_from_partner'], attendance: [] },
  { key: 'never_answers', outcomes: NEVER, attendance: [] },
  { key: 'parks', outcomes: ['spoke', 'not_now'], attendance: [], wakeInDays: 31,
    wakeReason: 'moving house next month and asked us to wait' },
]

const SOURCES = ['web form', 'web form', 'landing page', 'callback widget', 'web form']

function gateAnswersFor(rng, locality, scriptKey) {
  const licence = scriptKey === 'never_answers' ? null : pick(rng, LICENCE_ANSWERS)
  const timing = pick(rng, TIMING_ANSWERS)
  const area = locality.name
  return { licence, timing, area }
}

/**
 * Build the world. `now` starts at the fixed origin; arrivals are spread over
 * the first day and a half, some of them deliberately outside the contact
 * window so the night fork is reachable.
 */
export function buildWorld(seed = 20310303) {
  const rng = makeRng(seed)
  const records = SCRIPTS.map((script, i) => {
    const name = `${pick(rng, FIRST)} ${pick(rng, LAST)}`
    const locality = script.key === 'out_of_radius'
      ? LOCALITIES[LOCALITIES.length - 1]
      : LOCALITIES[Math.floor(rng() * (LOCALITIES.length - 1))]

    // Arrivals: most inside the window, two after it closes.
    const dayOffset = Math.floor(i / 6)
    const hourSlot = i % 6
    const arrivalHour = hourSlot === 5 ? 21.4 : 10.5 + hourSlot * 1.7
    const arrivedAt = EPOCH + dayOffset * DAY
      + Math.round((arrivalHour - 9.2) * HOUR)
      + Math.floor(rng() * 11) * MIN

    const answers = gateAnswersFor(rng, locality, script.key)

    return {
      id: `NW-${String(1041 + i)}`,
      name,
      phone: phone(rng),
      source: pick(rng, SOURCES),
      locality: locality.name,
      localityKm: locality.km,

      stage: Stage.NEW,
      nextAction: 'due',
      nextActionAt: arrivedAt,
      createdAt: arrivedAt,

      // the finite call ladder — raw instants, never a counter to reset
      attempts: [],
      // qualification ledger: asked-count is stored because an empty answer
      // alone cannot tell "never asked" from "asked twice and declined"
      gates: GATE_KEYS.map((k) => ({ key: k, asks: 0, answer: null, refused: false })),
      scriptedAnswers: answers,

      probed: false,
      optedOut: false,
      lastOutcome: null,
      remindersSent: [],
      lessonAt: null,
      statedTimeAt: null,
      wakeAt: null,
      wakeReason: null,
      tier: null,
      tierReasons: [],
      choseSlotFreely: script.key !== 'misses_then_keeps',

      script: script.outcomes.slice(),
      scriptCursor: 0,
      attendance: (script.attendance ?? []).slice(),
      wakeInDays: script.wakeInDays ?? 21,
      wakeReasonText: script.wakeReason ?? 'asked us to come back later',

      history: [{
        at: arrivedAt,
        kind: 'arrived',
        text: `Enquiry received from the ${pick(rng, SOURCES)}.`,
        rule: null,
      }],
    }
  })

  return {
    now: EPOCH,
    seed,
    records,
    dialLog: [],
    steps: 0,
    feed: [],
  }
}

export function serviceRadiusVerdict(km) {
  return km <= SERVICE_RADIUS_KM
}

export { nextMorning }
