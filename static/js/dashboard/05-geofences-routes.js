/* =========================================================================
   5. ZONAS SEGURAS (GEOCERCAS REALES EN WEBGL)
   ========================================================================= */

async function fetchGeofences() {
  try {
    let res = await fetch(`/api/geofences-list?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include', cache: 'no-store' });
    if (!res.ok) {
      res = await fetch(`/api/geofences?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include', cache: 'no-store' });
    }
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data)) return;

    state.geofences.clear();
    data.forEach(gf => {
      state.geofences.set(gf.id, gf);
    });

    try {
      const alreadyLocal = typeof window.isAndroidParentLocalMode === 'function' && window.isAndroidParentLocalMode();
      if (!alreadyLocal && window.VigiaNative && typeof window.VigiaNative.syncGeofencesFromWeb === 'function') {
        window.VigiaNative.syncGeofencesFromWeb(JSON.stringify(data));
      }
    } catch (_e) {}

    const badge = document.getElementById('drawerGeofencesCountBadge');
    if (badge) badge.textContent = String(state.geofences.size);

    renderGeofencesOnMap();
    updateBottomSheetUI();
  } catch (err) {
    console.error('Error obteniendo geocercas:', err);
  }
}

function renderGeofencesOnMap() {
  if (!map) return;
  const styleReady = Boolean(map.isStyleLoaded() || (map.style && (map.style._loaded || (typeof map.getStyle === 'function' && map.getStyle()))));
  if (!styleReady) {
    if (!window._geofencesRenderPending) {
      window._geofencesRenderPending = true;
      let retryTimer = null;
      const retry = () => {
        if (!window._geofencesRenderPending) return;
        window._geofencesRenderPending = false;
        try { map.off('idle', retry); } catch (_) {}
        try { map.off('style.load', retry); } catch (_) {}
        if (retryTimer !== null) clearTimeout(retryTimer);
        renderGeofencesOnMap();
      };
      map.once('idle', retry);
      map.once('style.load', retry);
      retryTimer = setTimeout(retry, 350);
    }
    return;
  }
  window._geofencesRenderPending = false;

  if (!window._renderedGeofenceIds) window._renderedGeofenceIds = new Set();
  window._renderedGeofenceIds.forEach(oldId => {
    if (!state.geofences.has(oldId)) {
      try { if (map.getLayer(`layer-gf-fill-${oldId}`)) map.removeLayer(`layer-gf-fill-${oldId}`); } catch (_) {}
      try { if (map.getLayer(`layer-gf-line-${oldId}`)) map.removeLayer(`layer-gf-line-${oldId}`); } catch (_) {}
      try { if (map.getSource(`source-gf-${oldId}`)) map.removeSource(`source-gf-${oldId}`); } catch (_) {}
      window._renderedGeofenceIds.delete(oldId);
    }
  });

  state.geofenceMarkers.forEach(marker => marker.remove());
  state.geofenceMarkers.clear();

  state.geofences.forEach(gf => {
    window._renderedGeofenceIds.add(gf.id);
    const sourceId = `source-gf-${gf.id}`;
    const fillLayerId = `layer-gf-fill-${gf.id}`;
    const lineLayerId = `layer-gf-line-${gf.id}`;

    const isDanger = gf.zone_type === 'danger' || gf.is_danger || gf.color === '#ef4444';
    const color = isDanger ? '#ef4444' : (gf.color || '#10b981');
    const borderColor = isDanger ? '#f87171' : '#34d399';

    let geoJsonFeature = null;
    if (gf.shape_type === 'polygon' && gf.polygon_json) {
      try {
        const rawCoords = typeof gf.polygon_json === 'string' ? JSON.parse(gf.polygon_json) : gf.polygon_json;
        if (Array.isArray(rawCoords) && rawCoords.length >= 3) {
          const poly = rawCoords.map(p => [p[1], p[0]]);
          poly.push(poly[0]);
          geoJsonFeature = {
            type: 'Feature',
            properties: { name: gf.name },
            geometry: { type: 'Polygon', coordinates: [poly] }
          };
        }
      } catch (_) {}
    }

    if (!geoJsonFeature) {
      geoJsonFeature = createGeoJsonCircle([gf.longitude, gf.latitude], gf.radius_meters || 100);
    }

    if (map.getSource(sourceId)) {
      map.getSource(sourceId).setData(geoJsonFeature);
    } else {
      map.addSource(sourceId, {
        type: 'geojson',
        data: geoJsonFeature
      });
    }

    if (!map.getLayer(fillLayerId)) {
      map.addLayer({
        id: fillLayerId,
        type: 'fill',
        source: sourceId,
        paint: {
          'fill-color': color,
          'fill-opacity': isDanger ? 0.28 : 0.18
        }
      });
    }

    if (!map.getLayer(lineLayerId)) {
      map.addLayer({
        id: lineLayerId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': borderColor,
          'line-width': 2.5,
          'line-dasharray': [2, 1]
        }
      });
    }

    const gfMarkerEl = document.createElement('div');
    gfMarkerEl.className = 'glass-hud px-2.5 py-1 rounded-full text-[10px] font-bold text-[#2C251E] shadow-lg flex items-center gap-1.5 cursor-pointer border border-[#D5C7B3] select-none';
    const gfIcon = getGeofenceIcon(gf.name, isDanger);
    gfMarkerEl.innerHTML = `<span>${gfIcon}</span> <span>${escapeHtml(gf.name)}</span>`;

    const gfMarker = new maplibregl.Marker({
      element: gfMarkerEl,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat([gf.longitude, gf.latitude])
    .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`
      <div class="text-xs space-y-1">
        <strong class="text-[#2C251E] text-sm flex items-center gap-1">${gfIcon} ${escapeHtml(gf.name)}</strong>
        <p class="text-[#6B5E4E] font-semibold">${isDanger ? '🚫 Zona Prohibida / Peligro' : '🛡️ Zona Segura'}</p>
        <p class="text-[#8A7B6B] text-[10px]">Radio: ${Math.round(gf.radius_meters || 100)} m</p>
      </div>
    `))
    .addTo(map);

    state.geofenceMarkers.set(gf.id, gfMarker);
  });
}

