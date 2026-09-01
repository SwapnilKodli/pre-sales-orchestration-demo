/**
 * THE FACT SHEET — retrieval only. No generation happens here.
 *
 * A lookup either returns a value or returns nothing. "Nothing" is a real
 * answer and it means defer; it never means "answer from general knowledge".
 *
 * The sheet is deliberately incomplete. There is no fee anywhere in it, because
 * a coverage gap is exactly what the grounding guard exists to catch, and a
 * demo that only shows the happy path proves nothing.
 */

export const FACT_SHEET = [
  { key: 'trial_duration', label: 'Trial lesson length', value: '45 minutes' },
  { key: 'vehicle', label: 'Vehicle', value: 'a dual-control hatchback' },
  { key: 'transmission', label: 'Transmission options', value: 'manual and automatic' },
  { key: 'branch_hours', label: 'Branch hours', value: 'Monday to Saturday, 10:00 to 20:00' },
  { key: 'service_radius', label: 'Pick-up radius', value: '18 km from the branch' },
  { key: 'instructor', label: 'Instructor ratio', value: 'one instructor per learner' },
  { key: 'permit_help', label: 'Learner permit', value: 'the branch helps with permit paperwork' },
  { key: 'reschedule', label: 'Rescheduling', value: 'free to move up to 12 hours before the slot' },
]

/** Keyword → field. A question that maps to nothing is a miss, and a miss defers. */
const ROUTES = [
  { key: 'trial_duration', words: ['how long', 'duration', 'length', 'minutes', 'hour'] },
  { key: 'vehicle', words: ['car', 'vehicle', 'which car', 'what car'] },
  { key: 'transmission', words: ['manual', 'automatic', 'gear', 'transmission'] },
  { key: 'branch_hours', words: ['open', 'hours', 'timing', 'when are you'] },
  { key: 'service_radius', words: ['pick up', 'pick-up', 'radius', 'area', 'far', 'come to'] },
  { key: 'instructor', words: ['instructor', 'trainer', 'teacher'] },
  { key: 'permit_help', words: ['permit', 'licence', 'license', 'paperwork'] },
  { key: 'reschedule', words: ['reschedule', 'move', 'change the', 'cancel'] },
]

/** Topics we can recognise but cannot answer — the honest gap. */
const KNOWN_GAPS = [
  { topic: 'fee', words: ['cost', 'price', 'fee', 'charge', 'how much', 'rate', 'rupees', 'payment'] },
  { topic: 'offer', words: ['discount', 'offer', 'free', 'deal', 'cheaper', 'waive'] },
]

export function lookup(key) {
  const row = FACT_SHEET.find((f) => f.key === key)
  return row ? row.value : null
}

/**
 * Route a question to the fields it needs. Returns the matched fields and,
 * separately, any recognised-but-unanswerable topic, so the caller can say
 * WHY it is deferring rather than just failing.
 */
export function route(question) {
  const q = (question || '').toLowerCase()
  const hits = []
  for (const r of ROUTES) {
    if (r.words.some((w) => q.includes(w))) hits.push(r.key)
  }
  const gaps = KNOWN_GAPS.filter((g) => g.words.some((w) => q.includes(w))).map((g) => g.topic)
  return { hits, gaps }
}

/**
 * THE CONTEXT ASSEMBLER — everything here is a lookup.
 *
 * `groundedText` is the allow-set the output guard measures against. It cannot
 * contain anything retrieval did not return, which is the whole mechanism: the
 * composer only ever sees facts, and the guard checks the composed text against
 * exactly this string.
 */
export function assembleContext(record, question) {
  const { hits, gaps } = route(question)
  const facts = hits.map((k) => FACT_SHEET.find((f) => f.key === k)).filter(Boolean)
  const groundedText = facts.map((f) => f.value).join(' | ')
  return {
    firstName: record ? record.name.split(' ')[0] : 'there',
    facts,
    gaps,
    groundedText,
    found: facts.length > 0,
  }
}
