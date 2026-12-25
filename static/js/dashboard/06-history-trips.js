/* =========================================================================
   6. HISTORIAL DE RUTA GPS REAL & ZOOM ADAPTATIVO (FITBOUNDS)
   ========================================================================= */

function _perpDistMetersToChord(latP, lonP, latA, lonA, latC, lonC) {
  const cosLat = Math.cos(((latA + latC) * 0.5 * Math.PI) / 180.0);
  const cx = (lonC - lonA) * 111111.0 * cosLat;
  const cy = (latC - latA) * 111111.0;
  const px = (lonP - lonA) * 111111.0 * cosLat;
  const py = (latP - latA) * 111111.0;
  const lenSq = cx * cx + cy * cy;
  if (lenSq < 1e-6) return Math.hypot(px, py);
  let t = (px * cx + py * cy) / lenSq;
  t = Math.max(0.0, Math.min(1.0, t));
  return Math.hypot(px - t * cx, py - t * cy);
}

function sanitizeGpsTrackPoints(rawPoints, trimEnds = false) {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) return [];
  const valid = [];
  for (const p of rawPoints) {
    if (!p) continue;
    const lat = Number(p.latitude);
    const lon = Number(p.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001) continue;
    const isSos = Boolean(p.is_sos);
    const acc = (p.accuracy != null && Number.isFinite(Number(p.accuracy))) ? Number(p.accuracy) : null;
    if (!isSos && acc !== null && acc > 90.0) continue;
    const tsMs = p.timestamp ? new Date(p.timestamp).getTime() : NaN;
    if (!isSos && valid.length > 0) {
      const prev = valid[valid.length - 1];
      const distPrev = calculateHaversineDistance(prev.latitude, prev.longitude, lat, lon);
      const dtSec = (prev._ms && Number.isFinite(tsMs)) ? Math.max(1.0, Math.abs(tsMs - prev._ms) / 1000.0) : 10.0;
      const impliedSpd = (distPrev / dtSec) * 3.6;
      const spd = Number(p.speed_kmh !== undefined ? p.speed_kmh : (p.speed || 0));
      if (spd < 2.2 && distPrev >= 25.0 && ((acc !== null && acc >= 22.0) || impliedSpd > 13.0)) {
        continue;
      }
    }
    valid.push({
      ...p,
      latitude: lat,
      longitude: lon,
      speed: Number.isFinite(Number(p.speed)) ? Number(p.speed) : 0,
      accuracy: acc,
      is_sos: isSos,
      _ms: Number.isFinite(tsMs) ? tsMs : 0
    });
  }
  if (valid.length <= 1) return valid;

  // 1. Eliminar micro-duplicados consecutivos (< 2.5m)
  let pts = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = pts[pts.length - 1];
    const curr = valid[i];
    const d = calculateHaversineDistance(prev.latitude, prev.longitude, curr.latitude, curr.longitude);
    if (d >= 2.5 || curr.is_sos || i === valid.length - 1) {
      pts.push(curr);
    }
  }
  if (pts.length <= 2) return pts;

  // 2. Poda de excursiones Boomerang (k = 6..1 puntos falsos que salen y vuelven a la trayectoria)
  for (let pass = 0; pass < 2; pass++) {
    if (pts.length < 3) break;
    const out = [];
    let i = 0;
    const n = pts.length;
    while (i < n) {
      if (i === 0 || i >= n - 1) {
        out.push(pts[i]);
        i++;
        continue;
      }
      const a = out[out.length - 1];
      let prunedK = 0;
      const maxK = Math.min(6, n - 1 - i);
      for (let k = maxK; k >= 1; k--) {
        const c = pts[i + k];
        const burst = pts.slice(i, i + k);
        if (burst.some(bp => bp.is_sos)) continue;

        const dBase = calculateHaversineDistance(a.latitude, a.longitude, c.latitude, c.longitude);
        const dtTotal = Math.max((c._ms - a._ms) / 1000.0, 1.0);

        let bestDa = 0, bestDc = 0, bestIdx = 0;
        burst.forEach((bp, idx) => {
          const da = calculateHaversineDistance(a.latitude, a.longitude, bp.latitude, bp.longitude);
          const dc = calculateHaversineDistance(bp.latitude, bp.longitude, c.latitude, c.longitude);
          if (da + dc > bestDa + bestDc) {
            bestDa = da;
            bestDc = dc;
            bestIdx = idx;
          }
        });
        const peak = burst[bestIdx];
        const dtOut = Math.max((peak._ms - a._ms) / 1000.0, 1.0);
        const dtBack = Math.max((c._ms - peak._ms) / 1000.0, 1.0);
        const spdOut = bestDa / dtOut;
        const spdBack = bestDc / dtBack;
        const baseSpd = dBase / dtTotal;
        const excursionSpd = (bestDa + bestDc) / dtTotal;
        const h = _perpDistMetersToChord(peak.latitude, peak.longitude, a.latitude, a.longitude, c.latitude, c.longitude);

        const isStationaryBoomerang = (
          dBase <= 85.0 &&
          dtTotal <= 900.0 &&
          (bestDa > Math.max(45.0, dBase * 2.2) || bestDc > Math.max(45.0, dBase * 2.2))
        );
        const isTeleportExcursion = (
          bestDa >= 90.0 &&
          bestDc >= 90.0 &&
          (bestDa + bestDc) > Math.max(dBase * 1.45, dBase + 90.0) &&
          (spdOut > 40.0 || spdBack > 40.0 || (baseSpd < 6.0 && spdOut > 18.0 && spdBack > 18.0))
        );
        const isMovingRouteDetour = (
          dtTotal <= 600.0 &&
          bestDa >= 80.0 &&
          bestDc >= 80.0 &&
          (bestDa + bestDc) > Math.max(dBase * 1.85, dBase + 125.0) &&
          h >= Math.max(70.0, dBase * 0.55) &&
          (excursionSpd > Math.max(baseSpd * 2.1, 11.0) || (bestDa + bestDc) > Math.max(dBase * 2.6, dBase + 180.0))
        );

        if (isStationaryBoomerang || isTeleportExcursion || isMovingRouteDetour) {
          prunedK = k;
          break;
        }
      }
      if (prunedK > 0) {
        i += prunedK;
      } else {
        out.push(pts[i]);
        i++;
      }
    }
    pts = out;
  }

  // 3. Eliminación geométrica iterativa de picos triangulares (3 pasadas)
  for (let pass = 0; pass < 3; pass++) {
    if (pts.length < 3) break;
    const dedup = [pts[0]];
    for (let idx = 1; idx < pts.length; idx++) {
      const pPrev = dedup[dedup.length - 1];
      const pCurr = pts[idx];
      const dDup = calculateHaversineDistance(pPrev.latitude, pPrev.longitude, pCurr.latitude, pCurr.longitude);
      if (dDup >= 3.5 || pCurr.is_sos || idx === pts.length - 1) {
        dedup.push(pCurr);
      }
    }
    pts = dedup;
    if (pts.length < 3) break;

    const filtered = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = filtered[filtered.length - 1];
      const curr = pts[i];
      const nxt = pts[i + 1];
      if (curr.is_sos) {
        filtered.push(curr);
        continue;
      }
      const d1 = calculateHaversineDistance(prev.latitude, prev.longitude, curr.latitude, curr.longitude);
      const d2 = calculateHaversineDistance(curr.latitude, curr.longitude, nxt.latitude, nxt.longitude);
      const dBase = calculateHaversineDistance(prev.latitude, prev.longitude, nxt.latitude, nxt.longitude);
      const dt1 = Math.max((curr._ms - prev._ms) / 1000.0, 1.0);
      const dt2 = Math.max((nxt._ms - curr._ms) / 1000.0, 1.0);
      const dtTotal = dt1 + dt2;
      const v1 = d1 / dt1;
      const v2 = d2 / dt2;

      if ((v1 > 42.0 && d1 > 60.0) || (v2 > 42.0 && d2 > 60.0)) continue;
      if (d1 > 22.0 && d2 > 22.0 && dBase < Math.min(d1, d2) * 0.45 && (d1 + d2) > dBase * 2.4) continue;

      if (d1 > 30.0 && d2 > 30.0 && (d1 + d2) > dBase * 1.75) {
        const cosLat = Math.cos((curr.latitude * Math.PI) / 180.0);
        const ux = (prev.longitude - curr.longitude) * cosLat;
        const uy = prev.latitude - curr.latitude;
        const vx = (nxt.longitude - curr.longitude) * cosLat;
        const vy = nxt.latitude - curr.latitude;
        const normU = Math.hypot(ux, uy);
        const normV = Math.hypot(vx, vy);
        if (normU > 1e-9 && normV > 1e-9) {
          const cosTheta = (ux * vx + uy * vy) / (normU * normV);
          if (cosTheta > 0.788) continue;
        }
      }

      if (dtTotal <= 300.0 && d1 >= 75.0 && d2 >= 75.0 && (d1 + d2) > Math.max(dBase * 1.85, dBase + 120.0)) {
        const h = _perpDistMetersToChord(curr.latitude, curr.longitude, prev.latitude, prev.longitude, nxt.latitude, nxt.longitude);
        if (h >= Math.max(65.0, dBase * 0.55)) continue;
      }

      filtered.push(curr);
    }
    filtered.push(pts[pts.length - 1]);
    pts = filtered;
  }

  // 4. Poda de extremos aislados en trayectos (cuando trimEnds = true)
  if (trimEnds && pts.length >= 3) {
    const d01 = calculateHaversineDistance(pts[0].latitude, pts[0].longitude, pts[1].latitude, pts[1].longitude);
    const d12 = calculateHaversineDistance(pts[1].latitude, pts[1].longitude, pts[2].latitude, pts[2].longitude);
    const dt01 = Math.max((pts[1]._ms - pts[0]._ms) / 1000.0, 1.0);
    if (!pts[0].is_sos && d01 > 80.0 && ((d01 / dt01) > 32.0 || (d01 > Math.max(120.0, d12 * 3.5) && dt01 <= 120.0))) {
      pts = pts.slice(1);
    }
  }
  if (trimEnds && pts.length >= 3) {
    const n = pts.length;
    const dLast = calculateHaversineDistance(pts[n - 2].latitude, pts[n - 2].longitude, pts[n - 1].latitude, pts[n - 1].longitude);
    const dPrev = calculateHaversineDistance(pts[n - 3].latitude, pts[n - 3].longitude, pts[n - 2].latitude, pts[n - 2].longitude);
    const dtLast = Math.max((pts[n - 1]._ms - pts[n - 2]._ms) / 1000.0, 1.0);
    if (!pts[n - 1].is_sos && dLast > 80.0 && ((dLast / dtLast) > 32.0 || (dLast > Math.max(120.0, dPrev * 3.5) && dtLast <= 120.0))) {
      pts = pts.slice(0, n - 1);
    }
  }

  if (pts.length >= 2 && !pts.some(p => p.is_sos)) {
    let maxDisp = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = calculateHaversineDistance(pts[0].latitude, pts[0].longitude, pts[i].latitude, pts[i].longitude);
      if (d > maxDisp) maxDisp = d;
    }
    const netDisp = calculateHaversineDistance(pts[0].latitude, pts[0].longitude, pts[pts.length - 1].latitude, pts[pts.length - 1].longitude);
    if (maxDisp < 55.0 && netDisp < 45.0) return [];
  }

  return pts;
}

function sanitizeHistoryPoints(rawPts) {
  return sanitizeGpsTrackPoints(rawPts, false);
}

