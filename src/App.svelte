<script>
  import { onMount } from 'svelte'
  import { getHealth } from './lib/api.js'
  import PrayerTimesView from './components/PrayerTimesView.svelte'
  import RangeView from './components/RangeView.svelte'
  import QiblaView from './components/QiblaView.svelte'

  let tab = $state('single')
  const tabs = [
    { id: 'single', label: 'Prayer times' },
    { id: 'range', label: 'Date range' },
    { id: 'qibla', label: 'Qibla' },
  ]

  let health = $state(null) // { version } | 'down' | null (still checking)

  onMount(async () => {
    try {
      const h = await getHealth()
      health = { version: h.version ?? h.data?.version ?? undefined, ok: h.status === 'healthy' }
    } catch {
      health = { ok: false }
    }
  })
</script>

<div class="shell">
  <header class="top">
    <div class="brand" aria-hidden="true">
      <span class="mark">☾</span>
      <div>
        <h1>Prayer Times</h1>
        <span class="sub">prayer-times-api web client</span>
      </div>
    </div>
    {#if health === null}
      <span class="pill">· · ·</span>
    {:else if health.ok}
      <span class="pill ok" title="GET /health responded healthy">API online{#if health.version} · v{health.version}{/if}</span>
    {:else}
      <span class="pill down" title="GET /health failed — is the API running on port 3000?">API unreachable</span>
    {/if}
  </header>

  <nav class="tabs" aria-label="Sections">
    {#each tabs as t (t.id)}
      <button
        type="button"
        class="tab"
        class:active={tab === t.id}
        aria-pressed={tab === t.id}
        onclick={() => (tab = t.id)}
      >
        {t.label}
      </button>
    {/each}
  </nav>

  <main>
    {#if tab === 'single'}
      <PrayerTimesView />
    {:else if tab === 'range'}
      <RangeView />
    {:else}
      <QiblaView />
    {/if}
  </main>

  <footer>
    Times named “—” could not be computed (e.g. polar day/night at extreme latitudes).
    All times are shown in the selected UTC offset, not your browser clock.
  </footer>
</div>

<style>
  .shell {
    max-width: 920px;
    margin: 0 auto;
    padding: 2.5rem 1.25rem 3rem;
  }

  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.85rem;
  }

  .mark {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 14px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 1.5rem;
    border: 1px solid var(--border);
  }

  h1 {
    margin: 0;
    font-size: 1.35rem;
    letter-spacing: -0.01em;
  }

  .sub {
    font-size: 0.8rem;
    color: var(--text-dim);
  }

  .pill {
    flex: none;
    padding: 0.4rem 0.9rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    font-size: 0.8rem;
    color: var(--text-dim);
  }

  .pill.ok {
    color: var(--accent);
  }

  .pill.down {
    color: var(--danger);
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.35rem;
    padding: 0.35rem;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--bg-raised);
    margin-bottom: 1.25rem;
  }

  .tab {
    width: 100%;
    padding: 0.6rem 0.5rem;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: var(--text-dim);
    font-weight: 600;
    font-size: 0.9rem;
    transition: background 0.15s, color 0.15s;
  }

  .tab:hover {
    color: var(--text);
  }

  .tab.active {
    background: var(--accent-soft);
    color: var(--accent);
  }

  footer {
    margin-top: 2rem;
    font-size: 0.78rem;
    color: var(--text-dim);
    line-height: 1.5;
  }
</style>
