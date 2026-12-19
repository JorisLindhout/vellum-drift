<script lang="ts">
  import type { QuestSeed, StopRecord } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import StatusPill from '../components/StatusPill.svelte';
  import StoryPage from '../components/StoryPage.svelte';
  import { buildPsychogeoLayout } from '../psychogeoMap';

  interface Props {
    seed: QuestSeed | null;
    stops: StopRecord[];
    onStartNew: () => void;
  }

  let { seed, stops, onStartNew }: Props = $props();

  let selectedId = $state<string | null>(null);

  const layout = $derived(buildPsychogeoLayout(stops));

  const selectedIndex = $derived(
    selectedId ? stops.findIndex((s) => s.id === selectedId) : -1
  );

  const selectedStop = $derived(
    selectedIndex >= 0 ? stops[selectedIndex] : null
  );

  const hasDriftArrows = $derived(
    layout.arrows.some((a) => a.kind === 'drift')
  );
  const hasPartialArrows = $derived(
    layout.arrows.some((a) => a.kind === 'partial')
  );

  function selectStop(id: string) {
    selectedId = selectedId === id ? null : id;
  }

  function handleFragmentKeydown(event: KeyboardEvent, id: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectStop(id);
    }
  }

  function stepSelection(delta: -1 | 1) {
    if (stops.length === 0) return;
    if (selectedIndex < 0) {
      selectedId = stops[0].id;
      return;
    }
    const next = (selectedIndex + delta + stops.length) % stops.length;
    selectedId = stops[next].id;
  }
</script>

