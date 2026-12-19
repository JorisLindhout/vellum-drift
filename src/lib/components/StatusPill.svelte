<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    tone?: 'neutral' | 'info' | 'warning' | 'success' | 'lock';
    children: Snippet;
  }

  let { tone = 'neutral', children }: Props = $props();
</script>

<span class="vd-pill vd-pill--{tone}">
  {@render children()}
</span>

<style>
  .vd-pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 0.25rem 0.7rem;
    border-radius: var(--radius-pill);
    font-size: var(--text-xs);
    font-weight: 600;
    line-height: 1.3;
    border: 1px solid transparent;
  }

  .vd-pill--neutral {
    background-color: var(--color-surface-subtle);
    color: var(--color-ink);
    border-color: var(--color-border);
  }

  .vd-pill--info {
    background-color: var(--color-info-bg);
    color: var(--color-info-ink);
    border-color: var(--color-info-border);
  }

  .vd-pill--warning {
    background-color: var(--color-warning-bg);
    color: var(--color-warning-ink);
    border-color: var(--color-warning-border);
  }

  .vd-pill--success {
    background-color: var(--color-success-bg);
    color: var(--color-success-ink);
    border-color: var(--color-success-border);
  }

  .vd-pill--lock {
    background-color: var(--color-lock-panel);
    color: var(--color-lock-ink);
    border-color: var(--color-lock-border);
  }
</style>
