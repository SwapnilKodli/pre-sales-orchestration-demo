/**
 * THE STATE MACHINE.
 *
 * Twelve stages. Three named sets do the structural work, and the sets are the
 * point: legality is not a hardcoded adjacency table, it is a property of the
 * rulebook. Two guarantees fall out of that:
 *
 *   - the three end stages have no matching rows at all, so nothing can move an
 *     enquiry out of them;
 *   - enquirer-initiated rows are declared over the wide ACTIVE set, so progress
 *     along the funnel can never suppress an answer to something they asked.
 */

export const Stage = {
  NEW: 'NEW',                 // enquiry arrived, untouched
  CONTACTING: 'CONTACTING',   // we are actively reaching out
  ENGAGED: 'ENGAGED',         // they have responded at least once
  QUALIFIED: 'QUALIFIED',     // the qualification gates are satisfied
  SCHEDULED: 'SCHEDULED',     // a trial lesson is on the calendar
  CONFIRMED: 'CONFIRMED',     // re-confirmed, instructor assigned
  ATTENDED: 'ATTENDED',       // lesson happened — handed to the branch (end)
  MISSED: 'MISSED',           // scheduled, did not turn up
  PARKED: 'PARKED',           // asked us to come back later
  EXHAUSTED: 'EXHAUSTED',     // attempts spent, no response
  OPTED_OUT: 'OPTED_OUT',     // stopped us (end)
  NOT_A_FIT: 'NOT_A_FIT',     // outside the service radius / no licence path (end)
}

export const ALL_STAGES = Object.values(Stage)

/** Stages the loop still schedules work for. Each MUST carry a next action. */
export const LIVE = new Set([
  Stage.NEW, Stage.CONTACTING, Stage.ENGAGED,
  Stage.QUALIFIED, Stage.SCHEDULED, Stage.CONFIRMED,
])

/** The three true end stages. Nothing matches here, so nothing moves out. */
export const END = new Set([Stage.ATTENDED, Stage.OPTED_OUT, Stage.NOT_A_FIT])

/**
 * Everything still in play — deliberately wider than LIVE. A parked, missed or
 * exhausted enquiry has no pending outreach of ours, but if THEY speak we must
 * still answer.
 */
export const ACTIVE = new Set(ALL_STAGES.filter((s) => !END.has(s)))

/** The no-demotion guard set: answer an advanced enquirer, never move them back. */
export const QUALIFIED_PLUS = new Set([Stage.QUALIFIED, Stage.SCHEDULED, Stage.CONFIRMED])

export const STAGE_SETS = { ANY: null, ACTIVE, LIVE, QUALIFIED_PLUS }

/** Which named set (or literal stage) a rule row is declared over. */
export function stageMatches(declared, current) {
  if (declared === 'ANY') return true
  const set = STAGE_SETS[declared]
  if (set) return set.has(current)
  return declared === current
}

export const STAGE_BLURB = {
  NEW: 'Arrived, untouched.',
  CONTACTING: 'Being reached out to.',
  ENGAGED: 'Has responded at least once.',
  QUALIFIED: 'Licence, timing and area all check out.',
  SCHEDULED: 'Trial lesson on the calendar.',
  CONFIRMED: 'Re-confirmed, instructor assigned.',
  ATTENDED: 'Lesson happened — handed to the branch.',
  MISSED: 'Booked, did not attend.',
  PARKED: 'Asked us to come back later — with a wake time.',
  EXHAUSTED: 'Attempts spent, no response. Record kept.',
  OPTED_OUT: 'Told us to stop. Every channel off.',
  NOT_A_FIT: 'Outside the service radius, or no licence path.',
}

/** Ordering for the board columns. */
export const BOARD_ORDER = [
  Stage.NEW, Stage.CONTACTING, Stage.ENGAGED, Stage.QUALIFIED,
  Stage.SCHEDULED, Stage.CONFIRMED, Stage.ATTENDED,
  Stage.MISSED, Stage.PARKED, Stage.EXHAUSTED, Stage.OPTED_OUT, Stage.NOT_A_FIT,
]

/** Booking confidence. Unknowns never earn the upper tier. */
export const Tier = { FULL: 'FULL', PROVISIONAL: 'PROVISIONAL' }
