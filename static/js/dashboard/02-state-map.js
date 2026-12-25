/* =========================================================================
   VIGÍA 3D WEBGL · ARQUITECTURA LIMPIA (SIN POPUPS DE FASES NI TELEMETRÍA)
   ========================================================================= */

// Configuración de estilos cartográficos (100% Gratuitos y Abiertos)
const MAP_STYLES = {
  // 1. Vector 3D (OpenFreeMap Liberty con edificios 3D WebGL nativos)
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  // 2. Diaria 3D (Sin Edificios 3D) -> misma fuente Liberty diurna con edificios desactivados
  day_3d: 'https://tiles.openfreemap.org/styles/liberty',
  // 3. Satélite 2D (Esri World Imagery raster ortofoto pura 2D sin deformaciones)
  satellite: {
    version: 8,
    sources: {
      'esri-satellite': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        ],
        tileSize: 256,
        maxzoom: 19
      }
    },
    layers: [
      {
        id: 'satellite-layer',
        type: 'raster',
        source: 'esri-satellite',
        minzoom: 0,
        maxzoom: 22
      }
    ]
  }
};

// parseUtcDate, formatMadridTime y getLocalDateStr provienen de /static/js/shared/datetime.js

// Estado global de la aplicación
const state = {
  familyId: null,
  currentUser: null,
  devices: new Map(),
  geofences: new Map(),
  safeRoutes: new Map(),
  activeSafeRoute: null,
  safeRouteMarkers: [],
  routeEditor3d: null,
  historyPoints: [],
  snappedHistoryCoords: null,
  activeDeviceId: null,
  currentRouteDate: getLocalDateStr(),
  lastKnownTodayStr: getLocalDateStr(),
  _lastSnapRouteTime: 0,
  currentStyleKey: 'liberty',
  is3DActive: true,
  areBuildingsActive: true,
  isRouteVisible: true,
  isFollowMode: (typeof localStorage === 'undefined' || localStorage.getItem('vigia_auto_follow') !== 'false'),
  _lastUserMapDragTs: 0,
  isSheetExpanded: false,
  ws: null,
  deviceMarkers: new Map(),
  geofenceMarkers: new Map(),
  routeStartMarker: null,
  isPickingGeofencePoint: false,
  pickerPreviewMarker: null,
  pickerRadiusHandleMarker: null,
  pickerMode: null,
  routePickerActiveMarker: null,
  routePickerPassiveMarker: null,
  deviceTrips: [],
  selectedTripId: 'all',
  tripModeOverrides: {},
  editingGeofenceId: null,
  editingSafeRouteId: null,
  legalTermsAccepted: (typeof localStorage !== 'undefined' && localStorage.getItem('vigia_legal_accepted') === 'true'),
  routeMarkers: []
};

// Coordenadas iniciales neutras (Madrid Centro) hasta cargar los dispositivos de la familia
const DEFAULT_COORDS = [-3.703790, 40.416775];

// Inicializar mapa MapLibre GL con amortiguación inercial suave para móviles
const map = new maplibregl.Map({
  container: 'map3d',
  style: MAP_STYLES.liberty,
  center: DEFAULT_COORDS,
  zoom: 14,
  pitch: 55, // Inclinación 3D natural en modo Vector
  bearing: -15,
  maxPitch: 85,
  attributionControl: false,
  touchPitch: true,
  touchZoomRotate: true,
  dragRotate: true
});

map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

/* =========================================================================
   CICLO DE VIDA DEL MAPA Y CAPAS WEBGL
   ========================================================================= */

let _dashboardBootstrapped = false;

async function bootstrapDashboardCore() {
  if (_dashboardBootstrapped) return;
  _dashboardBootstrapped = true;
  const isAuth = await resolveFamilyId();
  if (!isAuth) return;
  await fetchInitialFamilyData();
  populateDrawerFamilies();
  connectWebSocket();
  initBottomSheetGestures();
  initFloatingDropdowns();
  initTripsPanelEventListeners();
  checkLegalTermsAccepted();

  // Polling de respaldo y cambio automático de día (00:00 o despertar de app)
  setInterval(() => {
    checkAndRolloverDateToToday(false);
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) {
      fetchDevices();
    }
    // Si estamos viendo el día de hoy, sincronizar historial periódico para no perder tramos en tiempo real
    if (state.activeDeviceId && state.currentRouteDate === getLocalDateStr()) {
      fetchHistory(state.activeDeviceId, state.currentRouteDate);
    }
  }, 20000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      checkAndRolloverDateToToday(true);
      fetchDevices();
      if (state.activeDeviceId && state.currentRouteDate === getLocalDateStr()) {
        fetchHistory(state.activeDeviceId, state.currentRouteDate);
      }
    }
  });

  window.addEventListener('focus', () => {
    checkAndRolloverDateToToday(true);
  });
}

