/**
 * THE LOOP AND THE EXECUTOR.
 *
 * One pass does two halves, and the second is what closes the circle:
 *
 *   PUSH  take the earliest scheduled record, match a row, gate it, fire it,
 *         move the stage, schedule the next event, write the story.
 *   PULL  a call placed on one pass produces an outcome that arrives a few
 *         passes later and re-enters through the SAME door. There is one path
 *         for scheduled work and returning outcomes, not two.
 *
 * The executor never invents behaviour. It looks a row up and follows it.
 */

import { Stage, BOARD_ORDER, END, LIVE, QUALIFIED_PLUS, stageMatches, Tier } from './stages.js'
import { assembleRulebook, FALLBACK_NAME } from './rulebook.js'
import { checkPasses, ladderState, mayWriteFacts, LADDER_TOTAL } from './checks.js'
import { resolveDue, timeOfDayLabel, nextMorning, nextDaypart, MIN, HOUR, DAY, isDialable } from './clock.js'
import { mayContact, ceilingReached, explain, CEILING_PER_HOUR, BLOCK } from './safety.js'
import { GATE_LABELS, SERVICE_RADIUS_KM } from './seed.js'

/** Funnel order, used by the no-demotion guard. Off-funnel stages sit outside it. */
const FUNNEL = [Stage.NEW, Stage.CONTACTING, Stage.ENGAGED, Stage.QUALIFIED, Stage.SCHEDULED, Stage.CONFIRMED]
const OFF_FUNNEL = new Set([Stage.ATTENDED, Stage.MISSED, Stage.PARKED, Stage.EXHAUSTED, Stage.OPTED_OUT, Stage.NOT_A_FIT])

function rank(stage) {
  const i = FUNNEL.indexOf(stage)
  return i === -1 ? 99 : i
}

/** FIRST ROW where stage, event, time-of-day and the named predicate all hold. */
export function findRule(rules, record, event, now) {
  const tod = timeOfDayLabel(now)
  for (const rule of rules) {
    if (!stageMatches(rule.stage, record.stage)) continue
    if (rule.event !== 'ANY' && rule.event !== event) continue
    if (rule.timeOfDay && rule.timeOfDay !== tod) continue
    if (!checkPasses(rule.requires, record, now)) continue
    return rule
  }
  return null
}

function note(record, now, kind, text, ruleName = null) {
  record.history.push({ at: now, kind, text, rule: ruleName })
}

/** The conversation itself answers gates. One ask per gate per conversation. */
function advanceGates(record, now) {
  const opened = []
  let asked = 0
  for (const gate of record.gates) {
    if (asked >= 2) break
    if (gate.answer !== null || gate.refused) continue
    gate.asks += 1
    asked += 1
    const scripted = record.scriptedAnswers[gate.key]
    if (scripted) {
      gate.answer = scripted
      opened.push(`${GATE_LABELS[gate.key]} → “${scripted}”`)
    } else if (gate.asks >= 2) {
      gate.refused = true
      opened.push(`${GATE_LABELS[gate.key]} → declined twice, deferred`)
    } else {
      opened.push(`${GATE_LABELS[gate.key]} → asked, no answer yet`)
    }
  }
  if (opened.length) {
    note(record, now, 'gate', `Gate ledger: ${opened.join(' · ')}`)
  }
}

/** Four facts, and an unknown is never a pass. */
function runBookingGate(record, now) {
  const reasons = []
  for (const gate of record.gates) {
    if (gate.answer === null) reasons.push(`${GATE_LABELS[gate.key]} unanswered`)
  }
  if (!record.choseSlotFreely) reasons.push('slot was conceded, not chosen')
  const tier = reasons.length === 0 ? Tier.FULL : Tier.PROVISIONAL
  record.tier = tier
  record.tierReasons = reasons
  // A slot a few days out, on the hour, so the reminder ladder has room.
  const base = Math.floor(now / DAY) * DAY + 5 * DAY
  record.lessonAt = base + (record.localityKm % 2 === 0 ? 11 : 16) * HOUR
  // A new booking re-arms the reminder ladder; a step is recorded per booking,
  // not per record, or a re-booked slot would silently lose its nudge.
  record.remindersSent = []
  note(record, now, 'gate',
    tier === Tier.FULL
      ? 'Booking gate: all four facts known → FULL tier, instructor and vehicle committed.'
      : `Booking gate: ${reasons.join('; ')} → PROVISIONAL tier, slot held, re-confirm required.`)
  return tier
}

/** The far end's next move, taken from the record's script, in order. */
function nextScriptedOutcome(record) {
  if (record.scriptCursor >= record.script.length) return 'no_answer'
  const out = record.script[record.scriptCursor]
  record.scriptCursor += 1
  return out
}

function chargeLadder(record, now, cost) {
  for (let i = 0; i < cost; i += 1) record.attempts.push({ at: now, cost: 1 })
}

/**
 * Process exactly one scheduled record. Returns a short line describing what
 * happened, for the run feed.
 */
