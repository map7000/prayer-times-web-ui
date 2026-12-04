<script>
  import { settings } from '../lib/settings.svelte.js'
  import { autoTzLabel } from '../lib/utils.js'

  let { date = undefined } = $props()
  const autoLabel = $derived(autoTzLabel(date))

  function fmtManual(o) {
    const abs = Math.abs(o)
    const h = Math.trunc(abs)
    const m = Math.round((abs - h) * 60)
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  }

  const OFFSETS = []
  for (let h = -12; h <= 14; h += 0.5) {
    const v = Math.round(h * 2) / 2
    OFFSETS.push(v)
    if (v === 5.5) OFFSETS.push(5.75) /* Nepal */
    if (v === 12.5) OFFSETS.push(12.75) /* Chatham Islands */
  }
</script>

<div class="field">
  <select bind:value={settings.timezone} aria-label="Timezone offset">
    <option value="auto">{autoLabel}</option>
    {#each OFFSETS as o (o)}
      <option value={String(o)}>UTC{o < 0 ? '−' : '+'}{fmtManual(o)}</option>
    {/each}
  </select>
</div>