function sanitizeDeviceTripsList(rawTrips) {
  if (!Array.isArray(rawTrips) || rawTrips.length === 0) return [];
  const cleaned = [];
  for (const trip of rawTrips) {
    if (!trip || !Array.isArray(trip.points) || trip.points.length < 2) continue;
    const pts = sanitizeGpsTrackPoints(trip.points, true);
    if (pts.length < 2) continue;

    let distM = 0;
    let maxDisp = 0;
    let outsideCount = 0;
    let firstOutsideMs = null;
    let lastOutsideMs = null;
    let validatedMaxKmh = 0;

    for (let i = 0; i < pts.length; i++) {
      const d0 = calculateHaversineDistance(pts[0].latitude, pts[0].longitude, pts[i].latitude, pts[i].longitude);
      if (d0 > maxDisp) maxDisp = d0;
      if (d0 > 80.0) {
        outsideCount++;
        if (firstOutsideMs === null) firstOutsideMs = pts[i]._ms;
        lastOutsideMs = pts[i]._ms;
      }
      if (i > 0) {
        const segD = calculateHaversineDistance(pts[i - 1].latitude, pts[i - 1].longitude, pts[i].latitude, pts[i].longitude);
        const segDt = Math.max((pts[i]._ms - pts[i - 1]._ms) / 1000.0, 1.0);
        if (segD >= 2.0 && (segD / segDt) <= 45.0) {
          distM += segD;
          const segKmh = (segD / segDt) * 3.6;
          const repKmh = Number(pts[i].speed || 0) * (Number(pts[i].speed || 0) > 45 ? 1.0 : 3.6);
          const candidateKmh = repKmh > 0 ? Math.min(repKmh, segKmh * 1.35 + 5.0) : segKmh;
          if (candidateKmh > validatedMaxKmh && candidateKmh <= 180.0) {
            validatedMaxKmh = candidateKmh;
          }
        }
      }
    }

    const netDisp = calculateHaversineDistance(pts[0].latitude, pts[0].longitude, pts[pts.length - 1].latitude, pts[pts.length - 1].longitude);
    const durSec = Math.max((pts[pts.length - 1]._ms - pts[0]._ms) / 1000.0, 1.0);
    const durMin = Math.max(1, Math.round(durSec / 60.0));

    if (distM < 60.0 || maxDisp < 50.0) continue;
    if (netDisp < 45.0 && maxDisp < 85.0) continue;
    if (pts.length === 2 && durSec < 25.0 && distM < 120.0) continue;

    const samePlaceNames = Boolean(
      trip.origin_name &&
      trip.destination_name &&
      trip.origin_name !== 'Punto en ruta' &&
      trip.origin_name === trip.destination_name
    );
    if (netDisp <= 65.0 || samePlaceNames) {
      const outsideSpanSec = (firstOutsideMs !== null && lastOutsideMs !== null) ? (lastOutsideMs - firstOutsideMs) / 1000.0 : 0;
      if (outsideCount < 4 || outsideSpanSec < 180.0 || maxDisp < 110.0) {
        continue;
      }
    }

    const avgKmh = Math.min(130.0, (distM / 1000.0) / Math.max(durSec / 3600.0, 0.01));
    if (validatedMaxKmh < avgKmh) validatedMaxKmh = avgKmh;

    cleaned.push({
      ...trip,
      distance_meters: Math.round(distM * 10) / 10,
      duration_minutes: durMin,
      max_speed_kmh: Math.round(validatedMaxKmh * 10) / 10,
      avg_speed_kmh: Math.round(avgKmh * 10) / 10,
      start_lat: pts[0].latitude,
      start_lon: pts[0].longitude,
      end_lat: pts[pts.length - 1].latitude,
      end_lon: pts[pts.length - 1].longitude,
      points_count: pts.length,
      points: pts,
      snapped_waypoints: null
    });
  }
  return cleaned;
}

let _historyReqSeq = 0;

async function fetchHistory(deviceId, dateStr = null) {
  if (!deviceId) return;
  const reqSeq = ++_historyReqSeq;
  try {
    const todayNow = getLocalDateStr();
    if (state.lastKnownTodayStr !== todayNow) {
      state.lastKnownTodayStr = todayNow;
      if (!dateStr) state.currentRouteDate = todayNow;
    }
    const targetDate = dateStr || state.currentRouteDate || todayNow;
    state.currentRouteDate = targetDate;
    let serverPoints = [];
    try {
      let url = `/api/history/${encodeURIComponent(deviceId)}?family_id=${encodeURIComponent(state.familyId)}&date=${encodeURIComponent(targetDate)}`;
      const res = await fetch(url, { credentials: 'include' });
      if (reqSeq !== _historyReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;
      if (res.ok) {
        const points = await res.json();
        if (reqSeq !== _historyReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;
        if (Array.isArray(points)) serverPoints = points;
      }
    } catch (_) {}

    if (reqSeq !== _historyReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;

    let localPoints = [];
    try {
      if (window.VigiaNative && typeof window.VigiaNative.getLocalHistoryJson === 'function') {
        let rawLocal = '';
        try {
          rawLocal = window.VigiaNative.getLocalHistoryJson(deviceId, targetDate, state.familyId || '');
        } catch (_) {
          rawLocal = window.VigiaNative.getLocalHistoryJson(deviceId, targetDate);
        }
        const parsedLocal = rawLocal ? JSON.parse(rawLocal) : [];
        if (Array.isArray(parsedLocal)) localPoints = parsedLocal;
      }
    } catch (_) {}

    const cleanLocal = sanitizeGpsTrackPoints(localPoints, false);
    const cleanServer = sanitizeGpsTrackPoints(serverPoints, false);
    let bestFetched = (cleanLocal.length >= cleanServer.length) ? cleanLocal : cleanServer;

    if (targetDate === todayNow && (!state.activeDeviceId || deviceId === state.activeDeviceId) && Array.isArray(state.historyPoints) && state.historyPoints.length > 0) {
      if (bestFetched.length < 2 && state.historyPoints.length >= 2) {
        bestFetched = state.historyPoints;
      } else if (bestFetched.length >= 2) {
        const lastFetchedPt = bestFetched[bestFetched.length - 1];
        const lastFetchedMs = lastFetchedPt && lastFetchedPt.timestamp ? new Date(lastFetchedPt.timestamp).getTime() : 0;
        if (lastFetchedMs > 0) {
          const newerLivePts = state.historyPoints.filter(p => {
            const pMs = p && p.timestamp ? new Date(p.timestamp).getTime() : 0;
            return pMs > lastFetchedMs + 1500;
          });
          if (newerLivePts.length > 0) {
            bestFetched = sanitizeGpsTrackPoints([...bestFetched, ...newerLivePts], false);
          }
        }
      }
    }

    const prevLen = Array.isArray(state.historyPoints) ? state.historyPoints.length : 0;
    const prevLastTs = prevLen > 0 && state.historyPoints[prevLen - 1] ? state.historyPoints[prevLen - 1].timestamp : null;
    const nextLastTs = bestFetched.length > 0 && bestFetched[bestFetched.length - 1] ? bestFetched[bestFetched.length - 1].timestamp : null;
    const changedTrack = (bestFetched.length !== prevLen) || (prevLastTs !== nextLastTs);

    state.historyPoints = bestFetched;
    if (changedTrack) {
      state.snappedHistoryCoords = null;
    }

    const countText = `${state.historyPoints.length} pts`;
    const sheetRouteCount = document.getElementById('sheetRoutePointsCount');
    if (sheetRouteCount) sheetRouteCount.textContent = countText;

    const toolFitRouteCount = document.getElementById('toolFitRouteCount');
    if (toolFitRouteCount) toolFitRouteCount.textContent = countText;

    if (state.isRouteVisible) {
      renderRouteOnMap();
    }
  } catch (err) {
    console.error('Error obteniendo historial de ruta:', err);
  }
}

function renderRouteOnMap() {
  if (!map) return;
  if (!state.isRouteVisible) return;
  const tripsPanelEl = document.getElementById('tripsControlPanel');
  const tripsPillEl = document.getElementById('tripsMobilePill');
  const isTripsUiOpen = Boolean(
    (tripsPanelEl && !tripsPanelEl.classList.contains('hidden')) ||
    (tripsPillEl && !tripsPillEl.classList.contains('hidden'))
  );
  if (
    Array.isArray(state.deviceTrips) &&
    state.deviceTrips.length > 0 &&
    (
      (state.userExplicitlySelectedTrip && state.selectedTripId && state.selectedTripId !== 'all' && state.selectedTripId !== 'none') ||
      isTripsUiOpen
    )
  ) {
    const targetTripId = (state.userExplicitlySelectedTrip && state.selectedTripId && state.selectedTripId !== 'none')
      ? state.selectedTripId
      : 'all';
    renderTripOn3DMap(targetTripId, false);
    return;
  }
  if (state.routeMarkers && state.routeMarkers.length > 0) {
    state.routeMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
    state.routeMarkers = [];
  }
  if (!state.historyPoints || state.historyPoints.length < 2) {
    const sourceId = 'source-device-route';
    if (typeof map.getSource === 'function' && map.getSource(sourceId)) {
      try {
        map.getSource(sourceId).setData({ type: 'FeatureCollection', features: [] });
      } catch (_) {}
    }
    if (state.routeStartMarker) {
      try { state.routeStartMarker.remove(); } catch (_) {}
      state.routeStartMarker = null;
    }
    return;
  }

  // Comprobar si MapLibre está listo para aceptar fuentes y capas
  const styleReady = Boolean(
    map.isStyleLoaded() ||
    (map.style && (map.style._loaded || (typeof map.getStyle === 'function' && map.getStyle())))
  );

  if (!styleReady) {
    if (!window._routeRenderPending) {
      window._routeRenderPending = true;
      const retry = () => {
        window._routeRenderPending = false;
        renderRouteOnMap();
      };
      map.once('idle', retry);
      map.once('style.load', retry);
      setTimeout(retry, 350);
    }
    return;
  }
  window._routeRenderPending = false;

  try {
    const sourceId = 'source-device-route';
    const glowLayerId = 'layer-route-glow';
    const coreLayerId = 'layer-route-core';
    const hitboxLayerId = 'layer-route-hitbox';

    const lineCoords = state.snappedHistoryCoords || state.historyPoints.map(p => [p.longitude, p.latitude]);

    const geoJsonLine = {
      type: 'Feature',
      properties: {},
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

    if (!map.getLayer(glowLayerId)) {
      map.addLayer({
        id: glowLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': state.isRouteVisible ? 'visible' : 'none'
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#0284c7'],
          'line-width': 8,
          'line-opacity': 0.4,
          'line-blur': 3
        }
      });
    } else {
      map.setLayoutProperty(glowLayerId, 'visibility', state.isRouteVisible ? 'visible' : 'none');
    }

    if (!map.getLayer(coreLayerId)) {
      map.addLayer({
        id: coreLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': state.isRouteVisible ? 'visible' : 'none'
        },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
          'line-width': 4.5,
          'line-opacity': 0.95
        }
      });
    } else {
      map.setLayoutProperty(coreLayerId, 'visibility', state.isRouteVisible ? 'visible' : 'none');
    }

    // Capa invisible de gran anchura para captura táctil y clic en el trazado
    if (!map.getLayer(hitboxLayerId)) {
      map.addLayer({
        id: hitboxLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': state.isRouteVisible ? 'visible' : 'none'
        },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 28,
          'line-opacity': 0.001
        }
      });

      map.on('mouseenter', hitboxLayerId, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', hitboxLayerId, () => {
        map.getCanvas().style.cursor = '';
      });
      map.on('click', hitboxLayerId, (e) => {
        if (e.features && e.features[0] && e.features[0].properties && e.features[0].properties.trip_id) {
          const tid = e.features[0].properties.trip_id;
          state.userExplicitlySelectedTrip = true;
          renderTripOn3DMap(tid, true);
        }
        handleRouteClickOnMap(e);
      });
    } else {
      map.setLayoutProperty(hitboxLayerId, 'visibility', state.isRouteVisible ? 'visible' : 'none');
    }

    if (!window._routeCoreClickBound) {
      window._routeCoreClickBound = true;
      map.on('mouseenter', coreLayerId, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', coreLayerId, () => { map.getCanvas().style.cursor = ''; });
      map.on('click', coreLayerId, (e) => { handleRouteClickOnMap(e); });
    }

    if (state.routeStartMarker) {
      try { state.routeStartMarker.remove(); } catch (_) {}
      state.routeStartMarker = null;
    }

    // Ajuste automático por aceras (Snap to Roads) para evitar cortes de edificios
    if (!state.snappedHistoryCoords && state.historyPoints.length >= 2) {
      snapRouteToSidewalks();
    }
  } catch (err) {
    console.warn('Reintentando renderRouteOnMap por asincronía de estilo:', err);
    if (!window._routeRenderPending) {
      window._routeRenderPending = true;
      map.once('idle', () => {
        window._routeRenderPending = false;
        renderRouteOnMap();
      });
      setTimeout(() => {
        if (window._routeRenderPending) {
          window._routeRenderPending = false;
          renderRouteOnMap();
        }
      }, 400);
    }
  }
}

