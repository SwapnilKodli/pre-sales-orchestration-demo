/**
 * READ-ONLY DERIVATIONS over engine state.
 *
 * Nothing here decides anything or mutates anything. It reads what the engine
 * already recorded and shapes it for drawing. If a view needs a fact the engine
 * does not record, the answer is to leave it out — not to infer it here.
 */

import { DAY, HOUR, MIN } from '../engine/clock.js'
import { END } from '../engine/stages.js'

/** Which history entries are refusals — the interesting ones. */
export const REFUSAL_KINDS = new Set(['blocked', 'ceiling', 'guard', 'review'])

export const KIND_LABEL = {
  arrived: 'arrived',
  rule: 'row fired',
  action: 'action',
  stage: 'stage',
  schedule: 'scheduled',
  blocked: 'blocked',
  ceiling: 'ceiling',
  ladder: 'ladder',
  gate: 'gate',
  guard: 'guard',
  review: 'for review',
  idle: 'no opinion',
}

const isDial = (h) => h.kind === 'action' && h.text.startsWith('Call placed')
const isMsg = (h) => h.kind === 'action' && h.text.startsWith('Message sent')

/** One drawable mark per interesting history entry. */
export function marksFor(record) {
  const out = []
  for (const h of record.history) {
    if (isDial(h)) out.push({ at: h.at, type: 'dial', text: h.text })
    else if (isMsg(h)) out.push({ at: h.at, type: 'msg', text: h.text })
    else if (h.kind === 'blocked' || h.kind === 'ceiling') out.push({ at: h.at, type: 'block', text: h.text })
    else if (h.kind === 'stage') out.push({ at: h.at, type: 'stage', text: h.text })
    else if (h.kind === 'review') out.push({ at: h.at, type: 'block', text: h.text })
  }
  return out
}

/** How far past the last real event the axis will stretch to show pending work. */
export const LOOKAHEAD_DAYS = 5

/**
 * The span the axis covers: everything that has happened, plus scheduled work
 * within a short lookahead.
 *
 * The lookahead is capped on purpose. Stretching the axis to reach a wake three
 * weeks out would compress every real event into a few pixels to accommodate
 * one that has not happened yet. Anything past the cap is drawn as an off-scale
 * arrow instead — which is more informative anyway, because "this one comes
 * back long after everything else" is the thing worth seeing.
 */
export function runSpan(world) {
  let lo = Infinity
  let hi = -Infinity
  for (const r of world.records) {
    for (const h of r.history) {
      if (h.at < lo) lo = h.at
      if (h.at > hi) hi = h.at
    }
  }
  if (!Number.isFinite(lo)) return { lo: world.now, hi: world.now + DAY }

  const cap = hi + LOOKAHEAD_DAYS * DAY
  for (const r of world.records) {
    const at = r.nextActionAt
    if (at !== null && at > hi && at <= cap) hi = at
  }
  if (hi <= lo) hi = lo + HOUR
  const pad = (hi - lo) * 0.04
  return { lo: lo - pad, hi: hi + pad }
}

/** Day boundaries inside the span, for the timeline's date ticks. */
export function dayTicks(span) {
  const ticks = []
  let d = Math.floor(span.lo / DAY) * DAY
  while (d <= span.hi) {
    if (d >= span.lo) ticks.push(d)
    d += DAY
  }
  return ticks
}

/**
 * Which planes the pass that just ran actually touched. Derived from the
 * history entries stamped at the current instant on the record the feed names,
 * so the map reflects the real pass — never a guess, never a canned loop.
 */
export function lastPassTrace(world) {
  const head = world.feed[0]
  if (!head) return { recordId: null, nodes: [], halted: null }
  const rec = world.records.find((r) => r.id === head.id)
  if (!rec) return { recordId: null, nodes: [], halted: null }

  const slice = rec.history.filter((h) => h.at === head.at)
  const nodes = ['store']
  let halted = null

  if (slice.some((h) => h.kind === 'rule')) nodes.push('core')
  if (slice.some((h) => h.kind === 'ceiling')) {
    nodes.push('gate')
    halted = 'gate'
  } else if (slice.some((h) => h.kind === 'blocked')) {
    nodes.push('gate')
    halted = 'gate'
  } else if (slice.some((h) => isDial(h) || isMsg(h))) {
    nodes.push('gate', 'out')
  }
  return { recordId: rec.id, nodes, halted, at: head.at }
}

