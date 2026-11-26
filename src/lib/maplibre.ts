'use client';

import { getVersion, setWorkerUrl } from 'maplibre-gl';

let configured = false;

/** Point MapLibre to the worker copied by scripts/copy-maplibre-worker.mjs. Idempotent. */
export function configureMaplibre() {
  if (configured || typeof window === 'undefined') return;
  configured = true;
  setWorkerUrl(
    new URL(`/vendor/maplibre-gl-worker-${getVersion()}.mjs`, window.location.origin).href,
  );
}
