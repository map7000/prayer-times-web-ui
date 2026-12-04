# Prayer Times API — Specification for Web UI Development

Service name: `prayer-times-api` (Rust / Axum).

## 1. Base URL & Server

- Default base URL: `http://127.0.0.1:3000`
- Configurable via the `PORT` env var.
- All API routes are served under the configured origin with an `/api/v1`
  prefix. `/health` is unversioned.
- CORS is fully permissive (`Access-Control-Allow-Origin: *`, all methods & headers),
  so the UI can call the API directly from the browser without a proxy.
- No authentication, no rate limiting, no pagination.

## 2. General Conventions

### Response envelope

All success/error responses are JSON. Successful responses use:

```json
{
  "status": "success",
  "data": { ... },
  "request": {
    "date": "<resolved date>",
    "coordinates": [<lat>, <lng>],
    "method": "<method used>",       // omitted on /api/v1/qibla
    "timezone": <timezone used>      // omitted if not provided (qibla always omits)
  }
}
```

`data` is an object for single results and an **array of objects** for the range endpoint.

### Time format

- All times are strings in 24-hour `HH:MM` format, local to the caller's
  supplied (or assumed) timezone offset.
- If a time cannot be computed (e.g. extreme latitude — sun never rises/sets),
  the field is the literal string `"-----"`.

### Dates

- All dates use strict `YYYY-MM-DD` format.
- Omitted date params default to **today on the server** (server-local time).

### Error responses

Standard server-generated errors look like:

```json
{
  "status": "error",
  "error": "<human-readable message>",
  "details": "<optional extra info, only present sometimes>"
}
```

| HTTP status | Meaning | Trigger |
| --- | --- | --- |
| `400 Bad Request` | Invalid input | `lat` outside −90..90, `lng` outside −180..180, unknown `method`, unsupported `school`, malformed query |
| `422 Unprocessable Entity` | Semantically invalid | `end_date` < `start_date`, magnetic model date out of validity window (2020-01-01 .. 2029-12-31) |
| `500 Internal Server Error` | Calculation failure | Extremely high latitude where times are undefined |

**UI caveat:** if a *query value fails to deserialize* (e.g. `lat=abc`,
`date=2026-02-30`), Axum returns a `400` with a plain-text body that is
**not** the JSON envelope. Treat any non-2xx response without a
`status: "error"` JSON body as a generic validation error.

### Calculation methods

Accepted `method` values (case-insensitive) — 23 methods:

| Value | Display name | Region / notes |
| --- | --- | --- |
| `mwl` | Muslim World League (MWL) | Europe, Far East, parts of USA — **server default** |
| `isna` | Islamic Society of North America | North America |
| `egypt` | Egyptian General Authority of Survey | Africa, Syria, Iraq, Lebanon, Malaysia |
| `makkah` | Umm al-Qura University | Saudi Arabia |
| `karachi` | University of Islamic Sciences, Karachi | Pakistan, Afghanistan, Bangladesh, India |
| `tehran` | Institute of Geophysics, Tehran | Shia, Iran |
| `jafari` | Jafari / Shia Ithna-Ashari | Shia, Lebanon, Iraq, Bahrain, Kuwait |
| `gulf` | Gulf Region | UAE, Qatar, Bahrain, Kuwait, Oman |
| `kuwait` | Kuwait | Kuwait |
| `qatar` | Qatar | Qatar |
| `singapore` | Singapore | Singapore, Malaysia, Indonesia |
| `france` | France (UOIF - 12°) | France |
| `turkey` | Turkey (Diyanet) | Turkey |
| `russia` | Russia | Russia |
| `dubai` | Dubai | UAE |
| `jakim` | JAKIM | Malaysia |
| `tunisia` | Tunisia | Tunisia |
| `algeria` | Algeria | Algeria |
| `kemenag` | KEMENAG | Indonesia |
| `morocco` | Morocco | Morocco |
| `portugal` | Portugal | Lisbon |
| `jordan` | Jordan | Jordan |
| `moonsighting` | Moonsighting Committee Worldwide | Fajr/Isha 18°, Maghrib +3 min |

Defaults & fallback behavior the UI should be aware of:

- If `method` is omitted → **`mwl`** is used.
- If `method` is an **unrecognized string** → the server returns **400** with
  the standard error envelope. Validate against `/api/v1/methods` before sending a
  request.
