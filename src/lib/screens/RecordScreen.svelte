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
    <div class="rec-empty">
      <p>
        You ended the walk before stopping to open a page. Start a new Quest or Drift whenever you are ready to walk again.
      </p>
    </div>
  {:else}
    <ol class="rec-list">
      {#each stops as stop (stop.id)}
        <li class="rec-item">
          <div class="rec-item__top">
            <span class="rec-item__num">Stop {stop.index}</span>
            <StatusPill tone="neutral">{stop.ambience}</StatusPill>
          </div>
          <h2 class="rec-item__place">{stop.place}</h2>
          <p class="rec-item__beat">Turn: {stop.beat}</p>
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
    gap: var(--space-2);
  }

  .rec-title {
    font-size: var(--text-xl);
  }

  .rec-sub {
    font-size: var(--text-base);
    color: var(--color-ink-muted);
  }

  .rec-empty {
    background-color: var(--color-surface);
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    border-radius: var(--radius-lg);
    padding: var(--space-5);
    color: var(--color-ink-muted);
    font-size: var(--text-base);
    box-shadow: inset 0 1px 0 var(--color-hairline);
  }

  .rec-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .rec-item {
    background-color: var(--color-surface);
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    border-radius: var(--radius-md);
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    box-shadow: inset 0 1px 0 var(--color-hairline);
  }

  .rec-item__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .rec-item__num {
    font-size: var(--text-xs);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--color-ink-muted);
  }

  .rec-item__place {
    font-size: var(--text-lg);
    color: var(--color-ink);
  }

  .rec-item__beat {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    text-transform: capitalize;
  }

  .rec-privacy {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }
</style>
