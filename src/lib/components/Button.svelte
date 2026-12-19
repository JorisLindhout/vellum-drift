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
    border: none;
    font-family: var(--font-sans);
    font-size: var(--text-base);
    font-weight: 600;
    letter-spacing: -0.005em;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
    user-select: none;
    touch-action: manipulation;
    backdrop-filter: blur(var(--blur-md)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.25);
    transition:
      background-color var(--motion-fast) var(--ease-standard),
      box-shadow var(--motion-fast) var(--ease-standard),
      transform var(--motion-fast) var(--ease-standard);
  }

  .vd-btn--large {
    min-height: 3.75rem;
    padding: var(--space-4) var(--space-6);
    border-radius: var(--radius-lg);
    font-size: 1.09375rem;
  }

  .vd-btn--full {
    width: 100%;
  }

  .vd-btn--primary {
    background-color: var(--color-accent);
    color: var(--color-accent-ink);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.36),
      var(--shadow-sm);
  }

  .vd-btn--primary:hover:not(:disabled) {
    background-color: var(--color-accent-hover);
  }

  .vd-btn--secondary {
    background-color: var(--color-secondary-bg);
    color: var(--color-secondary-ink);
    box-shadow:
      inset 0 1px 0 var(--color-specular),
      var(--shadow-sm);
  }

  .vd-btn--secondary:hover:not(:disabled) {
    background-color: var(--color-secondary-hover);
  }

  .vd-btn--ghost {
    background-color: transparent;
    color: var(--color-ink);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  .vd-btn--ghost:hover:not(:disabled) {
    background-color: var(--color-surface-subtle);
  }

  .vd-btn--danger {
    background-color: var(--color-danger-bg);
    color: var(--color-danger-ink);
    box-shadow:
      inset 0 1px 0 rgba(255, 216, 216, 0.14),
      var(--shadow-sm);
  }

  .vd-btn:active:not(:disabled) {
    transform: scale(0.985);
  }

  .vd-btn:disabled {
    opacity: 0.5;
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
