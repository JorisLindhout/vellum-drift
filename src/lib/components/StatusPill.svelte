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
    padding: 0.3rem 0.75rem;
    border-radius: var(--radius-pill);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.01em;
    line-height: 1.3;
    border: none;
    backdrop-filter: blur(var(--blur-sm)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-sm)) saturate(1.2);
  }

  .vd-pill--neutral {
    background-color: var(--color-surface-subtle);
    color: var(--color-ink);
  }

  .vd-pill--info {
    background-color: var(--color-info-bg);
    color: var(--color-info-ink);
  }

  .vd-pill--warning {
    background-color: var(--color-warning-bg);
    color: var(--color-warning-ink);
  }

  .vd-pill--success {
    background-color: var(--color-success-bg);
    color: var(--color-success-ink);
  }

  .vd-pill--lock {
    background-color: var(--color-lock-pill);
    color: var(--color-lock-ink);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
</style>
