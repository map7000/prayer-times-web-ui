<script>
  import { getPrayerTimes } from '../lib/api.js'
  import { settings, persistSettings } from '../lib/settings.svelte.js'
  import { loadCatalog } from '../lib/catalog.svelte.js'
  import LocationFields from './LocationFields.svelte'
  import TimezoneSelect from './TimezoneSelect.svelte'
  import MethodSelect from './MethodSelect.svelte'
  import {
    PRAYER_FIELDS,
    blankStr,
    localToday,
    isValidDateStr,
    parseCoordinate,
    resolveTimezone,
    fmtTime,
    fmtOffset,
    fmtCoord,
    nowInOffset,
    nextPrayer,
    humanizeMinutes,
  } from '../lib/utils.js'

  loadCatalog()

  let date = $state(localToday())
  let result = $state(null)
  let error = $state(null)
  let loading = $state(false)
  let debounce = $state(false)
  let clock = $state(Date.now()) // nudged every 30 s to refresh the countdown

  const dateOk = $derived(isValidDateStr(date))

  /** Resolved, validated query parameters, ready to send. */
  const prepared = $derived.by(() => {
    if (blankStr(settings.lat) || blankStr(settings.lng)) {
      return { error: 'Enter coordinates to look up prayer times.' }
    }
    try {
      const lat = parseCoordinate(settings.lat, 'lat')
      const lng = parseCoordinate(settings.lng, 'lng')
      if (!dateOk) throw new Error('Date must be a valid YYYY-MM-DD date.')
      const timezone = resolveTimezone(settings.timezone, date)
      return { lat, lng, timezone, method: settings.method }
    } catch (e) {
      return { error: e.message ?? String(e) }
    }
  })

  /** Stable key of everything that determines a fetch; drives auto-refresh. */
  const sentinel = $derived(
    JSON.stringify([prepared.error ?? prepared, date, prepared.method]),
  )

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
    debounce = true
    const timer = setTimeout(async () => {
      debounce = false
      if (id !== jobId) return
      try {
        const body = await getPrayerTimes({
          lat: prepared.lat,
          lng: prepared.lng,
          date,
          method: prepared.method,
          timezone: prepared.timezone,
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

  // Keep the "next prayer" countdown current.
  $effect(() => {
    const t = setInterval(() => (clock = Date.now()), 30000)
    return () => clearInterval(t)
  })

  const display = $derived.by(() => {
    if (!result) return null
    const data = result.data ?? {}
    const offset = result.request.timezone ?? prepared.timezone ?? 0
    const { minutes, date: todayThere } = nowInOffset(offset)
    const isToday = result.request.date === todayThere
    const next = isToday ? nextPrayer(data, minutes) : null
    return {
      data,
      request: result.request,
      next,
      isToday,
      minutes,
    }
  })
</script>

<section>
  <div class="card">
    <div class="row">
      <h2>Location</h2>
      <div class="grow"></div>
      <div class="field">
        <label for="date">Date</label>
      </div>
      <input id="date" type="date" required bind:value={date} />
    </div>
    <LocationFields />
    <div class="row controls-row">
      <div class="field">
        <label for="tz">Timezone offset</label>
        <TimezoneSelect {date} />
      </div>
      <div class="field method-field">
        <label for="method">Method</label>
        <MethodSelect />
      </div>
    </div>
    {#if prepared.error}
      <p class="inline-error">⚠ {prepared.error}</p>
    {/if}
  </div>

  {#if error}
    <div class="card error-card">
      <div class="error-head">
        <h2>Can't compute prayer times</h2>
      </div>
      <p class="error-msg">{error.message}</p>
      {#if error.details}
        <p class="error-details">Server said: {error.details}</p>
      {/if}
      <p class="error-hint">
        Extremely high latitudes (polar day/night) can leave some methods
        without a sunrise/sunset — try the MWL method or a lower latitude.
      </p>
    </div>
  {:else if display}
    <div class="card results" class:stale={debounce}>
      {#if display.next}
        <p class="eyebrow">
          Next prayer{#if display.isToday} today{/if} at {display.request.date}
        </p>
        <div class="callout">
          <span class="callout-name">{display.next.label}</span>
          <span class="callout-time">{display.next.time}</span>
          <span class="callout-in">in {humanizeMinutes(display.next.deltaMin)}</span>
        </div>
      {/if}

      <table class="times">
        <thead>
          <tr><th scope="col">Prayer</th><th scope="col">Time</th></tr>
        </thead>
        <tbody>
          {#each PRAYER_FIELDS as [key, label, hint] (key)}
            <tr class:next={display.next?.key === key}>
              <td>
                <div class="name">{label}</div>
                <div class="hint">{hint}</div>
              </td>
              <td class="time" class:missing={display.data[key] === '-----'}>
                {fmtTime(display.data[key])}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>

      <p class="chips">
        {display.request.method ?? 'mwl'} method · {fmtOffset(display.request.timezone ?? 0)} ·
        {fmtCoord(display.request.coordinates[0])}, {fmtCoord(display.request.coordinates[1])} ·
        {#if display.isToday}
          updated {new Date(clock).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        {:else}
          for {display.request.date}
        {/if}
      </p>
      {#if loading}
        <p class="chips dim">Fetching…</p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .row {
    display: flex;
    align-items: end;
    gap: 1rem;
    margin: 1rem 0;
  }

  .grow {
    flex: 1;
  }

  .controls-row {
    display: grid;
    grid-template-columns: minmax(160px, 220px) 1fr;
    gap: 1rem;
    align-items: start;
  }

  @media (max-width: 600px) {
    .controls-row {
      grid-template-columns: 1fr;
    }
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

  .eyebrow {
    margin: 0 0 0.5rem;
    font-size: 0.8rem;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--text-dim);
  }

  .callout {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.5rem 1rem;
    margin-bottom: 1rem;
    padding: 0.9rem 1rem;
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .callout-name {
    font-size: 1.15rem;
    font-weight: 800;
  }

  .callout-time {
    font-size: 1.15rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .callout-in {
    font-size: 0.9rem;
    color: var(--text);
  }

  table.times {
    width: 94%;
    border-collapse: collapse;
  }

  table.times th {
    text-align: left;
    border-bottom: 1px solid var(--border);
    padding: 0.5rem 0.75rem;
    font-size: 0.8rem;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--text-dim);
  }

  table.times td {
    padding: 0.55rem 0.75rem;
    border-bottom: 1px solid var(--border);
  }

  table.times tr.next {
    background: var(--accent-soft);
    box-shadow: inset 3px 0 0 var(--accent);
  }

  table.times tr.next .name {
    color: var(--accent);
  }

  .name {
    font-weight: 700;
  }

  .hint {
    font-size: 0.85rem;
    color: var(--text-dim);
  }

  td.time {
    font-size: 1.2rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .time.missing {
    color: var(--text-dim);
  }

  .chips {
    margin-top: 0.6rem;
    font-size: 0.82rem;
    color: var(--text-dim);
  }

  .dim {
    opacity: 0.7;
  }
</style>
