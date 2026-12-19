<script lang="ts">
  import { onMount } from 'svelte';
  import type {
    Coordinates,
    PublicAnchor,
    QuestDestination,
    WalkMode,
  } from '../../../shared/types';
  import Screen from '../components/Screen.svelte';
  import Button from '../components/Button.svelte';
  import Banner from '../components/Banner.svelte';
  import StatusPill from '../components/StatusPill.svelte';
  import Surface from '../components/Surface.svelte';
  import { fetchWalkingRoute } from '../apiClient';

  interface Props {
    mode: WalkMode;
    position: Coordinates | null;
    destination: QuestDestination | null;
    nearbyContext: PublicAnchor[];
    busy: boolean;
    busyMessage: string;
    errorMessage: string | null;
    pendingAbandonConfirm: boolean;
    onClose: () => void;
    onEndWalk: () => void;
    onForceEndWalk: () => void;
    onConfirmAbandon: () => void;
    onCancelAbandon: () => void;
  }

  let {
    mode,
    position,
    destination,
    nearbyContext,
    busy,
    busyMessage,
    errorMessage,
    pendingAbandonConfirm,
    onClose,
    onEndWalk,
    onForceEndWalk,
    onConfirmAbandon,
    onCancelAbandon,
  }: Props = $props();

  const TILE_URL =
    import.meta.env.VITE_TILE_URL ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  let mapContainer: HTMLDivElement | undefined = $state();
  let mapError = $state<string | null>(null);
  let tileWarning = $state<string | null>(null);
  let routeNotice = $state<string | null>(null);
  let routeDistance = $state<number | null>(null);
  let mapReady = $state(false);

  onMount(() => {
    let destroyed = false;
    let mapInstance: import('maplibre-gl').Map | null = null;

    async function mountMap() {
      if (!mapContainer) return;
      if (!position) {
        mapError =
          'Waiting for your phone’s location before the map can center. Close directions or wait a moment.';
        return;
      }

      try {
        const [maplibre] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl.css'),
        ]);
        if (destroyed || !mapContainer) return;

        const map = new maplibre.Map({
          container: mapContainer,
          style: {
            version: 8,
            sources: {
              'osm-raster': {
                type: 'raster',
                tiles: [TILE_URL],
                tileSize: 256,
                maxzoom: 19,
                attribution: '© OpenStreetMap contributors',
              },
            },
            layers: [
              {
                id: 'osm-raster-layer',
                type: 'raster',
                source: 'osm-raster',
              },
            ],
          },
          center: [position.lng, position.lat],
          zoom: 16,
          attributionControl: false,
        });

        mapInstance = map;

        map.on('error', () => {
          if (!mapReady) {
            mapError =
              'The map could not finish loading right now. You can still return to the locked walk and stop anywhere.';
          } else {
            tileWarning =
              'Some map tiles failed to load. The marker positions are still active.';
          }
        });

        map.on('load', async () => {
          if (destroyed) return;
          mapReady = true;

          // Player marker
          const playerEl = document.createElement('div');
          playerEl.className = 'vd-marker vd-marker--player';
          playerEl.setAttribute('aria-label', 'Your position');
          new maplibre.Marker({ element: playerEl })
            .setLngLat([position.lng, position.lat])
            .addTo(map);

          if (mode === 'quest' && destination) {
            const destEl = document.createElement('div');
            destEl.className = 'vd-marker vd-marker--dest';
            destEl.setAttribute('aria-label', destination.name);
            new maplibre.Marker({ element: destEl })
              .setLngLat([destination.lng, destination.lat])
              .addTo(map);

            const bounds = new maplibre.LngLatBounds(
              [position.lng, position.lat],
              [position.lng, position.lat]
            );
            bounds.extend([destination.lng, destination.lat]);
            map.fitBounds(bounds, { padding: 56, maxZoom: 17, duration: 0 });

            // Fetch walking route (optional; never blocks map or walk)
            const routeRes = await fetchWalkingRoute(
              position.lat,
              position.lng,
              destination.lat,
              destination.lng
            );
            if (destroyed) return;

            if (routeRes.route && routeRes.route.coordinates.length >= 2) {
              routeDistance = routeRes.route.distanceMeters;
              map.addSource('walking-route', {
                type: 'geojson',
                data: {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'LineString',
                    coordinates: routeRes.route.coordinates,
                  },
                },
              });
              map.addLayer({
                id: 'walking-route-line',
                type: 'line',
                source: 'walking-route',
                layout: {
                  'line-cap': 'round',
                  'line-join': 'round',
                },
                paint: {
                  'line-color': '#212d40',
                  'line-width': 5,
                  'line-opacity': 0.9,
                },
              });
            } else {
              routeNotice =
                'A walking path could not be drawn right now. Follow the destination pin on public streets.';
            }
          } else if (nearbyContext.length > 0) {
            for (const anchor of nearbyContext.slice(0, 6)) {
              const dot = document.createElement('div');
              dot.className = 'vd-marker vd-marker--context';
              dot.title = anchor.name;
              new maplibre.Marker({ element: dot })
                .setLngLat([anchor.lng, anchor.lat])
                .addTo(map);
            }
          }
        });
      } catch {
        mapError =
          'The map library could not be loaded. Close directions to return to your walk.';
      }
    }

    void mountMap();

    return () => {
      destroyed = true;
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
    };
  });