async function snapRouteToSidewalks() {
  // No reemplazar el trazado GPS real con rutas OSRM calculadas sobre huecos de cobertura
  state.snappedHistoryCoords = null;
  return;
  if (!state.historyPoints || state.historyPoints.length < 2) return;
  if (state._snapRouteInFlight) return;
  state._snapRouteInFlight = true;
  const snapPointCount = state.historyPoints.length;
  const rawCoords = state.historyPoints.map(p => [p.latitude, p.longitude]);
  const maxSpeed = state.historyPoints.reduce((mx, p) => Math.max(mx, Number(p.speed_kmh || p.speed || 0)), 0);
  try {
    const snapProf = maxSpeed >= 22 ? 'driving' : 'foot';
    const directWaypoints = (typeof window.snapRouteDirectOnMobile === 'function')
      ? await window.snapRouteDirectOnMobile(rawCoords, snapProf)
      : null;
    const res = (directWaypoints && directWaypoints.length >= 2)
      ? { ok: true, json: async () => ({ waypoints: directWaypoints }) }
      : await fetch('/api/routes/snap-to-roads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        coordinates: rawCoords,
        profile: maxSpeed >= 22 ? 'driving' : 'foot'
      })
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && Array.isArray(data.waypoints) && data.waypoints.length >= 2) {
      const snapped = data.waypoints.map(p => [p[1], p[0]]); // [lng, lat]
      if (state.historyPoints && state.historyPoints.length > snapPointCount) {
        for (let i = snapPointCount; i < state.historyPoints.length; i++) {
          snapped.push([state.historyPoints[i].longitude, state.historyPoints[i].latitude]);
        }
      }
      state.snappedHistoryCoords = snapped;
      const sourceId = 'source-device-route';
      if (map.getSource(sourceId) && state.isRouteVisible) {
        map.getSource(sourceId).setData({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: state.snappedHistoryCoords
          }
        });
      }
    }
  } catch (err) {
    console.debug('Snap to sidewalks peatonal fallback:', err);
  } finally {
    state._snapRouteInFlight = false;
  }
}

function fitRouteBounds() {
  if (!state.historyPoints || state.historyPoints.length < 2) return;
  const coords = state.snappedHistoryCoords || state.historyPoints.map(p => [p.longitude, p.latitude]);
  const bounds = coords.reduce((b, coord) => {
    return b.extend(coord);
  }, new maplibregl.LngLatBounds(coords[0], coords[0]));

  map.fitBounds(bounds, {
    padding: { top: 90, bottom: 220, left: 50, right: 50 },
    pitch: state.currentStyleKey === 'liberty' ? 40 : 0,
    duration: 1500
  });
}

/* =========================================================================
   6.1. GESTIÓN INTEGRAL DE RECORRIDOS (TRIPS LIFE360) Y MINI-MAPAS SVG
   ========================================================================= */

const TRIP_PALETTE = ['#2563eb', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4'];

function getTripVehicleMode(trip) {
  if (!trip) return 'walk';
  if (state.tripModeOverrides && state.tripModeOverrides[trip.trip_id]) {
    return state.tripModeOverrides[trip.trip_id];
  }
  const devId = state.activeDeviceId || 'default';
  try {
    const saved = localStorage.getItem(`vigia_trip_mode_${devId}_${trip.trip_id}`);
    if (saved && (saved === 'bus' || saved === 'car' || saved === 'walk')) {
      return saved;
    }
  } catch (_) {}

  const title = (trip.title || '').toLowerCase();
  const orig = (trip.origin_name || '').toLowerCase();
  const dest = (trip.destination_name || '').toLowerCase();

  const hasBusKeyword = title.includes('autobús') || title.includes('autobus') || title.includes('bus') || orig.includes('bus') || dest.includes('bus');
  if (hasBusKeyword) return 'bus';

  let isWeekend = false;
  try {
    if (trip.start_time) {
      const dt = new Date(trip.start_time);
      const day = dt.getDay();
      isWeekend = (day === 0 || day === 6);
    }
  } catch (_) {}
  if (!trip.start_time) {
    const nowDay = new Date().getDay();
    isWeekend = (nowDay === 0 || nowDay === 6);
  }

  if (isWeekend) {
    if (trip.max_speed_kmh && trip.max_speed_kmh >= 20.0) return 'car';
    return 'walk';
  }

  const hasSchoolKeyword = title.includes('escolar') || orig.includes('colegio') || dest.includes('colegio') || orig.includes('cole') || dest.includes('cole');
  if (hasSchoolKeyword && trip.max_speed_kmh && trip.max_speed_kmh >= 18.0) {
    return 'bus';
  }

  if (trip.max_speed_kmh && trip.max_speed_kmh >= 26.0) {
    return 'car';
  }

  return 'walk';
}

function getTripRouteCoordinates(trip) {
  if (!trip || !trip.points) return [];
  return trip.points.map(p => [p.latitude, p.longitude]);
}

function formatTimeShort(isoString) {
  return formatMadridTime(isoString, false);
}

function formatStopBadgeText(secOrMin, isSec = false) {
  const sec = isSec ? secOrMin : (typeof secOrMin === 'number' ? secOrMin * 60 : 0);
  if (!sec || sec < 30) return '<30s';
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (min < 5 && remSec >= 15) return `${min}m ${remSec}s`;
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatStopDuration(secOrMin, isSec = false) {
  const sec = isSec ? secOrMin : (typeof secOrMin === 'number' ? secOrMin * 60 : 0);
  if (!sec || sec < 30) return 'menos de 30 seg';
  if (sec < 60) return `${sec} seg`;
  const min = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (min < 5 && remSec >= 10) return `${min} min ${remSec} seg`;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
}

function findLocationNameForCoords(lat, lng) {
  if (state.geofences && state.geofences.size > 0) {
    for (const gf of state.geofences.values()) {
      if (typeof isPointInGeofence === 'function') {
        if (isPointInGeofence(lat, lng, gf, 15)) return gf.name;
      } else {
        const d = calculateHaversineDistance(lat, lng, gf.latitude, gf.longitude);
        if (d <= (gf.radius_meters || 80) + 15) return gf.name;
      }
    }
  }
  return null;
}

function detectRouteStops(points, minStopSeconds = 30, maxRadiusMeters = 35) {
  if (!Array.isArray(points) || points.length < 2) return [];

  const validPts = [];
  for (let k = 0; k < points.length; k++) {
    const pt = points[k];
    if (pt && typeof pt.latitude === 'number' && typeof pt.longitude === 'number' && pt.timestamp) {
      const ms = new Date(pt.timestamp).getTime();
      if (!isNaN(ms)) {
        validPts.push({
          latitude: pt.latitude,
          longitude: pt.longitude,
          timestamp: pt.timestamp,
          _ms: ms,
          speed: typeof pt.speed === 'number' ? pt.speed : null,
        });
      }
    }
  }

  if (validPts.length < 2) return [];

  const totalPoints = validPts.length;
  const pStart = validPts[0];
  const pEnd = validPts[totalPoints - 1];
  const stops = [];

  let i = 0;
  while (i < totalPoints - 1) {
    const ptA = validPts[i];
    let j = i + 1;
    let clusterPoints = [ptA];

    while (j < totalPoints) {
      const ptB = validPts[j];
      const distFromStart = calculateHaversineDistance(ptA.latitude, ptA.longitude, ptB.latitude, ptB.longitude);
      if (distFromStart > maxRadiusMeters) {
        break;
      }
      clusterPoints.push(ptB);
      j++;
    }

    const lastIdx = j - 1;
    const ptLast = validPts[lastIdx];
    const durationMs = ptLast._ms - ptA._ms;
    const durationSec = Math.round(durationMs / 1000);

    if (durationSec >= minStopSeconds && clusterPoints.length >= 2) {
      const durMin = Math.round(durationSec / 60);

      const distToTripStart = calculateHaversineDistance(ptA.latitude, ptA.longitude, pStart.latitude, pStart.longitude);
      const distToTripEnd = calculateHaversineDistance(ptLast.latitude, ptLast.longitude, pEnd.latitude, pEnd.longitude);

      const isStartDep = (i === 0 || distToTripStart <= 25);
      const isEndArr = (lastIdx >= totalPoints - 2 || distToTripEnd <= 25);

      if (!isStartDep && !isEndArr) {
        let sumLat = 0, sumLng = 0;
        clusterPoints.forEach(p => { sumLat += p.latitude; sumLng += p.longitude; });
        const centerLat = sumLat / clusterPoints.length;
        const centerLng = sumLng / clusterPoints.length;

        const prevStop = stops.length > 0 ? stops[stops.length - 1] : null;
        const distToPrevStop = prevStop ? calculateHaversineDistance(centerLat, centerLng, prevStop.latitude, prevStop.longitude) : 999999;

        if (prevStop && distToPrevStop <= 45) {
          prevStop.durationSeconds += durationSec;
          prevStop.durationMinutes = Math.max(1, Math.round(prevStop.durationSeconds / 60));
          prevStop.endTime = ptLast.timestamp;
          prevStop.endLocal = formatTimeShort(ptLast.timestamp);
          prevStop.pointsCount += clusterPoints.length;
        } else {
          stops.push({
            latitude: centerLat,
            longitude: centerLng,
            durationSeconds: durationSec,
            durationMinutes: Math.max(1, durMin),
            startTime: ptA.timestamp,
            endTime: ptLast.timestamp,
            startLocal: formatTimeShort(ptA.timestamp),
            endLocal: formatTimeShort(ptLast.timestamp),
            pointsCount: clusterPoints.length,
            type: 'intermediate',
            locationName: findLocationNameForCoords(centerLat, centerLng),
          });
        }
      }
      i = j;
    } else {
      i++;
    }
  }

  return stops;
}

function generateRouteSvgThumbnail(coords, color = '#3b82f6', width = 320, height = 110, stops = []) {
  if (!coords || coords.length < 2) {
    return `<div class="w-full h-full flex items-center justify-center text-[#8A7B6B] text-xs">Sin coordenadas suficientes</div>`;
  }
  const pts = coords.map(p => Array.isArray(p) ? [p[0], p[1]] : [p.latitude, p.longitude]);

  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  pts.forEach(([lat, lng]) => {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  });

  let latSpan = maxLat - minLat;
  let lngSpan = maxLng - minLng;
  if (latSpan <= 0.00001) { minLat -= 0.001; maxLat += 0.001; latSpan = 0.002; }
  if (lngSpan <= 0.00001) { minLng -= 0.001; maxLng += 0.001; lngSpan = 0.002; }

  const midLat = (minLat + maxLat) / 2;
  const cosMidLat = Math.cos((midLat * Math.PI) / 180);

  const padX = 26;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const meterW = Math.max(lngSpan * cosMidLat, 0.0001);
  const meterH = Math.max(latSpan, 0.0001);
  const scale = Math.min(innerW / meterW, innerH / meterH);

  const offX = padX + (innerW - meterW * scale) / 2;
  const offY = padY + (innerH - meterH * scale) / 2;

  const project = (lat, lng) => {
    const mx = (lng - minLng) * cosMidLat;
    const my = maxLat - lat;
    const x = Math.round((offX + mx * scale) * 10) / 10;
    const y = Math.round((offY + my * scale) * 10) / 10;
    return [x, y];
  };

  const svgPts = pts.map(([lat, lng]) => project(lat, lng));
  const pathD = svgPts.reduce((acc, [x, y], i) => (i === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`), '');

  const [startX, startY] = svgPts[0];
  const [endX, endY] = svgPts[svgPts.length - 1];

  let stopsSvg = '';
  if (Array.isArray(stops) && stops.length > 0) {
    stops.forEach((s) => {
      if (typeof s.latitude === 'number' && typeof s.longitude === 'number') {
        const [sx, sy] = project(s.latitude, s.longitude);
        stopsSvg += `<circle cx="${sx}" cy="${sy}" r="3.5" fill="#f59e0b" stroke="#ffffff" stroke-width="1.2" />`;
      }
    });
  }

  const uniqueId = 'svg_' + Math.random().toString(36).substr(2, 7);

  return `
    <svg viewBox="0 0 ${width} ${height}" class="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad_${uniqueId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FAF7F2" />
          <stop offset="100%" stop-color="#F2EAE0" />
        </linearGradient>
        <filter id="glow_${uniqueId}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bgGrad_${uniqueId})" />
      <path d="M 0 ${Math.round(height * 0.35)} Q ${Math.round(width * 0.4)} ${Math.round(height * 0.25)} ${width} ${Math.round(height * 0.45)}" stroke="#D5C7B3" stroke-width="1.5" stroke-dasharray="4,4" fill="none" opacity="0.6"/>
      <path d="M 0 ${Math.round(height * 0.75)} Q ${Math.round(width * 0.6)} ${Math.round(height * 0.85)} ${width} ${Math.round(height * 0.65)}" stroke="#D5C7B3" stroke-width="1.5" stroke-dasharray="4,4" fill="none" opacity="0.6"/>
      <path d="M ${Math.round(width * 0.3)} 0 L ${Math.round(width * 0.25)} ${height}" stroke="#D5C7B3" stroke-width="1.2" fill="none" opacity="0.4"/>
      <path d="M ${Math.round(width * 0.75)} 0 L ${Math.round(width * 0.8)} ${height}" stroke="#D5C7B3" stroke-width="1.2" fill="none" opacity="0.4"/>
      <polygon points="12,10 65,15 55,45 15,40" fill="#10b981" fill-opacity="0.12" />
      <polygon points="${width - 70},${height - 40} ${width - 15},${height - 45} ${width - 20},${height - 10} ${width - 65},${height - 12}" fill="#10b981" fill-opacity="0.12" />

      <path d="${pathD}" fill="none" stroke="${color}" stroke-width="7" stroke-opacity="0.25" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${pathD}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow_${uniqueId})" />

      ${stopsSvg}

      <circle cx="${startX}" cy="${startY}" r="7" fill="none" stroke="#10b981" stroke-width="1.5" stroke-opacity="0.6" />
      <circle cx="${startX}" cy="${startY}" r="4" fill="#10b981" stroke="#ffffff" stroke-width="1.5" />

      <circle cx="${endX}" cy="${endY}" r="8" fill="none" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="2,2" stroke-opacity="0.8" />
      <circle cx="${endX}" cy="${endY}" r="4.5" fill="#ef4444" stroke="#ffffff" stroke-width="1.5" />
    </svg>
  `;
}

function generateMultiRoutesSvgThumbnail(trips, width = 320, height = 110) {
  if (!trips || !trips.length) return '';
  const allCoords = [];
  const tripPaths = [];

  trips.forEach((trip, idx) => {
    const latLngs = getTripRouteCoordinates(trip);
    if (latLngs && latLngs.length >= 2) {
      allCoords.push(...latLngs);
      tripPaths.push({
        color: TRIP_PALETTE[idx % TRIP_PALETTE.length],
        latLngs,
      });
    }
  });

  if (!allCoords.length) {
    return `<div class="w-full h-full flex items-center justify-center text-[#8A7B6B] text-xs">Sin trayectos para mostrar</div>`;
  }

  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  allCoords.forEach(([lat, lng]) => {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  });

  let latSpan = maxLat - minLat;
  let lngSpan = maxLng - minLng;
  if (latSpan <= 0.00001) { minLat -= 0.001; maxLat += 0.001; latSpan = 0.002; }
  if (lngSpan <= 0.00001) { minLng -= 0.001; maxLng += 0.001; lngSpan = 0.002; }

  const midLat = (minLat + maxLat) / 2;
  const cosMidLat = Math.cos((midLat * Math.PI) / 180);

  const padX = 26;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const meterW = Math.max(lngSpan * cosMidLat, 0.0001);
  const meterH = Math.max(latSpan, 0.0001);
  const scale = Math.min(innerW / meterW, innerH / meterH);

  const offX = padX + (innerW - meterW * scale) / 2;
  const offY = padY + (innerH - meterH * scale) / 2;

  const project = (lat, lng) => {
    const mx = (lng - minLng) * cosMidLat;
    const my = maxLat - lat;
    const x = Math.round((offX + mx * scale) * 10) / 10;
    const y = Math.round((offY + my * scale) * 10) / 10;
    return [x, y];
  };

  let pathsSvg = '';
  let markersSvg = '';

  tripPaths.forEach(({ color, latLngs }) => {
    const svgPts = latLngs.map(([lat, lng]) => project(lat, lng));
    const pathD = svgPts.reduce((acc, [x, y], i) => (i === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`), '');
    pathsSvg += `
      <path d="${pathD}" fill="none" stroke="${color}" stroke-width="5" stroke-opacity="0.25" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${pathD}" fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
    `;
    const [startX, startY] = svgPts[0];
    const [endX, endY] = svgPts[svgPts.length - 1];
    markersSvg += `
      <circle cx="${startX}" cy="${startY}" r="3" fill="#10b981" stroke="#ffffff" stroke-width="1" />
      <circle cx="${endX}" cy="${endY}" r="3.5" fill="${color}" stroke="#ffffff" stroke-width="1" />
    `;
  });

  const uniqueId = 'svg_multi_' + Math.random().toString(36).substr(2, 7);

  return `
    <svg viewBox="0 0 ${width} ${height}" class="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGradMulti_${uniqueId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FAF7F2" />
          <stop offset="100%" stop-color="#F2EAE0" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bgGradMulti_${uniqueId})" />
      <path d="M 0 ${Math.round(height * 0.4)} L ${width} ${Math.round(height * 0.4)}" stroke="#D5C7B3" stroke-width="1" stroke-dasharray="3,3" opacity="0.6"/>
      <path d="M 0 ${Math.round(height * 0.7)} L ${width} ${Math.round(height * 0.7)}" stroke="#D5C7B3" stroke-width="1" stroke-dasharray="3,3" opacity="0.6"/>
      <path d="M ${Math.round(width * 0.5)} 0 L ${Math.round(width * 0.5)} ${height}" stroke="#D5C7B3" stroke-width="1" opacity="0.5"/>
      ${pathsSvg}
      ${markersSvg}
    </svg>
  `;
}

