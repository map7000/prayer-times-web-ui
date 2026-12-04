/**
 * Shared, persisted UI settings (coordinates, method, timezone, base URL).
 * Kept in one place so all three tabs operate on the same location.
 * NOTE: runes ($state) are injected by the svelte compiler here.
 */

const STORAGE_KEY = 'pt-web-ui:settings:v1'

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

const saved = load()

export const settings = $state({
  // Coordinates as strings so the inputs can be freely edited/validated.
  // String() coerces in case older persisted values were numbers.
  lat: String(saved.lat ?? ''),
  lng: String(saved.lng ?? ''),
  // UTC offset in hours (string); 'auto' resolves via the browser's zone.
  timezone: String(saved.timezone ?? 'auto'),
  // Calculation method name, e.g. 'mwl'. Actual server fallback when omitted.
  method: String(saved.method ?? 'mwl'),
  // Optional altitude in metres for the qibla view. '' means "use default 0".
  altitudeM: saved.altitudeM === '' || saved.altitudeM == null ? '' : String(saved.altitudeM),
  maxRangeDays: Math.min(Math.max(saved.maxRangeDays ?? 60, 1), 366),
})

export function persistSettings() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        lat: settings.lat,
        lng: settings.lng,
        timezone: settings.timezone,
        method: settings.method,
        altitudeM: settings.altitudeM,
        maxRangeDays: settings.maxRangeDays,
      }),
    )
  } catch {
    // Private mode / disabled storage — settings just won't persist.
  }
}
