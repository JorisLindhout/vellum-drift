<script lang="ts">
  import type { StopRecord } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import StoryPage from '../components/StoryPage.svelte';
  import Button from '../components/Button.svelte';

  interface Props {
    stop: StopRecord;
    questEnded: boolean;
    onContinueWalking: () => void;
    onEndWalk: () => void;
  }

  let { stop, questEnded, onContinueWalking, onEndWalk }: Props = $props();
</script>

<Screen label="Story page {stop.index}">
  <StoryPage
    stopNumber={stop.index}
    place={stop.place}
    ambience={stop.ambience}
    beat={stop.beat}
    outcome={stop.outcome}
    scene={stop.scene}
    wasPartialTrail={stop.wasPartialTrail}
  />

  {#snippet footer()}
    {#if questEnded}
      <Button variant="primary" size="large" fullWidth onclick={onEndWalk}>
        View walk record
      </Button>
    {:else}
      <Button variant="primary" size="large" fullWidth onclick={onContinueWalking}>
        Seal page and walk on
      </Button>
      <Button variant="secondary" fullWidth onclick={onEndWalk}>
        End walk
      </Button>
    {/if}
  {/snippet}
</Screen>