function updateDropdownHeaderSummary(title, subtitle, icon = '🚗') {
  const elTitle = document.getElementById('tripsDropdownCurrentTitle');
  const elSub = document.getElementById('tripsDropdownCurrentSubtitle');
  const elIcon = document.getElementById('tripsDropdownCurrentIcon');
  if (elTitle) elTitle.textContent = title;
  if (elSub) elSub.textContent = subtitle;
  if (elIcon) elIcon.textContent = icon;
}

function updateDropdownHeaderSummaryForTripId(tripId) {
  const trips = state.deviceTrips || [];
  if (!trips.length) {
    updateDropdownHeaderSummary(window.t('trip_resting_summary_title', '🏠 En reposo hoy'), window.t('trip_resting_summary_sub', 'Sin desplazamientos'), '🏠');
    return;
  }
  if (tripId === 'all') {
    let totalDistM = 0;
    trips.forEach(t => totalDistM += (t.distance_meters || 0));
    const firstTime = trips[0].start_time_local || '';
    const lastTime = trips[trips.length - 1].end_time_local || '';
    updateDropdownHeaderSummary(
      `${window.t('trip_all_header_title', '🎨 Todos los recorridos')} (${trips.length})`,
      `${(totalDistM / 1000).toFixed(1)} km ${window.t('trip_total_suffix', 'total')} · ${firstTime}-${lastTime}`,
      '🎨'
    );
    return;
  }
  const t = trips.find(x => String(x.trip_id) === String(tripId));
  if (t) {
    const mode = getTripVehicleMode(t);
    let icon = mode === 'car' ? '🚗' : (mode === 'bus' ? '🚌' : '🚶');
    if (t.title && (t.title.toLowerCase().includes('panader') || t.title.toLowerCase().includes('pan'))) {
      icon = '🥖';
    }
    const km = (t.distance_meters / 1000).toFixed(1);
    const modeTitle = mode === 'car' ? 'Coche' : (mode === 'bus' ? 'Autobús' : 'A pie');
    updateDropdownHeaderSummary(
      `${icon} ${km} km ${modeTitle}`,
      `${t.start_time_local} - ${t.end_time_local} (${t.duration_minutes || 1} min)`,
      icon
    );
  }
}

