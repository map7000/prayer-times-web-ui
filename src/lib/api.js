/**
 * API client for the prayer-times-api service.
 *
 * Success responses look like { status: 'success', data, request }.
 * Errors may be the JSON envelope ({ status: 'error', error, details? })
 * or a plain-text Axum deserialization error — both are normalized into
 * a thrown ApiError.
 */

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://127.0.0.1:3000'

export class ApiError extends Error {
  constructor(message, status = 0, details = undefined) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

async function request(path) {
  let res
  try {
    res = await fetch(path)
  } catch (err) {
    throw new ApiError(`Could not reach the API server (${API_BASE}). Is it running?`)
  }

  const text = await res.text()

  if (res.ok) {
    try {
      const body = JSON.parse(text)
      if (body && body.status === 'success') return body
    } catch {
      // fall through
    }
    throw new ApiError('Unexpected success response from the server.', res.status)
  }

  // Error path — JSON envelope first, plain-text fallback.
  throw await toError(res, text)
}

/** Like request(), but for endpoints that return raw JSON (no envelope): /health, /api/v1/methods. */
async function rawRequest(path) {
  let res
  try {
    res = await fetch(path)
  } catch (err) {
    throw new ApiError(`Could not reach the API server (${API_BASE}). Is it running?`)
  }

  const text = await res.text()

  if (res.ok) {
    try {
      return JSON.parse(text)
    } catch {
      throw new ApiError('Unexpected response from the server.', res.status)
    }
  }

  throw await toError(res, text)
}

async function toError(res, text) {
  try {
    const body = JSON.parse(text)
    if (body && body.status === 'error') {
      return new ApiError(body.error || 'Request failed.', res.status, body.details)
    }
  } catch {
    // not the envelope — plain text (e.g. Axum deserialization 400)
  }
  return new ApiError(
    res.status === 400 && text
      ? `Invalid request: ${text}`
      : `Request failed with HTTP ${res.status}.`,
    res.status,
  )
}

/** GET /health — { status, service, version } (raw JSON, no envelope). */
export function getHealth() {
  return rawRequest(`${API_BASE}/health`)
}

/** GET /api/v1/methods — { methods, default, categories, usage_note } (raw JSON). */
export function getMethods() {
  return rawRequest(`${API_BASE}/api/v1/methods`)
}

/** GET /api/v1/prayer-times — prayer times for a single date. */
export function getPrayerTimes({ lat, lng, date, method, timezone = 0 }) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  })
  if (date) params.set('date', date)
  if (method) params.set('method', method)
  if (timezone !== undefined && timezone !== null && timezone !== '')
    params.set('timezone', String(timezone))
  return request(`${API_BASE}/api/v1/prayer-times?${params}`)
}

/** GET /api/v1/prayer-times/range — inclusive date range. */
export function getPrayerTimesRange({
  lat,
  lng,
  startDate,
  endDate,
  method,
  timezone = 0,
}) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    start_date: startDate,
    end_date: endDate,
  })
  if (method) params.set('method', method)
  if (timezone !== undefined && timezone !== null && timezone !== '')
    params.set('timezone', String(timezone))
  return request(`${API_BASE}/api/v1/prayer-times/range?${params}`)
}

/** GET /api/v1/qibla — compass bearing + distance to the Kaaba. */
export function getQibla({ latitude, longitude, altitudeM = 0, date }) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  })
  if (altitudeM !== undefined && altitudeM !== null && altitudeM !== '')
    params.set('altitude_m', String(altitudeM))
  if (date) params.set('date', date)
  return request(`${API_BASE}/api/v1/qibla?${params}`)
}