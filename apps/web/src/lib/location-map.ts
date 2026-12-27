import { setWorkerUrl } from 'maplibre-gl';

export const LOCATION_BASEMAP = 'https://tiles.openfreemap.org/styles/liberty';

// Keep the worker in the same lazy bundle boundary as the map.
setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
