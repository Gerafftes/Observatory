// RuView Service Worker - Offline caching for the dashboard shell
// Strategy: Network-first with cache fallback so local UI updates are visible.

const CACHE_NAME = 'ruview-v15-radar-availability';
const scopeUrl = self.registration.scope;
const SHELL_ASSETS = [
  '',
  'index.html',
  'style.css',
  'fonts.css',
  'fonts/JetBrainsMono-Variable.woff2',
  'fonts/DepartureMono-Regular.woff2',
  'app.js',
  'device-identity.js',
  'config/api.config.js',
  'components/TabManager.js',
  'components/DashboardTab.js',
  'components/HardwareTab.js',
  'components/LocalControlPanel.js',
  'components/ServerControlPanel.js',
  'components/LiveDemoTab.js',
  'components/SensingTab.js',
  'components/ObservatoryControlCenter.js',
  'components/RoomGeometryEditor.js',
  'components/MmwaveDebugView.js',
  'components/MmwaveCalibrationAssistant.js',
  'components/gaussian-splats.js',
  'components/PoseDetectionCanvas.js',
  'services/api.service.js',
  'services/websocket.service.js',
  'services/health.service.js',
  'services/sensing.service.js',
  'services/server-control.service.js',
  'services/control-helper.service.js',
  'services/ws-auth.js',
  'utils/auth-controls.js',
  'utils/csi-reception.js',
  'services/pose.service.js',
  'services/stream.service.js',
  'utils/backend-detector.js',
  'utils/keyboard-shortcuts.js',
  'utils/perf-monitor.js',
  'utils/toast.js',
  'utils/theme-toggle.js',
  'utils/command-palette.js',
  'utils/activity-log.js',
  'utils/data-export.js',
  'utils/fullscreen.js',
  'utils/connection-status.js',
  'utils/mobile-nav.js'
].map((asset) => new URL(asset, scopeUrl).toString());

// Install - cache shell assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(SHELL_ASSETS).catch((err) => {
        // Don't fail install if some assets are missing (dev mode)
        console.warn('[SW] Some assets failed to cache:', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch - network-first for API, cache-first for static
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip WebSocket upgrade requests
  if (request.headers.get('Upgrade') === 'websocket') return;

  // Skip cross-origin requests
  if (url.origin !== self.location.origin) return;

  // Host/radar availability and saved CAD require a current server response.
  if (url.pathname === '/health/live'
      || url.pathname === '/api/v1/mmwave/status'
      || url.pathname.startsWith('/api/v1/experiments/setup-profiles')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // API calls: network-first with cache fallback
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/health/')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Static assets: prefer the running local server, retain cache for offline use.
  event.respondWith(networkFirst(request));
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