/* =========================================================================
   5.1. RUTAS SEGURAS PERSISTENTES EN EL MAPA 3D (CORREDORES Y LÍNEAS)
   ========================================================================= */

function parseSafeRouteLineCoordinates(r) {
  if (!r) return [];
  let waypoints = [];
  if (Array.isArray(r.waypoints) && r.waypoints.length > 0) {
    waypoints = r.waypoints;
  } else if (r.waypoints_json) {
    try { waypoints = JSON.parse(r.waypoints_json); } catch (_) {}
  } else if (typeof r.waypoints === 'string') {
    try { waypoints = JSON.parse(r.waypoints); } catch (_) {}
  }

  if (!waypoints || waypoints.length < 2) {
    if (r.origin_lat != null && r.destination_lat != null) {
      waypoints = [
        [r.origin_lat, r.origin_lng],
        [r.destination_lat, r.destination_lng]
      ];
    }
  }

  if (!Array.isArray(waypoints) || waypoints.length < 2) return [];

  return waypoints.map(pt => {
    if (Array.isArray(pt)) {
      return [Number(pt[1]), Number(pt[0])]; // [lat, lng] -> [lng, lat]
    } else if (pt && typeof pt === 'object') {
      const lat = pt.lat !== undefined ? pt.lat : pt.latitude;
      const lng = pt.lng !== undefined ? pt.lng : pt.longitude;
      return [Number(lng), Number(lat)];
    }
    return null;
  }).filter(coord => coord && !isNaN(coord[0]) && !isNaN(coord[1]));
}

