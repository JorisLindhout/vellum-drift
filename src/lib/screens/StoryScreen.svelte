<script lang="ts">
  import type { StopRecord } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import StoryPage from '../components/StoryPage.svelte';
  import Button from '../components/Button.svelte';
  import Banner from '../components/Banner.svelte';

  interface Props {
    stop: StopRecord;
    questEnded: boolean;
    busy: boolean;
    busyMessage: string;
    errorMessage: string | null;
    pendingAbandonConfirm: boolean;
    onContinueWalking: () => void;
    onEndWalk: () => void;
    onForceEndWalk: () => void;
    onConfirmAbandon: () => void;
    onCancelAbandon: () => void;
  }

  let {
    stop,
    questEnded,
    busy,
    busyMessage,
    errorMessage,
    pendingAbandonConfirm,
    onContinueWalking,
    onEndWalk,
    onForceEndWalk,
    onConfirmAbandon,
    onCancelAbandon,
  }: Props = $props();
</script>

<Screen label="Story page {stop.index}">
  <StoryPage
    stopNumber={stop.index}
    place={stop.place}
    ambience={stop.ambience}
    beat={stop.beat}
    outcome={stop.outcome}
    scene={stop.scene}
    wasPartialTrail={stop.wasPartialTrail}
  />

  {#if busy && busyMessage}
    <p class="story-busy" aria-live="polite">{busyMessage}</p>
  {/if}

  {#if pendingAbandonConfirm}
    <Banner
      tone="warning"
      message="Abandon this walk without a record?"
      actionLabel="Abandon"
      onAction={onConfirmAbandon}
      secondaryLabel="Keep walking"
      onSecondary={onCancelAbandon}
    />
  {/if}

  {#if errorMessage}
    <Banner
      tone="error"
      message={errorMessage}
      actionLabel="Retry"
      onAction={onEndWalk}
      secondaryLabel="Skip to record"
      onSecondary={onForceEndWalk}
    />
  {/if}

  {#snippet footer()}
    {#if questEnded}
      <Button variant="primary" size="large" fullWidth onclick={onEndWalk}>
        <span class="btn-inner">
          Walk record
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </span>
      </Button>
    {:else}
      <div class="story-actions">
        <Button
          variant="primary"
          size="large"
          fullWidth
          disabled={busy}
          onclick={onContinueWalking}
        >
          <span class="btn-inner">
            Walk on
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </span>
        </Button>
        <Button
          variant="icon"
          ariaLabel="End walk"
          title="End walk"
          disabled={busy}
          loading={busy}
          onclick={onEndWalk}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <rect x="3" y="3" width="10" height="10" rx="2" />
          </svg>
        </Button>
      </div>
    {/if}
  {/snippet}
</Screen>

<style>
  .story-busy {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-ink-muted);
    text-align: center;
  }

  .story-actions {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .story-actions :global(.vd-btn--icon) {
    width: 3.5rem;
    height: 3.5rem;
    min-width: 3.5rem;
    min-height: 3.5rem;
  }

  .btn-inner {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
