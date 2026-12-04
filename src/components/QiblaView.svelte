<script>
  import { getQibla } from '../lib/api.js'
import { settings, persistSettings } from '../lib/settings.svelte.js'
  import LocationFields from './LocationFields.svelte'
  import Compass from './Compass.svelte'
  import {
    WMM_MIN_DATE,
    WMM_MAX_DATE,
    blankStr,
    defaultQiblaDate,
    parseCoordinate,
    parseAltitude,
    fmtNumber,
    fmtCoord,
  } from '../lib/utils.js'

  let date = $state(defaultQiblaDate())
  let result = $state(null)
  let error = $state(null)
  let loading = $state(false)

  /** Resolved, validated query parameters, ready to send. */
  const prepared = $derived.by(() => {
    if (blankStr(settings.lat) || blankStr(settings.lng)) {
      return { error: 'Enter coordinates to find the Qibla direction.' }
    }
    try {
      const latitude = parseCoordinate(settings.lat, 'lat')
      const longitude = parseCoordinate(settings.lng, 'lng')
      const altitudeM = parseAltitude(settings.altitudeM)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error('Date must be within the magnetic-model window 2020-01-01 to 2029-12-31.')
      }
      return { latitude, longitude, altitudeM }
    } catch (e) {
      return { error: e.message ?? String(e) }
    }
  })

  const sentinel = $derived(JSON.stringify([prepared.error ?? prepared, date]))

  /** True when the altitude field is empty/blank (send no altitude_m param). */
  const altBlank = $derived(String(settings.altitudeM ?? '').trim() === '')

  let jobId = 0

  $effect(() => {
    void sentinel
    const id = ++jobId
    if (prepared.error) {
      result = null
      error = null
      return
    }
    loading = true
    const timer = setTimeout(async () => {
      if (id !== jobId) return
      try {
        const body = await getQibla({
          latitude: prepared.latitude,
          longitude: prepared.longitude,
          altitudeM: altBlank ? undefined : prepared.altitudeM,
          date,
        })
        if (id === jobId) {
          result = body
          error = null
          persistSettings()
        }
      } catch (e) {
        if (id === jobId) {
          result = null
          error = e
        }
      } finally {
        if (id === jobId) loading = false
      }
    }, 250)
    return () => clearTimeout(timer)
  })

  const data = $derived(result?.data ?? null)
  const declination = $derived(data ? Number(data.magnetic_declination_degrees) : 0)
  const declText = $derived(
    data ? `${fmtNumber(Math.abs(declination), 2)}° ${declination >= 0 ? 'east' : 'west'}` : '—',
  )
</script>

<section>
  <div class="card">
    <div class="row">
      <h2>Location</h2>
      <div class="grow"></div>
      <div class="field">
        <label for="qdate">Date (WMM validity {WMM_MIN_DATE} → {WMM_MAX_DATE})</label>
      </div>
      <input id="qdate" type="date" min={WMM_MIN_DATE} max={WMM_MAX_DATE} required bind:value={date} />
    </div>
    <LocationFields />
    <div class="row controls-row">
      <div class="field">
        <label for="alt">Altitude (m, optional)</label>
        <input
          id="alt"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0"
          bind:value={settings.altitudeM}
        />
        <span class="field-hint">−1000 … 850 000. Affects the magnetic model.</span>
      </div>
    </div>
    {#if prepared.error}
      <p class="inline-error">⚠ {prepared.error}</p>
    {/if}
  </div>

  {#if error}
    <div class="card error-card">
      <div class="error-head">
        <h2>Can't compute the Qibla</h2>
      </div>
      <p class="error-msg">{error.message}</p>
      {#if error.details}
        <p class="error-details">Server said: {error.details}</p>
      {/if}
      <p class="error-hint">
        The magnetic model (WMM) is only valid between 2020-01-01 and 2029-12-31 —
        keep the date inside that window.
      </p>
    </div>
  {:else if data}
    <div class="card results">
      <div class="qibla-grid">
        <Compass bearing={data.true_bearing_degrees} cardinal={data.true_cardinal_direction} />
        <div>
          <p class="eyebrow">Direction to the Kaaba</p>
          <div class="stats">
            <div class="stat primary">
              <span class="k">True bearing (from true north)</span>
              <span class="v">{fmtNumber(data.true_bearing_degrees, 1)}°</span>
              <span class="s">{data.true_cardinal_direction}</span>
            </div>
            <div class="stat">
              <span class="k">Magnetic bearing (compass)</span>
              <span class="v">{fmtNumber(data.magnetic_bearing_degrees, 1)}°</span>
            </div>
            <div class="stat">
              <span class="k">Magnetic declination</span>
              <span class="v">{declText}</span>
            </div>
            <div class="stat">
              <span class="k">Distance to the Kaaba</span>
              <span class="v">{fmtNumber(data.distance_km, 0)} km</span>
            </div>
          </div>
          <p class="dim tiny">
            The needle shows the true bearing. Read a mechanical compass without
            declination correction against the magnetic bearing instead.
          </p>
        </div>
      </div>
      {#if loading}
        <p class="chips dim">Fetching…</p>
      {:else}
        <p class="chips">
          {fmtCoord(result.request.coordinates[0])}, {fmtCoord(result.request.coordinates[1])} ·
          {result.request.date}
        </p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 1rem;
    margin: 1rem 0;
  }

  .grow {
    flex: 1;
  }

  .controls-row {
    display: grid;
    grid-template-columns: minmax(180px, 280px);
    gap: 1rem;
    align-items: start;
  }

  .inline-error {
    margin: 0.75rem 0 0;
    color: var(--danger);
    font-size: 0.9rem;
  }

  .error-card {
    border-color: var(--danger);
  }

  .error-head h2 {
    color: var(--danger);
  }

  .error-msg {
    margin: 0.5rem 0;
  }

  .error-details {
    margin: 0.25rem 0;
    color: var(--text-dim);
  }

  .error-hint {
    margin: 0.75rem 0 0;
    font-style: italic;
  }

  .qibla-grid {
    display: grid;
    grid-template-columns: minmax(230px, 320px) 1fr;
    gap: 1.25rem;
    align-items: center;
  }

  @media (max-width: 640px) {
    .qibla-grid {
      grid-template-columns: 1fr;
    }
  }

  .eyebrow {
    margin: 0 0 0.5rem;
    font-size: 0.8rem;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--text-dim);
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 0.6rem;
  }

  .stat {
    padding: 0.55rem 0.75rem;
    border-radius: 10px;
    background: var(--bg-raised);
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .stat .k {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }

  .stat .v {
    font-size: 1.05rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .stat.primary {
    justify-self: start;
    min-width: 220px;
  }

  .stat.primary .v {
    font-size: 1.6rem;
    color: var(--accent);
  }

  .chips {
    margin-top: 0.6rem;
    font-size: 0.82rem;
    color: var(--text-dim);
  }

  .dim {
    opacity: 0.7;
  }

  .tiny {
    font-size: 0.78rem;
  }
</style>
