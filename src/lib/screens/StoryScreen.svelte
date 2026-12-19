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
      message="You have not walked anywhere yet. Abandon this walk without an ending or record?"
      actionLabel="Abandon walk"
      onAction={onConfirmAbandon}
      secondaryLabel="Keep walking"
      onSecondary={onCancelAbandon}
    />
  {/if}

  {#if errorMessage}
    <Banner
      tone="error"
      message={errorMessage}
      actionLabel="Try ending again"
      onAction={onEndWalk}
      secondaryLabel="Skip to walk record"
      onSecondary={onForceEndWalk}
    />
  {/if}

  {#snippet footer()}
    {#if questEnded}
      <Button variant="primary" size="large" fullWidth onclick={onEndWalk}>
        View walk record
      </Button>
    {:else}
      <Button
        variant="primary"
        size="large"
        fullWidth
        disabled={busy}
        onclick={onContinueWalking}
      >
        {stop.beat === 'opening' ? 'Seal page and set out' : 'Seal page and walk on'}
      </Button>
      <Button
        variant="secondary"
        fullWidth
        disabled={busy}
        loading={busy}
        onclick={onEndWalk}
      >
        End walk
      </Button>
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
</style>
