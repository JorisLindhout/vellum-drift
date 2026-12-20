<script lang="ts">
  import type { QuestSeed, StopRecord } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import StoryPage from '../components/StoryPage.svelte';
  import Surface from '../components/Surface.svelte';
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
      <h1 class="rec-title">{seed ? seed.title : 'Walk record'}</h1>
      {#if seed?.premise}
        <p class="rec-premise">{seed.premise}</p>
      {/if}
    </div>
  {/snippet}

  {#if stops.length > 0}
    <Surface padding="md">
      <figure class="plate" aria-label="Psychogeographic map of this walk">
        <svg
          class="plate__svg"
          viewBox="0 0 {layout.width} {layout.height}"
          role="img"
          aria-label="Map fragments for {stops.length} stops"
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
              <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="var(--lock-c3)" />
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
              <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="var(--color-accent-solid)" />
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
              <path d="M 0 1.2 L 9 5 L 0 8.8 L 2.2 5 Z" fill="var(--lock-c2)" />
            </marker>

            {#each layout.fragments as frag (frag.stop.id)}
              <clipPath id={frag.clipId}>
                <path d={frag.polygonPath} />
              </clipPath>
            {/each}
          </defs>

          <g class="plate__arrows" aria-hidden="true">
            {#each layout.arrows as arrow (arrow.id)}
              <path
                d={arrow.path}
                class="plate__arrow plate__arrow--{arrow.kind}"
                marker-end="url(#arrow-{arrow.kind})"
              />
            {/each}
          </g>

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
              aria-label="Stop {frag.stop.index}: {frag.stop.place}"
              onclick={() => selectStop(frag.stop.id)}
              onkeydown={(e) => handleFragmentKeydown(e, frag.stop.id)}
            >
              <path
                d={frag.polygonPath}
                class="plate__frag-shadow"
                transform="translate(2, 4)"
              />
              <path d={frag.polygonPath} class="plate__frag-body" />

              <g clip-path="url(#{frag.clipId})" class="plate__streets" aria-hidden="true">
                {#each frag.streetLines as line, idx (idx)}
                  <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
                {/each}
              </g>

              <path d={frag.polygonPath} class="plate__frag-edge" />

              <text class="plate__frag-index" x="0" y="-8" text-anchor="middle">
                {String(frag.stop.index).padStart(2, '0')}
              </text>

              <text class="plate__frag-place" x="0" y="10" text-anchor="middle">
                {frag.shortLabel}
              </text>
            </g>
          {/each}
        </svg>
      </figure>
    </Surface>

    {#if selectedStop}
      <section class="rec-reader" aria-label="Selected stop scene">
        <div class="rec-reader__bar">
          <span class="rec-reader__pos">
            {selectedIndex + 1} / {stops.length}
          </span>
          <div class="rec-reader__nav">
            {#if stops.length > 1}
              <Button
                variant="icon"
                ariaLabel="Previous page"
                title="Previous page"
                onclick={() => stepSelection(-1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </Button>
              <Button
                variant="icon"
                ariaLabel="Next page"
                title="Next page"
                onclick={() => stepSelection(1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </Button>
            {/if}
            <Button
              variant="icon"
              ariaLabel="Close page"
              title="Close page"
              onclick={() => (selectedId = null)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </Button>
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

  {#snippet footer()}
    <Button variant="primary" size="large" fullWidth onclick={onStartNew}>
      New walk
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
    color: var(--color-ink-muted);
    max-width: var(--measure-reading);
  }

  .plate {
    margin: 0;
  }

  .plate__svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }

  .plate__arrow {
    fill: none;
    stroke-width: 2.25;
    stroke-linecap: round;
    opacity: 0.88;
  }

  .plate__arrow--direct {
    stroke: var(--lock-c3);
  }

  .plate__arrow--drift {
    stroke: var(--color-accent-solid);
  }

  .plate__arrow--partial {
    stroke: var(--lock-c2);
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
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.08em;
    fill: var(--color-accent-solid);
    pointer-events: none;
  }

  .plate__frag-place {
    font-family: var(--font-serif);
    font-size: 13px;
    font-weight: 600;
    fill: var(--color-ink);
    pointer-events: none;
  }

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
    letter-spacing: 0.06em;
    color: var(--color-ink-muted);
  }

  .rec-reader__nav {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
