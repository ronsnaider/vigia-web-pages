/* ==========================================================================
   VIGÍA — PUENTE NATIVO ANDROID + CUSTODIA ZERO-STORAGE (native-bridge.js)
   - Detección de entorno (VigiaLab vs Producción).
   - Interceptor Zero-Storage para rutas de configuración familiar:
       * En Android Padres (`window.VigiaNative.hasLocalFamilyConfig()`):
         lee/escribe geocercas, rutas, medicación y voces en SQLite local y
         dispara sincronización cifrada E2E (`/api/p2p/mailbox/*`).
       * En Panel Web PC (`!window.VigiaNative`):
         consulta y muta la configuración EN VIVO en RAM vía WebSocket
         directamente desde el móvil del padre conectado.
   ========================================================================== */

function getVigiaAndroidPackageName() {
  try {
    if (window.VigiaNative && typeof window.VigiaNative.getPackageName === 'function') {
      const pkg = window.VigiaNative.getPackageName();
      if (pkg) return String(pkg);
    }
    const ua = navigator.userAgent || '';
    const hostname = window.location.hostname || '';
    if (ua.includes('VigiaLab') || hostname.includes('lab.')) {
      return 'com.vigia.tracker.lab';
    }
  } catch (_) {}
  return 'com.vigia.tracker';
}

function isVigiaLabEnvironment() {
  try {
    const ua = navigator.userAgent || '';
    const hostname = window.location.hostname || '';
    return ua.includes('VigiaLab') || hostname.includes('lab.') || getVigiaAndroidPackageName().endsWith('.lab');
  } catch (_) {
    return false;
  }
}

function isAndroidParentLocalMode() {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
      window.VigiaNative &&
      typeof window.VigiaNative.hasLocalFamilyConfig === 'function' &&
      window.VigiaNative.hasLocalFamilyConfig()
    );
  } catch (_) {
    return false;
  }
}

// Estado en RAM para sesiones Web en PC (Zero-Storage en Servidor)
window._vigiaPcRamSnapshot = window._vigiaPcRamSnapshot || null;
const _vigiaPcPendingMap = new Map();

function _buildJsonResponse(data, statusCode = 200) {
  const payload = JSON.stringify(data);
  if (typeof Response === 'function') {
    return new Response(payload, {
      status: statusCode,
      headers: {
        'Content-Type': 'application/json',
        'X-Vigia-Source': isAndroidParentLocalMode() ? 'ParentLocalSqlite' : 'PcRamBridge'
      }
    });
  }
  return {
    ok: statusCode >= 200 && statusCode < 300,
    status: statusCode,
    json: async () => data,
    text: async () => payload
  };
}

function _buildBlobResponse(blob, statusCode = 200) {
  if (typeof Response === 'function') {
    return new Response(blob, { status: statusCode });
  }
  return {
    ok: statusCode >= 200 && statusCode < 300,
    status: statusCode,
    blob: async () => blob
  };
}

function _hydrateDashboardFromConfigSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return;
  window._vigiaPcRamSnapshot = snapshot;

  try {
    if (typeof state !== 'undefined' && state) {
      if (Array.isArray(snapshot.geofences) && state.geofences instanceof Map) {
        state.geofences.clear();
        snapshot.geofences.forEach(gf => {
          if (gf && gf.id !== undefined) state.geofences.set(gf.id, gf);
        });
        if (typeof renderGeofencesOnMap === 'function') renderGeofencesOnMap();
      }
      if (Array.isArray(snapshot.safe_routes) && state.safeRoutes instanceof Map) {
        state.safeRoutes.clear();
        snapshot.safe_routes.forEach(r => {
          if (r && r.id !== undefined) state.safeRoutes.set(r.id, r);
        });
      }
    }
    if (snapshot.medications && typeof elderMedicationsCache !== 'undefined') {
      Object.keys(snapshot.medications).forEach(dev => {
        elderMedicationsCache[dev] = snapshot.medications[dev];
      });
    }
    if (snapshot.voice_manifests && typeof parentVoicePromptsCache !== 'undefined') {
      Object.keys(snapshot.voice_manifests).forEach(dev => {
        const man = snapshot.voice_manifests[dev];
        if (man && man.prompts) parentVoicePromptsCache[dev] = man.prompts;
      });
    }
    if (typeof updateBottomSheetUI === 'function') updateBottomSheetUI();
  } catch (_) {}
}

