<script>
  import { settings, persistSettings } from '../lib/settings.svelte.js'

  let geoStatus = $state(null) // null | { kind: 'busy' | 'error' | 'ok', message }

  function locate() {
    if (!('geolocation' in navigator)) {
      geoStatus = { kind: 'error', message: 'Geolocation is not available in this browser.' }
      return
    }
    geoStatus = { kind: 'busy', message: 'Requesting your location…' }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const round = (v) => String(Math.round((v + Number.EPSILON) * 1e6) / 1e6)
        settings.lat = round(pos.coords.latitude)
        settings.lng = round(pos.coords.longitude)
        persistSettings()
        geoStatus = {
          kind: 'ok',
          message: `Device location captured (accuracy ±${Math.round(pos.coords.accuracy)} m).`,
        }
      },
      (err) => {
        geoStatus = { kind: 'error', message: err.message || 'Location request denied.' }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }
</script>

<div class="grid">
  <div class="field">
    <label for="lat">Latitude (lat)</label>
    <input
      id="lat"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      placeholder="41.0082"
      bind:value={settings.lat}
    />
    <span class="field-hint">−90 … 90</span>
  </div>

  <div class="field">
    <label for="lng">Longitude (lng)</label>
    <input
      id="lng"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      placeholder="28.9784"
      bind:value={settings.lng}
    />
    <span class="field-hint">−180 … 180</span>
  </div>

  <div class="field locate-field">
    <span class="cap" aria-hidden="true"></span>
    <button type="button" class="button" onclick={locate} disabled={geoStatus?.kind === 'busy'}>
      {geoStatus?.kind === 'busy' ? 'Locating…' : '📍 Use my location'}
    </button>
    {#if geoStatus}
      <span class="field-hint geo-status geo-{geoStatus.kind}">{geoStatus.message}</span>
    {:else}
      <span class="field-hint">Same coordinates are used on every tab.</span>
    {/if}
  </div>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    gap: 1rem;
    align-items: start;
  }

  .locate-field .cap {
    display: block;
    height: 1.05rem;
    flex: none;
  }

  .locate-field .button {
    align-self: start;
    width: 100%;
    background: transparent;
    color: var(--accent);
    border: 1px solid var(--border);
    font-weight: 600;
  }

  .locate-field .button:hover:not(:disabled) {
    border-color: var(--accent);
    filter: none;
  }

  .geo-status.geo-ok {
    color: var(--accent);
  }

  .geo-status.geo-error {
    color: var(--danger);
  }

  @media (max-width: 640px) {
    .grid {
      grid-template-columns: 1fr 1fr;
    }

    .locate-field {
      grid-column: 1 / -1;
    }
  }
</style>