map.on('load', async () => {
  console.log('🗺️ MapLibre GL 3D cargado con éxito.');
  await bootstrapDashboardCore();
});

// Fallback defensivo si el servidor externo de estilos 3D tarda más de 3.5s (BUG-F22)
setTimeout(() => {
  if (!_dashboardBootstrapped) {
    bootstrapDashboardCore();
  }
}, 3500);

function isAnyHistoryModalOpen() {
  const tripsPanel = document.getElementById('tripsControlPanel');
  const tripsPill = document.getElementById('tripsMobilePill');
  const routesModal = document.getElementById('routesPickerModal');
  const childModal = document.getElementById('childSettingsModal');
  const isTripsOpen = tripsPanel && !tripsPanel.classList.contains('hidden');
  const isTripsPillOpen = tripsPill && !tripsPill.classList.contains('hidden');
  const isRoutesOpen = routesModal && !routesModal.classList.contains('hidden');
  const isChildOpen = childModal && !childModal.classList.contains('hidden');
  return Boolean(
    isTripsOpen ||
    isTripsPillOpen ||
    isRoutesOpen ||
    isChildOpen ||
    state.userExplicitlySelectedTrip
  );
}

function checkAndRolloverDateToToday(onWakeup = false) {
  const todayStr = getLocalDateStr();
  const calendarDayChanged = state.lastKnownTodayStr !== todayStr;
  const shouldResetToToday = calendarDayChanged || (onWakeup && !isAnyHistoryModalOpen() && state.currentRouteDate !== todayStr);
  if (!shouldResetToToday) return false;

  state.lastKnownTodayStr = todayStr;
  state.currentRouteDate = todayStr;
  state.isRouteVisible = true;
  state.historyPoints = [];
  state.snappedHistoryCoords = null;
  state.deviceTrips = [];

  ['childHistoryDateInput', 'routeModalDateInput', 'tripsPanelDateInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = todayStr;
  });

  if (state.activeDeviceId) {
    fetchHistory(state.activeDeviceId, todayStr);
    if (typeof loadDeviceTrips === 'function') {
      loadDeviceTrips(state.activeDeviceId, todayStr);
    }
  }
  return true;
}

map.on('style.load', () => {
  reapplyCustomMapLayers();
});

map.on('idle', () => {
  // Garantizar que la ruta del menor y las capas personalizadas queden pintadas sin importar asincronías
  if (state.isRouteVisible) {
    const routeSrc = map.getSource('source-device-route');
    if (!routeSrc) {
      if (state.deviceTrips && state.deviceTrips.length > 0) {
        renderTripOn3DMap(state.selectedTripId || 'all');
      } else if (state.historyPoints && state.historyPoints.length >= 2) {
        renderRouteOnMap();
      }
    }
  }
  if (state.geofences && state.geofences.size > 0 && (!state.geofenceMarkers || state.geofenceMarkers.size === 0)) {
    renderGeofencesOnMap();
  }
  if (state.safeRoutes && state.safeRoutes.size > 0 && (!window._renderedSafeRouteIds || window._renderedSafeRouteIds.size === 0)) {
    renderSafeRoutesOnMap();
  }
});

function reapplyCustomMapLayers() {
  renderGeofencesOnMap();
  renderSafeRoutesOnMap();
  if (state.isRouteVisible) {
    if (state.deviceTrips && state.deviceTrips.length > 0) {
      renderTripOn3DMap(state.selectedTripId || 'all');
    } else {
      renderRouteOnMap();
    }
  }
  if (state.activeSafeRoute && state.activeSafeRoute.waypoints) {
    renderSafeRouteOnMap(state.activeSafeRoute.waypoints, state.activeSafeRoute.color, state.activeSafeRoute.corridorRadius, state.activeSafeRoute.name);
  }
  if (state.routeEditor3d && state.routeEditor3d.active && typeof renderRoute3dEditorMap === 'function') {
    renderRoute3dEditorMap();
  }
  applyBuildingsVisibility();
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.MAP_STYLES = MAP_STYLES;
window.state = state;
window.map = map;
window.bootstrapDashboardCore = bootstrapDashboardCore;
window.parseUtcDate = parseUtcDate;
window.formatMadridTime = formatMadridTime;
window.getLocalDateStr = getLocalDateStr;
window.isAnyHistoryModalOpen = isAnyHistoryModalOpen;
window.checkAndRolloverDateToToday = checkAndRolloverDateToToday;
window.reapplyCustomMapLayers = reapplyCustomMapLayers;