- Note: `/api/v1/methods` reports `"default": "isna"`, but the actual server
  default when `method` is omitted is `mwl`.
- Timezone: omitted `timezone` defaults to `0.0` (UTC offset in hours,
  fractional allowed). Times are given relative to this offset, so a UI must
  always send the user's timezone or offset-interpret the returned times
  accordingly.

---

## 3. Endpoints

### 3.1 `GET /health`

Health check. No parameters.

```json
{
  "status": "healthy",
  "service": "prayer-times-api",
  "version": "<crate version, e.g. 0.1.0>"
}
```

### 3.2 `GET /api/v1/methods`

Returns the method catalog for populating dropdowns.

Shape (truncated):

```json
{
  "methods": [
    {
      "name": "isna",
      "display_name": "Islamic Society of North America (ISNA)",
      "description": "Standard method used in North America",
      "params": { "fajr": 15.0, "isha": 15.0, "maghrib": 0.0, "midnight": "Standard" }
    }
    // ... 23 entries
  ],
  "default": "isna",
  "categories": {
    "north_america": ["isna", "moonsighting"],
    "europe": ["mwl", "france"],
    "middle_east": ["makkah", "gulf", "kuwait", "qatar", "dubai", "jordan"],
    "asia": ["karachi", "singapore", "jakim", "kemenag"],
    "africa": ["egypt", "tunisia", "algeria", "morocco"],
    "shia": ["tehran", "jafari"],
    "eastern_europe": ["turkey", "russia"],
    "southern_europe": ["portugal"]
  },
  "usage_note": "Use the 'method' query parameter with any of these names (e.g., ?method=isna)"
}
```

UI tips:
- Filter by `params.fajr` / `params.isha` — Isha can be a numeric bearing
  (`18.0`) or a string like `"90 minutes"`.
- `categories` is useful for grouping the dropdown. `tehran` and `jafari`
  are distinct presets.

### 3.3 `GET /api/v1/prayer-times`

Prayer times for a single date.

Query params:

| Param | Type | Required | Default | Validation |
| --- | --- | --- | --- | --- |
| `lat` | float | yes | — | −90..90, else 400 |
| `lng` | float | yes | — | −180..180, else 400 |
| `date` | `YYYY-MM-DD` | no | today (server-local) | |
| `method` | string | no | `mwl` | must exist in `/api/v1/methods`, else 400 |
| `timezone` | float | no | `0.0` | UTC offset hours, fractional (e.g. `5.5`, `-7`) |
| `school` | integer | no | `0` | Asr juristic school: `0` = Shafi, `1` = Hanafi; other values 400 |

Example:

```http
GET /api/v1/prayer-times?lat=41.0082&lng=28.9784&method=turkey&timezone=3&date=2026-10-19&school=0
```

Response (`data` = all nine canonical times):

```json
{
  "status": "success",
  "data": {
    "imsak": "05:15",
    "fajr": "05:25",
    "sunrise": "06:49",
    "dhuhr": "12:53",
    "asr": "15:27",
    "sunset": "18:55",
    "maghrib": "18:58",
    "isha": "20:21",
    "midnight": "23:40"
  },
  "request": {
    "date": "2026-10-19",
    "coordinates": [41.0082, 28.9784],
    "method": "turkey",
    "timezone": 3.0
  }
}
```

Field order for tables: `imsak, fajr, sunrise, dhuhr, asr, sunset, maghrib, isha, midnight`.

### 3.4 `GET /api/v1/prayer-times/range`

Prayer times over an inclusive date range. **GET with query params**
(not a JSON body, despite the README).

Query params:

| Param | Type | Required | Default | Validation |
| --- | --- | --- | --- | --- |
| `lat` | float | yes | — | −90..90 |
| `lng` | float | yes | — | −180..180 |
| `start_date` | `YYYY-MM-DD` | yes | — | |
| `end_date` | `YYYY-MM-DD` | yes | — | must be ≥ `start_date`, else **422** |
| `method` | string | no | `mwl` | must exist in `/api/v1/methods`, else 400 |
| `timezone` | float | no | `0.0` | |
| `school` | integer | no | `0` | Asr juristic school: `0` = Shafi, `1` = Hanafi |

⚠️ No upper bound on range length — a UI should cap the span it allows the
user to request (the server will happily compute years of days in one
response).

