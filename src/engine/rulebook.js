/**
 * THE RULEBOOK — behaviour held as data.
 *
 * Read top to bottom, FIRST MATCH WINS. Changing what the system does means
 * editing a row, not shipping a deploy. The matcher knows how to read a row; it
 * knows nothing about what any particular row means.
 *
 * A row is:
 *   stage   a stage, a named set (ACTIVE | LIVE | QUALIFIED_PLUS), or ANY
 *   event   an event name, or ANY (reserved for the catch-all at the bottom)
 *   timeOfDay    'day' | 'evening' | null (any time)
 *   requires   the name of a read-only predicate that must also pass, or null
 *   actions       actions the executor fires
 *   moveTo   a stage, or SAME
 *   schedule    the next scheduled event name, 'none', or KEEP (leave a future
 *               plan alone, so answering a question never wipes a reminder)
 *   after   minutes, or a sentinel the clock resolves against the record
 *   cost        EXTRA rungs beyond the one a dial always costs
 *
 * COST IS EXTRA WEIGHT, and the executor charges it — not the channel adapter.
 * The dial itself always consumes one rung, recorded by the executor at the
 * moment it dials, so no edit to this table can make calling free. `cost` sits
 * on top of that: a decline adds one more, so an active no burns the ladder
 * twice as fast as silence does. A row that merely reacts to an outcome adds
 * nothing, which is what stops one attempt being counted twice.
 *
 * Two rows are STRUCTURAL and cannot be edited or reordered, because their
 * position IS the guarantee: the stop row sits above everything so it cannot be
 * outranked, and the catch-all sits below everything so an event no one
 * anticipated is parked for review rather than silently dropped.
 */

import { Stage } from './stages.js'

export const FALLBACK_NAME = 'nothing_matched'

/** Sentinels the clock resolves against the record itself. */
export const AFTER_SENTINELS = [
  'next_morning', 'next_daypart', 'next_day_other_half',
  'stated_time', 'wake_time', 'lesson_time',
  'lesson_minus:1440', 'lesson_minus:180',
]

export const ACTION_LABELS = {
  call: 'place a call',
  offer_slots: 'offer the next open slots',
  probe: 'ask one soft qualifying question',
  stop_all: 'stop every channel',
  escalate: 'hand to a branch coordinator',
  park: 'park with a wake trigger',
  book: 'run the booking gate',
  appointment: 'hold the time they named',
}

/** Message templates the executor may send. Names only. */
export const TEMPLATES = [
  'first_touch', 'slots_offer', 'confirm_booking', 'reminder_day_before',
  'missed_you', 'come_back_later', 'goodbye_ack',
]

export const EVENTS = [
  'due', 'no_answer', 'declined', 'spoke', 'stated_time', 'gates_clear',
  'appointment_due', 'reminder_due', 'outcome_due', 'attended', 'no_show',
  'not_now', 'out_of_area', 'wake_due', 'stop',
]

export const STAGE_CHOICES = ['SAME', ...Object.values(Stage)]
export const NEXT_CHOICES = ['none', 'KEEP', ...EVENTS]

