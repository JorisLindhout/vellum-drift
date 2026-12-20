<script lang="ts">
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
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

<Screen title={copy.heading} label="Device and permission requirements" centered>
  {#snippet header()}
    <h1 class="cap-title">{copy.heading}</h1>
  {/snippet}

  <p class="cap-lead">{copy.explanation}</p>

  {#snippet footer()}
    {#if canRecheck}
      <Button variant="primary" size="large" fullWidth onclick={onRecheck}>
        Check again
      </Button>
    {/if}
  {/snippet}
</Screen>

<style>
  .cap-title {
    font-size: var(--text-2xl);
    color: var(--color-ink);
  }

  .cap-lead {
    font-size: var(--text-story);
    line-height: var(--leading-normal);
    color: var(--color-ink-muted);
    max-width: var(--measure-reading);
  }
</style>
