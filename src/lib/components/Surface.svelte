<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    as?: 'div' | 'section' | 'figure';
    tone?: 'default' | 'subtle' | 'lock';
    padding?: 'none' | 'sm' | 'md';
    ariaLabel?: string;
    ariaLabelledby?: string;
    ariaLive?: 'off' | 'polite' | 'assertive';
    children: Snippet;
  }

  let {
    as = 'div',
    tone = 'default',
    padding = 'md',
    ariaLabel,
    ariaLabelledby,
    ariaLive,
    children,
  }: Props = $props();
</script>

<svelte:element
  this={as}
  class={['vd-surface', `vd-surface--${tone}`, `vd-surface--pad-${padding}`]}
  aria-label={ariaLabel}
  aria-labelledby={ariaLabelledby}
  aria-live={ariaLive}
>
  {@render children()}
</svelte:element>

<style>
  .vd-surface {
    margin: 0;
    border-radius: var(--radius-lg);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    box-shadow:
      inset 0 1px 0 var(--color-hairline),
      var(--shadow-sm);
  }

  .vd-surface--default {
    background-color: var(--color-surface);
    color: var(--color-ink);
  }

  .vd-surface--subtle {
    background-color: var(--color-surface-subtle);
    color: var(--color-ink);
  }

  .vd-surface--lock {
    background-color: var(--color-lock-panel);
    color: var(--color-lock-ink);
    backdrop-filter: blur(var(--blur-lg)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--blur-lg)) saturate(1.3);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.12),
      var(--shadow-md);
  }

  .vd-surface--pad-none {
    padding: 0;
  }

  .vd-surface--pad-sm {
    padding: var(--space-4);
  }

  .vd-surface--pad-md {
    padding: var(--space-5);
  }
</style>
