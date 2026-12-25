/* ==========================================================================
   VIGÍA — NÚCLEO MATEMÁTICO Y GEOMÉTRICO COMPARTIDO (geo.js)
   Unifica Haversine (metros y km), generación GeoJSON de círculos,
   conversión de teselas XYZ y contención en geocercas circulares y poligonales.
   ========================================================================== */

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const phi1 = (Number(lat1) * Math.PI) / 180;
  const phi2 = (Number(lat2) * Math.PI) / 180;
  const dphi = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dlam = ((Number(lon2) - Number(lon1)) * Math.PI) / 180;
  const a = Math.sin(dphi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * (Math.sin(dlam / 2) ** 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Alias global para compatibilidad con buildTripsFromHistoryPoints (BUG-F02)
function haversineDistance(lat1, lon1, lat2, lon2) {
  return calculateHaversineDistance(lat1, lon1, lat2, lon2);
}

// Distancia Haversine en kilómetros expuesta en ámbito global (BUG-F01)
function haversineKm(lat1, lon1, lat2, lon2) {
  return calculateHaversineDistance(lat1, lon1, lat2, lon2) / 1000.0;
}

function createGeoJsonCircle(center, radiusInMeters, points = 64) {
  const coords = { latitude: center[1], longitude: center[0] };
  const km = radiusInMeters / 1000;
  const ret = [];
  const distanceX = km / (111.320 * Math.cos((coords.latitude * Math.PI) / 180));
  const distanceY = km / 110.574;

  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    const x = distanceX * Math.cos(theta);
    const y = distanceY * Math.sin(theta);
    ret.push([coords.longitude + x, coords.latitude + y]);
  }
  ret.push(ret[0]);

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [ret]
    }
  };
}

function latLngToTileXY(lat, lng, z) {
  const n = Math.pow(2, z);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return [Math.max(0, Math.min(n - 1, x)), Math.max(0, Math.min(n - 1, y))];
}

function parseGeofencePolygonPoints(gf) {
  if (!gf) return [];
  let raw = gf.polygon_json || gf.polygon || null;
  if (!raw) return [];
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch (_) {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const pts = [];
  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 2) {
      const a = Number(item[0]);
      const b = Number(item[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        // Soporta [lat, lng] o [lng, lat] según rango geográfico típico
        if (Math.abs(a) <= 90 && Math.abs(b) <= 180) {
          pts.push({ lat: a, lng: b });
        } else {
          pts.push({ lat: b, lng: a });
        }
      }
    } else if (item && typeof item === 'object') {
      const lat = Number(item.lat ?? item.latitude);
      const lng = Number(item.lng ?? item.lon ?? item.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pts.push({ lat, lng });
      }
    }
  }
  return pts;
}

function isPointInPolygon(lat, lng, polygonPoints) {
  if (!Array.isArray(polygonPoints) || polygonPoints.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygonPoints.length - 1; i < polygonPoints.length; j = i++) {
    const xi = polygonPoints[i].lng;
    const yi = polygonPoints[i].lat;
    const xj = polygonPoints[j].lng;
    const yj = polygonPoints[j].lat;

    const intersect = ((yi > lat) !== (yj > lat)) &&
      (lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointToSegmentDistanceMeters(lat, lng, lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const refLat = ((lat1 + lat2) / 2) * rad;
  const cosLat = Math.cos(refLat);

  const px = (lng - lng1) * rad * cosLat * R;
  const py = (lat - lat1) * rad * R;
  const dx = (lng2 - lng1) * rad * cosLat * R;
  const dy = (lat2 - lat1) * rad * R;

  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px, py);
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  const projX = t * dx;
  const projY = t * dy;
  return Math.hypot(px - projX, py - projY);
}

// Comprueba si una coordenada (lat, lng) está dentro de una geocerca circular o poligonal (BUG-F15)
function isPointInGeofence(lat, lng, gf, bufferMeters = 0) {
  if (!gf || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return false;
  const pLat = Number(lat);
  const pLng = Number(lng);
  const extra = Number(bufferMeters) || 0;

  if (gf.shape_type === 'polygon') {
    const polyPts = parseGeofencePolygonPoints(gf);
    if (polyPts.length >= 3) {
      if (isPointInPolygon(pLat, pLng, polyPts)) return true;
      if (extra > 0) {
        for (let i = 0; i < polyPts.length; i++) {
          const a = polyPts[i];
          const b = polyPts[(i + 1) % polyPts.length];
          if (pointToSegmentDistanceMeters(pLat, pLng, a.lat, a.lng, b.lat, b.lng) <= extra) {
            return true;
          }
        }
      }
      return false;
    }
  }

  if (gf.latitude != null && gf.longitude != null) {
    const dist = calculateHaversineDistance(pLat, pLng, Number(gf.latitude), Number(gf.longitude));
    return dist <= ((Number(gf.radius_meters) || 100) + extra);
  }
  return false;
}

window.calculateHaversineDistance = calculateHaversineDistance;
window.haversineDistance = haversineDistance;
window.haversineKm = haversineKm;
window.createGeoJsonCircle = createGeoJsonCircle;
window.latLngToTileXY = latLngToTileXY;
window.parseGeofencePolygonPoints = parseGeofencePolygonPoints;
window.isPointInPolygon = isPointInPolygon;
window.pointToSegmentDistanceMeters = pointToSegmentDistanceMeters;
window.isPointInGeofence = isPointInGeofence;