function highlightTripCard(tripId) {
  state.selectedTripId = tripId;
  const cards = document.querySelectorAll('#tripsCardsList .trip-card');
  cards.forEach(c => {
    const isTarget = c.dataset.tripId === String(tripId);
    if (isTarget) {
      c.classList.add('border-blue-500', 'ring-2', 'ring-blue-500/40', 'bg-[#FFFDF9]', 'shadow-lg');
      c.classList.remove('bg-[#FAF7F2]', 'border-[#E6DDD0]');
      const actions = c.querySelector('.trip-card-actions');
      if (actions) actions.classList.remove('hidden');
      try { c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
    } else {
      c.classList.remove('border-blue-500', 'ring-2', 'ring-blue-500/40', 'bg-[#FFFDF9]', 'shadow-lg');
      c.classList.add('bg-[#FAF7F2]', 'border-[#E6DDD0]');
      const actions = c.querySelector('.trip-card-actions');
      if (actions) actions.classList.add('hidden');
    }
  });

  updateDropdownHeaderSummaryForTripId(tripId);
}

function createTripCardElement(trip, idx, selectedTripId) {
  const tripIdStr = String(trip.trip_id);
  const isSelected = String(selectedTripId) === tripIdStr;
  const card = document.createElement('div');
  card.id = `trip-card-${tripIdStr}`;
  card.dataset.tripId = tripIdStr;
  card.className = `trip-card rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden p-3 select-none ${
    isSelected
      ? 'border-blue-500 ring-2 ring-blue-500/40 bg-[#FFFDF9] shadow-lg'
      : 'bg-[#FAF7F2] hover:bg-[#FFFDF9] border-[#E6DDD0] hover:border-blue-500/50 shadow-sm'
  }`;

  const km = (trip.distance_meters / 1000).toFixed(1);
  const durationMin = trip.duration_minutes || 1;
  const vehMode = getTripVehicleMode(trip);
  const isCar = vehMode === 'car';
  const isBus = vehMode === 'bus';

  let icon = isCar ? '🚗' : (isBus ? '🚌' : '🚶');
  if (trip.title && (trip.title.toLowerCase().includes('panader') || trip.title.toLowerCase().includes('pan'))) {
    icon = '🥖';
  }

  const modeTitle = isCar ? window.t('trip_mode_car', 'Coche') : (isBus ? window.t('trip_mode_bus', 'Autobús') : window.t('trip_mode_walk', 'A pie'));
  const titleText = `${km} km ${modeTitle}`;
  const maxSpeed = trip.max_speed_kmh ? Math.round(trip.max_speed_kmh) : 0;
  const tripStops = detectRouteStops(trip.points || []);
  const stopsCount = tripStops.length;
  const isSnapped = Boolean(trip.snapped_waypoints && trip.snapped_waypoints.length >= 2);
  const isThisTripActive = Boolean(trip.is_active);
  const isLast = idx === (state.deviceTrips ? state.deviceTrips.length - 1 : -1);

  const latLngs = getTripRouteCoordinates(trip);
  const tripColor = TRIP_PALETTE[idx % TRIP_PALETTE.length] || (isBus ? '#f59e0b' : (isCar ? '#2563eb' : '#10b981'));
  const svgThumbnail = generateRouteSvgThumbnail(latLngs, tripColor, 320, 110, tripStops);

  card.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center space-x-2.5 truncate">
        <div class="w-10 h-10 rounded-full bg-[#FFFDF9] border border-[#D5C7B3] flex items-center justify-center text-lg flex-shrink-0 shadow-sm">
          ${icon}
        </div>
        <div class="truncate">
          <div class="text-xs sm:text-sm font-bold text-[#2C251E] truncate flex items-center gap-1.5">
            <span>${titleText}</span>
            ${isThisTripActive ? `<span class="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[9px] border border-emerald-300 animate-pulse">${window.t('trip_in_progress', 'En curso')}</span>` : ''}
            ${!isThisTripActive && isLast ? `<span class="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 font-bold text-[9px] border border-amber-300">${window.t('trip_last', 'Último')}</span>` : ''}
          </div>
          <div class="text-[11px] text-[#6B5E4E] font-medium truncate">
            ${trip.start_time_local} - ${trip.end_time_local} (${durationMin} min)
          </div>
        </div>
      </div>
      <div class="trip-badge-container flex items-center gap-1 flex-shrink-0">
        ${isSnapped ? `<span class="badge-snapped px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 font-semibold text-[9px] border border-sky-300" title="${window.t('trip_snapped', 'Ajustado a calles')}">${window.t('trip_snapped', '🛣️ Callejero')}</span>` : ''}
      </div>
    </div>

    <div class="trip-card-thumbnail w-full h-28 sm:h-32 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#E6DDD0] relative shadow-inner my-2.5 pointer-events-none">
      ${svgThumbnail}
    </div>

    <div class="grid grid-cols-2 gap-2 text-center pt-1.5 border-t border-[#E6DDD0] text-xs">
      <div class="bg-[#FFFDF9] rounded-lg p-1.5 border border-[#E6DDD0]">
        <div class="text-sm font-bold text-[#2C251E]">${maxSpeed} km/h</div>
        <div class="text-[9px] uppercase font-semibold tracking-wider text-[#8A7B6B]">${window.t('trip_max_speed', 'Vel. Máx')}</div>
      </div>
      <div class="bg-[#FFFDF9] rounded-lg p-1.5 border border-[#E6DDD0]">
        <div class="text-sm font-bold text-[#2C251E]">${stopsCount}</div>
        <div class="text-[9px] uppercase font-semibold tracking-wider text-[#8A7B6B]">${stopsCount === 1 ? window.t('trip_stop_single', 'Parada (>30s)') : window.t('trip_stop_multi', 'Paradas (>30s)')}</div>
      </div>
    </div>

    <div class="trip-card-actions ${isSelected ? '' : 'hidden'} pt-2.5 mt-2 border-t border-[#E6DDD0] space-y-2">
      <div class="flex items-center justify-between text-[11px]">
        <span class="text-[#6B5E4E] font-medium">${window.t('trip_mode_lbl', 'Modo transporte:')}</span>
        <div class="flex items-center gap-1 bg-[#FAF7F2] p-0.5 rounded-lg border border-[#D5C7B3]">
          <button type="button" class="btn-trip-mode px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'car' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}" data-mode="car">🚗 ${window.t('trip_mode_car', 'Coche')}</button>
          <button type="button" class="btn-trip-mode px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'bus' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}" data-mode="bus">🚌 ${window.t('trip_mode_bus', 'Bus')}</button>
          <button type="button" class="btn-trip-mode px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'walk' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}" data-mode="walk">🚶 ${window.t('trip_mode_walk', 'A pie')}</button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-1.5">
        <button type="button" class="btn-trip-save-walk py-1.5 px-2 bg-emerald-700/80 hover:bg-emerald-600 active:bg-emerald-800 text-white font-semibold text-[11px] rounded-lg transition flex items-center justify-center gap-1 shadow-sm cursor-pointer" title="Guardar como ruta a pie supervisada">
          <span>🚶</span>
          <span>${window.t('trip_save_walk', 'Ruta a pie')}</span>
        </button>
        <button type="button" class="btn-trip-save-bus py-1.5 px-2 bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-semibold text-[11px] rounded-lg transition flex items-center justify-center gap-1 shadow-sm cursor-pointer" title="Guardar como ruta de autobús escolar">
          <span>🚌</span>
          <span>${window.t('trip_save_bus', 'Autobús Escolar')}</span>
        </button>
      </div>

      ${stopsCount > 0 ? `
        <div class="pt-1 text-[10px] space-y-1">
          <div class="text-amber-800 font-bold uppercase tracking-wider flex items-center justify-between">
            <span>⏱️ Paradas en trayecto >30s (${stopsCount}):</span>
          </div>
          <div class="flex flex-wrap gap-1">
            ${tripStops.map(s => {
              const sSec = s.durationSeconds || (s.durationMinutes ? s.durationMinutes * 60 : 30);
              const sText = formatStopDuration(sSec, true);
              return `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-mono">⏱️ ${escapeHtml(sText)} (${escapeHtml(s.startLocal || 'Parada')})</span>`;
            }).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;

  card.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    state.userExplicitlySelectedTrip = true;
    renderTripOn3DMap(tripIdStr, true);
    minimizeTripsMenuOnRouteSelect(trip);
  });

  const modeBtns = card.querySelectorAll('.btn-trip-mode');
  modeBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mode = btn.dataset.mode;
      state.tripModeOverrides[trip.trip_id] = mode;
      const devId = state.activeDeviceId || 'default';
      try {
        localStorage.setItem(`vigia_trip_mode_${devId}_${trip.trip_id}`, mode);
      } catch (_) {}
      renderTripCardsList(state.deviceTrips, tripIdStr);
      renderTripOn3DMap(tripIdStr);
    });
  });

  const saveWalkBtn = card.querySelector('.btn-trip-save-walk');
  if (saveWalkBtn) {
    saveWalkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSaveRouteModalFromTrip(trip, 'pedestrian');
    });
  }

  const saveBusBtn = card.querySelector('.btn-trip-save-bus');
  if (saveBusBtn) {
    saveBusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSaveRouteModalFromTrip(trip, 'school');
    });
  }

  return card;
}

