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

<Screen label="Start a walk">
  {#snippet header()}
    <div class="start-header">
      <div class="start-badges">
        <StatusPill tone="neutral">Walking fantasy</StatusPill>
        {#if isOffline}
          <StatusPill tone="warning">Offline</StatusPill>
        {/if}
      </div>
      <h1 class="start-title">Vellum Drift</h1>
      <p class="start-intro">
        Walk real public streets with your phone. The page stays sealed while you move and opens when you stop.
      </p>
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
    <Banner
      tone="warning"
      message="Your phone is offline. Reconnect before starting a walk so nearby public places and story pages can load."
    />
  {/if}

  {#if busy && busyMessage}
    <Banner tone="info" message={busyMessage} />
  {/if}

  <div class="mode-cards">
    <section class="mode-card" aria-labelledby="quest-heading">
      <h2 id="quest-heading" class="mode-card__title">Quest</h2>
      <p class="mode-card__desc">
        The app picks a reachable public landmark nearby and a fictional reason to walk there. Leave the route anytime and the story still follows you.
      </p>
      <Button
        variant="primary"
        size="large"
        fullWidth
        disabled={busy || isOffline}
        loading={busy}
        onclick={() => onStart('quest')}
      >
        Start a Quest
      </Button>
    </section>

    <section class="mode-card" aria-labelledby="drift-heading">
      <h2 id="drift-heading" class="mode-card__title">Drift</h2>
      <p class="mode-card__desc">
        No destination pin. Walk wherever public streets take you, then press Stop here to unseal a page shaped by the stretch you crossed.
      </p>
      <Button
        variant="secondary"
        size="large"
        fullWidth
        disabled={busy || isOffline}
        onclick={() => onStart('drift')}
      >
        Start a Drift
      </Button>
    </section>
  </div>

  <p class="start-footnote">
    Keep this page open while walking. All scenes are fiction and never claim facts about real people or private homes.
  </p>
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

  .start-intro {
    font-size: var(--text-story);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
    max-width: var(--measure-reading);
  }

  .mode-cards {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .mode-card {
    background-color: var(--color-surface);
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    border-radius: var(--radius-lg);
    padding: var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    box-shadow:
      inset 0 1px 0 var(--color-hairline),
      var(--shadow-sm);
  }

  .mode-card__title {
    font-size: var(--text-lg);
    color: var(--color-ink);
  }

  .mode-card__desc {
    font-size: var(--text-base);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
  }

  .start-footnote {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    margin-top: auto;
  }
</style>
