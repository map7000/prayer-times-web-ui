/** Small helpers shared across the app. */

/** The nine canonical prayer-time fields, in table order. */
export const PRAYER_FIELDS = [
  ['imsak', 'Imsak', 'Fasting begins (suhoor ends)'],
  ['fajr', 'Fajr', 'Dawn prayer'],
  ['sunrise', 'Sunrise', 'Shurooq / sunrise'],
  ['dhuhr', 'Dhuhr', 'Midday prayer'],
  ['asr', 'Asr', 'Afternoon prayer'],
  ['sunset', 'Sunset', 'Sun dips below horizon'],
  ['maghrib', 'Maghrib', 'Sunset prayer'],
  ['isha', 'Isha', 'Night prayer'],
  ['midnight', 'Midnight', 'Islamic midnight'],
]

/** The seven fields the range endpoint returns, in table order. */
export const RANGE_FIELDS = [
  ['fajr', 'Fajr'],
  ['sunrise', 'Sunrise'],
  ['dhuhr', 'Dhuhr'],
  ['asr', 'Asr'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isha'],
]

export const WMM_MIN_DATE = '2020-01-01'
export const WMM_MAX_DATE = '2029-12-31'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const pad2 = (n) => String(n).padStart(2, '0')

/** True when a value is missing or only whitespace (works for strings/numbers). */
export function blankStr(v) {
  return String(v ?? '').trim() === ''
}

/** Today (client-local) as YYYY-MM-DD. */
export function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function isValidDateStr(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

function fromUtcParts(y, m, d) {
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`
}

/** Add n days to a YYYY-MM-DD string. */
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + n)
  return fromUtcParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

/** Full days between two dates (positive if b is after a). */
export function diffDays(a, b) {
  const [ya, ma, da] = a.split('-').map(Number)
  const [yb, mb, db] = b.split('-').map(Number)
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000)
}

/** Clamp an ISO date into the [min, max] window. */
export function clampDate(s, min, max) {
  if (diffDays(min, s) < 0) return min
  if (diffDays(s, max) < 0) return max
  return s
}

/**
 * Default date for the qibla picker: today if it's inside the WMM model
 * validity window (2020-01-01 .. 2029-12-31), otherwise the closest edge.
 */
export function defaultQiblaDate() {
  return clampDate(localToday(), WMM_MIN_DATE, WMM_MAX_DATE)
}

/** "HH:MM" -> minutes since midnight, or null. */
export function timeToMinutes(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? '')
  if (!m) return null
  const h = Number(m[1])
  const mm = Number(m[2])
  if (h > 23 || mm > 59) return null
  return h * 60 + mm
}

/** Render an API time value. "-----" (undefined time) renders as an em dash. */
export function fmtTime(t) {
  return /^(\d{1,2}):(\d{2})$/.test(t ?? '') ? t : '—'
}

/** Format a coordinate for the request-echo chips. */
export function fmtCoord(n) {
  const num = Number(n)
  return Number.isFinite(num) ? String(Math.round(num * 10000) / 10000) : String(n)
}

/** "3" / "3.5" / "-7" -> "UTC+03:00" / "UTC+03:30" / "UTC−07:00" */
export function fmtOffset(raw) {
  const n = Number(raw)
  if (!Number.isFinite(n)) return 'UTC'
  const sign = n < 0 ? '−' : '+'
  const abs = Math.abs(n)
  const h = Math.trunc(abs)
  let m = Math.round((abs - h) * 60)
  let hh = h
  if (m === 60) {
    hh += 1
    m = 0
  }
  return `UTC${sign}${pad2(hh)}:${pad2(m)}`
}

/** IANA zone of the browser, e.g. "Europe/Istanbul". */
export function deviceZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** Current browser offset in hours, e.g. 3 or -7.5. */
export function deviceOffsetNow() {
  return -new Date().getTimezoneOffset() / 60
}

/**
 * UTC offset (hours, fractional) that `zone` observes at local noon of
 * `dateStr`. Returns null if it can't be determined.
 */
export function zoneOffsetHours(dateStr, zone) {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      timeZoneName: 'shortOffset',
    })
    const parts = dtf.formatToParts(new Date(`${dateStr}T12:00:00Z`))
    const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? ''
    const m = /GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?/.exec(name)
    if (!m) return null
    if (!m[1]) return 0
    const sign = m[1] === '+' ? 1 : -1
    return sign * (Number(m[2]) + Number(m[3] ?? 0) / 60)
  } catch {
    return null
  }
}

/**
 * Resolve the settings' timezone choice into a numeric offset for the API.
 * 'auto' -> offset of the browser's zone at the given date (falls back to
 * the current device offset). Otherwise the stored value must parse as a
 * number within ±24.
 */
export function resolveTimezone(configured, dateStr) {
  if (configured === 'auto') {
    const s = isValidDateStr(dateStr) ? dateStr : localToday()
    return zoneOffsetHours(s, deviceZone()) ?? deviceOffsetNow()
  }
  const n = Number(configured)
  if (!Number.isFinite(n) || n < -24 || n > 24) {
    throw new Error('Timezone offset must be a number between -24 and 24 hours.')
  }
  return n
}

/** Human text for the timezone picker's "auto" option. */
export function autoTzLabel(dateStr) {
  const zone = deviceZone()
  const h = zoneOffsetHours(isValidDateStr(dateStr) ? dateStr : localToday(), zone)
  const offText =
    h === null ? fmtOffset(deviceOffsetNow()) : fmtOffset(h)
  return `Auto (${offText}, ${zone})`
}

/**
 * The current wall-clock minutes and date as observed in the given offset —
 * used for "next prayer" highlighting.
 */
export function nowInOffset(offsetHours) {
  const shifted = new Date(Date.now() + offsetHours * 3600000)
  const minutes = shifted.getUTCHours() * 60 + shifted.getUTCMinutes()
  const date = fromUtcParts(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate())
  return { minutes, date }
}

/**
 * Which prayer comes next, given a times object and the wall-clock minutes
 * now (in the same offset). Midnight is treated as next-day when it falls
 * before imsak (e.g. standard midnight between isha and dawn). Returns
 * null when nothing is computable.
 */
export function nextPrayer(times, nowMinutes) {
  const anchor = timeToMinutes(times.imsak) ?? timeToMinutes(times.fajr)
  if (anchor === null) return null

  const items = []
  for (const [key, label] of PRAYER_FIELDS) {
    const m = timeToMinutes(times[key])
    if (m === null) continue
    items.push({ key, label, time: times[key], minutes: m, day: m < anchor ? 1 : 0 })
  }
  if (!items.length) return null

  items.sort((a, b) => a.minutes + a.day * 1440 - (b.minutes + b.day * 1440))
  for (const it of items) {
    if (it.minutes + it.day * 1440 > nowMinutes) {
      return { ...it, deltaMin: it.minutes + it.day * 1440 - nowMinutes }
    }
  }
  return null
}

/** "2 h 05 min" style countdown text. */
export function humanizeMinutes(min) {
  const m = Math.max(0, Math.round(min))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  if (r === 0) return `${h} h`
  return `${h} h ${pad2(r)} min`
}

/** Compact number formatting for bearings/distances. */
export function fmtNumber(v, digits = 1) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  })
}

/** Parse a decimal coordinate input, throwing a user-friendly message. */
export function parseCoordinate(value, kind /* 'lat' | 'lng' */) {
  const raw = String(value ?? '').trim()
  if (!raw) throw new Error('Coordinates are required.')
  const n = Number(raw)
  if (!Number.isFinite(n)) throw new Error(`"${raw.slice(0, 24)}" is not a valid number.`)
  const limit = kind === 'lat' ? 90 : 180
  const name = kind === 'lat' ? 'Latitude' : 'Longitude'
  if (n < -limit || n > limit) {
    throw new Error(`${name} must be between -${limit} and ${limit} degrees.`)
  }
  return n
}

/** Parse the optional altitude input ('' => default 0m). Range per API spec. */
export function parseAltitude(value) {
  const raw = String(value ?? '').trim()
  if (raw === '') return 0
  const n = Number(raw)
  if (!Number.isFinite(n)) throw new Error(`"${raw.slice(0, 24)}" is not a valid altitude.`)
  if (n < -1000 || n > 850000) {
    throw new Error('Altitude must be between -1000 m and 850 000 m.')
  }
  return n
}
