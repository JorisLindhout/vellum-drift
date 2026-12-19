<script lang="ts">
  import Button from './Button.svelte';

  interface Props {
    tone?: 'error' | 'warning' | 'info' | 'success';
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
  }

  let {
    tone = 'info',
    message,
    actionLabel,
    onAction,
    secondaryLabel,
    onSecondary,
  }: Props = $props();
</script>

<div
  class="vd-banner vd-banner--{tone}"
  role={tone === 'error' ? 'alert' : 'status'}
  aria-live={tone === 'error' ? 'assertive' : 'polite'}
>
  <p class="vd-banner__text">{message}</p>

  {#if (actionLabel && onAction) || (secondaryLabel && onSecondary)}
    <div class="vd-banner__actions">
      {#if actionLabel && onAction}
        <Button variant={tone === 'error' ? 'danger' : 'secondary'} onclick={onAction}>
          {actionLabel}
        </Button>
      {/if}
      {#if secondaryLabel && onSecondary}
        <Button variant="ghost" onclick={onSecondary}>
          {secondaryLabel}
        </Button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .vd-banner {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-4) var(--space-4) calc(var(--space-4) + 2px);
    border-radius: var(--radius-md);
    border: none;
    border-left: 3px solid transparent;
    backdrop-filter: blur(var(--blur-md)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--blur-md)) saturate(1.2);
  }

  .vd-banner--error {
    background-color: var(--color-danger-bg);
    border-left-color: var(--color-danger-accent);
    color: var(--color-danger-ink);
  }

  .vd-banner--warning {
    background-color: var(--color-warning-bg);
    border-left-color: var(--color-warning-accent);
    color: var(--color-warning-ink);
  }

  .vd-banner--info {
    background-color: var(--color-info-bg);
    border-left-color: var(--color-info-accent);
    color: var(--color-info-ink);
  }

  .vd-banner--success {
    background-color: var(--color-success-bg);
    border-left-color: var(--color-success-accent);
    color: var(--color-success-ink);
  }

  .vd-banner__text {
    font-size: var(--text-base);
    font-weight: 500;
    line-height: var(--leading-normal);
  }

  .vd-banner__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
</style>
