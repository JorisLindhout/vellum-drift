<script lang="ts">
  import type { WalkMode } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import Banner from '../components/Banner.svelte';
  import StatusPill from '../components/StatusPill.svelte';

  interface Props {
    busy: boolean;
    busyMessage: string;
    errorMessage: string | null;
    isOffline: boolean;
    onStart: (mode: WalkMode) => void;
    onDismissError: () => void;
  }

  let {
    busy,
    busyMessage,
    errorMessage,
    isOffline,
    onStart,
    onDismissError,
  }: Props = $props();
</script>

<Screen label="Start a walk" centered>
  {#snippet header()}
    <div class="start-header">
      {#if isOffline}
        <div class="start-badges">
          <StatusPill tone="warning">Offline</StatusPill>
        </div>
      {/if}
      <h1 class="start-title">Vellum Drift</h1>
    </div>
  {/snippet}

  {#if errorMessage}
    <Banner
      tone="error"
      message={errorMessage}
      actionLabel="Dismiss"
      onAction={onDismissError}
    />
  {/if}

  {#if isOffline}
    <Banner tone="warning" message="Offline. Reconnect to start." />
  {/if}

  {#if busy && busyMessage}
    <Banner tone="info" message={busyMessage} />
  {/if}

  <div class="start-choices">
    <section class="choice" aria-labelledby="quest-heading">
      <div class="choice__copy">
        <h2 id="quest-heading" class="choice__title">Quest</h2>
        <p class="choice__desc">Follow a nearby landmark.</p>
      </div>
      <div class="choice__action choice__action--full">
        <Button
          variant="primary"
          size="large"
          fullWidth
          disabled={busy || isOffline}
          loading={busy}
          onclick={() => onStart('quest')}
        >
          <span class="btn-inner">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
            </svg>
            Start Quest
          </span>
        </Button>
      </div>
    </section>

    <section class="choice" aria-labelledby="drift-heading">
      <div class="choice__copy">
        <h2 id="drift-heading" class="choice__title">Drift</h2>
        <p class="choice__desc">Wander without a pin.</p>
      </div>
      <div class="choice__action choice__action--full">
        <Button
          variant="secondary"
          size="large"
          fullWidth
          disabled={busy || isOffline}
          loading={busy}
          onclick={() => onStart('drift')}
        >
          <span class="btn-inner">
            Start Drift
            <svg width="24" height="18" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12q3.5-4.5 7 0t7 0h8" />
              <path d="m19 7 5 5-5 5" />
            </svg>
          </span>
        </Button>
      </div>
    </section>
  </div>
</Screen>

<style>
  .start-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .start-badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .start-title {
    font-size: var(--text-2xl);
    color: var(--color-ink);
  }

  .start-choices {
    display: flex;
    flex-direction: column;
    gap: var(--space-7);
    margin-top: var(--space-4);
  }

  .choice {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .choice__copy {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .choice__title {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .choice__desc {
    font-size: var(--text-base);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
  }

  .choice__action {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .choice__action--full {
    align-items: stretch;
  }

  .btn-inner {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
</style>
