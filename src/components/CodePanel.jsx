import React, { useMemo } from 'react'

/**
 * §8 — the code-shape panel.
 *
 * Collapsed by default via a native <details>, so keyboard and screen readers
 * work without a line of JS.
 *
 * Highlighting is hand-rolled. A highlighter library would be a new dependency
 * and most of them fetch a theme, which breaks the zero-network-request rule.
 * The palette is monochrome, so "highlighting" here means WEIGHT and OPACITY —
 * never hue.
 */

const KEYWORDS = new Set([
  'export', 'function', 'const', 'let', 'for', 'of', 'if', 'return', 'continue',
  'null', 'true', 'false', 'new', 'class', 'import', 'from',
])

/**
 * Tokenise for display only. Comments and strings win over everything, then
 * identifiers followed by "(" read as calls, then keywords. Good enough to give
 * the eye a hierarchy; it is not a parser and does not need to be.
 */
function tokenise(src) {
  const out = []
  const re = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('[^']*'|"[^"]*"|`[^`]*`)|([A-Za-z_$][\w$]*)|(\s+)|([^\sA-Za-z_$]+)/g
  let m
  while ((m = re.exec(src)) !== null) {
    if (m[1]) out.push({ t: 'com', v: m[1] })
    else if (m[2]) out.push({ t: 'str', v: m[2] })
    else if (m[3]) {
      const next = src[re.lastIndex]
      if (KEYWORDS.has(m[3])) out.push({ t: 'kw', v: m[3] })
      else if (next === '(') out.push({ t: 'fn', v: m[3] })
      else out.push({ t: 'id', v: m[3] })
    } else out.push({ t: 'id', v: m[4] ?? m[5] })
  }
  return out
}

export default function CodePanel({ summary, code, caption }) {
  const tokens = useMemo(() => tokenise(code), [code])
  return (
    <details className="code">
      <summary>{summary}</summary>
      <pre>
        <code>
          {tokens.map((tk, i) =>
            tk.t === 'id' ? tk.v : <span key={i} className={`tok-${tk.t}`}>{tk.v}</span>,
          )}
        </code>
      </pre>
      <p className="code-cap">{caption}</p>
    </details>
  )
}

/**
 * The mechanism this demo demonstrates, verbatim from src/engine/. Not an
 * excerpt and not a reconstruction — this is the code running on the page.
 *
 * Deliberately NOT a state-machine transition table: this system has no
 * adjacency table. Legality is a property of the rulebook, and the two locked
 * structural rows are what hold it. Showing an invented table would
 * misrepresent the architecture the panel exists to prove.
 */
export const MATCHER_SOURCE = `/** FIRST ROW where stage, event, time-of-day and the named predicate all hold. */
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

export function checkPasses(name, record, now) {
  if (!name) return true
  const fn = CHECKS[name]
  // An unknown predicate name blocks. A rule we cannot evaluate is not a rule
  // we may fire — being unsure is never permission.
  if (!fn) return false
  return fn(record, now)
}`

export const GUARD_SOURCE = `const ungrounded = []
for (const pattern of FACT_PATTERNS) {
  const found = text.match(pattern.re) || []
  for (const raw of found) {
    const token = trimEdge(raw)
    if (!grounded(token, ctx.groundedText)) ungrounded.push({ token, kind: pattern.label })
  }
}
if (ungrounded.length) {
  return {
    ok: false,
    reason: \`ungrounded \${ungrounded[0].kind}: "\${ungrounded[0].token}" was never retrieved\`,
    checks,
  }
}`
