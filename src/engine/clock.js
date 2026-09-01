/**
 * TIME SENSE.
 *
 * One clock, one representation: epoch milliseconds, treated as local branch
 * time throughout. The demo advances it explicitly — there are no timers and
 * nothing runs in real time, so the same seed always produces the same run.
 *
 * The contact window is the only place time-of-day carries meaning, and the
 * dial cut-off sits before the window closes so a call that starts can finish
 * inside it.
 */

export const MIN = 60 * 1000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

/** Contact window, in whole hours of the branch's day. */
export const WINDOW_OPEN_H = 10
export const DIAL_CUTOFF_H = 19.5
export const WINDOW_CLOSE_H = 20

/** A fixed origin, so every run of the demo tells the same story. */
export const EPOCH = Date.UTC(2031, 2, 3, 9, 12, 0)

export function hourOf(t) {
  const d = new Date(t)
  return d.getUTCHours() + d.getUTCMinutes() / 60
}

export function dayIndex(t) {
  return Math.floor((t - EPOCH) / DAY)
}

/** Inside the window and before the dial cut-off. */
export function isDialable(t) {
  const h = hourOf(t)
  return h >= WINDOW_OPEN_H && h < DIAL_CUTOFF_H
}

/** Inside the window at all (messages may go out later than calls may start). */
export function isInWindow(t) {
  const h = hourOf(t)
  return h >= WINDOW_OPEN_H && h < WINDOW_CLOSE_H
}

export function timeOfDayLabel(t) {
  return isDialable(t) ? 'day' : 'evening'
}

function atHour(t, h) {
  const d = new Date(t)
  const whole = Math.floor(h)
  d.setUTCHours(whole, Math.round((h - whole) * 60), 0, 0)
  return d.getTime()
}

export function nextMorning(t) {
  const today = atHour(t, WINDOW_OPEN_H)
  return today > t ? today : atHour(t + DAY, WINDOW_OPEN_H)
}

/** Morning → afternoon → next morning. */
export function nextDaypart(t) {
  const h = hourOf(t)
  if (h < WINDOW_OPEN_H) return atHour(t, WINDOW_OPEN_H)
  if (h < 14) return atHour(t, 15)
  return nextMorning(t)
}

/** Never today: tomorrow, in the other half of the day. */
export function nextDayOtherHalf(t) {
  const target = hourOf(t) < 14 ? 15.5 : WINDOW_OPEN_H + 0.5
  return atHour(t + DAY, target)
}

/** Measured BACKWARDS from the appointment, not forward from now. */
export function beforeAppointment(appointmentAt, now, minutes) {
  if (!appointmentAt) return now + minutes * MIN
  const candidate = appointmentAt - minutes * MIN
  return candidate > now ? candidate : now + 5 * MIN
}

/**
 * Resolve a row's `after` value into an absolute instant. Sentinels read values
 * the enquiry itself carries, so a plan the person stated always beats an
 * interval we chose.
 */
export function resolveDue(sentinel, now, record) {
  if (sentinel === null || sentinel === undefined) return now
  if (typeof sentinel === 'number') return now + sentinel * MIN
  if (sentinel === 'next_morning') return nextMorning(now)
  if (sentinel === 'next_daypart') return nextDaypart(now)
  if (sentinel === 'next_day_other_half') return nextDayOtherHalf(now)
  if (sentinel === 'stated_time') return record.statedTimeAt ?? nextDaypart(now)
  if (sentinel === 'wake_time') return record.wakeAt ?? now + 7 * DAY
  if (sentinel === 'lesson_time') return record.lessonAt ?? now + 3 * HOUR
  if (typeof sentinel === 'string' && sentinel.startsWith('lesson_minus:')) {
    const mins = Number(sentinel.split(':')[1])
    return beforeAppointment(record.lessonAt, now, mins)
  }
  return now + 60 * MIN
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function fmt(t) {
  if (t === null || t === undefined) return '—'
  const d = new Date(t)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MO[d.getUTCMonth()]} · ${hh}:${mm}`
}

export function fmtShort(t) {
  if (t === null || t === undefined) return '—'
  const d = new Date(t)
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${d.getUTCDate()} ${MO[d.getUTCMonth()]} ${hh}:${mm}`
}
