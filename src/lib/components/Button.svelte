<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'default' | 'large';
    fullWidth?: boolean;
    disabled?: boolean;
    loading?: boolean;
    type?: 'button' | 'submit' | 'reset';
    ariaLabel?: string;
    onclick?: () => void;
    children: Snippet;
  }

  let {
    variant = 'primary',
    size = 'default',
    fullWidth = false,
    disabled = false,
    loading = false,
    type = 'button',
    ariaLabel,
    onclick,
    children,
  }: Props = $props();
</script>

<button
  {type}
  class={['vd-btn', `vd-btn--${variant}`, `vd-btn--${size}`, fullWidth && 'vd-btn--full']}
  disabled={disabled || loading}
  aria-busy={loading || undefined}
  aria-label={ariaLabel}
  {onclick}
>
  {#if loading}
    <span class="vd-btn__spinner" aria-hidden="true"></span>
  {/if}
  <span class="vd-btn__label">
    {@render children()}
  </span>
</button>

<style>
  .vd-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--touch-target);
    min-width: var(--touch-target);
    padding: var(--space-3) var(--space-5);
    border-radius: var(--radius-md);
    border: 2px solid transparent;
    font-family: var(--font-sans);
    font-size: var(--text-base);
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
    user-select: none;
    touch-action: manipulation;
    transition:
      background-color var(--motion-fast) var(--ease-standard),
      border-color var(--motion-fast) var(--ease-standard),
      transform var(--motion-fast) var(--ease-standard);
  }

  .vd-btn--large {
    min-height: 3.75rem;
    padding: var(--space-4) var(--space-6);
    font-size: 1.125rem;
  }

  .vd-btn--full {
    width: 100%;
  }

  .vd-btn--primary {
    background-color: var(--color-accent);
    color: var(--color-accent-ink);
    border-color: var(--color-accent);
    box-shadow: var(--shadow-sm);
  }

  .vd-btn--primary:hover:not(:disabled) {
    background-color: var(--color-accent-hover);
    border-color: var(--color-accent-hover);
  }

  .vd-btn--secondary {
    background-color: var(--color-secondary-bg);
    color: var(--color-secondary-ink);
    border-color: var(--color-secondary-border);
  }

  .vd-btn--secondary:hover:not(:disabled) {
    background-color: var(--color-secondary-hover);
  }

  .vd-btn--ghost {
    background-color: transparent;
    color: var(--color-ink);
    border-color: var(--color-border);
  }

  .vd-btn--ghost:hover:not(:disabled) {
    background-color: var(--color-surface-subtle);
  }

  .vd-btn--danger {
    background-color: var(--color-danger-bg);
    color: var(--color-danger-ink);
    border-color: var(--color-danger-border);
  }

  .vd-btn:active:not(:disabled) {
    transform: scale(0.98);
  }

  .vd-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .vd-btn__spinner {
    width: 1.1em;
    height: 1.1em;
    border-radius: 50%;
    border: 2.5px solid currentColor;
    border-right-color: transparent;
    animation: vd-spin 700ms linear infinite;
  }

  @keyframes vd-spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .vd-btn:active:not(:disabled) {
      transform: none;
    }

    .vd-btn__spinner {
      animation: none;
      border-right-color: currentColor;
      opacity: 0.7;
    }
  }
</style>
