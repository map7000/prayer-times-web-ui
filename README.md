# Prayer Times Web UI

A Svelte 5 + Vite client for the Prayer Times API (see `API.md`).

## Features

- **Prayer times tab** — all nine canonical times for any date, with the next
  prayer highlighted (including a countdown) and automatic handling of the
  `"-----"` (uncomputable, e.g. polar) case.
- **Date range tab** — tabular output for a span of days (capped at 60 days by
  default so the server doesn't compute years at once).
- **Qibla tab** — animated compass pointing to the True bearing, plus magnetic
  bearing, declination, cardinal direction and Kaaba distance. The date picker
  is constrained to the WMM model window (2020-01-01 … 2029-12-31).
- **Method catalog** — populated from `GET /api/v1/methods`, grouped by the
  server-reported categories, with a built-in fallback list that matches the
  spec when the API is unreachable.
- **Location** — manual lat/lng entry (validated against the API limits) or
  one-click browser geolocation, shared between all tabs and persisted to
  localStorage together with method/timezone choices.
- **Timezone** — "Auto" resolves the browser IANA zone's offset for the chosen
  date (DST-aware), or pick any explicit UTC offset in the fractional grid the
  API accepts. Times are always shown relative to the chosen offset, and the
  date sent to the API is always explicit (never the server's today).

Error paths from the spec are handled inline: JSON error envelopes, plain-text
Axum 400s (normalized to a readable message), `end_date < start_date` (422),
and out-of-window qibla dates (422).

## Running

```sh
npm install
npm run dev      # http://localhost:5173
```

The UI talks to `http://127.0.0.1:3000` directly (CORS is permissive in the
API) using the versioned `/api/v1` routes. To point it elsewhere, set
`VITE_API_BASE`:

```sh
echo 'VITE_API_BASE=http://192.168.1.10:3000' > .env.local
npm run dev
```

Note the qibla endpoint uses `lat`/`lng` OR `latitude`/`longitude` per spec —
normalization happens inside the client, so one set of location inputs drives
all three tabs.

## Build

```sh
npm run build    # outputs to dist/
npm run preview  # serve the production build
```

## License

Apache-2.0. See [LICENSE](LICENSE).
