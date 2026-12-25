/* =========================================================================
   MOTOR DE ZONAS 3D DE 5 KM EN EL MÓVIL DEL PADRE ("DE ZONA EN ZONA")
   Y CÁLCULO DE RUTAS DIRECTO DESDE EL TELÉFONO (0€ COSTE SERVIDOR)
   ========================================================================= */
(function initVigiaMobileMapZoneAndRoutingEngine() {
  const LOCAL_ZONES_STORAGE_KEY = 'vigia_local_5km_zones_v1';
  const LOCAL_ROUTE_CACHE_KEY = 'vigia_local_route_cache_v1';
  const ZONE_RADIUS_KM = 5.0;
  const ZONE_SHIFT_THRESHOLD_KM = 3.8; // Si el niño se aleja >3.8 km del centro de una zona de 5 km, se descarga la nueva
  const MAX_ZONES_STORED = 25;

  // haversineKm y latLngToTileXY provienen de /static/js/shared/geo.js

  function loadStoredZones() {
    try {
      const raw = localStorage.getItem(LOCAL_ZONES_STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredZones(zones) {
    try {
      localStorage.setItem(LOCAL_ZONES_STORAGE_KEY, JSON.stringify(zones.slice(0, MAX_ZONES_STORED)));
    } catch (_) {}
  }

  function computeTilesFor5KmZone(lat, lng) {
    const coords = [];
    const zoomConfigs = [
      { z: 12, rKm: 5.0 },
      { z: 13, rKm: 5.0 },
      { z: 14, rKm: 5.0 },
      { z: 15, rKm: 2.5 }
    ];
    for (const cfg of zoomConfigs) {
      const latDelta = cfg.rKm / 111.32;
      const cosLat = Math.max(0.15, Math.cos(lat * Math.PI / 180.0));
      const lngDelta = cfg.rKm / (111.32 * cosLat);
      const [x1, y2] = latLngToTileXY(lat - latDelta, lng - lngDelta, cfg.z);
      const [x2, y1] = latLngToTileXY(lat + latDelta, lng + lngDelta, cfg.z);
      const xMin = Math.min(x1, x2), xMax = Math.max(x1, x2);
      const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
      for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
          coords.push([cfg.z, x, y]);
        }
      }
    }
    return coords;
  }

  function updateZoneUiWidgets(statusObj) {
    const badgeEl = document.getElementById('localMapZoneBadge');
    const statsEl = document.getElementById('localMapZoneStats');
    const cpBadge = document.getElementById('cpCardMapZonesBadge');
    const cpDesc = document.getElementById('cpCardMapZonesDesc');

    const zones = loadStoredZones();
    const zoneCount = (statusObj && statusObj.zone_count) ? statusObj.zone_count : Math.max(1, zones.length);
    const totalMb = (statusObj && statusObj.total_mb && Number(statusObj.total_mb) > 0)
      ? `${statusObj.total_mb} MB`
      : `${(zoneCount * 1.8).toFixed(1)} MB`;
    const isDownloading = Boolean(statusObj && (statusObj.status === 'downloading' || statusObj.is_downloading));
    const pct = (statusObj && statusObj.progress_pct) ? statusObj.progress_pct : 100;

    if (badgeEl) {
      badgeEl.textContent = isDownloading ? `Guardando ${pct}%` : `✓ ${zoneCount} zona${zoneCount === 1 ? '' : 's'} (5 km)`;
    }
    if (statsEl) {
      statsEl.textContent = isDownloading
        ? `Descargando radio de 5 km en tu móvil (${pct}%)...`
        : `Guardado en tu móvil (${totalMb}) · Se actualiza solo si el niño cambia de zona.`;
    }
    if (cpBadge) {
      cpBadge.textContent = `✓ ${zoneCount} zona${zoneCount === 1 ? '' : 's'} · ${totalMb}`;
    }
    if (cpDesc) {
      cpDesc.textContent = `Tienes ${zoneCount} zona${zoneCount === 1 ? '' : 's'} de 5 km guardada${zoneCount === 1 ? '' : 's'} en la memoria de tu móvil (${totalMb}).`;
    }
  }

  window.onVigiaMapZoneStatus = function(statusObj) {
    updateZoneUiWidgets(statusObj);
  };

  let _zoneDownloadBusy = false;
  let _cachedTileTemplate = null;

  async function resolvePlanetTileTemplate() {
    if (_cachedTileTemplate) return _cachedTileTemplate;
    try {
      const r = await fetch('https://tiles.openfreemap.org/planet');
      if (r.ok) {
        const j = await r.json();
        if (j && Array.isArray(j.tiles) && j.tiles[0]) {
          _cachedTileTemplate = j.tiles[0];
          return _cachedTileTemplate;
        }
      }
    } catch (_) {}
    return 'https://tiles.openfreemap.org/planet/20261018_080001_pt/{z}/{x}/{y}.pbf';
  }

  window.syncChildMapZone5km = async function(lat, lng, deviceId = '', force = false) {
    let nLat = Number(lat);
    let nLng = Number(lng);
    let resolvedDeviceId = deviceId;
    if (!isFinite(nLat) && typeof lat === 'string' && isFinite(Number(lng)) && isFinite(Number(deviceId))) {
      resolvedDeviceId = lat;
      nLat = Number(lng);
      nLng = Number(deviceId);
    }
    if (!isFinite(nLat) || !isFinite(nLng) || (nLat === 0 && nLng === 0)) return;

    // 1. Si estamos en la App Android nativa, delegar en exclusiva al gestor SQLite de zonas de 5 km (evita duplicar ~100 tiles en CacheStorage)
    if (window.VigiaNative && typeof window.VigiaNative.ensureChildMapZone === 'function') {
      try {
        window.VigiaNative.ensureChildMapZone(nLat, nLng, String(resolvedDeviceId || ''), Boolean(force));
        if (typeof window.VigiaNative.getMapZonesStatusJson === 'function') {
          const rawStatus = window.VigiaNative.getMapZonesStatusJson();
          if (rawStatus) updateZoneUiWidgets(JSON.parse(rawStatus));
        }
      } catch (_) {}
      return;
    }

    // 2. Comprobar en el registro local del móvil si el niño sigue dentro de una zona de 5 km ya descargada
    const zones = loadStoredZones();
    const now = Date.now();
    let matchedZone = null;
    for (const z of zones) {
      const distKm = haversineKm(nLat, nLng, z.lat, z.lng);
      if (distKm <= ZONE_SHIFT_THRESHOLD_KM) {
        matchedZone = z;
        break;
      }
    }

    if (matchedZone && !force) {
      matchedZone.lastVisitedAt = now;
      zones.sort((a, b) => (b.lastVisitedAt || 0) - (a.lastVisitedAt || 0));
      saveStoredZones(zones);
      updateZoneUiWidgets();
      return;
    }

    if (_zoneDownloadBusy) return;
    _zoneDownloadBusy = true;

    const zoneId = `zone_${nLat.toFixed(3)}_${nLng.toFixed(3)}`;
    updateZoneUiWidgets({ status: 'downloading', progress_pct: 15, zone_count: zones.length + 1 });

    try {
      const tpl = await resolvePlanetTileTemplate();
      const tiles = computeTilesFor5KmZone(nLat, nLng);
      const cache = ('caches' in window) ? await caches.open('vigia-map-zones-local-v1').catch(() => null) : null;

      let done = 0;
      for (const [z, x, y] of tiles) {
        const normUrl = `https://tiles.openfreemap.org/planet/local_zone/${z}/${x}/${y}.pbf`;
        const realUrl = tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y);
        try {
          const already = cache ? await cache.match(normUrl) : null;
          if (!already) {
            const resp = await fetch(realUrl, { mode: 'cors' });
            if (resp && resp.status === 200 && cache) {
              await cache.put(normUrl, resp.clone()).catch(() => {});
            }
          }
        } catch (_) {}
        done++;
        if (done % 12 === 0) {
          const pct = Math.min(98, Math.round((done / tiles.length) * 100));
          updateZoneUiWidgets({ status: 'downloading', progress_pct: pct, zone_count: zones.length + 1 });
          await new Promise(r => setTimeout(r, 15));
        }
      }

      const updatedZones = zones.filter(item => item.zoneId !== zoneId);
      updatedZones.unshift({
        zoneId,
        lat: nLat,
        lng: nLng,
        radiusKm: ZONE_RADIUS_KM,
        deviceId: String(deviceId || ''),
        tileCount: tiles.length,
        createdAt: now,
        lastVisitedAt: now
      });
      saveStoredZones(updatedZones);
      updateZoneUiWidgets({ status: 'ready', progress_pct: 100, zone_count: updatedZones.length });
    } catch (_) {
      updateZoneUiWidgets();
    } finally {
      _zoneDownloadBusy = false;
    }
  };

  window.forceDownloadCurrentMapZone5km = function(showFeedbackToast = true) {
    const c = map.getCenter();
    if (c && isFinite(c.lat) && isFinite(c.lng)) {
      if (showFeedbackToast && typeof showToast === 'function') {
        showToast('📦 Guardando mapa 3D de esta zona (radio 5 km) en la memoria de tu móvil...', 'info');
      }
      window.syncChildMapZone5km(c.lat, c.lng, state.activeDeviceId || 'zona_manual', true).then(() => {
        if (showFeedbackToast && typeof showToast === 'function') {
          showToast('✅ Zona 3D (5 km) guardada en tu móvil.', 'success');
        }
      });
    }
  };

  // Cálculo directo de rutas y ajuste a calles desde el propio móvil del padre (sin cargar al servidor central)
  function getLocalRouteCache() {
    try {
      return JSON.parse(sessionStorage.getItem(LOCAL_ROUTE_CACHE_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function setLocalRouteCache(key, val) {
    try {
      const cache = getLocalRouteCache();
      const keys = Object.keys(cache);
      if (keys.length > 60) delete cache[keys[0]];
      cache[key] = val;
      sessionStorage.setItem(LOCAL_ROUTE_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  async function fetchOsrmWithTimeout(url, timeoutMs = 4500) {
    if (typeof AbortController !== 'function') {
      return await fetch(url);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      try { controller.abort(); } catch (_) {}
    }, timeoutMs);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  window.calculateRouteDirectOnMobile = async function(originLat, originLng, destLat, destLng, mode = 'pedestrian') {
    const isCar = (mode === 'car' || mode === 'school' || mode === 'imserso' || mode === 'day_center' || mode === 'centro_dia' || mode === 'driving');
    const cacheKey = `calc_${isCar ? 'car' : 'foot'}_${Number(originLat).toFixed(4)},${Number(originLng).toFixed(4)}_${Number(destLat).toFixed(4)},${Number(destLng).toFixed(4)}`;
    const cached = getLocalRouteCache()[cacheKey];
    if (cached && Array.isArray(cached) && cached.length >= 2) {
      return { waypoints: cached, source: 'mobile_local_cache' };
    }

    const coordsParam = `${Number(originLng).toFixed(6)},${Number(originLat).toFixed(6)};${Number(destLng).toFixed(6)},${Number(destLat).toFixed(6)}`;
    const endpoints = isCar
      ? [
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`,
          `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`
        ]
      : [
          `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordsParam}?overview=full&geometries=geojson`,
          `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`
        ];

    for (const url of endpoints) {
      try {
        const resp = await fetchOsrmWithTimeout(url, 4500);
        if (resp.ok) {
          const data = await resp.json();
          const geom = data && data.routes && data.routes[0] && data.routes[0].geometry;
          if (geom && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
            const wps = geom.coordinates.map(c => [c[1], c[0]]); // [lat, lng]
            setLocalRouteCache(cacheKey, wps);
            return { waypoints: wps, source: 'mobile_direct_osrm' };
          }
        }
      } catch (_) {}
    }
    return null;
  };

  window.snapRouteDirectOnMobile = async function(rawLatLngCoords, profile = 'foot') {
    if (!Array.isArray(rawLatLngCoords) || rawLatLngCoords.length < 2) return null;
    // Si hay saltos > 350m entre puntos consecutivos (hueco de cobertura), no enviar a OSRM
    // porque inventaría un rodeo de calles por zonas no visitadas.
    let directDist = 0;
    for (let i = 1; i < rawLatLngCoords.length; i++) {
      const segD = calculateHaversineDistance(
        Number(rawLatLngCoords[i - 1][0]), Number(rawLatLngCoords[i - 1][1]),
        Number(rawLatLngCoords[i][0]), Number(rawLatLngCoords[i][1])
      );
      if (segD > 350) return null;
      directDist += segD;
    }
    if (directDist < 20) return null;

    const first = rawLatLngCoords[0];
    const last = rawLatLngCoords[rawLatLngCoords.length - 1];
    const cacheKey = `snap_v2_${profile}_${rawLatLngCoords.length}_${Number(first[0]).toFixed(4)},${Number(first[1]).toFixed(4)}_${Number(last[0]).toFixed(4)},${Number(last[1]).toFixed(4)}`;
    const cached = getLocalRouteCache()[cacheKey];
    if (cached && Array.isArray(cached) && cached.length >= 2) {
      return cached;
    }

    // Muestrear hasta 25 waypoints clave para petición ligera directa desde el móvil del padre
    let sampled = rawLatLngCoords;
    if (rawLatLngCoords.length > 25) {
      sampled = [];
      const step = (rawLatLngCoords.length - 1) / 24;
      for (let i = 0; i < 24; i++) {
        sampled.push(rawLatLngCoords[Math.round(i * step)]);
      }
      sampled.push(rawLatLngCoords[rawLatLngCoords.length - 1]);
    }

    const coordsStr = sampled.map(p => `${Number(p[1]).toFixed(6)},${Number(p[0]).toFixed(6)}`).join(';');
    const snapEndpoints = profile === 'driving'
      ? [
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`,
          `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`
        ]
      : [
          `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordsStr}?overview=full&geometries=geojson`,
          `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`
        ];

    for (const url of snapEndpoints) {
      try {
        const resp = await fetchOsrmWithTimeout(url, 4500);
        if (resp.ok) {
          const data = await resp.json();
          const route = data && data.routes && data.routes[0];
          const wps = data && data.waypoints;
          if (Array.isArray(wps) && wps.some(w => w && Number(w.distance || 0) > 50)) {
            continue;
          }
          const rDist = route ? Number(route.distance || 0) : 0;
          if (rDist > directDist * 1.70) {
            continue;
          }
          const geom = route && route.geometry;
          if (geom && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
            const snappedLatLng = geom.coordinates.map(c => [c[1], c[0]]);
            setLocalRouteCache(cacheKey, snappedLatLng);
            return snappedLatLng;
          }
        }
      } catch (_) {}
    }
    return null;
  };

  setTimeout(() => updateZoneUiWidgets(), 400);
})();