export function handle(world, record, event, rules) {
  const now = world.now

  // Opt-out is checked before the rulebook is even consulted, and the only
  // event exempt is the one that sets the flag.
  if (event !== 'stop' && record.optedOut) {
    note(record, now, 'blocked', 'Opted out — the executor touches nothing.')
    record.nextAction = 'none'
    record.nextActionAt = null
    return `${record.id} · opted out, stood down`
  }

  // The conversation's own effect lands BEFORE routing, because the routing
  // predicate asks whether the gates are now satisfied. Matching first and
  // applying afterwards would route every conversation on the state the call
  // started in — the gate would never be seen to close.
  if (event === 'spoke') {
    record.lastOutcome = 'spoke'
    record.probed = true
    advanceGates(record, now)
  }

  const rule = findRule(rules, record, event, now)
  if (!rule) {
    // Only reachable in an end stage, where silence is the correct answer.
    note(record, now, 'idle', `No row matched “${event}” in ${record.stage}. Doing nothing.`)
    record.nextAction = 'none'
    record.nextActionAt = null
    return `${record.id} · no row for “${event}” — nothing done`
  }

  note(record, now, 'rule', `Event “${event}” → row “${rule.name}”.`, rule.name)

  if (rule.name === FALLBACK_NAME) {
    note(record, now, 'review',
      `Unrecognised event “${event}” — parked for human review with a check-in scheduled.`)
    world.unmatched += 1
  }

  const wantsCall = rule.actions.includes('call')
  let dialled = false

  if (wantsCall) {
    // The system-wide ceiling comes first, and it is about the SYSTEM, not this
    // person: no block, no charge, no stage move, no reroute to a message. The
    // record keeps its place and the next window picks it up.
    if (ceilingReached(world, now)) {
      // Jitter by record id so a held batch does not retry in lockstep and
      // immediately re-fill the ceiling it just hit.
      const jitter = (17 + (Number(record.id.slice(-2)) % 7) * 9) * MIN
      const retryAt = isDialable(now + jitter) ? now + jitter : nextMorning(now)
      note(record, now, 'ceiling',
        `System ceiling reached (${CEILING_PER_HOUR} calls/hour across all records). ` +
        'Not called, not charged, not moved — waiting for the next window.')
      record.nextActionAt = retryAt
      return `${record.id} · held by the system ceiling`
    }

    const verdict = mayContact(record, 'call', now)
    if (!verdict.allowed) {
      note(record, now, 'blocked', `Call blocked: ${explain(verdict.reason)}`)
      // A blocked call never becomes an unasked-for message. It waits.
      record.nextAction = 'due'
      record.nextActionAt =
        verdict.reason === BLOCK.OUTSIDE_WINDOW || verdict.reason === BLOCK.PACED
          ? nextMorning(now)
          : now + 5 * MIN
      return `${record.id} · ${explain(verdict.reason)}`
    }
    dialled = true
  }

  // Fire the row's actions.
  const fired = []
  for (const action of rule.actions) {
    if (action === 'call') {
      world.dialLog.push(now)
      // THE DIAL ITSELF ALWAYS CONSUMES A RUNG, recorded here rather than left
      // to the row's declared cost. A row is data and can be edited to zero; if
      // pacing depended on that number, an edit could make dialling free and the
      // per-day cap would quietly stop existing. The row's `cost` is EXTRA
      // weight on top of this (a decline burns the ladder faster), never the
      // thing that makes an attempt count.
      chargeLadder(record, now, 1)
      fired.push('called')
      note(record, now, 'action', 'Call placed. The outcome will arrive on a later pass.')
    } else if (action.startsWith('message:')) {
      const template = action.split(':')[1]
      const messageVerdict = mayContact(record, 'message', now)
      if (!messageVerdict.allowed) {
        note(record, now, 'blocked', `Message “${template}” withheld: ${explain(messageVerdict.reason)}`)
      } else {
        fired.push(`sent “${template}”`)
        note(record, now, 'action', `Message sent: template “${template}”.`)
      }
    } else if (action === 'probe') {
      record.probed = true
      fired.push('probed')
    } else if (action === 'offer_slots') {
      fired.push('offered slots')
      note(record, now, 'action', 'Open slots offered, nearest first, each stated date-explicit.')
    } else if (action === 'book') {
      runBookingGate(record, now)
      fired.push('booked')
    } else if (action === 'appointment') {
      // The time they named. Two days out, mid-morning — theirs, not ours.
      record.statedTimeAt = Math.floor(now / DAY) * DAY + 2 * DAY + 11 * HOUR
      note(record, now, 'action', 'Their stated time recorded as a firm commitment.')
      fired.push('held their time')
    } else if (action === 'park') {
      record.wakeAt = now + record.wakeInDays * DAY
      record.wakeReason = record.wakeReasonText
      note(record, now, 'action',
        'Parked with a wake trigger — the reason, and roughly when to come back.')
      fired.push('parked')
    } else if (action === 'escalate') {
      note(record, now, 'action', 'Handed to a branch coordinator. Out of the automated cadence.')
      fired.push('escalated')
    } else if (action === 'stop_all') {
      record.optedOut = true
      note(record, now, 'action', 'Every channel switched off. Irreversible within this run.')
      fired.push('stopped every channel')
    }
  }

  // Extra weight declared by the row, charged here — never by a channel adapter,
  // which is what stops one attempt being counted twice.
  if (rule.cost > 0) {
    chargeLadder(record, now, rule.cost)
  }
  if (rule.cost > 0 || dialled) {
    const ladder = ladderState(record, now)
    const charged = rule.cost + (dialled ? 1 : 0)
    note(record, now, 'ladder',
      `Ladder charged ${charged} — ${record.attempts.length}/${LADDER_TOTAL} rungs used.` +
      (ladder.left ? '' : ` No rung left (${ladder.why}).`))
  }

  // Stage move, with the no-demotion guard. A row may always push a record
  // off-funnel; it may never walk one backwards along it.
  if (rule.moveTo !== 'SAME') {
    const target = rule.moveTo
    const backwards = !OFF_FUNNEL.has(target) && rank(target) < rank(record.stage)
    if (backwards) {
      note(record, now, 'guard',
        `No-demotion guard: row wanted ${record.stage} → ${target}. Stage held.`)
    } else if (target !== record.stage) {
      note(record, now, 'stage', `${record.stage} → ${target}`)
      record.stage = target
    }
  }

  // Schedule the next event.
  if (rule.schedule === 'none') {
    record.nextAction = 'none'
    record.nextActionAt = null
  } else if (rule.schedule === 'KEEP' && record.nextActionAt && record.nextActionAt > now) {
    note(record, now, 'schedule', 'Existing plan left untouched.')
  } else {
    const at = resolveDue(rule.after, now, record)
    record.nextAction = rule.schedule === 'KEEP' ? 'due' : rule.schedule
    record.nextActionAt = at
  }

  // PULL: a placed call produces an outcome that arrives on a later pass and
  // re-enters through this same function. It lands before the row's own
  // fallback, and the fallback is recorded so the plan stays visible.
  if (dialled) {
    const outcome = nextScriptedOutcome(record)
    record.fallback = { action: record.nextAction, at: record.nextActionAt }
    record.nextAction = outcome
    record.nextActionAt = now + 18 * MIN
    note(record, now, 'schedule',
      `Outcome expected in 18m; the row's own fallback (“${record.fallback.action}”) stays behind it.`)
  } else if (record.nextAction === 'outcome_due') {
    // The branch reports back after the slot. Attendance is a short queue, so a
    // record can miss one and keep the next — which is what re-booking is for.
    const came = record.attendance.length ? record.attendance.shift() : true
    record.nextAction = came ? 'attended' : 'no_show'
  } else {
    record.fallback = null
  }

  if (record.nextAction !== 'none' && record.nextActionAt) {
    note(record, now, 'schedule',
      `Next: “${record.nextAction}”.`)
  }

  // No record in a LIVE stage may be left without a next action. Off-funnel
  // stages are excluded on purpose: an exhausted record having nothing next is
  // the rulebook's decision, and a safety net that overrode it would fight the
  // very rows it is supposed to protect.
  if (LIVE.has(record.stage) && record.nextAction === 'none') {
    record.nextAction = 'due'
    record.nextActionAt = nextDaypart(now)
    note(record, now, 'guard',
      'A record still in play was left with no next action. Scheduled a check-in.')
  }

  const what = fired.length ? fired.join(', ') : 'no outward action'
  return `${record.id} · ${rule.name} — ${what}`
}

