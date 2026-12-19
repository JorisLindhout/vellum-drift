<script lang="ts">
  import type { QuestDestination, QuestSeed, WalkMode } from '../../../shared/types';
  import Button from '../components/Button.svelte';
  import Banner from '../components/Banner.svelte';
  import StatusPill from '../components/StatusPill.svelte';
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
    onStopHere: () => void;
    onOpenDirections: () => void;
    onEndWalk: () => void;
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
    wakeLockStatus,
    isOffline,
    onStopHere,
    onOpenDirections,
    onEndWalk,
    onDismissError,
    onDismissNotice,
  }: Props = $props();
</script>

<main class="lock-surface" aria-label="Locked walking screen">
  <div class="lock-gradient" aria-hidden="true"></div>

  <div class="lock-inner">
    <header class="lock-top">
      <div class="lock-pills">
        <StatusPill tone="lock">{mode === 'quest' ? 'Quest' : 'Drift'}</StatusPill>
        <StatusPill tone="lock">Page sealed</StatusPill>
        {#if wakeLockStatus === 'active'}
          <StatusPill tone="lock">Screen awake</StatusPill>
        {/if}
        {#if isOffline}
          <StatusPill tone="warning">Offline</StatusPill>
        {/if}
      </div>

      <button
        type="button"
        class="lock-end-btn"
        aria-label="End walk"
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
      </button>
    </header>

    <section class="lock-panel" aria-live="polite">
      <h1 class="lock-title">{seed.title}</h1>

      {#if mode === 'quest' && destination}
        <p class="lock-copy">
          Head toward <strong>{destination.name}</strong>, or stop anywhere along the way.
        </p>
      {:else}
        <p class="lock-copy">
          Walk as far as you like. The page stays sealed until you stand still.
        </p>
      {/if}

      {#if stopsOpened > 0}
        <p class="lock-count">
          {stopsOpened === 1 ? '1 page opened on this walk.' : `${stopsOpened} pages opened on this walk.`}
        </p>
      {/if}

      {#if busy && busyMessage}
        <p class="lock-busy">{busyMessage}</p>
      {/if}
    </section>

    {#if errorMessage}
      <Banner
        tone="error"
        message={errorMessage}
        actionLabel="Try Stop here again"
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
      <div class="lock-controls__backing">
        <Button
          variant="primary"
          size="large"
          fullWidth
          disabled={busy}
          loading={busy}
          onclick={onStopHere}
        >
          Stop here
        </Button>

        <Button
          variant="secondary"
          size="large"
          fullWidth
          disabled={busy}
          onclick={onOpenDirections}
        >
          Directions
        </Button>
      </div>
    </footer>
  </div>
</main>

<style>
  .lock-surface {
    position: relative;
    flex: 1;
    min-height: 100dvh;
    overflow: hidden;
    background-color: var(--lock-base);
    display: flex;
    flex-direction: column;
    padding:
      max(var(--space-5), env(safe-area-inset-top))
      max(var(--space-4), env(safe-area-inset-right))
      max(var(--space-5), env(safe-area-inset-bottom))
      max(var(--space-4), env(safe-area-inset-left));
  }

  /* Pure CSS multi-color morphing gradient layers */
  .lock-gradient {
    position: absolute;
    inset: -35%;
    z-index: 0;
    background-color: var(--lock-base);
    background-image:
      radial-gradient(48% 46% at 22% 24%, var(--lock-c1) 0%, transparent 72%),
      radial-gradient(50% 48% at 80% 22%, var(--lock-c2) 0%, transparent 70%),
      radial-gradient(52% 50% at 74% 80%, var(--lock-c3) 0%, transparent 72%),
      radial-gradient(48% 50% at 20% 78%, var(--lock-c4) 0%, transparent 72%);
    background-size: 135% 135%;
    filter: saturate(1.12);
    will-change: transform, background-position;
    animation: vd-morph-drift 22s ease-in-out infinite alternate;
  }

  .lock-gradient::after {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      radial-gradient(42% 44% at 55% 48%, var(--lock-c2) 0%, transparent 68%),
      radial-gradient(40% 40% at 38% 62%, var(--lock-c3) 0%, transparent 70%);
    opacity: 0.72;
    mix-blend-mode: screen;
    will-change: transform;
    animation: vd-morph-counter 29s ease-in-out infinite alternate;
  }

  @keyframes vd-morph-drift {
    0% {
      transform: translate3d(-4%, -3%, 0) scale(1.04) rotate(0deg);
      background-position: 0% 0%, 100% 0%, 100% 100%, 0% 100%;
    }
    33% {
      transform: translate3d(5%, -5%, 0) scale(1.12) rotate(5deg);
      background-position: 35% 25%, 70% 15%, 65% 85%, 25% 70%;
    }
    66% {
      transform: translate3d(-3%, 5%, 0) scale(1.08) rotate(-4deg);
      background-position: 15% 65%, 85% 45%, 45% 60%, 55% 25%;
    }
    100% {
      transform: translate3d(4%, 3%, 0) scale(1.14) rotate(3deg);
      background-position: 60% 10%, 25% 75%, 80% 35%, 10% 55%;
    }
  }

  @keyframes vd-morph-counter {
    0% {
      transform: translate3d(4%, 4%, 0) scale(1.05) rotate(0deg);
    }
    50% {
      transform: translate3d(-6%, -4%, 0) scale(1.15) rotate(-6deg);
    }
    100% {
      transform: translate3d(3%, -5%, 0) scale(1.08) rotate(4deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .lock-gradient,
    .lock-gradient::after {
      animation: none;
      transform: none;
      will-change: auto;
    }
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

  .lock-end-btn {
    flex-shrink: 0;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 999px;
    border: 1px solid var(--color-lock-border);
    background-color: var(--color-lock-panel);
    color: var(--color-lock-ink);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: var(--shadow-sm);
    transition: opacity 0.15s ease, transform 0.15s ease;
  }

  .lock-end-btn:active:not(:disabled) {
    transform: scale(0.95);
  }

  .lock-end-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .lock-panel {
    background-color: var(--color-lock-panel);
    color: var(--color-lock-ink);
    border: 1px solid var(--color-lock-border);
    border-radius: var(--radius-lg);
    padding: var(--space-5);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .lock-title {
    font-size: var(--text-xl);
    color: var(--color-lock-ink);
  }

  .lock-copy {
    font-size: var(--text-story);
    line-height: var(--leading-normal);
    color: var(--color-lock-ink);
  }

  .lock-count,
  .lock-busy {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-lock-muted);
  }

  .lock-controls__backing {
    background-color: var(--color-lock-panel);
    border: 1px solid var(--color-lock-border);
    border-radius: var(--radius-lg);
    padding: var(--space-4);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
</style>
