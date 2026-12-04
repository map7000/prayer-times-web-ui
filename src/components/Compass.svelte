<script>
  /** Animated compass: needle rotates to the true bearing (clockwise from N). */
  let { bearing = 0, cardinal = '' } = $props()

  const deg = $derived(((Number(bearing) || 0) % 360 + 360) % 360)

  // Major label points: N, E, S, W at 0/90/180/270.
  const labels = [
    { text: 'N', angle: 0, major: true },
    { text: 'E', angle: 90, major: true },
    { text: 'S', angle: 180, major: true },
    { text: 'W', angle: 270, major: true },
  ]

  const ticks = Array.from({ length: 72 }, (_, i) => {
    const angle = i * 5
    return {
      angle,
      x1: 100 + 74 * Math.sin((angle * Math.PI) / 180),
      y1: 100 - 74 * Math.cos((angle * Math.PI) / 180),
      x2:
        100 +
        (angle % 45 === 0 ? 62 : angle % 15 === 0 ? 67 : 70.5) *
          Math.sin((angle * Math.PI) / 180),
      y2:
        100 -
        (angle % 45 === 0 ? 62 : angle % 15 === 0 ? 67 : 70.5) *
          Math.cos((angle * Math.PI) / 180),
      major: angle % 45 === 0,
      quarter: angle % 15 === 0,
    }
  })
</script>

<div class="compass">
  <svg viewBox="0 0 200 200" role="img" aria-label="Compass pointing to the Qibla">
    <circle cx="100" cy="100" r="96" class="dial" />
    <circle cx="100" cy="100" r="76" class="inner" />
    <g>
      {#each ticks as t}
        <line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} class="tick" class:major={t.major} class:quarter={t.quarter && !t.major} />
      {/each}
    </g>
    {#each labels as l}
      <text
        x={100 + 50 * Math.sin((l.angle * Math.PI) / 180)}
        y={100 - 50 * Math.cos((l.angle * Math.PI) / 180) + 5}
        text-anchor="middle"
        class="ptlabel"
        class:major={l.major}
      >
        {l.text}
      </text>
    {/each}
    <g class="needle" style:transform={`rotate(${deg}deg)`}>
      <path d="M100 28 L106 100 L94 100 Z" class="front" />
      <path d="M100 172 L106 100 L94 100 Z" class="back" />
      <circle cx="100" cy="100" r="7" class="hub" />
    </g>
  </svg>
  {#if cardinal}
    <span class="cardinal">{cardinal}</span>
  {/if}
</div>

<style>
  .compass {
    display: grid;
    justify-items: center;
    gap: 0.25rem;
  }

  svg {
    width: 100%;
    height: auto;
    max-width: 280px;
  }

  .dial {
    fill: none;
    stroke: var(--border);
    stroke-width: 2;
  }

  .inner {
    fill: var(--bg-raised);
    stroke: transparent;
  }

  .tick {
    stroke: #52657c;
    stroke-width: 1;
  }

  .tick.quarter {
    stroke: #8fa0b5;
    stroke-width: 1.5;
  }

  .tick.major {
    stroke: var(--text);
    stroke-width: 2.5;
  }

  .ptlabel {
    fill: #52657c;
    font-size: 11px;
    font-weight: 600;
  }

  .ptlabel.major {
    fill: var(--text);
    font-size: 15px;
    font-weight: 800;
  }

  .front {
    fill: var(--accent);
  }

  .back {
    fill: #52657c;
  }

  .hub {
    fill: var(--bg);
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  .needle {
    transition: transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
    transform-origin: 100px 100px;
  }

  .cardinal {
    font-weight: 800;
    font-size: 0.85rem;
    color: var(--accent);
    letter-spacing: 0.12em;
  }
</style>