function renderTripCardsList(trips, selectedTripId = 'all') {
  const container = document.getElementById('tripsCardsList');
  if (!container) return;
  container.innerHTML = '';

  const badgeDetected = document.getElementById('tripsDetectedCountBadge');
  const badgeDropdown = document.getElementById('tripsDropdownCountBadge');
  const badgePanel = document.getElementById('tripsCountBadge');

  const count = trips ? trips.length : 0;
  if (badgeDetected) badgeDetected.textContent = `${count} ${count === 1 ? window.t('trip_singular', 'viaje') : window.t('trip_plural', 'viajes')}`;
  if (badgeDropdown) badgeDropdown.textContent = String(count);
  if (badgePanel) badgePanel.textContent = String(count);

  if (!trips || trips.length === 0) {
    container.innerHTML = `
      <div class="p-4 rounded-2xl bg-[#FFFDF9] border border-[#E6DDD0] text-center space-y-2 select-none shadow-sm">
        <div class="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-2xl mx-auto border border-blue-300">
          🏠
        </div>
        <div class="font-bold text-sm text-[#2C251E]">${window.t('trip_resting', 'Dispositivo en reposo')}</div>
        <div class="text-xs text-[#6B5E4E]">${window.t('trip_resting_desc', 'Sin desplazamientos detectados hoy para este dispositivo.')}</div>
      </div>
    `;
    updateDropdownHeaderSummary(window.t('trip_resting_summary_title', '🏠 En reposo hoy'), window.t('trip_resting_summary_sub', 'Sin desplazamientos'), '🏠');
    return;
  }

  if (trips.length >= 1) {
    const allCard = document.createElement('div');
    allCard.id = 'trip-card-all';
    allCard.dataset.tripId = 'all';
    const isSelected = selectedTripId === 'all';
    allCard.className = `trip-card rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden p-3 select-none ${
      isSelected
        ? 'border-blue-500 ring-2 ring-blue-500/40 bg-[#FFFDF9] shadow-lg'
        : 'bg-[#FAF7F2] hover:bg-[#FFFDF9] border-[#E6DDD0] hover:border-blue-500/50 shadow-sm'
    }`;

    let totalDistMeters = 0;
    let totalDurationMin = 0;
    let totalStopsCount = 0;
    trips.forEach((t) => {
      totalDistMeters += (t.distance_meters || 0);
      totalDurationMin += (t.duration_minutes || 0);
      const s = detectRouteStops(t.points || []);
      totalStopsCount += s.length;
    });
    const totalKm = (totalDistMeters / 1000).toFixed(1);
    const multiSvg = generateMultiRoutesSvgThumbnail(trips, 320, 110);

    allCard.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center space-x-2.5 truncate">
          <div class="w-10 h-10 rounded-full bg-blue-100 border border-blue-300 flex items-center justify-center text-lg flex-shrink-0 shadow-sm">
            🎨
          </div>
          <div class="truncate">
            <div class="text-xs sm:text-sm font-bold text-[#2C251E] truncate flex items-center gap-1.5">
              <span>${totalKm} km · ${trips.length} ${window.t('trip_plural_cap', 'Recorridos')}</span>
            </div>
            <div class="text-[11px] text-[#6B5E4E] font-medium truncate">
              ${trips[0].start_time_local} - ${trips[trips.length - 1].end_time_local} (${totalDurationMin} min ${window.t('trip_total_suffix', 'total')})
            </div>
          </div>
        </div>
        <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] border border-blue-300 flex-shrink-0">
          ${window.t('trip_global_view', 'Vista global')}
        </span>
      </div>

      <div class="w-full h-28 sm:h-32 rounded-xl overflow-hidden bg-[#FAF7F2] border border-[#E6DDD0] relative shadow-inner my-2.5 pointer-events-none">
        ${multiSvg}
      </div>

      <div class="grid grid-cols-2 gap-2 text-center pt-1.5 border-t border-[#E6DDD0] text-xs">
        <div class="bg-[#FFFDF9] rounded-lg p-1.5 border border-[#E6DDD0]">
          <div class="text-sm font-bold text-[#2C251E]">${totalKm} km</div>
          <div class="text-[9px] uppercase font-semibold tracking-wider text-[#8A7B6B]">${window.t('trip_total_dist', 'Distancia total')}</div>
        </div>
        <div class="bg-[#FFFDF9] rounded-lg p-1.5 border border-[#E6DDD0]">
          <div class="text-sm font-bold text-[#2C251E]">${totalStopsCount}</div>
          <div class="text-[9px] uppercase font-semibold tracking-wider text-[#8A7B6B]">${window.t('trip_accum_stops', 'Paradas acumuladas')}</div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 pt-2 flex-wrap text-[10px]">
        ${trips.map((t, i) => {
          const c = TRIP_PALETTE[i % TRIP_PALETTE.length];
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FFFDF9] border border-[#D5C7B3] text-[#54483B] font-medium truncate max-w-[120px]"><span class="w-2 h-2 rounded-full flex-shrink-0" style="background-color: ${c}"></span><span class="truncate">${escapeHtml(t.title || '')}</span></span>`;
        }).join('')}
      </div>
    `;

    allCard.addEventListener('click', () => {
      state.userExplicitlySelectedTrip = false;
      renderTripOn3DMap('all', true);
      minimizeTripsMenuOnRouteSelect(null);
    });

    container.appendChild(allCard);
  }

  trips.forEach((trip, idx) => {
    const card = createTripCardElement(trip, idx, selectedTripId);
    container.appendChild(card);
  });

  highlightTripCard(selectedTripId);
}

function renderStopsListInCard(stops) {
  const section = document.getElementById('tripStopsSection');
  const list = document.getElementById('tripStopsList');
  const badge = document.getElementById('tripStopsCountBadge');
  if (!section || !list) return;

  list.innerHTML = '';
  if (!stops || stops.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  if (badge) badge.textContent = String(stops.length);

  stops.forEach(stop => {
    const durSec = stop.durationSeconds || (stop.durationMinutes ? stop.durationMinutes * 60 : 30);
    const durLabel = formatStopBadgeText(durSec, true);
    const placeName = stop.locationName ? ` · ${stop.locationName}` : '';

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[10px] font-semibold flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-sm';
    chip.title = `Toca para enfocar la parada de ${formatStopDuration(stop.durationMinutes)} (${stop.startLocal} - ${stop.endLocal})${placeName}`;
    chip.innerHTML = `<span>⏱️</span> <span>${durLabel}</span> <span class="text-[#6B5E4E] font-mono text-[9px]">(${stop.startLocal})</span>`;

    chip.addEventListener('click', () => {
      map.flyTo({
        center: [stop.longitude, stop.latitude],
        zoom: Math.max(map.getZoom(), 17),
        pitch: 50,
        duration: 800
      });
    });

    list.appendChild(chip);
  });
}

function ensureRouteLayers() {
  const sourceId = 'source-device-route';
  const glowLayerId = 'layer-route-glow';
  const coreLayerId = 'layer-route-core';
  const hitboxLayerId = 'layer-route-hitbox';

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    });
  }

  if (!map.getLayer(glowLayerId)) {
    map.addLayer({
      id: glowLayerId,
      type: 'line',
      source: sourceId,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
        'visibility': 'visible'
      },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#0284c7'],
        'line-width': 8,
        'line-opacity': 0.45,
        'line-blur': 3
      }
    });
  } else {
    map.setLayoutProperty(glowLayerId, 'visibility', 'visible');
    map.setPaintProperty(glowLayerId, 'line-color', ['coalesce', ['get', 'color'], '#0284c7']);
  }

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
        'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
        'line-width': 4.5,
        'line-opacity': 0.95
      }
    });
  } else {
    map.setLayoutProperty(coreLayerId, 'visibility', 'visible');
    map.setPaintProperty(coreLayerId, 'line-color', ['coalesce', ['get', 'color'], '#38bdf8']);
  }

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
        'line-color': '#38bdf8',
        'line-width': 28,
        'line-opacity': 0.001
      }
    });

    map.on('mouseenter', hitboxLayerId, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', hitboxLayerId, () => { map.getCanvas().style.cursor = ''; });
    map.on('click', hitboxLayerId, (e) => {
      if (e.features && e.features[0] && e.features[0].properties && e.features[0].properties.trip_id) {
        const tid = e.features[0].properties.trip_id;
        state.userExplicitlySelectedTrip = true;
        renderTripOn3DMap(tid, true);
      }
      handleRouteClickOnMap(e);
    });
  } else {
    map.setLayoutProperty(hitboxLayerId, 'visibility', 'visible');
  }
}

function minimizeTripsMenuOnRouteSelect(trip = null) {
  hapticFeedback();
  const panel = document.getElementById('tripsControlPanel');
  const pill = document.getElementById('tripsMobilePill');
  if (panel) panel.classList.add('hidden');
  if (pill) {
    pill.classList.remove('hidden');
    const pillText = document.getElementById('tripsMobilePillText');
    if (pillText) {
      if (trip && trip.start_time_local) {
        const km = ((trip.distance_meters || 0) / 1000).toFixed(1);
        pillText.textContent = `🗺️ Ruta ${trip.start_time_local}-${trip.end_time_local} (${km} km) 🔼`;
      } else {
        const count = state.deviceTrips ? state.deviceTrips.length : 0;
        pillText.textContent = `🗺️ Recorridos (${count}) 🔼`;
      }
    }
  }
  if (typeof collapseBottomSheet === 'function') {
    try { collapseBottomSheet(); } catch (_) {}
  }
}
window.minimizeTripsMenuOnRouteSelect = minimizeTripsMenuOnRouteSelect;

function renderTripOn3DMap(tripId, fromUserSelect = false) {
  if (!map) return;
  const trips = state.deviceTrips || [];
  if (!trips.length) return;

  const styleReady = Boolean(
    map.isStyleLoaded() ||
    (map.style && (map.style._loaded || (typeof map.getStyle === 'function' && map.getStyle())))
  );

  if (!styleReady) {
    if (!window._tripRenderPending) {
      window._tripRenderPending = true;
      const retry = () => {
        window._tripRenderPending = false;
        renderTripOn3DMap(tripId, fromUserSelect);
      };
      map.once('idle', retry);
      map.once('style.load', retry);
      setTimeout(retry, 350);
    }
    return;
  }
  window._tripRenderPending = false;

  state.isRouteVisible = true;
  highlightTripCard(tripId);

  if (state.routeStartMarker) {
    try { state.routeStartMarker.remove(); } catch (_) {}
    state.routeStartMarker = null;
  }
  if (state.routeMarkers && state.routeMarkers.length) {
    state.routeMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
    state.routeMarkers = [];
  }
  if (state.routeClickPopup) {
    try { state.routeClickPopup.remove(); } catch (_) {}
    state.routeClickPopup = null;
  }

  ensureRouteLayers();

  const detailsCard = document.getElementById('tripDetailsCard');

  if (tripId === 'all' || !state.userExplicitlySelectedTrip) {
    const features = [];
    const allCoordsLngLat = [];
    const allStops = [];
    let totalDistM = 0;
    let totalDurMin = 0;

    trips.forEach((trip, idx) => {
      const color = TRIP_PALETTE[idx % TRIP_PALETTE.length];
      const latLngs = getTripRouteCoordinates(trip);
      if (latLngs.length < 2) return;

      totalDistM += (trip.distance_meters || 0);
      totalDurMin += (trip.duration_minutes || 0);

      const lngLats = latLngs.map(p => [p[1], p[0]]);
      allCoordsLngLat.push(...lngLats);

      features.push({
        type: 'Feature',
        properties: {
          color: color,
          trip_id: String(trip.trip_id),
          title: trip.title || `Recorrido ${idx + 1}`
        },
        geometry: {
          type: 'LineString',
          coordinates: lngLats
        }
      });

      const intraStops = detectRouteStops(trip.points || []);
      intraStops.forEach(s => {
        allStops.push(s);
      });
    });

    const source = map.getSource('source-device-route');
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: features
      });
    }

    if (fromUserSelect && allCoordsLngLat.length >= 2) {
      const bounds = allCoordsLngLat.reduce((b, coord) => b.extend(coord), new maplibregl.LngLatBounds(allCoordsLngLat[0], allCoordsLngLat[0]));
      map.fitBounds(bounds, {
        padding: { top: 90, bottom: 220, left: 60, right: 60 },
        pitch: state.currentStyleKey === 'liberty' ? 40 : 0,
        duration: 1200
      });
    }

    updateDropdownHeaderSummaryForTripId('all');
    renderStopsListInCard(allStops);

    if (detailsCard) {
      detailsCard.classList.remove('hidden');
      const origDestIcon = document.getElementById('tripOriginDestIcon');
      const origDestText = document.getElementById('tripOriginDestText');
      const timeRange = document.getElementById('tripTimeRangeText');
      const distEl = document.getElementById('tripDistanceText');
      const durEl = document.getElementById('tripDurationText');
      if (origDestIcon) origDestIcon.textContent = '🎨';
      if (origDestText) origDestText.textContent = `Todas las rutas de hoy (${trips.length})`;
      if (timeRange) timeRange.textContent = `${trips[0].start_time_local} - ${trips[trips.length - 1].end_time_local}`;
      if (distEl) distEl.textContent = `${(totalDistM / 1000).toFixed(1)} km`;
      if (durEl) durEl.textContent = `${totalDurMin} min`;
    }

    if (trips.length > 0 && trips[0].points) {
      window._viewedTripWaypoints = trips[0].points.map(p => [p.latitude, p.longitude]);
      window._viewedTripDistanceText = `${(totalDistM / 1000).toFixed(1)} km`;
    }

  } else {
    const trip = trips.find(x => String(x.trip_id) === String(tripId));
    if (!trip) return;

    const tripIdx = trips.findIndex(x => String(x.trip_id) === String(tripId));
    const vehMode = getTripVehicleMode(trip);
    const tripColor = TRIP_PALETTE[tripIdx % TRIP_PALETTE.length] || (vehMode === 'bus' ? '#f59e0b' : (vehMode === 'car' ? '#2563eb' : '#10b981'));

    const latLngs = getTripRouteCoordinates(trip);
    if (latLngs.length < 2) return;
    const lngLats = latLngs.map(p => [p[1], p[0]]);

    const source = map.getSource('source-device-route');
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          properties: {
            color: tripColor,
            trip_id: String(trip.trip_id),
            title: trip.title
          },
          geometry: {
            type: 'LineString',
            coordinates: lngLats
          }
        }]
      });
    }

    const startEl = document.createElement('div');
    startEl.className = 'glass-hud px-2 py-0.5 rounded-full text-[9px] font-bold text-emerald-800 border border-emerald-500/50 shadow flex items-center gap-1 select-none';
    startEl.innerHTML = `<span>🚩</span> <span>Salida: ${escapeHtml(trip.start_time_local || '')}</span>`;
    const sm = new maplibregl.Marker({ element: startEl, pitchAlignment: 'viewport' })
      .setLngLat(lngLats[0])
      .addTo(map);
    state.routeMarkers.push(sm);

    const icon = vehMode === 'car' ? '🚗' : (vehMode === 'bus' ? '🚌' : '🏁');
    const endEl = document.createElement('div');
    endEl.className = 'glass-hud px-2 py-0.5 rounded-full text-[9px] font-bold text-[#2C251E] border shadow flex items-center gap-1 select-none';
    endEl.style.borderColor = tripColor;
    endEl.innerHTML = `<span>${icon}</span> <span>${escapeHtml(trip.end_time_local || '')} (${escapeHtml(trip.title || '')})</span>`;
    const em = new maplibregl.Marker({ element: endEl, pitchAlignment: 'viewport' })
      .setLngLat(lngLats[lngLats.length - 1])
      .addTo(map);
    state.routeMarkers.push(em);

    const intraStops = detectRouteStops(trip.points || []);
    intraStops.forEach(s => {
      const stopEl = document.createElement('div');
      stopEl.className = 'glass-hud px-1.5 py-0.5 rounded-full text-[9px] font-bold text-amber-800 border border-amber-500/50 shadow flex items-center gap-1 select-none cursor-pointer';
      stopEl.innerHTML = `<span>⏱️</span> <span>${formatStopDuration(s.durationSeconds || s.durationMinutes * 60, true)}</span>`;
      stopEl.onclick = () => {
        map.flyTo({ center: [s.longitude, s.latitude], zoom: 17, pitch: 50, duration: 800 });
      };
      const stm = new maplibregl.Marker({ element: stopEl, pitchAlignment: 'viewport' })
        .setLngLat([s.longitude, s.latitude])
        .addTo(map);
      state.routeMarkers.push(stm);
    });

    renderStopsListInCard(intraStops);

    if (detailsCard) {
      detailsCard.classList.remove('hidden');
      const origDestIcon = document.getElementById('tripOriginDestIcon');
      const origDestText = document.getElementById('tripOriginDestText');
      const timeRange = document.getElementById('tripTimeRangeText');
      const distEl = document.getElementById('tripDistanceText');
      const durEl = document.getElementById('tripDurationText');
      const liveBadge = document.getElementById('tripLiveBadge');
      if (origDestIcon) origDestIcon.textContent = icon;
      if (origDestText) origDestText.textContent = `${trip.title || 'Trayecto'}`;
      if (timeRange) timeRange.textContent = `${trip.start_time_local} - ${trip.end_time_local}`;
      const km = (trip.distance_meters / 1000).toFixed(1);
      if (distEl) distEl.textContent = `${km} km`;
      if (durEl) durEl.textContent = `${trip.duration_minutes || 1} min`;
      if (liveBadge) liveBadge.classList.toggle('hidden', !trip.is_active);

      const btnCar = document.getElementById('tripModeCarBtn');
      const btnBus = document.getElementById('tripModeBusBtn');
      const btnWalk = document.getElementById('tripModeWalkBtn');
      if (btnCar) btnCar.className = `trip-mode-btn px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'car' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}`;
      if (btnBus) btnBus.className = `trip-mode-btn px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'bus' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}`;
      if (btnWalk) btnWalk.className = `trip-mode-btn px-2 py-0.5 rounded text-[10px] font-semibold transition ${vehMode === 'walk' ? 'bg-blue-600 text-white shadow-sm' : 'text-[#6B5E4E] hover:text-[#2C251E]'}`;
    }

    if (fromUserSelect) {
      const bounds = lngLats.reduce((b, coord) => b.extend(coord), new maplibregl.LngLatBounds(lngLats[0], lngLats[0]));
      map.fitBounds(bounds, {
        padding: { top: 90, bottom: 220, left: 60, right: 60 },
        pitch: state.currentStyleKey === 'liberty' ? 45 : 0,
        duration: 1200
      });
    }

    updateDropdownHeaderSummaryForTripId(tripId);

    window._viewedTripWaypoints = latLngs;
    window._viewedTripDistanceText = `${(trip.distance_meters / 1000).toFixed(1)} km`;
  }
}

let _tripsReqSeq = 0;

async function loadDeviceTrips(deviceId, dateStr = null) {
  if (!deviceId) deviceId = state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : null);
  if (!deviceId) {
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
      injectDemoTourTrips();
    }
    return;
  }
  const reqSeq = ++_tripsReqSeq;
  const todayNow = getLocalDateStr();
  if (state.lastKnownTodayStr !== todayNow) {
    state.lastKnownTodayStr = todayNow;
    if (!dateStr) state.currentRouteDate = todayNow;
  }
  const targetDate = dateStr || state.currentRouteDate || todayNow;
  state.currentRouteDate = targetDate;

  const dateInp = document.getElementById('tripsPanelDateInput');
  if (dateInp) dateInp.value = targetDate;

  const devName = deviceId || 'Menor';
  const nameEl = document.getElementById('tripsDeviceName');
  if (nameEl) nameEl.textContent = devName;

  function buildTripsFromHistoryPoints(pts) {
    const cleaned = sanitizeHistoryPoints(pts);
    if (!Array.isArray(cleaned) || cleaned.length < 3) return [];
    const sorted = [...cleaned].filter(p => p && Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude)));
    if (sorted.length < 3) return [];
    const movingCount = sorted.filter(p => Number(p.speed_kmh !== undefined ? p.speed_kmh : (p.speed || 0)) >= 1.8).length;
    if (movingCount < 2 && sorted.length < 6) return [];
    let distAcc = 0;
    let maxSpd = 0;
    for (let i = 1; i < sorted.length; i++) {
      const d = calculateHaversineDistance(
        Number(sorted[i - 1].latitude), Number(sorted[i - 1].longitude),
        Number(sorted[i].latitude), Number(sorted[i].longitude)
      );
      if (d >= 2.0 && d <= 2500.0) distAcc += d;
      const sp = Number(sorted[i].speed || 0) * 3.6;
      if (sp > maxSpd && sp < 180) maxSpd = sp;
    }
    if (distAcc < 35.0) return [];
    const p0 = sorted[0];
    const pN = sorted[sorted.length - 1];
    const t0 = new Date(p0.timestamp).getTime();
    const tN = new Date(pN.timestamp).getTime();
    const durMin = Math.max(1.0, Number.isFinite(tN - t0) ? Math.abs(tN - t0) / 60000.0 : 5.0);
    const avgSpd = Math.min(130.0, (distAcc / 1000.0) / Math.max(durMin / 60.0, 0.01));
    if (maxSpd < avgSpd) maxSpd = avgSpd;
    const findGfName = (lat, lon, fallback) => {
      const matched = findLocationNameForCoords(lat, lon);
      if (matched) return matched;
      if (state.geofences && typeof state.geofences.values === 'function') {
        for (const g of state.geofences.values()) {
          if (g && g.latitude != null && g.longitude != null) {
            const dg = calculateHaversineDistance(lat, lon, Number(g.latitude), Number(g.longitude));
            if (dg <= (Number(g.radius_meters || 100) + 35)) return g.name || fallback;
          }
        }
      }
      return fallback;
    };
    const origName = findGfName(Number(p0.latitude), Number(p0.longitude), 'Punto de salida');
    const destName = findGfName(Number(pN.latitude), Number(pN.longitude), 'Destino');
    return [{
      trip_id: 1,
      title: `${origName} ➔ ${destName}`,
      origin_name: origName,
      destination_name: destName,
      start_time: p0.timestamp,
      end_time: pN.timestamp,
      start_time_local: formatMadridTime(p0.timestamp, false),
      end_time_local: formatMadridTime(pN.timestamp, false),
      duration_minutes: Math.round(durMin * 10) / 10,
      distance_meters: Math.round(distAcc * 10) / 10,
      max_speed_kmh: Math.round(maxSpd * 10) / 10,
      avg_speed_kmh: Math.round(avgSpd * 10) / 10,
      start_lat: Number(p0.latitude),
      start_lon: Number(p0.longitude),
      end_lat: Number(pN.latitude),
      end_lon: Number(pN.longitude),
      start_location_name: origName,
      end_location_name: destName,
      points_count: sorted.length,
      points: sorted.map(p => ({
        latitude: Number(p.latitude),
        longitude: Number(p.longitude),
        speed: Number(p.speed || 0),
        timestamp: p.timestamp,
        is_sos: Boolean(p.is_sos)
      }))
    }];
  }

  try {
    let serverTrips = [];
    try {
      let url = `/api/history/${encodeURIComponent(deviceId)}/trips?family_id=${encodeURIComponent(state.familyId)}&date=${encodeURIComponent(targetDate)}`;
      const res = await fetch(url, { credentials: 'include' });
      if (reqSeq !== _tripsReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;
      if (res.ok) {
        const trips = await res.json();
        if (reqSeq !== _tripsReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;
        if (Array.isArray(trips)) serverTrips = trips;
      }
    } catch (_) {}

    if (reqSeq !== _tripsReqSeq || (state.activeDeviceId && deviceId !== state.activeDeviceId)) return;

    let localTrips = [];
    try {
      if (window.VigiaNative && typeof window.VigiaNative.getLocalTripsJson === 'function') {
        let rawLocal = '';
        try {
          rawLocal = window.VigiaNative.getLocalTripsJson(deviceId, targetDate, state.familyId || '');
        } catch (_) {
          rawLocal = window.VigiaNative.getLocalTripsJson(deviceId, targetDate);
        }
        const parsedLocal = rawLocal ? JSON.parse(rawLocal) : [];
        if (Array.isArray(parsedLocal)) localTrips = parsedLocal;
      }
    } catch (_) {}

    const cleanLocalTrips = sanitizeDeviceTripsList(localTrips);
    const cleanServerTrips = sanitizeDeviceTripsList(serverTrips);
    state.deviceTrips = (cleanLocalTrips.length > cleanServerTrips.length) ? cleanLocalTrips : cleanServerTrips;

    if (state.deviceTrips.length === 0) {
      if (!state.historyPoints || state.historyPoints.length < 2) {
        await fetchHistory(deviceId, targetDate);
      }
      if (state.historyPoints && state.historyPoints.length >= 2) {
        state.deviceTrips = sanitizeDeviceTripsList(buildTripsFromHistoryPoints(state.historyPoints));
      }
    }

    if (state.deviceTrips.length === 0 && typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
      injectDemoTourTrips();
      return;
    }

    const hasExplicitSelection = Boolean(
      state.userExplicitlySelectedTrip &&
      state.selectedTripId &&
      state.selectedTripId !== 'all' &&
      state.deviceTrips.some(t => String(t.trip_id) === String(state.selectedTripId))
    );
    const defaultTripId = state.deviceTrips.length > 0
      ? (hasExplicitSelection ? String(state.selectedTripId) : 'all')
      : 'none';
    state.selectedTripId = defaultTripId;

    renderTripCardsList(state.deviceTrips, defaultTripId);

    const tripsPanelEl = document.getElementById('tripsControlPanel');
    const tripsPillEl = document.getElementById('tripsMobilePill');
    const isTripsUiOpen = Boolean(
      (tripsPanelEl && !tripsPanelEl.classList.contains('hidden')) ||
      (tripsPillEl && !tripsPillEl.classList.contains('hidden'))
    );

    if (state.deviceTrips.length > 0 && (isTripsUiOpen || hasExplicitSelection)) {
      renderTripOn3DMap(defaultTripId, false);
    } else {
      // Fuera del panel de Recorridos, delegar siempre en renderRouteOnMap para evitar colisión de capas
      if (state.historyPoints && state.historyPoints.length >= 2) {
        renderRouteOnMap();
      } else {
        const source = map.getSource('source-device-route');
        if (source) source.setData({ type: 'FeatureCollection', features: [] });
        if (state.routeStartMarker) { try { state.routeStartMarker.remove(); } catch (_) {} state.routeStartMarker = null; }
        if (state.routeMarkers) { state.routeMarkers.forEach(m => { try { m.remove(); } catch (_) {} }); state.routeMarkers = []; }
      }
      const detailsCard = document.getElementById('tripDetailsCard');
      if (detailsCard) detailsCard.classList.add('hidden');
    }
  } catch (err) {
    console.error('Error cargando recorridos del dispositivo:', err);
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
      injectDemoTourTrips();
      return;
    }
    state.deviceTrips = [];
    renderTripCardsList([], 'none');
  }
}

function openTripsControlPanel(dateStr = null) {
  hapticFeedback();
  const targetDevId = state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : null);
  if (!targetDevId && (typeof isVigiaTourActive === 'undefined' || !isVigiaTourActive)) {
    openNoDevicesLinkedModal();
    return;
  }
  const panel = document.getElementById('tripsControlPanel');
  if (panel) {
    panel.classList.remove('hidden');
    const pill = document.getElementById('tripsMobilePill');
    if (pill) pill.classList.add('hidden');
    const body = document.getElementById('tripsPanelBody');
    if (body) body.classList.remove('hidden');
  }
  loadDeviceTrips(targetDevId, dateStr);
}

function closeTripsControlPanel() {
  state.userExplicitlySelectedTrip = false;
  state.selectedTripId = 'all';
  const panel = document.getElementById('tripsControlPanel');
  if (panel) panel.classList.add('hidden');
  const pill = document.getElementById('tripsMobilePill');
  if (pill) pill.classList.add('hidden');

  if (state.routeMarkers && state.routeMarkers.length) {
    state.routeMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
    state.routeMarkers = [];
  }
  if (state.routeClickPopup) {
    try { state.routeClickPopup.remove(); } catch (_) {}
    state.routeClickPopup = null;
  }

  // Al cerrar el panel de viajes, mantener visible la ruta en tiempo real de hoy en el mapa principal
  state.isRouteVisible = true;
  const todayStr = getLocalDateStr();
  if (state.currentRouteDate !== todayStr && state.activeDeviceId) {
    state.currentRouteDate = todayStr;
    fetchHistory(state.activeDeviceId, todayStr);
  } else {
    renderRouteOnMap();
  }
}

function setupDraggableTripsPanel() {
  const panel = document.getElementById('tripsControlPanel');
  const header = document.getElementById('tripsPanelHeader');
  if (!panel || !header) return;

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let initialLeft = 0;
  let initialTop = 0;

  header.addEventListener('mousedown', (e) => {
    if (e.target.closest('input, button, select, a')) return;
    if (window.innerWidth < 768) return;

    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;

    const rect = panel.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;

    panel.style.left = `${initialLeft}px`;
    panel.style.top = `${initialTop}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.transform = 'none';
    panel.style.transition = 'none';
    panel.classList.add('ring-2', 'ring-blue-500/60', 'shadow-2xl');

    document.body.style.userSelect = 'none';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    const newLeft = Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, initialLeft + dx));
    const newTop = Math.max(8, Math.min(window.innerHeight - panel.offsetHeight - 8, initialTop + dy));

    panel.style.left = `${newLeft}px`;
    panel.style.top = `${newTop}px`;
  });

  window.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      panel.style.transition = '';
      panel.classList.remove('ring-2', 'ring-blue-500/60');
      document.body.style.userSelect = '';
    }
  });
}