function removeSafeRouteFromMap(routeId) {
  if (!map) return;
  const hitboxLayerId = `layer-safe-route-hitbox-${routeId}`;
  const coreLayerId = `layer-safe-route-core-${routeId}`;
  const corridorLayerId = `layer-safe-route-corridor-${routeId}`;
  const sourceId = `source-safe-route-${routeId}`;

  try {
    if (map.getLayer(hitboxLayerId)) map.removeLayer(hitboxLayerId);
    if (map.getLayer(coreLayerId)) map.removeLayer(coreLayerId);
    if (map.getLayer(corridorLayerId)) map.removeLayer(corridorLayerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
  } catch (e) {
    console.warn('Error eliminando capas de ruta segura:', e);
  }

  if (window._renderedSafeRouteIds) {
    window._renderedSafeRouteIds.delete(Number(routeId));
    window._renderedSafeRouteIds.delete(String(routeId));
  }
}

function renderSafeRoutesOnMap() {
  if (!map) return;
  const styleReady = Boolean(map.isStyleLoaded() || (map.style && (map.style._loaded || (typeof map.getStyle === 'function' && map.getStyle()))));
  if (!styleReady) {
    if (!window._safeRoutesRenderPending) {
      window._safeRoutesRenderPending = true;
      let retryTimer = null;
      const retry = () => {
        if (!window._safeRoutesRenderPending) return;
        window._safeRoutesRenderPending = false;
        try { map.off('idle', retry); } catch (_) {}
        try { map.off('style.load', retry); } catch (_) {}
        if (retryTimer !== null) clearTimeout(retryTimer);
        renderSafeRoutesOnMap();
      };
      map.once('idle', retry);
      map.once('style.load', retry);
      retryTimer = setTimeout(retry, 350);
    }
    return;
  }
  window._safeRoutesRenderPending = false;

  // Limpiar marcadores previos de rutas seguras
  if (state.safeRouteMarkers && state.safeRouteMarkers.length) {
    state.safeRouteMarkers.forEach(m => {
      try { m.remove(); } catch (_) {}
    });
    state.safeRouteMarkers = [];
  }

  window._renderedSafeRouteIds = window._renderedSafeRouteIds || new Set();

  // Eliminar capas de rutas que ya no existen en state.safeRoutes
  const currentRouteIds = new Set();
  state.safeRoutes.forEach(r => {
    currentRouteIds.add(Number(r.id));
    currentRouteIds.add(String(r.id));
  });

  window._renderedSafeRouteIds.forEach(id => {
    if (!currentRouteIds.has(Number(id)) && !currentRouteIds.has(String(id))) {
      removeSafeRouteFromMap(id);
    }
  });

  // Renderizar cada ruta segura persistente
  state.safeRoutes.forEach(r => {
    // Si el editor 3D está modificando esta ruta específica, omitir para no colisionar con los handles interactivos
    if (state.routeEditor3d && state.routeEditor3d.active && Number(state.routeEditor3d.routeId) === Number(r.id)) {
      removeSafeRouteFromMap(r.id);
      return;
    }

    const lineCoords = parseSafeRouteLineCoordinates(r);
    if (!lineCoords || lineCoords.length < 2) return;

    window._renderedSafeRouteIds.add(Number(r.id));

    const sourceId = `source-safe-route-${r.id}`;
    const corridorLayerId = `layer-safe-route-corridor-${r.id}`;
    const coreLayerId = `layer-safe-route-core-${r.id}`;
    const hitboxLayerId = `layer-safe-route-hitbox-${r.id}`;

    const geoJsonLine = {
      type: 'Feature',
      properties: {
        id: r.id,
        name: r.name || 'Ruta Segura',
        color: r.color || '#10b981',
        corridor_radius: r.corridor_radius_meters || 50
      },
      geometry: {
        type: 'LineString',
        coordinates: lineCoords
      }
    };

    if (map.getSource(sourceId)) {
      map.getSource(sourceId).setData(geoJsonLine);
    } else {
      map.addSource(sourceId, {
        type: 'geojson',
        data: geoJsonLine
      });
    }

    const isActive = state.activeSafeRoute && String(state.activeSafeRoute.id) === String(r.id);
    const color = r.color || '#10b981';
    const corridorRadius = Math.round(Number(r.corridor_radius_meters) || 50);
    const corridorWidth = Math.max(16, Math.min(corridorRadius * 0.45, 42));

    // 1. Capa de pasillo protector (brillo traslúcido)
    if (!map.getLayer(corridorLayerId)) {
      map.addLayer({
        id: corridorLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'visible'
        },
        paint: {
          'line-color': color,
          'line-width': corridorWidth,
          'line-opacity': isActive ? 0.45 : 0.30,
          'line-blur': 2.5
        }
      });
    } else {
      map.setPaintProperty(corridorLayerId, 'line-color', color);
      map.setPaintProperty(corridorLayerId, 'line-width', corridorWidth);
      map.setPaintProperty(corridorLayerId, 'line-opacity', isActive ? 0.45 : 0.30);
    }

    // 2. Capa central del trazado (línea sólida)
    if (!map.getLayer(coreLayerId)) {
      map.addLayer({
        id: coreLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'visible'
        },
        paint: {
          'line-color': color,
          'line-width': isActive ? 6 : 4.5,
          'line-opacity': 0.95
        }
      });
    } else {
      map.setPaintProperty(coreLayerId, 'line-color', color);
      map.setPaintProperty(coreLayerId, 'line-width', isActive ? 6 : 4.5);
    }

    // 3. Capa hitbox invisible para clic e interactividad
    if (!map.getLayer(hitboxLayerId)) {
      map.addLayer({
        id: hitboxLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'visible'
        },
        paint: {
          'line-color': color,
          'line-width': Math.max(corridorWidth + 10, 30),
          'line-opacity': 0.001
        }
      });

      map.on('mouseenter', hitboxLayerId, () => {
        if (!state.pickerMode && !state.isPickingGeofencePoint && !state.isDrawingGeofencePolygon) {
          map.getCanvas().style.cursor = 'pointer';
        }
      });
      map.on('mouseleave', hitboxLayerId, () => {
        if (state.pickerMode || state.isPickingGeofencePoint || state.isDrawingGeofencePolygon) {
          map.getCanvas().style.cursor = 'crosshair';
        } else {
          map.getCanvas().style.cursor = '';
        }
      });
      const routeIdKey = r.id;
      map.on('click', hitboxLayerId, (e) => {
        const latestRoute = state.safeRoutes.get(Number(routeIdKey)) || state.safeRoutes.get(String(routeIdKey)) || r;
        showSafeRoutePopup(latestRoute, e.lngLat, false);
      });
    }

    // 4. Marcadores de Inicio (🟢) y Fin (🏁) de la Ruta
    const startEl = document.createElement('div');
    startEl.className = 'glass-hud px-2.5 py-1 rounded-full text-[10px] font-bold text-emerald-800 border border-emerald-500/60 shadow-lg flex items-center gap-1.5 cursor-pointer select-none hover:scale-110 transition-transform active:scale-95';
    startEl.innerHTML = `<span>🟢</span> <span>${escapeHtml(r.origin_name || r.name || 'Inicio')}</span>`;
    startEl.onclick = (e) => {
      e.stopPropagation();
      showSafeRoutePopup(r, lineCoords[0], true);
    };
    const mStart = new maplibregl.Marker({ element: startEl, pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
      .setLngLat(lineCoords[0])
      .addTo(map);
    state.safeRouteMarkers.push(mStart);

    const endEl = document.createElement('div');
    endEl.className = 'glass-hud px-2.5 py-1 rounded-full text-[10px] font-bold text-rose-800 border border-rose-500/60 shadow-lg flex items-center gap-1.5 cursor-pointer select-none hover:scale-110 transition-transform active:scale-95';
    endEl.innerHTML = `<span>🏁</span> <span>${escapeHtml(r.destination_name || 'Destino')}</span>`;
    endEl.onclick = (e) => {
      e.stopPropagation();
      showSafeRoutePopup(r, lineCoords[lineCoords.length - 1], true);
    };
    const mEnd = new maplibregl.Marker({ element: endEl, pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
      .setLngLat(lineCoords[lineCoords.length - 1])
      .addTo(map);
    state.safeRouteMarkers.push(mEnd);
  });
}

function showSafeRoutePopup(r, lngLat, fromDomMarker = false) {
  if (!map) return;
  const normalizedLngLat = Array.isArray(lngLat) ? { lng: lngLat[0], lat: lngLat[1] } : lngLat;
  if (state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest') {
    if (fromDomMarker && normalizedLngLat) onMapClickPickRoutePoint({ lngLat: normalizedLngLat });
    return;
  }
  if (state.isPickingGeofencePoint) {
    if (fromDomMarker && normalizedLngLat) onMapClickPickPoint({ lngLat: normalizedLngLat });
    return;
  }
  if (state.isDrawingGeofencePolygon) {
    if (fromDomMarker && normalizedLngLat) onMapClickDrawPolygon({ lngLat: normalizedLngLat });
    return;
  }
  if (!r) return;
  const rMode = (r.route_mode || 'pedestrian').toLowerCase();
  let modeBadge = window.t('rt_badge_walk', '🚶‍♂️ A pie');
  let modeBadgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (rMode === 'imserso' || rMode === 'day_center' || rMode === 'centro_dia') {
    modeBadge = window.t('rt_badge_imserso', '🚐 Bus IMSERSO · Centro de Día');
    modeBadgeClass = 'bg-teal-100 text-teal-800 border-teal-300';
  } else if (rMode === 'school' || rMode === 'bus') {
    modeBadge = window.t('rt_badge_bus', '🚌 Autobús Escolar');
    modeBadgeClass = 'bg-sky-100 text-sky-800 border-sky-300';
  } else if (rMode === 'car' || rMode === 'driving') {
    modeBadge = window.t('rt_badge_car', '🚗 En Coche');
    modeBadgeClass = 'bg-amber-100 text-amber-800 border-amber-300';
  }

  const color = r.color || '#10b981';
  const radius = Math.round(Number(r.corridor_radius_meters) || 50);

  const html = `
    <div class="p-1 space-y-2 text-[#2C251E] min-w-[210px] max-w-[260px]">
      <div class="flex items-center gap-2 border-b border-[#E6DDD0] pb-1.5">
        <span class="w-3.5 h-3.5 rounded-full flex-shrink-0 shadow" style="background-color: ${color};"></span>
        <div class="font-extrabold text-[#2C251E] text-xs truncate flex-1">${escapeHtml(r.name || 'Ruta Segura')}</div>
      </div>
      <div class="text-[11px] text-[#6B5E4E] space-y-1">
        <div class="flex items-center justify-between text-[10px]">
          <span class="text-[#8A7B6B]">Modo:</span>
          <span class="px-1.5 py-0.5 rounded font-semibold border ${modeBadgeClass}">${modeBadge}</span>
        </div>
        <div class="flex items-center justify-between text-[10px]">
          <span class="text-[#8A7B6B]">Pasillo Seguro:</span>
          <span class="font-bold text-emerald-700">${radius} metros</span>
        </div>
        <div class="text-[10px] text-[#6B5E4E] pt-0.5 truncate">
          📍 ${escapeHtml(r.origin_name || 'Origen')} ➔ 🏁 ${escapeHtml(r.destination_name || 'Destino')}
        </div>
      </div>
      <div class="flex items-center gap-1.5 pt-1 border-t border-[#E6DDD0]">
        <button onclick="flyToSafeRoute(${r.id})" class="flex-1 py-1 bg-emerald-100 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-300 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer">
          <span>🚀</span> Volar
        </button>
        <button onclick="openEditSafeRoute(${r.id})" class="flex-1 py-1 bg-amber-100 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-300 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer">
          <span>✏️</span> Editar
        </button>
        <button onclick="startRoute3dEditorForExistingRoute(${r.id})" class="flex-1 py-1 bg-purple-100 hover:bg-purple-600 text-purple-800 hover:text-white border border-purple-300 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer">
          <span>📍</span> 3D
        </button>
      </div>
    </div>
  `;

  if (state.safeRoutePopup) {
    try { state.safeRoutePopup.remove(); } catch (_) {}
    state.safeRoutePopup = null;
  }
  state.safeRoutePopup = new maplibregl.Popup({ offset: 14, closeButton: true, maxWidth: '280px' })
    .setLngLat(lngLat)
    .setHTML(html)
    .addTo(map);
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.fetchGeofences = fetchGeofences;
window.renderGeofencesOnMap = renderGeofencesOnMap;
window.parseSafeRouteLineCoordinates = parseSafeRouteLineCoordinates;
window.removeSafeRouteFromMap = removeSafeRouteFromMap;
window.renderSafeRoutesOnMap = renderSafeRoutesOnMap;
window.showSafeRoutePopup = showSafeRoutePopup;
