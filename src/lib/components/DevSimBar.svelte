<script lang="ts">
  import { devSim, DEV_SIM_PRESETS } from '../devSim.svelte';
  import { walkStore } from '../walkStore.svelte';

  let expanded = $state(false);
  let latInput = $state(String(devSim.lat));
  let lngInput = $state(String(devSim.lng));

  $effect(() => {
    latInput = String(devSim.lat);
    lngInput = String(devSim.lng);
  });

  function toggleSim() {
    devSim.setEnabled(!devSim.enabled);
    void walkStore.recheckCapabilities();
  }

  function applyCoords(e: SubmitEvent) {
    e.preventDefault();
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      devSim.setPosition(lat, lng);
    }
  }

  function selectPreset(e: Event) {
    const idx = Number((e.currentTarget as HTMLSelectElement).value);
    const preset = DEV_SIM_PRESETS[idx];
    if (preset) {
      devSim.setPosition(preset.lat, preset.lng);
    }
  }

  function jumpToDestination() {
    if (!walkStore.destination) return;
    devSim.setPosition(walkStore.destination.lat, walkStore.destination.lng, 10);
  }
</script>

<aside class="dev-bar" aria-label="Desktop development simulator">
  <div class="dev-bar-header">
    <button type="button" class="dev-toggle" onclick={() => (expanded = !expanded)}>
      DEV GPS {devSim.enabled ? 'ON' : 'OFF'} · {devSim.lat.toFixed(4)}, {devSim.lng.toFixed(4)}
      <span>{expanded ? '▾' : '▴'}</span>
    </button>
    <button type="button" class="dev-chip" onclick={toggleSim}>
      {devSim.enabled ? 'Use real device check' : 'Enable desktop sim'}
    </button>
  </div>

  {#if expanded && devSim.enabled}
    <div class="dev-bar-body">
      <div class="dev-row">
        <label class="dev-label">
          Preset
          <select onchange={selectPreset} aria-label="Preset location">
            <option value="">Choose…</option>
            {#each DEV_SIM_PRESETS as preset, idx}
              <option value={idx}>{preset.label}</option>
            {/each}
          </select>
        </label>
      </div>

      <form class="dev-row" onsubmit={applyCoords}>
        <label class="dev-label">
          Lat
          <input type="text" bind:value={latInput} inputmode="decimal" />
        </label>
        <label class="dev-label">
          Lng
          <input type="text" bind:value={lngInput} inputmode="decimal" />
        </label>
        <button type="submit" class="dev-chip">Set</button>
      </form>

      <div class="dev-row dev-actions">
        <button type="button" class="dev-chip" onclick={() => devSim.nudgeMeters(50, 0)}>N +50m</button>
        <button type="button" class="dev-chip" onclick={() => devSim.nudgeMeters(-50, 0)}>S +50m</button>
        <button type="button" class="dev-chip" onclick={() => devSim.nudgeMeters(0, -50)}>W +50m</button>
        <button type="button" class="dev-chip" onclick={() => devSim.nudgeMeters(0, 50)}>E +50m</button>
        {#if walkStore.destination}
          <button type="button" class="dev-chip dev-chip-accent" onclick={jumpToDestination}>
            Jump to destination
          </button>
        {/if}
      </div>
    </div>
  {/if}
</aside>

<style>
  .dev-bar {
    position: fixed;
    left: 0.75rem;
    right: 0.75rem;
    bottom: 0.75rem;
    z-index: 9999;
    max-width: 34rem;
    margin: 0 auto;
    padding: 0.5rem 0.75rem;
    border-radius: 0.75rem;
    background: rgba(20, 22, 26, 0.92);
    color: #f4f1ea;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.75rem;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(8px);
  }

  .dev-bar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .dev-toggle {
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    padding: 0.15rem 0;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .dev-bar-body {
    margin-top: 0.55rem;
    padding-top: 0.55rem;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .dev-row {
    display: flex;
    align-items: flex-end;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .dev-label {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    font-size: 0.68rem;
    color: rgba(244, 241, 234, 0.78);
  }

  .dev-label input,
  .dev-label select {
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 0.35rem;
    color: #f4f1ea;
    font: inherit;
    padding: 0.25rem 0.4rem;
    width: 8.5rem;
  }

  .dev-label select {
    width: auto;
  }

  .dev-chip {
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 0.4rem;
    color: #f4f1ea;
    font: inherit;
    padding: 0.25rem 0.5rem;
    cursor: pointer;
  }

  .dev-chip:hover {
    background: rgba(255, 255, 255, 0.22);
  }

  .dev-chip-accent {
    background: #3d6b52;
    border-color: #5a9474;
  }

  .dev-actions {
    align-items: center;
  }
</style>