function openSaveRouteModalFromTrip(trip, modeType = 'school') {
  if (!trip || !trip.points || trip.points.length < 2) {
    showToast('El trayecto no tiene suficientes coordenadas GPS.', 'warning');
    return;
  }
  const waypoints = trip.points.map(p => [p.latitude, p.longitude]);
  window._pendingTripWaypoints = waypoints;
  const km = (trip.distance_meters / 1000).toFixed(1);
  window._pendingTripDistanceText = `${km} km`;
  window._tempRouteOrigin = { lat: waypoints[0][0], lng: waypoints[0][1], name: trip.origin_name || 'Inicio' };
  window._tempRouteDest = { lat: waypoints[waypoints.length - 1][0], lng: waypoints[waypoints.length - 1][1], name: trip.destination_name || 'Destino' };

  openSaveRouteFromMapModal();

  selectSaveRouteType(modeType);

  const nameInp = document.getElementById('saveRouteFromMapName');
  if (nameInp) {
    const activeDevName = state.activeDeviceId || 'Menor';
    const prefix = modeType === 'school' ? 'Ruta Escolar' : (modeType === 'pedestrian' ? 'Ruta a Pie' : 'Ruta en Coche');
    nameInp.value = `${prefix} - ${trip.title || activeDevName}`;
  }
}