window.onVigiaLocalConfigUpdated = function() {
  try {
    if (typeof fetchGeofences === 'function') fetchGeofences();
    if (typeof fetchSafeRoutesList === 'function') fetchSafeRoutesList();
    if (typeof state !== 'undefined' && state && state.activeDeviceId) {
      if (typeof loadElderMedications === 'function') loadElderMedications(state.activeDeviceId, true);
      if (typeof loadParentVoicePrompts === 'function') loadParentVoicePrompts(state.activeDeviceId);
    }
  } catch (_) {}
};

window.onVigiaPcWsMessage = function(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'pc_config_snapshot' && msg.snapshot) {
    _hydrateDashboardFromConfigSnapshot(msg.snapshot);
    const reqId = msg.request_id || '';
    if (reqId && _vigiaPcPendingMap.has(reqId)) {
      const pending = _vigiaPcPendingMap.get(reqId);
      clearTimeout(pending.timer);
      _vigiaPcPendingMap.delete(reqId);
      pending.resolve(msg.snapshot);
    }
  } else if (msg.type === 'pc_mutation_result') {
    const reqId = msg.request_id || '';
    if (reqId && _vigiaPcPendingMap.has(reqId)) {
      const pending = _vigiaPcPendingMap.get(reqId);
      clearTimeout(pending.timer);
      _vigiaPcPendingMap.delete(reqId);
      if (msg.status === 'ok') {
        pending.resolve(msg.result);
      } else {
        pending.reject(new Error(msg.detail || 'Error ejecutando operación en móvil del padre'));
      }
    }
  }
};

