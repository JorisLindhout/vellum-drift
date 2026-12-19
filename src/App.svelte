<script lang="ts">
  import { onMount } from 'svelte';
  import { walkStore } from './lib/walkStore.svelte';
  import Screen from './lib/components/Screen.svelte';
  import CapabilityScreen from './lib/screens/CapabilityScreen.svelte';
  import StartScreen from './lib/screens/StartScreen.svelte';
  import LockedWalkingScreen from './lib/screens/LockedWalkingScreen.svelte';
  import DirectionsScreen from './lib/screens/DirectionsScreen.svelte';
  import StoryScreen from './lib/screens/StoryScreen.svelte';
  import RecordScreen from './lib/screens/RecordScreen.svelte';
  import DevSimBar from './lib/components/DevSimBar.svelte';
  import Atmosphere from './lib/components/Atmosphere.svelte';

  const isDev = import.meta.env.DEV;

  onMount(() => {
    void walkStore.init();
  });
</script>

<Atmosphere />

{#if walkStore.screen === 'checking'}
  <Screen title="Vellum Drift" label="Checking device capabilities">
    <p class="checking-copy">Checking phone and location capabilities…</p>
  </Screen>
{:else if walkStore.screen === 'capability' && walkStore.capabilityIssue}
  <CapabilityScreen
    issue={walkStore.capabilityIssue}
    onRecheck={() => void walkStore.recheckCapabilities()}
  />
{:else if walkStore.screen === 'start'}
  <StartScreen
    busy={walkStore.busy}
    busyMessage={walkStore.busyMessage}
    errorMessage={walkStore.errorMessage}
    isOffline={walkStore.isOffline}
    onStart={(mode) => void walkStore.startWalk(mode)}
    onDismissError={() => walkStore.dismissError()}
  />
{:else if walkStore.screen === 'walking' && walkStore.mode && walkStore.seed}
  <LockedWalkingScreen
    mode={walkStore.mode}
    seed={walkStore.seed}
    destination={walkStore.destination}
    stopsOpened={walkStore.stops.length}
    busy={walkStore.busy}
    busyMessage={walkStore.busyMessage}
    errorMessage={walkStore.errorMessage}
    noticeMessage={walkStore.noticeMessage}
    wakeLockStatus={walkStore.wakeLockStatus}
    isOffline={walkStore.isOffline}
    pendingAbandonConfirm={walkStore.pendingAbandonConfirm}
    onStopHere={() => void walkStore.stopHere()}
    onOpenDirections={() => walkStore.openDirections()}
    onEndWalk={() => void walkStore.endWalk()}
    onConfirmAbandon={() => walkStore.confirmAbandonWalk()}
    onCancelAbandon={() => walkStore.cancelAbandonWalk()}
    onDismissError={() => walkStore.dismissError()}
    onDismissNotice={() => walkStore.dismissNotice()}
  />
{:else if walkStore.screen === 'directions' && walkStore.mode}
  <DirectionsScreen
    mode={walkStore.mode}
    position={walkStore.lastKnownPosition}
    destination={walkStore.destination}
    nearbyContext={walkStore.nearbyContext}
    busy={walkStore.busy}
    busyMessage={walkStore.busyMessage}
    errorMessage={walkStore.errorMessage}
    pendingAbandonConfirm={walkStore.pendingAbandonConfirm}
    onClose={() => walkStore.closeDirections()}
    onEndWalk={() => void walkStore.endWalk()}
    onForceEndWalk={() => void walkStore.forceEndWalk()}
    onConfirmAbandon={() => walkStore.confirmAbandonWalk()}
    onCancelAbandon={() => walkStore.cancelAbandonWalk()}
  />
{:else if walkStore.screen === 'story' && walkStore.currentStop}
  <StoryScreen
    stop={walkStore.currentStop}
    questEnded={walkStore.questEnded}
    busy={walkStore.busy}
    busyMessage={walkStore.busyMessage}
    errorMessage={walkStore.errorMessage}
    pendingAbandonConfirm={walkStore.pendingAbandonConfirm}
    onContinueWalking={() => walkStore.returnToWalking()}
    onEndWalk={() => void walkStore.endWalk()}
    onForceEndWalk={() => void walkStore.forceEndWalk()}
    onConfirmAbandon={() => walkStore.confirmAbandonWalk()}
    onCancelAbandon={() => walkStore.cancelAbandonWalk()}
  />
{:else if walkStore.screen === 'record'}
  <RecordScreen
    seed={walkStore.seed}
    stops={walkStore.stops}
    onStartNew={() => walkStore.startNewWalk()}
  />
{:else}
  <StartScreen
    busy={walkStore.busy}
    busyMessage={walkStore.busyMessage}
    errorMessage={walkStore.errorMessage}
    isOffline={walkStore.isOffline}
    onStart={(mode) => void walkStore.startWalk(mode)}
    onDismissError={() => walkStore.dismissError()}
  />
{/if}

{#if isDev}
  <DevSimBar />
{/if}

<style>
  .checking-copy {
    font-size: var(--text-base);
    color: var(--color-ink-muted);
  }
</style>
