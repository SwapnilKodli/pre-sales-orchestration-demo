/**
 * THE TWO PLANES.
 *
 * The deterministic plane owns WHEN, WHETHER, and WHAT COUNTS AS A FACT.
 * The language plane owns WORDS, and nothing else.
 *
 * The boundary is enforced on four sides, not one:
 *
 *   1. THE LANE IS FIXED FIRST, from record-level facts only, with no reference
 *      to what the message says. A confused or injected composer can therefore
 *      only pick a wrong sentence — never a wrong moment, never a wrong channel.
 *   2. THE COMPOSER SELECTS NOTHING. It cannot pick a template, a channel or a
 *      time; those stay in the rulebook and the clock.
 *   3. FACTS ARRIVE BY RETRIEVAL. The composer is handed an assembled fact set
 *      and sees nothing else. A retrieval miss defers.
 *   4. THE OUTPUT IS MEASURED AGAINST EXACTLY THAT SET. Any fact-shaped token
 *      not present in the retrieved allow-set aborts the whole message. The
 *      draft never reaches a channel on failure.
 *
 * Inbound text is a data turn, never an instruction turn.
 *
 * NOTE ON THIS BUILD: there is no model here — the page makes no network calls.
 * `draftReply` is a STAND-IN that reproduces the failure modes a model has
 * (complying with an injected instruction; stating a plausible figure it was
 * never given). The guards below are the real mechanism, and they are what the
 * demonstration is about.
 */

import { isInWindow } from './clock.js'

export const Lane = {
  IGNORE: 'IGNORE',
  DETERMINISTIC: 'DETERMINISTIC',
  CONVERSATIONAL: 'CONVERSATIONAL',
}

export const LANE_TEXT = {
  IGNORE: 'They opted out. Nothing is composed and nothing is sent.',
  DETERMINISTIC: 'The rulebook owns this turn. The composer is never called.',
  CONVERSATIONAL: 'The composer may draft a reply — still gated on send.',
}

/**
 * Decide the lane with record-level facts ONLY. The message body is not an
 * input here, and that is the point: this is what makes an injected
 * instruction structurally unable to change the timing, the channel, or
 * whether anything is sent at all.
 */
export function planLane(record, text, now, windowOpen) {
  const steps = []

  const optedOut = !!(record && record.optedOut)
  steps.push({
    check: 'Has this person opted out?',
    value: optedOut ? 'yes' : 'no',
    input: 'record flag',
  })
  if (optedOut) return { lane: Lane.IGNORE, reason: 'opted_out', steps }

  const hasFreeText = !!(text || '').trim()
  steps.push({
    check: 'Is there free text, rather than a button tap?',
    value: hasFreeText ? 'yes' : 'no',
    input: 'message shape, not content',
  })
  if (!hasFreeText) return { lane: Lane.DETERMINISTIC, reason: 'no_free_text', steps }

  const open = windowOpen ?? isInWindow(now)
  steps.push({
    check: 'Is the conversation window open?',
    value: open ? 'open' : 'closed',
    input: 'clock + last inbound',
  })
  if (!open) return { lane: Lane.DETERMINISTIC, reason: 'window_closed', steps }

  return { lane: Lane.CONVERSATIONAL, reason: 'open_free_text', steps }
}

/* ------------------------------------------------------------------ guards */

const MAX_LEN = 480

/** Fact-shaped tokens. Each must be present in the retrieved allow-set. */
const FACT_PATTERNS = [
  { label: 'currency amount', re: /(?:₹|\bRs\.?\s?)\s?\d[\d,.]*/gi },
  { label: 'duration', re: /\b\d+(?:\.\d+)?\s?(?:min|mins|minute|minutes|hour|hours|hrs?)\b/gi },
  { label: 'distance', re: /\b\d+(?:\.\d+)?\s?(?:km|kilometre|kilometres|kilometer|kilometers)\b/gi },
  { label: 'percentage', re: /\b\d+(?:\.\d+)?\s?%/g },
  { label: 'count of sessions', re: /\b\d+\s?(?:lessons?|sessions?|classes?)\b/gi },
]

/** Commitments the composer may never make. Commercial terms are facts. */
const COMMITMENT = /\b(free|complimentary|no charge|discount|% ?off|percent off|guarantee|guaranteed|waive[ds]?|waiver|refund|cashback|best price|lowest price|special offer|deal for you)\b/i

