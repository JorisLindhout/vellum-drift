<script lang="ts">
  import type { AmbienceLabel, BeatType, StopOutcome } from '../../../shared/types';
  import StatusPill from './StatusPill.svelte';

  interface Props {
    stopNumber: number;
    place: string;
    ambience: AmbienceLabel;
    beat: BeatType;
    outcome: StopOutcome;
    scene: string;
    wasPartialTrail?: boolean;
  }

  let {
    stopNumber,
    place,
    ambience,
    beat,
    outcome,
    scene,
    wasPartialTrail = false,
  }: Props = $props();

  const paragraphs = $derived(
    scene
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
  );

  const outcomeLabel = $derived(
    outcome === 'quest_opening'
      ? 'Quest begins'
      : outcome === 'arrived_at_destination'
        ? 'Marked place reached'
        : outcome === 'off_route_drift'
          ? 'Off-route drift'
          : outcome === 'walk_ended'
            ? 'Story concluded'
            : 'Drift stop'
  );
</script>

<article class="vd-story" aria-label="Story page {stopNumber}">
  <header class="vd-story__meta">
    <div class="vd-story__pills">
      <StatusPill tone="neutral">Page {stopNumber}</StatusPill>
      <StatusPill tone="info">{outcomeLabel}</StatusPill>
      <StatusPill tone="neutral">{ambience}</StatusPill>
    </div>
    <h1 class="vd-story__place">{place}</h1>
    <p class="vd-story__beat">Turn: {beat}</p>
  </header>

  <div class="vd-story__prose">
    {#each paragraphs as paragraph, i (i)}
      <p>{paragraph}</p>
    {/each}
  </div>

  {#if wasPartialTrail}
    <p class="vd-story__note">
      Part of this stretch was paused while the page was hidden. Only the recorded walk was used for this page.
    </p>
  {/if}
</article>

<style>
  .vd-story {
    background-color: var(--color-surface);
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    border-radius: var(--radius-lg);
    padding: var(--space-5);
    box-shadow:
      inset 0 1px 0 var(--color-hairline),
      var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }

  .vd-story__meta {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    border-bottom: 1px solid var(--color-hairline);
    padding-bottom: var(--space-4);
  }

  .vd-story__pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .vd-story__place {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .vd-story__beat {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    text-transform: capitalize;
  }

  .vd-story__prose {
    font-family: var(--font-serif);
    font-optical-sizing: auto;
    font-size: var(--text-story);
    font-weight: 400;
    line-height: var(--leading-story);
    color: var(--color-ink);
    max-width: var(--measure-reading);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .vd-story__note {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    border-top: 1px solid var(--color-hairline);
    padding-top: var(--space-3);
  }
</style>
