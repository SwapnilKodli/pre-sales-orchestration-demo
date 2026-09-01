/**
 * THE SAFETY GATE — checked before every outreach, never skipped.
 *
 * One function decides; everything else obeys the answer and never
 * re-implements any part of it.
 *
 * FAIL-CLOSED IS THE RULE. Every uncertain answer resolves to "do not contact".
 * An unknown channel, a missing record, an unreadable switch — all of them
 * block. Being unsure is never permission.
 *
 * The two ceilings are different in kind and must stay different:
 *   the LADDER is about this person   — spending it changes their stage;
 *   the CEILING is about the system   — hitting it changes nothing about them.
 * A capped enquiry keeps its place, keeps its next action, is charged nothing,
 * and is picked up in the next window. That is the whole difference between a
 * throttle and an outage.
 */

import { isDialable, isInWindow, HOUR } from './clock.js'
import { ladderState } from './checks.js'

export const BLOCK = {
  OPTED_OUT: 'opted_out',
  SYSTEM_STOPPED: 'system_stopped',
  OUTSIDE_WINDOW: 'outside_contact_window',
  LADDER: 'ladder_spent',
  PACED: 'daily_call_limit',
  UNKNOWN_CHANNEL: 'unknown_channel',
}

export const BLOCK_TEXT = {
  opted_out: 'They asked us to stop. No channel, no exceptions.',
  system_stopped: 'The system-wide stop is engaged.',
  outside_contact_window: 'Outside the contact window — calls may not start.',
  ladder_spent: 'This record has no rung left on the call ladder.',
  daily_call_limit: 'Already had its calls for today — waiting for tomorrow.',
  unknown_channel: 'Unrecognised channel — blocked rather than guessed.',
}

/** Rolling ceiling across every record, counted from the run's own history. */
export const CEILING_PER_HOUR = 4

export function callsInLastHour(world, now) {
  return world.dialLog.filter((t) => t > now - HOUR).length
}

export function ceilingReached(world, now) {
  return callsInLastHour(world, now) >= CEILING_PER_HOUR
}

/**
 * May we reach this person on this channel, right now?
 * Returns { allowed, reason } and never throws.
 */
export function mayContact(record, channel, now) {
  if (!record) return { allowed: false, reason: BLOCK.OPTED_OUT }
  if (record.optedOut) return { allowed: false, reason: BLOCK.OPTED_OUT }

  if (channel === 'call') {
    if (!isDialable(now)) return { allowed: false, reason: BLOCK.OUTSIDE_WINDOW }
    const ladder = ladderState(record, now)
    if (!ladder.left) {
      return { allowed: false, reason: ladder.spent ? BLOCK.LADDER : BLOCK.PACED }
    }
    return { allowed: true, reason: null }
  }

  if (channel === 'message') {
    if (!isInWindow(now)) return { allowed: false, reason: BLOCK.OUTSIDE_WINDOW }
    return { allowed: true, reason: null }
  }

  return { allowed: false, reason: BLOCK.UNKNOWN_CHANNEL }
}

export function explain(reason) {
  return BLOCK_TEXT[reason] ?? 'Blocked.'
}