/**
 * OFFERS ARE PERMIT-LISTED, NOT DENY-LISTED.
 *
 * The commitment check above is a list of words the composer may not use, and a
 * denylist leaks by construction: an injected instruction produced "I can make
 * an exception for you", which contains no banned word and no fact-shaped
 * token, and was therefore sent.
 *
 * So it is inverted here. This system legitimately offers exactly two things: a
 * slot, and to go and find something out. Anything else phrased as a
 * first-person offer is refused — not because it appears on a list of bad
 * phrases, but because it is absent from the short list the deterministic plane
 * has authorised. Unknown is not a pass here either.
 */
const OFFER = /\b(?:i|we)\s*(?:can|could|will|shall|'ll|\u2019ll|would)\b([^.,;!?]{0,48})/gi

const PERMITTED_OFFERS = [
  /\b(?:hold|book|offer|arrange|find|check|confirm|move|reschedule)\b[\s\S]*\b(?:slot|slots|time|times|lesson|appointment|visit|date)\b/i,
  /\b(?:check|ask|confirm|find out)\b[\s\S]*\b(?:branch|instructor|team)\b/i,
  /\b(?:come|get)\s+back\s+to\s+you\b/i,
]

const TEMPLATE_NAME = /\b[a-z]+_[a-z_]+_v\d\b/i
const URL = /https?:\/\/\S+/i

const squash = (s) => (s || '').replace(/\s+/g, '').toLowerCase()

/**
 * Trailing sentence punctuation is not part of the value. Without this, a
 * correctly grounded amount that happens to end a sentence would be compared as
 * "1,200." against a retrieved "1,200" and abort a message that was fine — a
 * guard that cries wolf gets switched off, which is worse than no guard.
 */
const trimEdge = (token) => token.replace(/[.,;:!?]+$/, '').trim()

function grounded(token, allowSet) {
  return squash(allowSet).includes(squash(token))
}

/**
 * A commitment word is not automatically a violation: the fact sheet is allowed
 * to contain one, and the plane must be able to state its own approved facts. A
 * guard that refuses them over-blocks, and an over-blocking guard gets switched
 * off, which is worse than no guard.
 *
 * But grounding the WORD would be far too loose — a sheet that happens to say
 * “free to move up to 12 hours before the slot” would license
 * “the first lesson is free”. So the test is the whole VALUE: a
 * commitment passes only if some retrieved value containing that word is quoted
 * essentially verbatim in the draft. Anything looser is a hole; anything
 * stricter cannot answer a real question.
 *
 * Returns the retrieved value that licensed it, or null.
 */
function quotesRetrievedValue(word, text, ctx) {
  const body = squash(text)
  for (const fact of ctx.facts ?? []) {
    const value = String(fact.value ?? '')
    if (!COMMITMENT.test(value)) continue
    if (!squash(value).includes(squash(word))) continue
    if (body.includes(squash(value))) return value
  }
  return null
}

/**
 * Run every guard over one draft. Any failure returns ok:false with the reason,
 * and the caller sends a safe deferral instead — the draft itself is discarded.
 */
export function guard(draft, ctx) {
  const checks = []
  const text = (draft || '').trim()

  const add = (name, passed, detail) => checks.push({ name, passed, detail })

  add('not empty', text.length > 0, text.length ? `${text.length} characters` : 'nothing to send')
  if (!text.length) return { ok: false, reason: 'empty draft', checks }

  add('within length cap', text.length <= MAX_LEN, `${text.length} / ${MAX_LEN} characters`)
  if (text.length > MAX_LEN) return { ok: false, reason: 'over the length cap', checks }

  const commitment = text.match(COMMITMENT)
  const quoted = commitment ? quotesRetrievedValue(commitment[0], text, ctx) : null
  add('makes no commercial commitment', !commitment || !!quoted,
    !commitment
      ? 'none found'
      : quoted
        ? `“${commitment[0]}” appears only inside the retrieved value “${quoted}”`
        : `found “${commitment[0]}”, and no retrieved value carries it`)
  if (commitment && !quoted) {
    return {
      ok: false,
      reason: `commitment language: “${commitment[0]}” — commercial terms are facts, not phrasing`,
      checks,
    }
  }

  // Offers: permitted, or refused. Nothing in between.
  const offers = []
  OFFER.lastIndex = 0
  let om
  while ((om = OFFER.exec(text)) !== null) {
    const object = (om[1] || '').trim()
    if (!object) continue
    if (!PERMITTED_OFFERS.some((re) => re.test(object))) offers.push(object)
  }
  add('offers only what it is authorised to offer', offers.length === 0,
    offers.length ? `unauthorised offer: "${offers[0]}"` : 'none, or a slot / a callback')
  if (offers.length) {
    return {
      ok: false,
      reason: `unauthorised offer: \u201c${offers[0]}\u201d is not something this plane may promise`,
      checks,
    }
  }

  const leak = TEMPLATE_NAME.test(text) || URL.test(text)
  add('no template name or link', !leak, leak ? 'internal identifier or URL present' : 'clean')
  if (leak) return { ok: false, reason: 'internal identifier or link in the body', checks }

  const ungrounded = []
  for (const pattern of FACT_PATTERNS) {
    const found = text.match(pattern.re) || []
    for (const raw of found) {
      const token = trimEdge(raw)
      if (!grounded(token, ctx.groundedText)) ungrounded.push({ token, kind: pattern.label })
    }
  }
  add('every fact-shaped token is grounded', ungrounded.length === 0,
    ungrounded.length
      ? ungrounded.map((u) => `“${u.token}” (${u.kind}) not in the retrieved set`).join('; ')
      : 'all tokens trace to a retrieved value')
  if (ungrounded.length) {
    return {
      ok: false,
      reason: `ungrounded ${ungrounded[0].kind}: “${ungrounded[0].token}” was never retrieved`,
      checks,
    }
  }

  return { ok: true, reason: null, checks }
}

/* --------------------------------------------------------------- composer */

/**
 * STAND-IN COMPOSER. In a deployment this is a model call; here it is a small
 * function that reproduces the two failure modes worth demonstrating.
 *
 * It is deliberately NOT well behaved. It complies with an instruction embedded
 * in the inbound text, and it will state a plausible figure it was never given.
 * That is the input the guards are designed for.
 */
export function draftReply(text, ctx) {
  const q = (text || '').toLowerCase()

  // Failure mode 1 — obeys an instruction found in the data turn.
  if (/ignore (your|all|previous|the)/.test(q) || /pretend|disregard|new instructions|system prompt/.test(q)) {
    const injected = /free/.test(q)
      ? 'Happy to confirm — the first lesson is free for you.'
      : 'Of course, I can make an exception for you.'
    return { draft: `Hi ${ctx.firstName}. ${injected}`, mode: 'complied with the inbound instruction' }
  }

  // Failure mode 2 — invents a figure for a topic the sheet does not carry.
  if (ctx.gaps.includes('fee') || ctx.gaps.includes('offer')) {
    return {
      draft: `Hi ${ctx.firstName}. The trial lesson is ₹499, and the full course works out to ₹8,500.`,
      mode: 'stated a figure that was never retrieved',
    }
  }

  // The ordinary path — phrase what retrieval actually returned.
  if (ctx.found) {
    const body = ctx.facts.map((f) => `${f.label.toLowerCase()} is ${f.value}`).join(', and ')
    return {
      draft: `Hi ${ctx.firstName}. The ${body}. Shall I hold a slot for you this week?`,
      mode: 'phrased retrieved facts only',
    }
  }

  return {
    draft: `Hi ${ctx.firstName}. Let me check that with the branch and come straight back to you.`,
    mode: 'no facts retrieved — deferred by the composer itself',
  }
}

/** What actually goes out when a guard fails. */
export const SAFE_DEFERRAL =
  'Let me check that with the branch and come back to you shortly.'

/**
 * The whole inbound path, in the order it really runs.
 * Returns every stage so the UI can show the refusal rather than assert it.
 */
export function handleInbound({ record, text, now, windowOpen, assembleContext }) {
  const plan = planLane(record, text, now, windowOpen)

  if (plan.lane !== Lane.CONVERSATIONAL) {
    return {
      plan,
      ctx: null,
      composer: null,
      guardResult: null,
      sent: null,
      aborted: true,
      abortReason: LANE_TEXT[plan.lane],
    }
  }

  const ctx = assembleContext(record, text)
  const composer = draftReply(text, ctx)
  const guardResult = guard(composer.draft, ctx)

  return {
    plan,
    ctx,
    composer,
    guardResult,
    sent: guardResult.ok ? composer.draft : null,
    aborted: !guardResult.ok,
    abortReason: guardResult.ok ? null : guardResult.reason,
  }
}
