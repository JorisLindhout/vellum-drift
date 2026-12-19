<script lang="ts">
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import StatusPill from '../components/StatusPill.svelte';
  import { getCapabilityCopy, type CapabilityIssue } from '../capabilities';

  interface Props {
    issue: CapabilityIssue;
    onRecheck: () => void;
  }

  let { issue, onRecheck }: Props = $props();

  const copy = $derived(getCapabilityCopy(issue));
  const canRecheck = $derived(
    issue === 'permission_denied' || issue === 'location_unavailable'
  );
</script>

<Screen title={copy.heading} label="Device and permission requirements">
  {#snippet header()}
    <div class="cap-header">
      <StatusPill tone="warning">Walk unavailable on this setup</StatusPill>
      <h1 class="cap-title">{copy.heading}</h1>
    </div>
  {/snippet}

  <div class="cap-card">
    <p class="cap-lead">{copy.explanation}</p>
    <p class="cap-next">{copy.nextStep}</p>

    <section class="cap-list" aria-labelledby="requirements-heading">
      <h2 id="requirements-heading" class="cap-subhead">What Vellum Drift needs</h2>
      <ul>
        <li>A phone-class device you can carry while walking outdoors</li>
        <li>A secure HTTPS connection so the browser allows GPS access</li>
        <li>Location permission granted while the page stays open</li>
      </ul>
    </section>

    <p class="cap-disclaimer">
      Vellum Drift writes fantasy fiction set on real public streets. It never claims facts about real people or sends you to private homes.
    </p>
  </div>

  {#snippet footer()}
    {#if canRecheck}
      <Button variant="primary" size="large" fullWidth onclick={onRecheck}>
        Check again
      </Button>
    {/if}
  {/snippet}
</Screen>

<style>
  .cap-header {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-3);
  }

  .cap-title {
    font-size: var(--text-xl);
    color: var(--color-ink);
  }

  .cap-card {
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

  .cap-lead {
    font-size: var(--text-story);
    line-height: var(--leading-normal);
    color: var(--color-ink);
  }

  .cap-next {
    font-size: var(--text-base);
    font-weight: 600;
    color: var(--color-ink);
    padding: var(--space-3) var(--space-4);
    background-color: var(--color-surface-subtle);
    border-radius: var(--radius-md);
  }

  .cap-subhead {
    font-size: var(--text-base);
    font-family: var(--font-sans);
    font-weight: 700;
    margin-bottom: var(--space-2);
  }

  .cap-list ul {
    margin: 0;
    padding-left: var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    color: var(--color-ink-muted);
  }

  .cap-disclaimer {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
    border-top: 1px solid var(--color-hairline);
    padding-top: var(--space-3);
  }
</style>