function initTripsPanelEventListeners() {
  const panel = document.getElementById('tripsControlPanel');
  const pill = document.getElementById('tripsMobilePill');
  const closeBtn = document.getElementById('closeTripsPanelBtn');
  const collapseBtn = document.getElementById('toggleCollapseTripsPanelBtn');
  const dragHandle = document.getElementById('tripsDragHandle');
  const dropdownHeader = document.getElementById('tripsDropdownHeader');
  const dateInp = document.getElementById('tripsPanelDateInput');

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      closeTripsControlPanel();
    });
  }

  if (collapseBtn) {
    collapseBtn.addEventListener('click', () => {
      hapticFeedback();
      if (panel) panel.classList.add('hidden');
      if (pill) {
        pill.classList.remove('hidden');
        const pillText = document.getElementById('tripsMobilePillText');
        if (pillText) {
          const count = state.deviceTrips ? state.deviceTrips.length : 0;
          pillText.textContent = `🗺️ Recorridos (${count}) 🔼`;
        }
      }
    });
  }

  if (pill) {
    pill.addEventListener('click', () => {
      hapticFeedback();
      if (panel) panel.classList.remove('hidden');
      pill.classList.add('hidden');
    });
  }

  if (dragHandle) {
    dragHandle.addEventListener('click', () => {
      if (collapseBtn) collapseBtn.click();
    });
  }

  if (dropdownHeader) {
    dropdownHeader.addEventListener('click', () => {
      hapticFeedback();
      const container = document.getElementById('tripsCardsListContainer');
      const chevron = document.getElementById('tripsDropdownChevron');
      if (container) {
        const isHidden = container.classList.contains('hidden');
        container.classList.toggle('hidden', !isHidden);
        if (chevron) {
          chevron.textContent = isHidden ? '🔽' : '▶️';
        }
      }
    });
  }

  if (dateInp) {
    dateInp.addEventListener('change', (e) => {
      loadDeviceTrips(state.activeDeviceId, e.target.value);
    });
  }

  const modeCar = document.getElementById('tripModeCarBtn');
  const modeBus = document.getElementById('tripModeBusBtn');
  const modeWalk = document.getElementById('tripModeWalkBtn');
  const saveWalk = document.getElementById('saveTripAsWalkRouteBtn');
  const saveBus = document.getElementById('saveTripAsBusRouteBtn');

  if (modeCar) {
    modeCar.addEventListener('click', () => {
      if (state.selectedTripId && state.selectedTripId !== 'all') {
        state.tripModeOverrides[state.selectedTripId] = 'car';
        renderTripCardsList(state.deviceTrips, state.selectedTripId);
        renderTripOn3DMap(state.selectedTripId);
      }
    });
  }
  if (modeBus) {
    modeBus.addEventListener('click', () => {
      if (state.selectedTripId && state.selectedTripId !== 'all') {
        state.tripModeOverrides[state.selectedTripId] = 'bus';
        renderTripCardsList(state.deviceTrips, state.selectedTripId);
        renderTripOn3DMap(state.selectedTripId);
      }
    });
  }
  if (modeWalk) {
    modeWalk.addEventListener('click', () => {
      if (state.selectedTripId && state.selectedTripId !== 'all') {
        state.tripModeOverrides[state.selectedTripId] = 'walk';
        renderTripCardsList(state.deviceTrips, state.selectedTripId);
        renderTripOn3DMap(state.selectedTripId);
      }
    });
  }

  if (saveWalk) {
    saveWalk.addEventListener('click', () => {
      const trip = (state.deviceTrips || []).find(t => String(t.trip_id) === String(state.selectedTripId));
      if (trip) openSaveRouteModalFromTrip(trip, 'pedestrian');
    });
  }
  if (saveBus) {
    saveBus.addEventListener('click', () => {
      const trip = (state.deviceTrips || []).find(t => String(t.trip_id) === String(state.selectedTripId));
      if (trip) openSaveRouteModalFromTrip(trip, 'school');
    });
  }

  setupDraggableTripsPanel();
}

// 7. EXPORTACIÓN A GPX Y REPRODUCCIÓN EN PANEL DE RUTAS
function exportTripsGpx() {
  if (!state.deviceTrips || state.deviceTrips.length === 0) {
    showToast('No hay recorridos cargados para exportar', 'warning');
    return;
  }
  const dateStr = state.currentRouteDate || new Date().toISOString().split('T')[0];
  const devName = state.activeDeviceId || 'menor';
  
  let gpx = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  gpx += `<gpx version="1.1" creator="Vigia 3D" xmlns="http://www.topografix.com/GPX/1/1">\n`;
  gpx += `  <metadata>\n    <name>Recorridos Vigia - ${devName} (${dateStr})</name>\n    <time>${new Date().toISOString()}</time>\n  </metadata>\n`;
  
  state.deviceTrips.forEach(trip => {
    const safeTitle = String(trip.title || 'Trayecto').replace(/[<>&'"]/g, '');
    gpx += `  <trk>\n    <name>${safeTitle} (${trip.start_time_local || ''} - ${trip.end_time_local || ''})</name>\n    <trkseg>\n`;
    const pts = trip.points || [];
    pts.forEach(p => {
      const lat = p.latitude !== undefined ? p.latitude : (Array.isArray(p) ? p[0] : null);
      const lon = p.longitude !== undefined ? p.longitude : (Array.isArray(p) ? p[1] : null);
      const time = p.timestamp ? `<time>${new Date(p.timestamp).toISOString()}</time>` : '';
      if (lat != null && lon != null) {
        gpx += `      <trkpt lat="${lat}" lon="${lon}">${time}</trkpt>\n`;
      }
    });
    gpx += `    </trkseg>\n  </trk>\n`;
  });
  gpx += `</gpx>`;
  
  const blob = new Blob([gpx], { type: 'application/gpx+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `recorrido_${devName}_${dateStr}.gpx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📥 Archivo GPX exportado correctamente', 'success');
}

let tripAnimationTimer = null;
let tripAnimMarker = null;

function playAllTripsAnimation() {
  if (tripAnimationTimer) {
    clearInterval(tripAnimationTimer);
    tripAnimationTimer = null;
    if (tripAnimMarker) { try { tripAnimMarker.remove(); } catch (_) {} tripAnimMarker = null; }
    showToast('⏹️ Reproducción detenida', 'info');
    return;
  }
  
  if (!state.deviceTrips || state.deviceTrips.length === 0) {
    showToast('No hay trayectos para reproducir', 'warning');
    return;
  }
  
  const allCoords = [];
  state.deviceTrips.forEach(trip => {
    const pts = trip.points || [];
    pts.forEach(p => {
      const lat = p.latitude !== undefined ? p.latitude : (Array.isArray(p) ? p[0] : null);
      const lon = p.longitude !== undefined ? p.longitude : (Array.isArray(p) ? p[1] : null);
      if (lat != null && lon != null) allCoords.push([lon, lat]);
    });
  });
  
  if (allCoords.length < 2) {
    showToast('No hay suficientes puntos para animar', 'warning');
    return;
  }
  
  renderTripOn3DMap('all');
  
  const animEl = document.createElement('div');
  animEl.className = 'w-7 h-7 rounded-full bg-blue-500 border-2 border-white shadow-2xl flex items-center justify-center text-sm ring-4 ring-blue-500/40 select-none';
  animEl.innerHTML = '🚶';
  tripAnimMarker = new maplibregl.Marker({ element: animEl, pitchAlignment: 'viewport' })
    .setLngLat(allCoords[0])
    .addTo(map);
    
  map.flyTo({ center: allCoords[0], zoom: 17, pitch: 50, duration: 1000 });
  showToast('▶️ Reproduciendo recorridos del día...', 'info');
  
  let curIdx = 0;
  const speed = 150;
  tripAnimationTimer = setInterval(() => {
    curIdx++;
    if (curIdx >= allCoords.length) {
      clearInterval(tripAnimationTimer);
      tripAnimationTimer = null;
      showToast('🏁 Reproducción completada', 'success');
      return;
    }
    const pt = allCoords[curIdx];
    tripAnimMarker.setLngLat(pt);
    if (curIdx % 5 === 0) {
      map.easeTo({ center: pt, duration: 400 });
    }
  }, speed);
}

function injectDemoTourTrips() {
  let baseLng = -3.7568867;
  let baseLat = 40.2982078;
  if (typeof map !== 'undefined' && map && typeof map.getCenter === 'function') {
    const c = map.getCenter();
    if (c && typeof c.lng === 'number' && typeof c.lat === 'number') {
      baseLng = c.lng;
      baseLat = c.lat;
    }
  }
  const todayStr = new Date().toISOString().split('T')[0];

  const demoTrips = [
    {
      trip_id: 'demo-trip-1',
      title: 'Salida Colegio ➔ Parque Infantil',
      date: todayStr,
      start_time_local: '14:15',
      end_time_local: '14:35',
      duration_minutes: 20,
      distance_meters: 980,
      vehicle_mode: 'pedestrian',
      points: [
        { latitude: baseLat, longitude: baseLng, timestamp: `${todayStr}T14:15:00.000Z`, speed: 3.5 },
        { latitude: baseLat + 0.0012, longitude: baseLng + 0.0015, timestamp: `${todayStr}T14:18:30.000Z`, speed: 3.8 },
        { latitude: baseLat + 0.0022, longitude: baseLng + 0.0028, timestamp: `${todayStr}T14:22:00.000Z`, speed: 0.1 },
        { latitude: baseLat + 0.0022, longitude: baseLng + 0.0028, timestamp: `${todayStr}T14:28:00.000Z`, speed: 0.1 },
        { latitude: baseLat + 0.0035, longitude: baseLng + 0.0042, timestamp: `${todayStr}T14:35:00.000Z`, speed: 3.2 }
      ]
    },
    {
      trip_id: 'demo-trip-2',
      title: 'Parque Infantil ➔ Regreso a Casa',
      date: todayStr,
      start_time_local: '17:00',
      end_time_local: '17:22',
      duration_minutes: 22,
      distance_meters: 1250,
      vehicle_mode: 'pedestrian',
      points: [
        { latitude: baseLat + 0.0035, longitude: baseLng + 0.0042, timestamp: `${todayStr}T17:00:00.000Z`, speed: 3.4 },
        { latitude: baseLat + 0.0026, longitude: baseLng + 0.0024, timestamp: `${todayStr}T17:07:00.000Z`, speed: 3.6 },
        { latitude: baseLat + 0.0015, longitude: baseLng + 0.0012, timestamp: `${todayStr}T17:15:00.000Z`, speed: 0.2 },
        { latitude: baseLat + 0.0015, longitude: baseLng + 0.0012, timestamp: `${todayStr}T17:19:00.000Z`, speed: 0.2 },
        { latitude: baseLat - 0.0005, longitude: baseLng - 0.0006, timestamp: `${todayStr}T17:22:00.000Z`, speed: 3.0 }
      ]
    }
  ];

  state.deviceTrips = demoTrips;
  state.selectedTripId = 'all';

  const routeCountEl = document.getElementById('sheetRoutePointsCount');
  if (routeCountEl) routeCountEl.textContent = '2 trayectos hoy';

  renderTripCardsList(demoTrips, 'all');
  if (typeof renderTripOn3DMap === 'function') {
    renderTripOn3DMap('all');
  }
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window._perpDistMetersToChord = _perpDistMetersToChord;
window.sanitizeGpsTrackPoints = sanitizeGpsTrackPoints;
window.sanitizeHistoryPoints = sanitizeHistoryPoints;
window.sanitizeDeviceTripsList = sanitizeDeviceTripsList;
window.fetchHistory = fetchHistory;
window.renderRouteOnMap = renderRouteOnMap;
window.snapRouteToSidewalks = snapRouteToSidewalks;
window.fitRouteBounds = fitRouteBounds;
window.getTripVehicleMode = getTripVehicleMode;
window.getTripRouteCoordinates = getTripRouteCoordinates;
window.formatTimeShort = formatTimeShort;
window.formatStopBadgeText = formatStopBadgeText;
window.formatStopDuration = formatStopDuration;
window.findLocationNameForCoords = findLocationNameForCoords;
window.detectRouteStops = detectRouteStops;
window.generateRouteSvgThumbnail = generateRouteSvgThumbnail;
window.generateMultiRoutesSvgThumbnail = generateMultiRoutesSvgThumbnail;
window.updateDropdownHeaderSummary = updateDropdownHeaderSummary;
window.updateDropdownHeaderSummaryForTripId = updateDropdownHeaderSummaryForTripId;
window.highlightTripCard = highlightTripCard;
window.createTripCardElement = createTripCardElement;
window.renderTripCardsList = renderTripCardsList;
window.renderStopsListInCard = renderStopsListInCard;
window.ensureRouteLayers = ensureRouteLayers;
window.minimizeTripsMenuOnRouteSelect = minimizeTripsMenuOnRouteSelect;
window.renderTripOn3DMap = renderTripOn3DMap;
window.loadDeviceTrips = loadDeviceTrips;
window.openTripsControlPanel = openTripsControlPanel;
window.closeTripsControlPanel = closeTripsControlPanel;
window.setupDraggableTripsPanel = setupDraggableTripsPanel;
window.openSaveRouteModalFromTrip = openSaveRouteModalFromTrip;
window.initTripsPanelEventListeners = initTripsPanelEventListeners;
window.exportTripsGpx = exportTripsGpx;
window.playAllTripsAnimation = playAllTripsAnimation;
window.injectDemoTourTrips = injectDemoTourTrips;
