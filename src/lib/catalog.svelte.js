/**
 * Cached method catalog (from GET /api/v1/methods), used to populate the
 * method dropdown. Falls back to a built-in list from the API spec if the
 * server is unreachable.
 * NOTE: runes ($state) are injected by the svelte compiler here.
 */

export const FALLBACK_METHODS = [
  { name: 'mwl', display_name: 'Muslim World League (MWL)', description: 'Europe, Far East, parts of USA — server fallback default', params: { fajr: 18, maghrib: 0, isha: 17, midnight: 'Standard' } },
  { name: 'isna', display_name: 'Islamic Society of North America', description: 'North America', params: { fajr: 15, maghrib: 0, isha: 15, midnight: 'Standard' } },
  { name: 'egypt', display_name: 'Egyptian General Authority of Survey', description: 'Africa, Syria, Iraq, Lebanon, Malaysia', params: { fajr: 19.5, maghrib: 0, isha: 17.5, midnight: 'Standard' } },
  { name: 'makkah', display_name: 'Umm al-Qura University', description: 'Saudi Arabia', params: { fajr: 18.5, maghrib: 0, isha: '90 minutes', midnight: 'Standard' } },
  { name: 'karachi', display_name: 'University of Islamic Sciences, Karachi', description: 'Pakistan, Afghanistan, Bangladesh, India', params: { fajr: 18, maghrib: 0, isha: 18, midnight: 'Standard' } },
  { name: 'tehran', display_name: 'Institute of Geophysics, Tehran', description: 'Shia, Iran', params: { fajr: 17.7, maghrib: 4.5, isha: 14, midnight: 'Jafari' } },
  { name: 'jafari', display_name: 'Jafari / Shia Ithna-Ashari', description: 'Shia, Lebanon, Iraq, Bahrain, Kuwait', params: { fajr: 16, maghrib: 4, isha: 14, midnight: 'Jafari' } },
  { name: 'gulf', display_name: 'Gulf Region', description: 'UAE, Qatar, Bahrain, Kuwait, Oman', params: { fajr: 19.5, maghrib: 0, isha: '90 minutes', midnight: 'Standard' } },
  { name: 'kuwait', display_name: 'Kuwait', description: 'Kuwait', params: { fajr: 18, maghrib: 0, isha: 17.5, midnight: 'Standard' } },
  { name: 'qatar', display_name: 'Qatar', description: 'Qatar', params: { fajr: 18, maghrib: '90 minutes', isha: 17, midnight: 'Standard' } },
  { name: 'singapore', display_name: 'Singapore', description: 'Singapore, Malaysia, Indonesia', params: { fajr: 20, maghrib: 0, isha: 18, midnight: 'Standard' } },
  { name: 'france', display_name: 'France (UOIF - 12°)', description: 'France', params: { fajr: 12, maghrib: 0, isha: 12, midnight: 'Standard' } },
  { name: 'turkey', display_name: 'Turkey (Diyanet)', description: 'Turkey', params: { fajr: 18, maghrib: 0, isha: 17, midnight: 'Standard' } },
  { name: 'russia', display_name: 'Russia', description: 'Russia', params: { fajr: 16, maghrib: 0, isha: 15, midnight: 'Standard' } },
  { name: 'dubai', display_name: 'Dubai', description: 'UAE', params: { fajr: 18.2, maghrib: 0, isha: 18.2, midnight: 'Standard' } },
  { name: 'jakim', display_name: 'JAKIM', description: 'Malaysia', params: { fajr: 20, maghrib: 0, isha: 18, midnight: 'Standard' } },
  { name: 'tunisia', display_name: 'Tunisia', description: 'Tunisia', params: { fajr: 18, maghrib: 0, isha: 18, midnight: 'Standard' } },
  { name: 'algeria', display_name: 'Algeria', description: 'Algeria', params: { fajr: 18, maghrib: 0, isha: 17, midnight: 'Standard' } },
  { name: 'kemenag', display_name: 'KEMENAG', description: 'Indonesia', params: { fajr: 20, maghrib: 0, isha: 18, midnight: 'Standard' } },
  { name: 'morocco', display_name: 'Morocco', description: 'Morocco', params: { fajr: 19, maghrib: 0, isha: 17, midnight: 'Standard' } },
  { name: 'portugal', display_name: 'Portugal (Lisbon)', description: 'Portugal', params: { fajr: 18.5, maghrib: 0, isha: 17.5, midnight: 'Standard' } },
  { name: 'jordan', display_name: 'Jordan', description: 'Jordan', params: { fajr: 18, maghrib: '5 minutes', isha: 18, midnight: 'Standard' } },
  { name: 'moonsighting', display_name: 'Moonsighting Committee Worldwide', description: 'Moonsighting Committee method', params: { fajr: 18, maghrib: '3 minutes', isha: 18, midnight: 'Standard' } },
]

export const CATEGORY_LABELS = {
  north_america: 'North America',
  europe: 'Europe',
  middle_east: 'Middle East',
  asia: 'Asia',
  africa: 'Africa',
  shia: 'Shia',
  eastern_europe: 'Eastern Europe',
  southern_europe: 'Southern Europe',
}

export const catalog = $state({
  methods: FALLBACK_METHODS,
  categories: null,
  defaultMethod: 'mwl',
  loaded: false,
  error: null,
})

let inFlight = null

export async function loadCatalog() {
  if (catalog.loaded || inFlight) return inFlight

  inFlight = (async () => {
    try {
      const body = await getMethods()
      catalog.methods = body.methods ?? FALLBACK_METHODS
      catalog.categories = body.categories ?? null
      catalog.defaultMethod = body.default ?? 'mwl'
      catalog.error = null
    } catch (err) {
      catalog.error = err?.message ?? String(err)
      // Keep the built-in fallback list.
    } finally {
      catalog.loaded = true
      inFlight = null
    }
  })()

  return inFlight
}

/**
 * Group the catalog methods by the categories reported by the server.
 * `tehran` and `jafari` are distinct presets (as of the latest API revision).
 */
export function groupedMethods() {
  const groups = []
  const seen = new Set()

  if (catalog.categories) {
    for (const [key, names] of Object.entries(catalog.categories)) {
      const options = (names || [])
        .filter((n) => catalog.methods.some((m) => m.name === n))
        .map((n) => {
          const m = catalog.methods.find((x) => x.name === n)
          seen.add(n)
          return m
        })
      if (options.length) {
        groups.push({
          label: CATEGORY_LABELS[key] ?? key,
          slug: key,
          options,
        })
      }
    }
  }

  const rest = catalog.methods.filter((m) => !seen.has(m.name))
  if (rest.length) {
    groups.push({
      label: catalog.categories ? 'Other' : 'All methods',
      slug: 'other',
      options: rest,
    })
  }
  return groups
}