window.sendPcRamRequest = function(msgType, action = '', payload = null, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const ws = typeof state !== 'undefined' && state ? state.ws : null;
    if (!ws || ws.readyState !== 1) {
      reject(new Error('Móvil del tutor no conectado vía WebSocket'));
      return;
    }
    const reqId = `pc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const timer = setTimeout(() => {
      _vigiaPcPendingMap.delete(reqId);
      reject(new Error('Tiempo de espera agotado esperando al móvil del padre'));
    }, timeoutMs);

    _vigiaPcPendingMap.set(reqId, { resolve, reject, timer });
    try {
      const envelope = {
        type: msgType,
        request_id: reqId,
        family_id: (typeof state !== 'undefined' && state && state.familyId) ? state.familyId : ''
      };
      if (action) envelope.action = action;
      if (payload !== null && payload !== undefined) envelope.payload = payload;
      ws.send(JSON.stringify(envelope));
    } catch (e) {
      clearTimeout(timer);
      _vigiaPcPendingMap.delete(reqId);
      reject(e);
    }
  });
};

function _readAndroidLocalSnapshot() {
  try {
    return JSON.parse(window.VigiaNative.getLocalFamilySnapshotJson() || '{}');
  } catch (_) {
    return {};
  }
}

async function _handleAndroidLocalMutation(pathname, method, bodyObj, searchParams) {
  const fam = (typeof state !== 'undefined' && state && state.familyId) ? state.familyId : '';
  const m = method.toUpperCase();

  // 1) Geocercas
  if (pathname === '/api/geofences' || pathname === '/api/geofences-list') {
    if (m === 'GET') {
      const snap = _readAndroidLocalSnapshot();
      return _buildJsonResponse(Array.isArray(snap.geofences) ? snap.geofences : []);
    }
    if (m === 'POST') {
      const raw = window.VigiaNative.saveLocalGeofence(JSON.stringify(bodyObj || {}));
      if (!raw) return _buildJsonResponse({ detail: 'Error guardando geocerca local' }, 400);
      return _buildJsonResponse(JSON.parse(raw), 201);
    }
  }
  const gfIdMatch = pathname.match(/^\/api\/geofences\/(\d+)$/);
  if (gfIdMatch) {
    const gid = Number(gfIdMatch[1]);
    if (m === 'PUT' || m === 'PATCH') {
      const payload = Object.assign({}, bodyObj || {}, { id: gid });
      const raw = window.VigiaNative.saveLocalGeofence(JSON.stringify(payload));
      if (!raw) return _buildJsonResponse({ detail: 'Error actualizando geocerca local' }, 400);
      return _buildJsonResponse(JSON.parse(raw));
    }
    if (m === 'DELETE') {
      const ok = window.VigiaNative.deleteLocalGeofence(gid);
      return _buildJsonResponse({ status: ok ? 'deleted' : 'not_found', id: gid }, ok ? 200 : 404);
    }
  }

  // 2) Rutas seguras
  if (pathname === '/api/routes') {
    if (m === 'GET') {
      const snap = _readAndroidLocalSnapshot();
      let routes = Array.isArray(snap.safe_routes) ? snap.safe_routes : [];
      const devFilter = searchParams.get('device_id');
      if (devFilter) {
        routes = routes.filter(r => String(r.device_id || '').toLowerCase() === devFilter.toLowerCase());
      }
      return _buildJsonResponse(routes);
    }
    if (m === 'POST') {
      const raw = window.VigiaNative.saveLocalRoute(JSON.stringify(bodyObj || {}));
      if (!raw) return _buildJsonResponse({ detail: 'Error guardando ruta segura local' }, 400);
      return _buildJsonResponse(JSON.parse(raw), 201);
    }
  }
  const rtIdMatch = pathname.match(/^\/api\/routes\/(\d+)$/);
  if (rtIdMatch) {
    const rid = Number(rtIdMatch[1]);
    if (m === 'PUT' || m === 'PATCH') {
      const snap = _readAndroidLocalSnapshot();
      const existing = (Array.isArray(snap.safe_routes) ? snap.safe_routes : []).find(r => Number(r.id) === rid) || {};
      const merged = Object.assign({}, existing, bodyObj || {}, { id: rid });
      const raw = window.VigiaNative.saveLocalRoute(JSON.stringify(merged));
      if (!raw) return _buildJsonResponse({ detail: 'Error actualizando ruta local' }, 400);
      return _buildJsonResponse(JSON.parse(raw));
    }
    if (m === 'DELETE') {
      const ok = window.VigiaNative.deleteLocalRoute(rid);
      return _buildJsonResponse({ status: ok ? 'deleted' : 'not_found', id: rid }, ok ? 200 : 404);
    }
  }

  // 3) Medicación local (sin enviar al servidor)
  const medBaseMatch = pathname.match(/^\/api\/devices\/([^/]+)\/medications$/);
  if (medBaseMatch) {
    const devId = decodeURIComponent(medBaseMatch[1]);
    const snap = _readAndroidLocalSnapshot();
    const medsMap = snap.medications || {};
    const current = medsMap[devId] || { device_id: devId, family_id: fam, notify_if_unconfirmed: true, grace_minutes: 30, items: [] };
    if (m === 'GET') return _buildJsonResponse(current);
    if (m === 'POST') {
      const next = Object.assign({}, current, { items: Array.isArray(current.items) ? current.items.slice() : [] });
      if (bodyObj && (bodyObj.action === 'add' || bodyObj.name)) {
        next.items.push({
          id: `med_${Date.now().toString(36)}`,
          time: bodyObj.time || '09:00',
          name: bodyObj.name || 'Medicación',
          notes: bodyObj.notes || '',
          confirmed_today: false
        });
      } else if (bodyObj && (bodyObj.action === 'settings' || bodyObj.notify_if_unconfirmed !== undefined)) {
        if (bodyObj.notify_if_unconfirmed !== undefined) next.notify_if_unconfirmed = Boolean(bodyObj.notify_if_unconfirmed);
        if (bodyObj.grace_minutes !== undefined) next.grace_minutes = Number(bodyObj.grace_minutes) || 30;
      }
      const savedRaw = window.VigiaNative.saveLocalMedications(devId, JSON.stringify(next));
      return _buildJsonResponse(savedRaw ? JSON.parse(savedRaw) : next);
    }
  }
  const medItemMatch = pathname.match(/^\/api\/devices\/([^/]+)\/medications\/([^/]+)(?:\/(confirm|unconfirm))?$/);
  if (medItemMatch) {
    const devId = decodeURIComponent(medItemMatch[1]);
    const medId = decodeURIComponent(medItemMatch[2]);
    const subAction = medItemMatch[3] || '';
    if (subAction === 'remind') return null; // Mantener señalización push en tiempo real

    const snap = _readAndroidLocalSnapshot();
    const current = (snap.medications && snap.medications[devId]) || { device_id: devId, family_id: fam, notify_if_unconfirmed: true, grace_minutes: 30, items: [] };
    const next = Object.assign({}, current, { items: Array.isArray(current.items) ? current.items.slice() : [] });

    if (m === 'DELETE') {
      next.items = next.items.filter(it => String(it.id) !== medId);
    } else if (subAction === 'confirm') {
      next.items = next.items.map(it => String(it.id) === medId ? Object.assign({}, it, { confirmed_today: true }) : it);
    } else if (subAction === 'unconfirm') {
      next.items = next.items.map(it => String(it.id) === medId ? Object.assign({}, it, { confirmed_today: false }) : it);
    }
    const savedRaw = window.VigiaNative.saveLocalMedications(devId, JSON.stringify(next));
    return _buildJsonResponse(savedRaw ? JSON.parse(savedRaw) : next);
  }

  // 4) Voces de calma locales
  const voiceManifestMatch = pathname.match(/^\/api\/devices\/([^/]+)\/voice-prompts$/);
  if (voiceManifestMatch && m === 'GET') {
    const devId = decodeURIComponent(voiceManifestMatch[1]);
    const snap = _readAndroidLocalSnapshot();
    const vm = (snap.voice_manifests && snap.voice_manifests[devId]) || { device_id: devId, family_id: fam, prompts: {} };
    return _buildJsonResponse(vm);
  }
  const voicePromptMatch = pathname.match(/^\/api\/devices\/([^/]+)\/voice-prompts\/([^/]+)$/);
  if (voicePromptMatch) {
    const devId = decodeURIComponent(voicePromptMatch[1]);
    const pt = decodeURIComponent(voicePromptMatch[2]);
    if (m === 'POST' && bodyObj && bodyObj.audio_base64) {
      const mime = String(bodyObj.mime_type || 'audio/wav').toLowerCase();
      const ext = mime.includes('mp4') || mime.includes('m4a') ? 'm4a' : (mime.includes('ogg') ? 'ogg' : 'wav');
      const manRaw = window.VigiaNative.saveLocalVoicePromptBase64(devId, pt, bodyObj.audio_base64, ext);
      if (!manRaw) return _buildJsonResponse({ detail: 'Error guardando audio local' }, 400);
      const parsed = JSON.parse(manRaw);
      return _buildJsonResponse({ status: 'ok', synced_to_device: true, prompts: parsed.prompts || {} });
    }
    if (m === 'DELETE') {
      window.VigiaNative.deleteLocalVoicePrompt(devId, pt);
      const snap = _readAndroidLocalSnapshot();
      const vm = (snap.voice_manifests && snap.voice_manifests[devId]) || { prompts: {} };
      return _buildJsonResponse({ status: 'deleted', prompts: vm.prompts || {} });
    }
  }
  return null;
}

async function _handlePcRamProxy(pathname, method, bodyObj, searchParams) {
  const m = method.toUpperCase();
  const hasSnapshot = Boolean(window._vigiaPcRamSnapshot);

  // Obtener snapshot inicial de RAM si aún no llegó
  async function ensureSnapshot() {
    if (window._vigiaPcRamSnapshot) return window._vigiaPcRamSnapshot;
    return await window.sendPcRamRequest('pc_request_config_snapshot');
  }

  if ((pathname === '/api/geofences' || pathname === '/api/geofences-list') && m === 'GET') {
    const snap = await ensureSnapshot();
    return _buildJsonResponse(Array.isArray(snap.geofences) ? snap.geofences : []);
  }
  if ((pathname === '/api/geofences' || pathname === '/api/geofences-list') && m === 'POST') {
    const saved = await window.sendPcRamRequest('pc_config_mutation', 'upsert_geofence', bodyObj || {});
    return _buildJsonResponse(saved, 201);
  }
  const gfIdMatch = pathname.match(/^\/api\/geofences\/(\d+)$/);
  if (gfIdMatch) {
    const gid = Number(gfIdMatch[1]);
    if (m === 'PUT' || m === 'PATCH') {
      const saved = await window.sendPcRamRequest('pc_config_mutation', 'upsert_geofence', Object.assign({}, bodyObj || {}, { id: gid }));
      return _buildJsonResponse(saved);
    }
    if (m === 'DELETE') {
      const res = await window.sendPcRamRequest('pc_config_mutation', 'delete_geofence', { id: gid });
      return _buildJsonResponse(res);
    }
  }

  if (pathname === '/api/routes' && m === 'GET') {
    const snap = await ensureSnapshot();
    let routes = Array.isArray(snap.safe_routes) ? snap.safe_routes : [];
    const devFilter = searchParams.get('device_id');
    if (devFilter) routes = routes.filter(r => String(r.device_id || '').toLowerCase() === devFilter.toLowerCase());
    return _buildJsonResponse(routes);
  }
  if (pathname === '/api/routes' && m === 'POST') {
    const saved = await window.sendPcRamRequest('pc_config_mutation', 'upsert_route', bodyObj || {});
    return _buildJsonResponse(saved, 201);
  }
  const rtIdMatch = pathname.match(/^\/api\/routes\/(\d+)$/);
  if (rtIdMatch) {
    const rid = Number(rtIdMatch[1]);
    if (m === 'PUT' || m === 'PATCH') {
      const snap = hasSnapshot ? window._vigiaPcRamSnapshot : await ensureSnapshot();
      const existing = (Array.isArray(snap.safe_routes) ? snap.safe_routes : []).find(r => Number(r.id) === rid) || {};
      const merged = Object.assign({}, existing, bodyObj || {}, { id: rid });
      const saved = await window.sendPcRamRequest('pc_config_mutation', 'upsert_route', merged);
      return _buildJsonResponse(saved);
    }
    if (m === 'DELETE') {
      const res = await window.sendPcRamRequest('pc_config_mutation', 'delete_route', { id: rid });
      return _buildJsonResponse(res);
    }
  }

  const medBaseMatch = pathname.match(/^\/api\/devices\/([^/]+)\/medications$/);
  if (medBaseMatch) {
    const devId = decodeURIComponent(medBaseMatch[1]);
    const snap = await ensureSnapshot();
    const current = (snap.medications && snap.medications[devId]) || { device_id: devId, notify_if_unconfirmed: true, grace_minutes: 30, items: [] };
    if (m === 'GET') return _buildJsonResponse(current);
    if (m === 'POST') {
      const next = Object.assign({}, current, { device_id: devId, items: Array.isArray(current.items) ? current.items.slice() : [] });
      if (bodyObj && (bodyObj.action === 'add' || bodyObj.name)) {
        next.items.push({ id: `med_${Date.now().toString(36)}`, time: bodyObj.time || '09:00', name: bodyObj.name || 'Medicación', notes: bodyObj.notes || '', confirmed_today: false });
      } else if (bodyObj && (bodyObj.action === 'settings' || bodyObj.notify_if_unconfirmed !== undefined)) {
        if (bodyObj.notify_if_unconfirmed !== undefined) next.notify_if_unconfirmed = Boolean(bodyObj.notify_if_unconfirmed);
        if (bodyObj.grace_minutes !== undefined) next.grace_minutes = Number(bodyObj.grace_minutes) || 30;
      }
      const saved = await window.sendPcRamRequest('pc_config_mutation', 'save_medications', next);
      return _buildJsonResponse(saved);
    }
  }
  const medItemMatch = pathname.match(/^\/api\/devices\/([^/]+)\/medications\/([^/]+)(?:\/(confirm|unconfirm))?$/);
  if (medItemMatch) {
    const devId = decodeURIComponent(medItemMatch[1]);
    const medId = decodeURIComponent(medItemMatch[2]);
    const subAction = medItemMatch[3] || '';
    if (subAction === 'remind') return null;
    const snap = await ensureSnapshot();
    const current = (snap.medications && snap.medications[devId]) || { device_id: devId, notify_if_unconfirmed: true, grace_minutes: 30, items: [] };
    const next = Object.assign({}, current, { device_id: devId, items: Array.isArray(current.items) ? current.items.slice() : [] });
    if (m === 'DELETE') {
      next.items = next.items.filter(it => String(it.id) !== medId);
    } else if (subAction === 'confirm') {
      next.items = next.items.map(it => String(it.id) === medId ? Object.assign({}, it, { confirmed_today: true }) : it);
    } else if (subAction === 'unconfirm') {
      next.items = next.items.map(it => String(it.id) === medId ? Object.assign({}, it, { confirmed_today: false }) : it);
    }
    const saved = await window.sendPcRamRequest('pc_config_mutation', 'save_medications', next);
    return _buildJsonResponse(saved);
  }

  const voiceManifestMatch = pathname.match(/^\/api\/devices\/([^/]+)\/voice-prompts$/);
  if (voiceManifestMatch && m === 'GET') {
    const devId = decodeURIComponent(voiceManifestMatch[1]);
    const snap = await ensureSnapshot();
    const vm = (snap.voice_manifests && snap.voice_manifests[devId]) || { device_id: devId, prompts: {} };
    return _buildJsonResponse(vm);
  }
  const voiceAudioMatch = pathname.match(/^\/api\/devices\/([^/]+)\/voice-prompts\/([^/]+)\/audio$/);
  if (voiceAudioMatch && m === 'GET') {
    const devId = decodeURIComponent(voiceAudioMatch[1]);
    const pt = decodeURIComponent(voiceAudioMatch[2]);
    const res = await window.sendPcRamRequest('pc_config_mutation', 'get_voice_audio', { device_id: devId, prompt_type: pt });
    if (!res || !res.exists || !res.audio_base64) return _buildJsonResponse({ detail: 'Audio no encontrado' }, 404);
    const binStr = atob(res.audio_base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return _buildBlobResponse(new Blob([bytes], { type: res.mime_type || 'audio/wav' }), 200);
  }
  const voicePromptMatch = pathname.match(/^\/api\/devices\/([^/]+)\/voice-prompts\/([^/]+)$/);
  if (voicePromptMatch) {
    const devId = decodeURIComponent(voicePromptMatch[1]);
    const pt = decodeURIComponent(voicePromptMatch[2]);
    if (m === 'POST' && bodyObj && bodyObj.audio_base64) {
      const mime = String(bodyObj.mime_type || 'audio/wav').toLowerCase();
      const ext = mime.includes('mp4') || mime.includes('m4a') ? 'm4a' : (mime.includes('ogg') ? 'ogg' : 'wav');
      const man = await window.sendPcRamRequest('pc_config_mutation', 'upload_voice_prompt', {
        device_id: devId,
        prompt_type: pt,
        audio_base64: bodyObj.audio_base64,
        extension: ext
      });
      return _buildJsonResponse({ status: 'ok', synced_to_device: true, prompts: (man && man.prompts) || {} });
    }
    if (m === 'DELETE') {
      await window.sendPcRamRequest('pc_config_mutation', 'delete_voice_prompt', { device_id: devId, prompt_type: pt });
      return _buildJsonResponse({ status: 'deleted', prompts: {} });
    }
  }
  return null;
}

// Instalar interceptor limpio sobre fetch para rutas Zero-Storage
(function installVigiaZeroStorageFetchInterceptor() {
  try {
    if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
    if (window._vigiaZeroStorageInstalled) return;
    window._vigiaZeroStorageInstalled = true;

    const nativeFetch = window.fetch.bind(window);
    window.fetch = async function(input, init) {
      try {
        const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        const parsedUrl = new URL(urlStr, window.location.origin);
        const path = parsedUrl.pathname;
        const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
        const isNativeApp = Boolean(
          (typeof window.VigiaNative !== 'undefined' && window.VigiaNative) ||
          /VigiaMobile/i.test(navigator.userAgent || '') ||
          window.location.hostname === 'appassets.androidplatform.net'
        );

        const resolveLocalFam = () => {
          const qFam = parsedUrl.searchParams.get('family_id') || (new URLSearchParams(window.location.search)).get('family_id');
          if (qFam && qFam.trim()) return qFam.trim();
          const lsFam = localStorage.getItem('vigia_active_family');
          if (lsFam && lsFam.trim() && lsFam !== 'null') return lsFam.trim();
          if (window.VigiaNative && typeof window.VigiaNative.getLocalFamilySnapshotJson === 'function') {
            const snap = _readAndroidLocalSnapshot();
            if (snap && snap.family_id) return String(snap.family_id);
          }
          return 'familia_juan';
        };

        // 0) Modo Serverless / App Móvil sin VPS: resolver sesión y dispositivos desde el propio teléfono
        if (path === '/api/auth/me' && method === 'GET' && isNativeApp) {
          const fam = resolveLocalFam();
          return _buildJsonResponse({
            id: 1,
            username: `tutor_${fam}`,
            family_id: fam,
            role: 'parent',
            authenticated: true,
            is_free_edition: true,
            subscription_active: true,
            plan: 'free_p2p'
          });
        }

        if ((path === '/api/devices' || path === '/api/devices-list') && method === 'GET' && isNativeApp) {
          const fam = resolveLocalFam();
          if (window.VigiaNative && typeof window.VigiaNative.getLocalDevicesJson === 'function') {
            try {
              const rawDevs = window.VigiaNative.getLocalDevicesJson(fam) || '[]';
              return _buildJsonResponse(JSON.parse(rawDevs));
            } catch (_) {}
          }
          return _buildJsonResponse([]);
        }

        const histTripsMatch = path.match(/^\/api\/(?:history\/([^/]+)\/trips|trips\/([^/]+))$/);
        if (histTripsMatch && method === 'GET' && isNativeApp) {
          const devId = decodeURIComponent(histTripsMatch[1] || histTripsMatch[2] || '');
          const dt = parsedUrl.searchParams.get('date') || null;
          const fam = resolveLocalFam();
          if (window.VigiaNative && typeof window.VigiaNative.getLocalTripsJson === 'function') {
            try {
              return _buildJsonResponse(JSON.parse(window.VigiaNative.getLocalTripsJson(devId, dt, fam) || '[]'));
            } catch (_) {}
          }
          return _buildJsonResponse([]);
        }

        const histPtsMatch = path.match(/^\/api\/history\/([^/]+)$/);
        if (histPtsMatch && method === 'GET' && isNativeApp) {
          const devId = decodeURIComponent(histPtsMatch[1]);
          const dt = parsedUrl.searchParams.get('date') || null;
          const fam = resolveLocalFam();
          if (window.VigiaNative && typeof window.VigiaNative.getLocalHistoryJson === 'function') {
            try {
              return _buildJsonResponse(JSON.parse(window.VigiaNative.getLocalHistoryJson(devId, dt, fam) || '[]'));
            } catch (_) {}
          }
          return _buildJsonResponse([]);
        }

        const isZeroStoragePath = (
          path === '/api/geofences' ||
          path === '/api/geofences-list' ||
          /^\/api\/geofences\/\d+$/.test(path) ||
          path === '/api/routes' ||
          /^\/api\/routes\/\d+$/.test(path) ||
          /^\/api\/devices\/[^/]+\/medications(\/[^/]+(\/(confirm|unconfirm))?)?$/.test(path) ||
          /^\/api\/devices\/[^/]+\/voice-prompts(\/[^/]+(\/audio)?)?$/.test(path)
        );

        if (isZeroStoragePath) {
          let bodyObj = null;
          if (init && typeof init.body === 'string') {
            try { bodyObj = JSON.parse(init.body); } catch (_) {}
          }

          if (isAndroidParentLocalMode()) {
            const localResp = await _handleAndroidLocalMutation(path, method, bodyObj, parsedUrl.searchParams);
            if (localResp) return localResp;
          } else if (method !== 'GET' || window._vigiaPcRamSnapshot || (typeof state !== 'undefined' && state && state.ws && state.ws.readyState === 1)) {
            try {
              const pcResp = await _handlePcRamProxy(path, method, bodyObj, parsedUrl.searchParams);
              if (pcResp) return pcResp;
            } catch (pcErr) {
              if (method !== 'GET') {
                if (typeof showToast === 'function') {
                  showToast('📱 ' + (pcErr.message || 'Abre la app de Vigía en tu móvil para guardar cambios'), 'warning');
                }
                return _buildJsonResponse({ detail: pcErr.message || 'Móvil del padre no conectado' }, 503);
              }
            }
          }
        }

        // Si el host es estático (GitHub Pages / appassets) y una ruta /api/* devuelve 404/405 o falla, responder limpio en modo P2P gratuito
        if (path.startsWith('/api/')) {
          try {
            const netRes = await nativeFetch(input, init);
            if (netRes.status !== 404 && netRes.status !== 405) return netRes;
          } catch (_) {}
          const fam = resolveLocalFam();
          if (path === '/api/auth/me') {
            return _buildJsonResponse({ id: 1, username: `tutor_${fam}`, family_id: fam, role: 'parent', authenticated: true, is_free_edition: true, subscription_active: true });
          }
          if (path.includes('/billing') || path.includes('/subscription') || path.includes('/license')) {
            return _buildJsonResponse({ active: true, status: 'active', is_free_edition: true, plan: 'free' });
          }
          if (path === '/api/devices' || path === '/api/devices-list' || path === '/api/geofences' || path === '/api/geofences-list' || path === '/api/routes' || path === '/api/geofence-events' || path.endsWith('/comm-history')) {
            return _buildJsonResponse([]);
          }
          return _buildJsonResponse({ ok: true, serverless: true, family_id: fam });
        }
      } catch (_) {}
      return nativeFetch(input, init);
    };
  } catch (_) {}
})();

function openDriveBackupDialog() {
  if (typeof hapticFeedback === 'function') hapticFeedback();
  if (isAndroidParentLocalMode()) {
    const mode = window.prompt(
      '☁️ COPIA CIFRADA E2E (.vigia)\n\n' +
      'Escribe un número:\n' +
      '1 = Guardar copia cifrada en Google Drive / Archivos\n' +
      '2 = Restaurar copia desde Google Drive / Archivos\n' +
      '3 = Sincronizar ahora con el otro Tutor (Padre ↔ Madre)',
      '1'
    );
    if (!mode) return;
    const choice = mode.trim();
    if (choice === '1') {
      const pass = window.prompt('Opcional: escribe una contraseña extra para esta copia (o deja vacío para usar cifrado automático de tu familia):', '') || '';
      window.VigiaNative.exportEncryptedDriveBackup(pass);
    } else if (choice === '2') {
      window.VigiaNative.restoreEncryptedDriveBackup('');
    } else if (choice === '3') {
      window.VigiaNative.triggerTutorMailboxSync();
      if (typeof showToast === 'function') {
        showToast('🔄 Paquete cifrado E2E enviado al buzón autodestructible para el otro tutor', 'success');
      }
    }
  } else {
    if (typeof showToast === 'function') {
      showToast('☁️ Las copias cifradas .vigia en Google Drive se crean y restauran desde la app móvil de Vigía Padres.', 'info');
    }
  }
}

window.getVigiaAndroidPackageName = getVigiaAndroidPackageName;
window.isVigiaLabEnvironment = isVigiaLabEnvironment;
window.isAndroidParentLocalMode = isAndroidParentLocalMode;
window.openDriveBackupDialog = openDriveBackupDialog;

// Aviso único de transición a Vigía 100% Gratuita y Sin Servidor (P2P E2E v2)
(function scheduleVigiaP2pMigrationNotice() {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const isNativeApp = Boolean(
      (typeof window.VigiaNative !== 'undefined' && window.VigiaNative) ||
      /VigiaMobile/i.test(navigator.userAgent || '') ||
      window.location.hostname === 'appassets.androidplatform.net'
    );
    if (!isNativeApp) return;
    if (localStorage.getItem('vigia_p2p_v2_notice_seen') === '1') return;

    const showBanner = () => {
      try {
        if (document.getElementById('vigiaP2pMigrationModal')) return;
        if (
          window.VigiaNative &&
          typeof window.VigiaNative.hasRootQrSecret === 'function' &&
          window.VigiaNative.hasRootQrSecret()
        ) {
          localStorage.setItem('vigia_p2p_v2_notice_seen', '1');
          return;
        }

        const lang = (navigator.language || 'es').toLowerCase();
        const isEn = lang.startsWith('en');
        const isFr = lang.startsWith('fr');

        const title = isEn
          ? '🔄 Vigía is now 100% Free & Serverless'
          : isFr
          ? '🔄 Vigía est désormais 100% Gratuit et Sans Serveur'
          : '🔄 Vigía ahora es 100% Gratuita y Sin Servidor';
        const body = isEn
          ? 'Vigía now connects your phones directly with end-to-end encryption (no external servers). To activate live tracking, please link your child’s phone again once using Invite / QR Code.'
          : isFr
          ? 'Vigía connecte désormais vos téléphones directement avec chiffrement de bout en bout (sans serveur externe). Pour activer le suivi en direct, veuillez réassocier le téléphone de votre enfant une seule fois via Inviter / Code QR.'
          : 'Hemos actualizado Vigía para que tus móviles se comuniquen directo con cifrado extremo a extremo (sin depender de servidores externos). Para activar la ubicación en tiempo real, vincula de nuevo una sola vez a tu hijo desde Invitar / Código QR.';
        const ctaText = isEn ? '📲 Link child now' : isFr ? '📲 Associer maintenant' : '📲 Vincular hijo ahora';
        const okText = isEn ? 'Got it' : isFr ? 'Compris' : 'Entendido';

        const overlay = document.createElement('div');
        overlay.id = 'vigiaP2pMigrationModal';
        overlay.className = 'fixed inset-0 z-[12000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4';
        overlay.innerHTML = `
          <div class="w-full max-w-sm bg-[#FFFDF9] border-2 border-sky-400 rounded-2xl p-5 shadow-2xl text-[#2C251E]">
            <h3 class="text-base font-extrabold text-sky-900 mb-2">${title}</h3>
            <p class="text-xs text-[#54483B] leading-relaxed mb-4">${body}</p>
            <div class="flex flex-col gap-2">
              <button type="button" id="vigiaMigCtaBtn" class="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold shadow cursor-pointer">
                ${ctaText}
              </button>
              <button type="button" id="vigiaMigOkBtn" class="w-full py-2 px-4 rounded-xl bg-[#F2EAE0] hover:bg-[#E6DDD0] text-[#54483B] text-xs font-bold cursor-pointer">
                ${okText}
              </button>
            </div>
          </div>
        `;
        document.body.appendChild(overlay);

        const dismiss = () => {
          localStorage.setItem('vigia_p2p_v2_notice_seen', '1');
          overlay.remove();
        };

        document.getElementById('vigiaMigOkBtn').onclick = dismiss;
        document.getElementById('vigiaMigCtaBtn').onclick = () => {
          dismiss();
          if (typeof openAccountsModal === 'function') {
            openAccountsModal('invite');
          }
        };
      } catch (_) {}
    };

    window.addEventListener('load', () => setTimeout(showBanner, 1800));
  } catch (_) {}
})();