<Screen title="Walk record" label="End of walk psychogeographic record">
  {#snippet header()}
    <div class="rec-header">
      <StatusPill tone="success">Walk complete</StatusPill>
      <h1 class="rec-title">{seed ? seed.title : 'Walk record'}</h1>
      {#if seed?.premise}
        <p class="rec-premise">{seed.premise}</p>
      {/if}
      <p class="rec-sub">
        {stops.length === 0
          ? 'No pages were opened on this walk.'
          : stops.length === 1
            ? '1 place fragment · tap the island to read its page.'
            : `${stops.length} place fragments · tap any island to read its page.`}
      </p>
      {#if seed?.keyObject}
        <p class="rec-marginalia">Carried: {seed.keyObject}</p>
      {/if}
    </div>
  {/snippet}

  {#if stops.length === 0}
    <p class="rec-empty">
      You ended the walk before stopping to open a page. Start a new Quest or Drift whenever you are ready to walk again.
    </p>
  {:else}
    <figure class="plate" aria-label="Psychogeographic drift plate of this walk">
      <div class="plate__caption-bar">
        <span class="plate__plate-no">Plate · Dérive</span>
        <span class="plate__plate-hint">Unscaled psychogeography</span>
      </div>

      <svg
        class="plate__svg"
        viewBox="0 0 {layout.width} {layout.height}"
        role="img"
        aria-label="Cut-out map fragments for {stops.length} stops connected by directional drift arrows"
      >
        <defs>
          <marker
            id="arrow-direct"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="#c8645b" />
          </marker>
          <marker
            id="arrow-drift"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="#f4be7a" />
          </marker>
          <marker
            id="arrow-partial"
            viewBox="0 0 10 10"
            refX="7.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="#2fa6a0" />
          </marker>

          {#each layout.fragments as frag (frag.stop.id)}
            <clipPath id={frag.clipId}>
              <path d={frag.polygonPath} />
            </clipPath>
          {/each}
        </defs>

        <!-- Faint cartographic corner ticks -->
        <g class="plate__ticks" aria-hidden="true">
          <path d="M 14 26 L 14 14 L 26 14" />
          <path d="M {layout.width - 26} 14 L {layout.width - 14} 14 L {layout.width - 14} 26" />
          <path d="M 14 {layout.height - 26} L 14 {layout.height - 14} L 26 {layout.height - 14}" />
          <path
            d="M {layout.width - 26} {layout.height - 14} L {layout.width - 14} {layout.height - 14} L {layout.width - 14} {layout.height - 26}"
          />
        </g>

        <!-- Directional psychogeographic currents (arrows) -->
        <g class="plate__arrows" aria-hidden="true">
          {#each layout.arrows as arrow (arrow.id)}
            <path
              d={arrow.path}
              class="plate__arrow plate__arrow--{arrow.kind}"
              marker-end="url(#arrow-{arrow.kind})"
            />
          {/each}
        </g>

        <!-- Cut-out place fragments ("unités d'ambiance") -->
        {#each layout.fragments as frag (frag.stop.id)}
          <g
            class={[
              'plate__fragment',
              selectedId === frag.stop.id && 'plate__fragment--selected',
            ]}
            transform="translate({frag.cx}, {frag.cy}) rotate({frag.rotation})"
            role="button"
            tabindex="0"
            aria-pressed={selectedId === frag.stop.id}
            aria-label="Stop {frag.stop.index}: {frag.stop.place}, {frag.stop.ambience}. Activate to read scene."
            onclick={() => selectStop(frag.stop.id)}
            onkeydown={(e) => handleFragmentKeydown(e, frag.stop.id)}
          >
            <!-- Soft paper drop shadow -->
            <path
              d={frag.polygonPath}
              class="plate__frag-shadow"
              transform="translate(2, 4)"
            />

            <!-- Torn-paper island body -->
            <path d={frag.polygonPath} class="plate__frag-body" />

            <!-- Internal faint street-grid hatching clipped to fragment -->
            <g clip-path="url(#{frag.clipId})" class="plate__streets" aria-hidden="true">
              {#each frag.streetLines as line, idx (idx)}
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                />
              {/each}
            </g>

            <!-- Crisp torn-edge outline -->
            <path d={frag.polygonPath} class="plate__frag-edge" />

            <!-- Stop number badge -->
            <text
              class="plate__frag-index"
              x="0"
              y="-14"
              text-anchor="middle"
            >
              {String(frag.stop.index).padStart(2, '0')} · {frag.stop.ambience}
            </text>

            <!-- Place name -->
            <text
              class="plate__frag-place"
              x="0"
              y="5"
              text-anchor="middle"
            >
              {frag.shortLabel}
            </text>

            <!-- Beat turn -->
            <text
              class="plate__frag-beat"
              x="0"
              y="21"
              text-anchor="middle"
            >
              {frag.stop.beat}
            </text>
          </g>
        {/each}
      </svg>

      {#if layout.arrows.length > 0}
        <figcaption class="plate__legend">
          <span class="plate__legend-item">
            <span class="plate__swatch plate__swatch--direct" aria-hidden="true"></span>
            Marked slope
          </span>
          {#if hasDriftArrows}
            <span class="plate__legend-item">
              <span class="plate__swatch plate__swatch--drift" aria-hidden="true"></span>
              Drift current
            </span>
          {/if}
          {#if hasPartialArrows}
            <span class="plate__legend-item">
              <span class="plate__swatch plate__swatch--partial" aria-hidden="true"></span>
              Paused stretch
            </span>
          {/if}
        </figcaption>
      {/if}
    </figure>

    {#if selectedStop}
      <section class="rec-reader" aria-label="Selected stop scene">
        <div class="rec-reader__bar">
          <span class="rec-reader__pos">
            Fragment {selectedIndex + 1} of {stops.length}
          </span>
          <div class="rec-reader__nav">
            {#if stops.length > 1}
              <button
                type="button"
                class="rec-reader__btn"
                onclick={() => stepSelection(-1)}
              >
                Prev
              </button>
              <button
                type="button"
                class="rec-reader__btn"
                onclick={() => stepSelection(1)}
              >
                Next
              </button>
            {/if}
            <button
              type="button"
              class="rec-reader__btn"
              onclick={() => (selectedId = null)}
            >
              Close
            </button>
          </div>
        </div>

        <StoryPage
          stopNumber={selectedStop.index}
          place={selectedStop.place}
          ambience={selectedStop.ambience}
          beat={selectedStop.beat}
          outcome={selectedStop.outcome}
          scene={selectedStop.scene}
          wasPartialTrail={selectedStop.wasPartialTrail}
        />
      </section>
    {/if}
  {/if}

  <p class="rec-privacy">
    Live location data from this walk has been cleared from the device.
  </p>

  {#snippet footer()}
    <Button variant="primary" size="large" fullWidth onclick={onStartNew}>
      Start another walk
    </Button>
  {/snippet}
</Screen>

<style>
  .rec-header {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-2);
  }

  .rec-title {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .rec-premise {
    font-family: var(--font-serif);
    font-size: var(--text-base);
    line-height: var(--leading-normal);
    color: var(--color-ink);
    max-width: var(--measure-reading);
  }

  .rec-sub {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }

  .rec-marginalia {
    font-size: var(--text-xs);
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--color-accent-solid);
  }

  .rec-empty {
    font-size: var(--text-base);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
    max-width: var(--measure-reading);
  }

  /* Naked City psychogeographic plate */
  .plate {
    margin: 0;
    background-color: var(--color-surface);
    backdrop-filter: blur(var(--blur-md)) saturate(1.15);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.15);
    border-radius: var(--radius-lg);
    padding: var(--space-3) var(--space-3) var(--space-4);
    box-shadow:
      inset 0 1px 0 var(--color-hairline),
      var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .plate__caption-bar {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 0 var(--space-2);
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-ink-muted);
    opacity: 0.85;
  }

  .plate__svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }

  .plate__ticks path {
    fill: none;
    stroke: var(--color-hairline);
    stroke-width: 1.25;
  }

  .plate__arrow {
    fill: none;
    stroke-width: 2.25;
    stroke-linecap: round;
    opacity: 0.88;
  }

  .plate__arrow--direct {
    stroke: #c8645b;
  }

  .plate__arrow--drift {
    stroke: #f4be7a;
  }

  .plate__arrow--partial {
    stroke: #2fa6a0;
    stroke-dasharray: 5 5;
  }

  .plate__fragment {
    cursor: pointer;
    outline: none;
  }

  .plate__frag-shadow {
    fill: rgba(5, 8, 13, 0.45);
  }

  .plate__frag-body {
    fill: rgba(33, 45, 64, 0.92);
    transition: fill var(--motion-fast) var(--ease-standard);
  }

  .plate__streets line {
    stroke: rgba(243, 245, 248, 0.09);
    stroke-width: 0.85;
  }

  .plate__frag-edge {
    fill: none;
    stroke: rgba(243, 245, 248, 0.24);
    stroke-width: 1.2;
    transition:
      stroke var(--motion-fast) var(--ease-standard),
      stroke-width var(--motion-fast) var(--ease-standard);
  }

  .plate__fragment:hover .plate__frag-body {
    fill: rgba(54, 65, 86, 0.96);
  }

  .plate__fragment:hover .plate__frag-edge {
    stroke: rgba(244, 190, 122, 0.72);
  }

  .plate__fragment:focus-visible .plate__frag-edge {
    stroke: var(--color-focus);
    stroke-width: 2.2;
  }

  .plate__fragment--selected .plate__frag-body {
    fill: rgba(54, 65, 86, 0.98);
  }

  .plate__fragment--selected .plate__frag-edge {
    stroke: var(--color-accent-solid);
    stroke-width: 2.2;
  }

  .plate__frag-index {
    font-family: var(--font-sans);
    font-size: 8.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    fill: var(--color-accent-solid);
    pointer-events: none;
  }

  .plate__frag-place {
    font-family: var(--font-serif);
    font-size: 12.5px;
    font-weight: 600;
    fill: var(--color-ink);
    pointer-events: none;
  }

  .plate__frag-beat {
    font-family: var(--font-sans);
    font-size: 8.5px;
    letter-spacing: 0.04em;
    text-transform: capitalize;
    fill: var(--color-ink-muted);
    pointer-events: none;
  }

  .plate__legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-2) 0;
    border-top: 1px solid var(--color-hairline);
    font-size: 0.75rem;
    color: var(--color-ink-muted);
  }

  .plate__legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .plate__swatch {
    display: inline-block;
    width: 1.1rem;
    height: 2px;
    border-radius: 1px;
  }

  .plate__swatch--direct {
    background-color: #c8645b;
  }

  .plate__swatch--drift {
    background-color: #f4be7a;
  }

  .plate__swatch--partial {
    border-top: 2px dashed #2fa6a0;
    height: 0;
  }

  /* Inline scene reader */
  .rec-reader {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .rec-reader__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .rec-reader__pos {
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-ink-muted);
  }

  .rec-reader__nav {
    display: flex;
    gap: var(--space-2);
  }

  .rec-reader__btn {
    appearance: none;
    border: 1px solid var(--color-border);
    background-color: var(--color-secondary-bg);
    color: var(--color-secondary-ink);
    font-family: var(--font-sans);
    font-size: var(--text-xs);
    font-weight: 600;
    padding: 0.35rem 0.75rem;
    border-radius: var(--radius-pill);
    cursor: pointer;
    transition: background-color var(--motion-fast) var(--ease-standard);
  }

  .rec-reader__btn:hover {
    background-color: var(--color-secondary-hover);
  }

  .rec-reader__btn:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }

  .rec-privacy {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
</style>