/** The earliest record with work scheduled. */
export function nextDue(world) {
  let best = null
  for (const record of world.records) {
    if (record.nextAction === 'none' || record.nextActionAt === null) continue
    if (best === null || record.nextActionAt < best.nextActionAt) best = record
  }
  return best
}

/** Advance the clock to the next scheduled moment and process exactly one record. */
export function step(world, editableRules) {
  const record = nextDue(world)
  if (!record) return { world, line: null, done: true }

  const rules = assembleRulebook(editableRules)
  const next = { ...world }
  next.now = Math.max(world.now, record.nextActionAt)
  next.steps = world.steps + 1
  next.unmatched = world.unmatched ?? 0

  const event = record.nextAction
  const line = handle(next, record, event, rules)
  next.feed = [{ at: next.now, line, id: record.id }, ...world.feed].slice(0, 40)
  return { world: next, line, done: false }
}

export function runMany(world, editableRules, count = 40) {
  let current = world
  for (let i = 0; i < count; i += 1) {
    const out = step(current, editableRules)
    if (out.done) break
    current = out.world
  }
  return current
}

export function boardCounts(world) {
  const counts = {}
  for (const s of BOARD_ORDER) counts[s] = 0
  for (const r of world.records) counts[r.stage] += 1
  return counts
}

export { SERVICE_RADIUS_KM, QUALIFIED_PLUS, mayWriteFacts }
