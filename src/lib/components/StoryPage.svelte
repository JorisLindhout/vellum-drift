<script lang="ts">
  import type { AmbienceLabel, BeatType, StopOutcome } from '../../../shared/types';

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
    scene,
  }: Props = $props();

  const paragraphs = $derived(
    scene
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
  );
</script>

<article class="vd-story" aria-label="Story page {stopNumber}">
  <header class="vd-story__meta">
    <p class="vd-story__kicker">
      {String(stopNumber).padStart(2, '0')} · {ambience}
    </p>
    <h1 class="vd-story__place">{place}</h1>
  </header>

  <div class="vd-story__prose">
    {#each paragraphs as paragraph, i (i)}
      <p>{paragraph}</p>
    {/each}
  </div>
</article>

<style>
  .vd-story {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    padding-top: var(--space-2);
  }

  .vd-story__meta {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    border-bottom: 1px solid var(--color-hairline);
    padding-bottom: var(--space-5);
  }

  .vd-story__kicker {
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--color-ink-muted);
  }

  .vd-story__place {
    font-size: var(--text-xl);
    color: var(--color-ink);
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
    gap: var(--space-5);
  }
</style>
