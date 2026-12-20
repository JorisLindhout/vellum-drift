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
        mapError = 'Waiting for location.';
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
            mapError = 'Map unavailable right now.';
          } else {
            tileWarning = 'Some map tiles failed to load.';
          }
        });

        map.on('load', async () => {
          if (destroyed) return;
          mapReady = true;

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
              routeNotice = 'Route line unavailable.';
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
        mapError = 'Map unavailable right now.';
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

<Screen title="Map" label="Directions map">
  {#snippet header()}
    <div class="dir-header">
      <div class="dir-header__copy">
        <h1 class="dir-title">
          {mode === 'quest' && destination ? destination.name : 'Map'}
        </h1>
        {#if mode === 'quest' && routeDistance !== null}
          <p class="dir-dist">{routeDistance}m</p>
        {/if}
      </div>

      <Button
        variant="icon"
        ariaLabel="Close map"
        title="Close map"
        disabled={busy}
        onclick={onClose}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </Button>
    </div>
  {/snippet}

  {#if mapError}
    <Banner
      tone="error"
      message={mapError}
      actionLabel="Back"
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
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
      ·
      <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a>
    </div>
  </Surface>

  {#if pendingAbandonConfirm}
    <Banner
      tone="warning"
      message="Abandon this walk without a record?"
      actionLabel="Abandon"
      onAction={onConfirmAbandon}
      secondaryLabel="Keep walking"
      onSecondary={onCancelAbandon}
    />
  {/if}

  {#if errorMessage}
    <Banner
      tone="error"
      message={errorMessage}
      actionLabel="Retry"
      onAction={onEndWalk}
      secondaryLabel="Skip to record"
      onSecondary={onForceEndWalk}
    />
  {/if}

  {#if busy && busyMessage}
    <p class="dir-busy" aria-live="polite">{busyMessage}</p>
  {/if}
</Screen>

<style>
  .dir-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .dir-header__copy {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .dir-title {
    font-size: var(--text-xl);
  }

  .dir-dist {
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
    height: min(64dvh, 32rem);
    min-height: 20rem;
    background-color: var(--color-surface-subtle);
  }

  .map-attribution {
    padding: var(--space-2) var(--space-4);
    border-top: 1px solid var(--color-hairline);
    font-size: var(--text-xs);
    color: var(--color-ink-muted);
  }

  .map-attribution a {
    color: var(--color-ink-muted);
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
