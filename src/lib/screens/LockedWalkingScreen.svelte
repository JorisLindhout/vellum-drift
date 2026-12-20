<script lang="ts">
  import type { QuestDestination, QuestSeed, WalkMode } from '../../../shared/types';
  import Button from '../components/Button.svelte';
  import Banner from '../components/Banner.svelte';
  import StatusPill from '../components/StatusPill.svelte';
  import Surface from '../components/Surface.svelte';
  import type { WakeLockStatus } from '../wakelock';

  interface Props {
    mode: WalkMode;
    seed: QuestSeed;
    destination: QuestDestination | null;
    stopsOpened: number;
    busy: boolean;
    busyMessage: string;
    errorMessage: string | null;
    noticeMessage: string | null;
    wakeLockStatus: WakeLockStatus;
    isOffline: boolean;
    pendingAbandonConfirm: boolean;
    onStopHere: () => void;
    onOpenDirections: () => void;
    onEndWalk: () => void;
    onConfirmAbandon: () => void;
    onCancelAbandon: () => void;
    onDismissError: () => void;
    onDismissNotice: () => void;
  }

  let {
    mode,
    seed,
    destination,
    stopsOpened,
    busy,
    busyMessage,
    errorMessage,
    noticeMessage,
    isOffline,
    pendingAbandonConfirm,
    onStopHere,
    onOpenDirections,
    onEndWalk,
    onConfirmAbandon,
    onCancelAbandon,
    onDismissError,
    onDismissNotice,
  }: Props = $props();
</script>

<main class="lock-surface" aria-label="Locked walking screen">
  <div class="lock-inner">
    <header class="lock-top">
      <div class="lock-pills">
        <StatusPill tone="lock">{mode === 'quest' ? 'Quest' : 'Drift'}</StatusPill>
        {#if isOffline}
          <StatusPill tone="warning">Offline</StatusPill>
        {/if}
      </div>

      <Button
        variant="icon"
        ariaLabel="End walk"
        title="End walk"
        disabled={busy}
        onclick={onEndWalk}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="10" height="10" rx="2" />
        </svg>
      </Button>
    </header>

    <Surface as="section" tone="lock" padding="md" ariaLive="polite">
      <div class="lock-panel-body">
        <h1 class="lock-title">{seed.title}</h1>

        {#if mode === 'quest' && destination}
          <p class="lock-dest">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{destination.name}</span>
          </p>
        {/if}

        {#if stopsOpened > 0}
          <p class="lock-count">
            {stopsOpened === 1 ? '1 page' : `${stopsOpened} pages`}
          </p>
        {/if}

        {#if busy && busyMessage}
          <p class="lock-busy">{busyMessage}</p>
        {/if}
      </div>
    </Surface>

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
        onAction={onStopHere}
        secondaryLabel="Dismiss"
        onSecondary={onDismissError}
      />
    {/if}

    {#if noticeMessage && !errorMessage}
      <Banner
        tone="info"
        message={noticeMessage}
        actionLabel="OK"
        onAction={onDismissNotice}
      />
    {/if}

    <footer class="lock-controls">
      <Button
        variant="primary"
        size="large"
        fullWidth
        disabled={busy}
        loading={busy}
        onclick={onStopHere}
      >
        <span class="btn-inner">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
          Stop here
        </span>
      </Button>

      <Button
        variant="icon"
        ariaLabel="Map"
        title="Map"
        disabled={busy}
        onclick={onOpenDirections}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" x2="9" y1="3" y2="18" />
          <line x1="15" x2="15" y1="6" y2="21" />
        </svg>
      </Button>
    </footer>
  </div>
</main>

<style>
  .lock-surface {
    position: relative;
    z-index: 1;
    flex: 1;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    padding:
      max(var(--space-6), env(safe-area-inset-top))
      max(var(--space-5), env(safe-area-inset-right))
      max(var(--space-6), env(safe-area-inset-bottom))
      max(var(--space-5), env(safe-area-inset-left));
  }

  .lock-inner {
    position: relative;
    z-index: 1;
    flex: 1;
    width: 100%;
    max-width: var(--max-screen-width);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: var(--space-5);
  }

  .lock-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .lock-pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .lock-panel-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .lock-title {
    font-size: var(--text-xl);
    color: var(--color-lock-ink);
  }

  .lock-dest {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-base);
    font-weight: 500;
    color: var(--color-lock-ink);
  }

  .lock-count,
  .lock-busy {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-lock-muted);
  }

  .lock-controls {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .lock-controls :global(.vd-btn--icon) {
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