</script>

<Screen title="Directions" label="Directions map">
  {#snippet header()}
    <div class="dir-header">
      <div class="dir-header__row">
        <h1 class="dir-title">Directions</h1>
        <StatusPill tone="neutral">{mode === 'quest' ? 'Quest' : 'Drift'}</StatusPill>
      </div>
      {#if mode === 'quest' && destination}
        <p class="dir-summary">
          <strong>{destination.name}</strong>
          {#if routeDistance !== null}
            <span> · about {routeDistance}m on foot</span>
          {/if}
        </p>
        <p class="dir-reason">{destination.fictionalReason}</p>
      {:else}
        <p class="dir-summary">
          No marked destination. Your position and nearby public ground are shown below.
        </p>
      {/if}
    </div>
  {/snippet}

  {#if mapError}
    <Banner
      tone="error"
      message={mapError}
      actionLabel="Return to locked walk"
      onAction={onClose}
    />
  {/if}

  {#if tileWarning}
    <Banner tone="warning" message={tileWarning} />
  {/if}

  {#if routeNotice}
    <Banner tone="info" message={routeNotice} />
  {/if}

  <Surface padding="none">
    <div
      class="map-canvas"
      bind:this={mapContainer}
      role="region"
      aria-label="OpenStreetMap walking map"
    ></div>

    <div class="map-attribution">
      <p>
        Map data <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>.
        Place data <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Powered by Geoapify</a>.
      </p>
      <p class="map-attribution__note">
        Prototype raster tiles from the public OpenStreetMap tile server are for personal testing only; tiles load only for this open view and a public release requires a dedicated tile host.
      </p>
    </div>
  </Surface>

  {#if mode === 'drift' && nearbyContext.length > 0}
    <Surface as="section" padding="sm" ariaLabelledby="nearby-heading">
      <h2 id="nearby-heading" class="nearby-list__title">Nearby public ground</h2>
      <ul class="nearby-list__items">
        {#each nearbyContext.slice(0, 5) as place (place.id)}
          <li>
            <strong>{place.name}</strong>
            <span class="nearby-list__meta">({place.ambience})</span>
          </li>
        {/each}
      </ul>
    </Surface>
  {/if}

  {#if pendingAbandonConfirm}
    <Banner
      tone="warning"
      message="You have not walked anywhere yet. Abandon this walk without an ending or record?"
      actionLabel="Abandon walk"
      onAction={onConfirmAbandon}
      secondaryLabel="Keep walking"
      onSecondary={onCancelAbandon}
    />
  {/if}

  {#if errorMessage}
    <Banner
      tone="error"
      message={errorMessage}
      actionLabel="Try ending again"
      onAction={onEndWalk}
      secondaryLabel="Skip to walk record"
      onSecondary={onForceEndWalk}
    />
  {/if}

  {#if busy && busyMessage}
    <p class="dir-busy" aria-live="polite">{busyMessage}</p>
  {/if}

  {#snippet footer()}
    <Button variant="primary" size="large" fullWidth disabled={busy} onclick={onClose}>
      Close directions
    </Button>
    <Button variant="ghost" fullWidth disabled={busy} loading={busy} onclick={onEndWalk}>
      End walk
    </Button>
  {/snippet}
</Screen>

<style>
  .dir-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .dir-header__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .dir-title {
    font-size: var(--text-xl);
  }

  .dir-summary {
    font-size: var(--text-base);
    color: var(--color-ink);
  }

  .dir-reason {
    font-size: var(--text-sm);
    color: var(--color-ink-muted);
  }

  .dir-busy {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-ink-muted);
    text-align: center;
  }

  .map-canvas {
    width: 100%;
    height: min(52dvh, 26rem);
    min-height: 16rem;
    background-color: var(--color-surface-subtle);
  }

  .map-attribution {
    padding: var(--space-3) var(--space-4);
    border-top: 1px solid var(--color-hairline);
    font-size: var(--text-xs);
    color: var(--color-ink-muted);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .map-attribution a {
    color: var(--color-ink);
    font-weight: 600;
  }

  .map-attribution__note {
    line-height: 1.4;
  }

  .nearby-list__title {
    font-family: var(--font-sans);
    font-size: var(--text-sm);
    font-weight: 700;
    margin-bottom: var(--space-2);
  }

  .nearby-list__items {
    margin: 0;
    padding-left: var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .nearby-list__meta {
    color: var(--color-ink-muted);
    font-size: var(--text-sm);
  }

  :global(.vd-marker) {
    border-radius: 50%;
    border: 3px solid var(--color-ink);
    box-shadow: 0 2px 8px rgba(17, 21, 28, 0.45);
  }

  :global(.vd-marker--player) {
    width: 18px;
    height: 18px;
    background-color: var(--color-bg-mid);
  }

  :global(.vd-marker--dest) {
    width: 22px;
    height: 22px;
    background-color: var(--lock-c1);
  }

  :global(.vd-marker--context) {
    width: 12px;
    height: 12px;
    background-color: var(--lock-c2);
    border-width: 2px;
  }
</style>