Example:

```http
GET /api/v1/prayer-times/range?lat=40.7128&lng=-74.0060&start_date=2026-10-01&end_date=2026-10-03&method=isna&timezone=-4
```

Response:

```json
{
  "status": "success",
  "data": [
    {
      "date": "2026-10-01",
      "fajr": "05:39",
      "sunrise": "07:00",
      "dhuhr": "12:48",
      "asr": "15:35",
      "maghrib": "18:33",
      "isha": "19:54"
    }
  ],
  "request": {
    "date": "2026-10-01 to 2026-10-03",
    "coordinates": [40.7128, -74.006],
    "method": "isna",
    "timezone": -4.0
  }
}
```

Differences from the single-date response:
- Only 7 times per day: `fajr, sunrise, dhuhr, asr, maghrib, isha`
  (no `imsak`, `sunset`, `midnight`).
- `request.date` is the string `"<start_date> to <end_date>"`, not a single date.
- `request.method` / `request.timezone` echo the **raw input** (may be `null`
  if omitted, no fallback applied).

### 3.5 `GET /api/v1/qibla`

Qibla direction, magnetic-compass bearing, and distance from a location.

Query params:

| Param | Type | Required | Default | Validation |
| --- | --- | --- | --- | --- |
| `latitude` | float | yes | — | −90..90, else 400 |
| `longitude` | float | yes | — | −180..180, else 400 |
| `altitude_m` | float | no | `0.0` | metres above WGS-84 ellipsoid; −1000 .. 850 000 m |
| `date` | `YYYY-MM-DD` | no | today | must be within `2020-01-01`..`2029-12-31`, else **422** (WMM model validity) |

⚠️ Note the naming difference from the prayer-times endpoints: here it's
`latitude`/`longitude`, not `lat`/`lng`.

Example:

```http
GET /api/v1/qibla?latitude=41.0082&longitude=28.9784&altitude_m=100&date=2026-10-19
```

Response:

```json
{
  "status": "success",
  "data": {
    "true_bearing_degrees": 151.62058989805806,
    "magnetic_bearing_degrees": 145.54186503691304,
    "magnetic_declination_degrees": 6.0787248611450195,
    "true_cardinal_direction": "SSE",
    "distance_km": 2405.068178458808
  },
  "request": {
    "date": "2026-10-19",
    "coordinates": [41.0082, 28.9784]
  }
}
```

Semantics for the UI:

- `true_bearing_degrees` — great-circle bearing, clockwise from true north
  (0–360, `true − declination`... see below). Displaying a compass needle
  pointing to this azimuth is the primary use.
- `magnetic_bearing_degrees` — what a **non-corrected magnetic compass** reads
  (`(true − declination) mod 360`).
- `magnetic_declination_degrees` — signed (east positive).
- `true_cardinal_direction` — one of 16 compass points: `N, NNE, NE, ENE, E,
  ESE, SE, SSE, S, SSW, SW, WSW, W, WNW, NW, NNW`.
- `distance_km` — great-circle distance to the Kaaba (21.422487, 39.826206).
- No `method`/`timezone` in `request` for this endpoint.

### Date range validation on magnetic model

If `date` is outside 2020-01-01..2029-12-31:

```json
{
  "status": "error",
  "error": "date outside of model validity range (2020-01-01 to 2029-12-31)",
  "details": "..."
}
```

→ HTTP 422. The UI should constrain its qibla date picker to that window.

---

## 4. Suggested UI Integration Notes

1. **Location input:** both coordinate styles exist — `lat`/`lng` for prayer
   endpoints, `latitude`/`longitude` for qibla. Normalize once in the UI and
   map per endpoint.
2. **Geolocation:** the browser geolocation API's `coords.accuracy` is fine to
   send as `altitude_m` ≈ 0 for qibla; only override if user enters altitude.
3. **Errors to show inline:** invalid coordinates (400), invalid date strings
   (400, plain-text body), `end_date < start_date` (422), qibla date outside
   WMM window (422), `"-----"` times (not an HTTP error — render as "N/A" /
   undefined symbol, typical for polar latitudes; also 500s come from the same
   underlying condition when caught server-side).
4. **CORS:** no configuration needed for browser-based UIs.
5. **Client-side date default:** the server defaults dates to *its* today, so
   for consistency the UI should always send the explicit user-selected date.