/** The editable body of the rulebook, in evaluation order. */
export const DEFAULT_RULES = [
  {
    id: 'r_stated_time',
    name: 'they named a time themselves',
    stage: 'ACTIVE', event: 'stated_time', timeOfDay: null, requires: null,
    actions: ['appointment', 'message:confirm_booking'],
    moveTo: 'SAME', schedule: 'appointment_due', after: 'stated_time', cost: 0,
    note: 'A time a person said out loud outranks every cadence we invented.',
  },
  {
    id: 'r_appointment',
    name: 'the time they named arrives',
    stage: 'ACTIVE', event: 'appointment_due', timeOfDay: null, requires: null,
    actions: ['call'],
    moveTo: 'SAME', schedule: 'due', after: 180, cost: 0,
  },
  {
    id: 'r_no_answer',
    name: 'no one picked up',
    stage: 'ACTIVE', event: 'no_answer', timeOfDay: null, requires: null,
    actions: [],
    moveTo: 'SAME', schedule: 'due', after: 'next_daypart', cost: 0,
  },
  {
    id: 'r_declined',
    name: 'the call was actively declined',
    stage: 'ACTIVE', event: 'declined', timeOfDay: null, requires: null,
    actions: ['message:missed_you'],
    moveTo: 'SAME', schedule: 'due', after: 'next_day_other_half', cost: 1,
    note: 'The extra rung. An active no costs two; silence costs one.',
  },
  {
    id: 'r_spoke_complete',
    name: 'a conversation that answered every gate',
    stage: 'ACTIVE', event: 'spoke', timeOfDay: null, requires: 'gates_satisfied',
    actions: ['offer_slots'],
    moveTo: Stage.QUALIFIED, schedule: 'gates_clear', after: 30, cost: 0,
  },
  {
    id: 'r_spoke',
    name: 'a conversation with gates still open',
    stage: 'ACTIVE', event: 'spoke', timeOfDay: null, requires: null,
    actions: ['probe'],
    moveTo: Stage.ENGAGED, schedule: 'due', after: 240, cost: 0,
  },
  {
    id: 'r_book',
    name: 'qualified — run the booking gate',
    stage: 'ACTIVE', event: 'gates_clear', timeOfDay: null, requires: 'gates_satisfied',
    actions: ['book', 'message:confirm_booking'],
    moveTo: Stage.SCHEDULED, schedule: 'reminder_due', after: 'lesson_minus:1440', cost: 0,
  },
  {
    id: 'r_reminder',
    name: 'the day-before nudge',
    stage: 'ACTIVE', event: 'reminder_due', timeOfDay: null, requires: 'reminder_unsent',
    actions: ['message:reminder_day_before'],
    moveTo: Stage.CONFIRMED, schedule: 'outcome_due', after: 'lesson_time', cost: 0,
  },
  {
    id: 'r_attended',
    name: 'the branch reports they came',
    stage: 'ACTIVE', event: 'attended', timeOfDay: null, requires: null,
    actions: ['escalate'],
    moveTo: Stage.ATTENDED, schedule: 'none', after: null, cost: 0,
  },
  {
    id: 'r_no_show',
    name: 'the branch reports they did not come',
    stage: 'ACTIVE', event: 'no_show', timeOfDay: null, requires: null,
    actions: ['message:missed_you'],
    moveTo: Stage.MISSED, schedule: 'due', after: 'next_daypart', cost: 0,
  },
  {
    id: 'r_not_now',
    name: 'not right now — park with a wake trigger',
    stage: 'ACTIVE', event: 'not_now', timeOfDay: null, requires: null,
    actions: ['park', 'message:come_back_later'],
    moveTo: Stage.PARKED, schedule: 'wake_due', after: 'wake_time', cost: 0,
    note: 'Parked is not dead. The record keeps a wake time, so nothing is dropped.',
  },
  {
    id: 'r_wake',
    name: 'a parked enquiry comes back round',
    stage: Stage.PARKED, event: 'wake_due', timeOfDay: null, requires: null,
    actions: ['call'],
    moveTo: Stage.CONTACTING, schedule: 'due', after: 180, cost: 0,
  },
  {
    id: 'r_out_of_area',
    name: 'outside the service radius',
    stage: 'ACTIVE', event: 'out_of_area', timeOfDay: null, requires: 'was_probed',
    actions: ['message:goodbye_ack'],
    moveTo: Stage.NOT_A_FIT, schedule: 'none', after: null, cost: 0,
    note: 'A soft probe is mandatory first — no one is ruled out unasked.',
  },
  {
    id: 'r_ladder_spent',
    name: 'the call ladder is spent',
    stage: 'ACTIVE', event: 'due', timeOfDay: null, requires: 'ladder_spent',
    actions: ['message:missed_you'],
    moveTo: Stage.EXHAUSTED, schedule: 'none', after: null, cost: 0,
    note: 'Exhausted is a track, not a deletion. The record and its story remain.',
  },
  {
    id: 'r_evening',
    name: 'due after the window closed',
    stage: 'ACTIVE', event: 'due', timeOfDay: 'evening', requires: null,
    actions: ['message:first_touch'],
    moveTo: Stage.CONTACTING, schedule: 'due', after: 'next_morning', cost: 0,
    note: 'The night fork. A closed window queues the call; it never dials anyway.',
  },
  {
    id: 'r_retry',
    name: 'due inside the window — reach out',
    stage: 'ACTIVE', event: 'due', timeOfDay: 'day', requires: null,
    actions: ['call'],
    moveTo: Stage.CONTACTING, schedule: 'due', after: 'next_daypart', cost: 0,
    note: 'Pacing is the gate’s job, not this row’s — so a paced record waits, it does not exit.',
  },
]

/** Structural rows. Position is the guarantee, so they are locked. */
export const STOP_ROW = {
  id: 'r_stop', locked: true,
  name: 'they told us to stop',
  stage: 'ANY', event: 'stop', timeOfDay: null, requires: null,
  actions: ['stop_all'],
  moveTo: Stage.OPTED_OUT, schedule: 'none', after: null, cost: 0,
  note: 'The one row declared over ANY stage, and it sits first. Nothing outranks it.',
}

export const FALLBACK_ROW = {
  id: 'r_catch_all', locked: true,
  name: FALLBACK_NAME,
  stage: 'ACTIVE', event: 'ANY', timeOfDay: null, requires: null,
  actions: ['park'],
  moveTo: 'SAME', schedule: 'due', after: 1440, cost: 0,
  note: 'An event no one anticipated is parked for review. Never silence.',
}

/**
 * The evaluated rulebook: the locked stop row, then the editable body with any
 * switched-off rows removed, then the locked catch-all. A row that is off is
 * absent from evaluation entirely — the next row down gets the event, which is
 * exactly what makes the ordering visible when you turn one off.
 */
export function assembleRulebook(editableRows) {
  return [STOP_ROW, ...editableRows.filter((r) => !r.off), FALLBACK_ROW]
}
