<script>
  import { getPrayerTimesRange } from '../lib/api.js'
  import { settings, persistSettings } from '../lib/settings.svelte.js'
  import LocationFields from './LocationFields.svelte'
  import TimezoneSelect from './TimezoneSelect.svelte'
  import MethodSelect from './MethodSelect.svelte'
  import {
    RANGE_FIELDS,
    blankStr,
    localToday,
    addDays,
    diffDays,
    isValidDateStr,
    parseCoordinate,
    resolveTimezone,
    fmtTime,
    fmtOffset,
    fmtCoord,
    nowInOffset,
  } from '../lib/utils.js'

  let startDate = $state(localToday())
  let endDate = $state(addDays(localToday(), 6))
  let result = $state(null)
  let error = $state(null)
  let loading = $state(false)

  const span = $derived.by(() => {
    if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) return null
    return diffDays(startDate, endDate)
  })

  /** Resolved, validated query parameters, ready to send. */
  const prepared = $derived.by(() => {
    if (blankStr(settings.lat) || blankStr(settings.lng)) {
      return { error: 'Enter coordinates to look up prayer times.' }
    }
    try {
      const lat = parseCoordinate(settings.lat, 'lat')
      const lng = parseCoordinate(settings.lng, 'lng')
      if (!isValidDateStr(startDate)) throw new Error('Start date must be a valid YYYY-MM-DD date.')
      if (!isValidDateStr(endDate)) throw new Error('End date must be a valid YYYY-MM-DD date.')
      if (span !== null && span < 0) {
        throw new Error('End date must be on or after the start date.')
      }
      if (span !== null && span + 1 > settings.maxRangeDays) {
        throw new Error(
          `Range is capped at ${settings.maxRangeDays} days to keep responses small (this one is ${span + 1}).`,
        )
      }
      const timezone = resolveTimezone(settings.timezone, startDate)
      return { lat, lng, timezone, method: settings.method }
    } catch (e) {
      return { error: e.message ?? String(e) }
    }
  })

  /** Stable key of everything that determines a fetch; drives auto-refresh. */
  const sentinel = $derived(
    JSON.stringify([prepared.error ?? prepared, startDate, endDate, prepared.method]),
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
    const timer = setTimeout(async () => {
      if (id !== jobId) return
      try {
        const body = await getPrayerTimesRange({
          lat: prepared.lat,
          lng: prepared.lng,
          startDate,
          endDate,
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

  const rows = $derived(result?.data ?? [])
  const todayThere = $derived.by(() => {
    const offset = result?.request?.timezone ?? prepared.timezone ?? 0
    return nowInOffset(offset).date
  })
  const showToday = $derived(
    result?.request?.date?.split(' to ')?.includes(todayThere) ?? false,
  )
</script>

<section>
  <div class="card">
    <div class="row">
      <h2>Location</h2>
      <div class="grow"></div>
      <div class="field">
        <label for="start">From</label>
      </div>
      <input id="start" type="date" required bind:value={startDate} />
      <div class="field">
        <label for="end">To</label>
      </div>
      <input id="end" type="date" required bind:value={endDate} />
    </div>
    <LocationFields />
    <div class="row controls-row">
      <div class="field">
        <label for="tz">Timezone offset</label>
        <TimezoneSelect {startDate} />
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
        <h2>Can't compute the range</h2>
      </div>
      <p class="error-msg">{error.message}</p>
      {#if error.details}
        <p class="error-details">Server said: {error.details}</p>
      {/if}
    </div>
  {:else if result}
    <div class="card results">
      <p class="eyebrow">
        {rows[0]?.date} to {rows[rows.length - 1]?.date} · {rows.length} days ·
        {result.request.method ?? 'mwl'} · {fmtOffset(result.request.timezone ?? 0)} ·
        {fmtCoord(result.request.coordinates[0])}, {fmtCoord(result.request.coordinates[1])}
      </p>
      <p class="dim tiny range-note">
        The range endpoint returns Fajr, sunrise, Dhuhr, Asr, Maghrib and Isha only
        (no Imsak, sunset or midnight). Times marked — could not be computed.
      </p>
      <div class="scroller">
        <table class="range">
          <thead>
            <tr>
              <th scope="col">Date</th>
              {#each RANGE_FIELDS as [key, label] (key)}
                <th scope="col" class="num">{label}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each rows as day (day.date)}
              <tr class:today={showToday && day.date === todayThere}>
                <th scope="row">{day.date}</th>
                {#each RANGE_FIELDS as [key] (key)}
                  <td class="num" class:missing={day[key] === '-----'}>
                    {fmtTime(day[key])}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if loading}
        <p class="chips dim">Fetching…</p>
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

  .eyebrow {
    margin: 0 0 0.4rem;
    font-size: 0.82rem;
    color: var(--text-dim);
  }

  .range-note {
    margin: 0 0 0.75rem;
  }

  .scroller {
    overflow-x: auto;
  }

  table.range {
    width: 100%;
    min-width: 560px;
    border-collapse: collapse;
    font-size: 0.92rem;
  }

  table.range th,
  table.range td {
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
  }

  table.range thead th {
    text-align: right;
    border-bottom: 2px solid var(--border);
  }

  table.range tbody th {
    text-align: left;
    color: var(--text-dim);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  table.range tr.today {
    background: var(--accent-soft);
    box-shadow: inset 3px 0 0 var(--accent);
  }

  table.range tr.today th {
    color: var(--accent);
  }

  td.num,
  th.num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  td.missing {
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

  .tiny {
    font-size: 0.78rem;
  }
</style>
