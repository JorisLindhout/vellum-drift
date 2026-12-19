<script lang="ts">
  import type { QuestSeed, StopRecord } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import StatusPill from '../components/StatusPill.svelte';

  interface Props {
    seed: QuestSeed | null;
    stops: StopRecord[];
    onStartNew: () => void;
  }

  let { seed, stops, onStartNew }: Props = $props();
</script>

<Screen title="Walk record" label="End of walk record">
  {#snippet header()}
    <div class="rec-header">
      <StatusPill tone="success">Walk complete</StatusPill>
      <h1 class="rec-title">{seed ? seed.title : 'Walk record'}</h1>
      <p class="rec-sub">
        {stops.length === 0
          ? 'No pages were opened on this walk.'
          : stops.length === 1
            ? '1 stop recorded in order.'
            : `${stops.length} stops recorded in order.`}
      </p>
    </div>
  {/snippet}

  {#if stops.length === 0}
    <p class="rec-empty">
      You ended the walk before stopping to open a page. Start a new Quest or Drift whenever you are ready to walk again.
    </p>
  {:else}
    <!-- Route thread: each stop is a point along one line, no containers. -->
    <ol class="rec-thread">
      {#each stops as stop (stop.id)}
        <li class="rec-stop">
          <span class="rec-stop__dot" aria-hidden="true"></span>
          <div class="rec-stop__body">
            <p class="rec-stop__meta">
              <span>Stop {stop.index}</span>
              <span aria-hidden="true">·</span>
              <span>{stop.ambience}</span>
            </p>
            <h2 class="rec-stop__place">{stop.place}</h2>
            <p class="rec-stop__beat">Turn: {stop.beat}</p>
          </div>
        </li>
      {/each}
    </ol>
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
    gap: var(--space-3);
  }

  .rec-title {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .rec-sub {
    font-size: var(--text-base);
    color: var(--color-ink-muted);
  }

  .rec-empty {
    font-size: var(--text-base);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
    max-width: var(--measure-reading);
  }

  .rec-thread {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .rec-stop {
    position: relative;
    padding: 0 0 var(--space-6) var(--space-6);
  }

  /* Vertical route line joining the stops */
  .rec-stop::before {
    content: '';
    position: absolute;
    left: 0.375rem;
    top: 1.2rem;
    bottom: 0;
    width: 2px;
    border-radius: 1px;
    background: linear-gradient(
      180deg,
      rgba(244, 190, 122, 0.7),
      rgba(243, 245, 248, 0.14)
    );
  }

  .rec-stop:last-child {
    padding-bottom: 0;
  }

  .rec-stop:last-child::before {
    display: none;
  }

  .rec-stop__dot {
    position: absolute;
    left: 0;
    top: 0.3rem;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
    background-color: var(--color-accent-solid);
    box-shadow: 0 0 0 4px rgba(244, 190, 122, 0.18);
  }

  .rec-stop__body {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .rec-stop__meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--color-ink-muted);
  }

  .rec-stop__place {
    font-size: var(--text-lg);
    color: var(--color-ink);
  }

  .rec-stop__beat {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    text-transform: capitalize;
  }

  .rec-privacy {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
</style>
