<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    variant?: 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger' | 'icon';
    size?: 'compact' | 'default' | 'large';
    fullWidth?: boolean;
    disabled?: boolean;
    loading?: boolean;
    type?: 'button' | 'submit' | 'reset';
    ariaLabel?: string;
    title?: string;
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
    title,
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
  {title}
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
  /* Primary is the only filled control. Everything else is a text action. */
  .vd-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--touch-target);
    min-width: var(--touch-target);
    padding: var(--space-3) var(--space-5);
    border: none;
    border-radius: var(--radius-pill);
    background-color: transparent;
    font-family: var(--font-sans);
    font-size: var(--text-base);
    font-weight: 600;
    letter-spacing: -0.005em;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
    user-select: none;
    touch-action: manipulation;
    transition:
      background-color var(--motion-base) var(--ease-standard),
      box-shadow var(--motion-base) var(--ease-standard),
      filter var(--motion-fast) var(--ease-standard),
      transform var(--motion-fast) var(--ease-standard);
  }

  .vd-btn--compact {
    min-height: 2.25rem;
    min-width: 0;
    padding: 0.35rem 0.65rem;
    font-size: var(--text-sm);
  }

  .vd-btn--large {
    min-height: 3.5rem;
    padding: var(--space-4) var(--space-6);
    font-size: 1.0625rem;
  }

  .vd-btn--full {
    width: 100%;
  }

  .vd-btn--icon {
    flex-shrink: 0;
    width: 2.75rem;
    height: 2.75rem;
    min-width: 2.75rem;
    min-height: 2.75rem;
    padding: 0;
    background-color: var(--color-lock-pill);
    color: var(--color-ink);
    backdrop-filter: blur(var(--blur-sm)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--blur-sm)) saturate(1.25);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      var(--shadow-sm);
  }

  .vd-btn--icon:hover:not(:disabled) {
    background-color: rgba(17, 21, 28, 0.68);
  }

  /* Translucent smoked-amber glass pill */
  .vd-btn--primary {
    background-color: var(--color-accent);
    color: var(--color-accent-ink);
    backdrop-filter: blur(var(--blur-md)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.3);
    box-shadow:
      inset 0 1px 0 rgba(255, 226, 184, 0.34),
      inset 0 0 0 1px rgba(244, 190, 122, 0.24),
      0 10px 28px -12px rgba(244, 190, 122, 0.35);
  }

  .vd-btn--primary:hover:not(:disabled) {
    background-color: var(--color-accent-hover);
    box-shadow:
      inset 0 1px 0 rgba(255, 226, 184, 0.44),
      inset 0 0 0 1px rgba(244, 190, 122, 0.36),
      0 12px 32px -10px rgba(244, 190, 122, 0.45);
  }

  /* Secondary: same footprint as primary, frosted and outlined, no amber */
  .vd-btn--secondary {
    background-color: var(--color-secondary-bg);
    color: var(--color-secondary-ink);
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    box-shadow: inset 0 0 0 1px rgba(243, 245, 248, 0.26);
  }

  .vd-btn--secondary:hover:not(:disabled) {
    background-color: var(--color-secondary-hover);
    box-shadow: inset 0 0 0 1px rgba(243, 245, 248, 0.4);
  }

  /* Tertiary: text action with a fine underline, no fill */
  .vd-btn--tertiary,
  .vd-btn--ghost {
    padding-inline: var(--space-2);
    min-width: 0;
    color: var(--color-ink);
    text-decoration-line: underline;
    text-decoration-thickness: 1.5px;
    text-decoration-color: rgba(243, 245, 248, 0.45);
    text-underline-offset: 0.35em;
  }

  .vd-btn--tertiary:hover:not(:disabled),
  .vd-btn--ghost:hover:not(:disabled) {
    text-decoration-color: var(--color-ink);
  }

  .vd-btn--ghost {
    color: var(--color-ink-muted);
    text-decoration-line: none;
  }

  .vd-btn--ghost:hover:not(:disabled) {
    color: var(--color-ink);
    text-decoration-line: underline;
  }

  /* Destructive action: coral text, no fill */
  .vd-btn--danger {
    padding-inline: var(--space-2);
    min-width: 0;
    color: var(--color-danger-accent);
    text-decoration-line: underline;
    text-decoration-thickness: 1.5px;
    text-decoration-color: rgba(255, 179, 179, 0.5);
    text-underline-offset: 0.35em;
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
