/**
 * THE NAMED PREDICATES a rule row may additionally require, and the two
 * arithmetic rules they share.
 *
 * The rows carry only DATA — how much a disposition costs on the ladder — and
 * the arithmetic lives here, written once. Copying the limits into a dozen rows
 * would mean a dozen places to get them wrong.
 *
 * A. THE CALL LADDER IS FINITE. Attempts are stored as raw instants, never as a
 *    counter that something has to reset; "how many today" is computed. Nothing
 *    to drift, nothing to lose across a restart.
 * B. A FACT NEEDS A CONVERSATION. No qualification answer may be written from a
 *    call on which no one actually spoke, however long it ran. Enforced here so
 *    it holds for every caller.
 */

import { DAY } from './clock.js'

export const LADDER_TOTAL = 6      // rungs available across the whole record
export const LADDER_PER_DAY = 2    // rungs available in any one day

export function attemptsSpent(record) {
  return record.attempts.reduce((sum, a) => sum + a.cost, 0)
}

export function attemptsToday(record, now) {
  const dayStart = Math.floor(now / DAY) * DAY
  return record.attempts.filter((a) => a.at >= dayStart && a.at < dayStart + DAY).length
}

/**
 * Two different limits that must never be confused.
 *
 *   SPENT — the record has used its whole ladder. It is finished with calling,
 *           and that is a lifecycle decision the rulebook makes.
 *   PACED — it has had its calls for today. Nothing about the record has
 *           changed; it simply waits for tomorrow.
 *
 * Collapsing them would turn a pacing rule into an exit, which is how a system
 * quietly stops contacting people it never decided to stop contacting.
 */
export function ladderState(record, now) {
  const spent = attemptsSpent(record)
  const today = attemptsToday(record, now)
  if (spent >= LADDER_TOTAL) return { left: false, spent: true, why: 'ladder spent' }
  if (today >= LADDER_PER_DAY) return { left: false, spent: false, why: 'daily call limit reached' }
  return { left: true, spent: false, why: null }
}

/** A conversation is required before any qualification answer may be recorded. */
export function mayWriteFacts(record) {
  return record.lastOutcome === 'spoke'
}

export const CHECKS = {
  ladder_left: (record, now) => ladderState(record, now).left,
  ladder_spent: (record) => attemptsSpent(record) >= LADDER_TOTAL,
  gates_satisfied: (record) => record.gates.every((g) => g.answer !== null),
  reminder_unsent: (record) => !record.remindersSent.includes('day_before'),
  was_probed: (record) => record.probed === true,
}

export const CHECK_LABELS = {
  ladder_left: 'a rung is available right now',
  ladder_spent: 'the whole ladder is spent',
  gates_satisfied: 'every qualification gate is answered',
  reminder_unsent: 'the day-before nudge has not gone out',
  was_probed: 'a soft probe has been asked',
}

export function checkPasses(name, record, now) {
  if (!name) return true
  const fn = CHECKS[name]
  // An unknown predicate name blocks. A rule we cannot evaluate is not a rule
  // we may fire — being unsure is never permission.
  if (!fn) return false
  return fn(record, now)
}
