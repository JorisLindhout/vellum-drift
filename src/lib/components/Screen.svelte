<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title?: string;
    label?: string;
    centered?: boolean;
    header?: Snippet;
    footer?: Snippet;
    children: Snippet;
  }

  let { title, label, centered = false, header, footer, children }: Props = $props();
</script>

<main class="vd-screen" aria-label={label ?? title ?? 'Vellum Drift'}>
  <div class={['vd-screen__inner', centered && 'vd-screen__inner--centered']}>
    {#if header}
      <header class="vd-screen__header">
        {@render header()}
      </header>
    {:else if title}
      <header class="vd-screen__header">
        <h1 class="vd-screen__title">{title}</h1>
      </header>
    {/if}

    <div class="vd-screen__body">
      {@render children()}
    </div>

    {#if footer}
      <footer class="vd-screen__footer">
        {@render footer()}
      </footer>
    {/if}
  </div>
</main>

<style>
  .vd-screen {
    position: relative;
    z-index: 1;
    flex: 1;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    background-color: transparent;
    color: var(--color-ink);
    padding:
      max(var(--space-6), env(safe-area-inset-top))
      max(var(--space-5), env(safe-area-inset-right))
      max(var(--space-6), env(safe-area-inset-bottom))
      max(var(--space-5), env(safe-area-inset-left));
  }

  .vd-screen__inner {
    flex: 1;
    width: 100%;
    max-width: var(--max-screen-width);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .vd-screen__inner--centered {
    justify-content: center;
  }

  .vd-screen__inner--centered .vd-screen__body {
    flex: 0 1 auto;
  }

  .vd-screen__header {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .vd-screen__title {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .vd-screen__body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .vd-screen__footer {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-top: var(--space-4);
  }
</style>