export function inFlight(world) {
  return world.records.filter((r) => r.nextAction !== 'none' && r.nextActionAt !== null).length
}

export function ended(world) {
  return world.records.filter((r) => END.has(r.stage)).length
}

/**
 * Every record falls in exactly one of three buckets, and the panel has to
 * account for all fourteen or the claim it is making does not hold.
 *
 *   scheduled  still carrying a next action
 *   ended      reached a terminal stage — doing nothing is correct
 *   resting    spent its ladder or is otherwise off-funnel with nothing
 *              scheduled. NOT an end stage: the record and its whole history
 *              remain, and a rule can still wake it.
 *
 * Counting only the first two left six records unexplained at the end of a full
 * run, directly under the sentence "no enquiry is ever dropped".
 */
export function census(world) {
  let scheduled = 0
  let ended = 0
  let resting = 0
  for (const r of world.records) {
    if (r.nextAction !== 'none' && r.nextActionAt !== null) scheduled += 1
    else if (END.has(r.stage)) ended += 1
    else resting += 1
  }
  return { scheduled, ended, resting, total: world.records.length }
}

export function gateState(gate) {
  if (gate.answer !== null) return 'answered'
  if (gate.refused || gate.asks > 0) return 'asked'
  return 'never'
}

export const GATE_STATE_TEXT = {
  answered: 'answered',
  asked: 'asked, no answer yet',
  never: 'never asked',
}

/* ─────────────────────────────────────────────────── outcomes, not config */

/**
 * Minutes of human attention one outreach would cost — dialling, waiting for an
 * answer, writing the note. An ASSUMPTION, stated as one wherever it is shown,
 * and the only assumed number on the page. Everything it multiplies is counted
 * from the run.
 */
export const MINUTES_PER_TOUCH = 3

const isOutreach = (h) =>
  h.kind === 'action' && (h.text.startsWith('Call placed') || h.text.startsWith('Message sent'))

/**
 * What the run actually produced, in the terms someone buying this would use.
 *
 * "Booked" is a record the booking gate ran for, or one holding a time the
 * enquirer named themselves — both are an appointment on the calendar. "Kept"
 * is narrower and harder: they turned up. The gap between the two is the point
 * of the booking gate, so both are shown rather than the flattering one.
 */
export function outcomes(world) {
  const booked = world.records.filter((r) => r.tier !== null || r.statedTimeAt !== null).length
  const kept = world.records.filter((r) => r.stage === 'ATTENDED').length

  let touches = 0
  const gaps = []
  for (const r of world.records) {
    const own = r.history.filter(isOutreach)
    touches += own.length
    if (own.length) gaps.push((own[0].at - r.createdAt) / MIN)
  }
  gaps.sort((a, b) => a - b)
  const median = gaps.length
    ? (gaps.length % 2 ? gaps[(gaps.length - 1) / 2] : (gaps[gaps.length / 2 - 1] + gaps[gaps.length / 2]) / 2)
    : null

  return {
    enquiries: world.records.length,
    booked,
    kept,
    touches,
    humanMinutes: touches * MINUTES_PER_TOUCH,
    contacted: gaps.length,
    medianFirstTouch: median,
    slowestFirstTouch: gaps.length ? gaps[gaps.length - 1] : null,
  }
}

export function humanHours(minutes) {
  return minutes < 90 ? `${minutes} min` : `${(minutes / 60).toFixed(1)} h`
}

export function gapLabel(mins) {
  if (mins === null) return '—'
  if (mins < 1) return 'immediate'
  if (mins < 90) return `${Math.round(mins)} min`
  return `${(mins / 60).toFixed(1)} h`
}
