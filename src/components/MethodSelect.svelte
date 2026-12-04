<script>
  import { settings } from '../lib/settings.svelte.js'
  import { catalog, loadCatalog, groupedMethods, CATEGORY_LABELS } from '../lib/catalog.svelte.js'

  loadCatalog()

  const groups = $derived(groupedMethods())
  const selected = $derived(
    catalog.methods.find((m) => m.name === settings.method) ?? null,
  )

  function paramsText(params) {
    if (!params) return ''
    const parts = []
    if (params.fajr !== undefined && params.fajr !== null)
      parts.push(`Fajr ${params.fajr}°`)
    if (params.maghrib !== undefined && params.maghrib !== null)
      parts.push(`Maghrib ${params.maghrib}°`)
    if (params.isha !== undefined && params.isha !== null)
      parts.push(
        typeof params.isha === 'number'
          ? `Isha ${params.isha}°`
          : `Isha ${String(params.isha).toLowerCase()}`,
      )
    if (params.midnight) parts.push(`${String(params.midnight).toLowerCase()} midnight`)
    return parts.join(' · ')
  }
</script>

<div class="field">
  <select bind:value={settings.method} aria-label="Calculation method">
    {#if !catalog.loaded}
      <option value={settings.method}>Loading methods…</option>
    {:else}
      {#each groups as grp (grp.slug)}
        <optgroup label={grp.label}>
          {#each grp.options as m (m.name)}
            <option value={m.name}>
              {m.display_name ?? m.name}
              {#if m.description && grp.slug !== 'other'} — {m.description}{/if}
            </option>
          {/each}
        </optgroup>
      {/each}
    {/if}
  </select>

  {#if selected}
    <span class="field-hint">
      {selected.description ? `${selected.description}. ` : ''}
      {paramsText(selected.params)}
    </span>
  {/if}

  {#if catalog.error}
    <span class="field-hint warn">
      Method catalog unavailable ({catalog.error}) — using the built-in list.
    </span>
  {/if}
</div>

<style>
  .warn {
    color: #f0b429;
  }
</style>
