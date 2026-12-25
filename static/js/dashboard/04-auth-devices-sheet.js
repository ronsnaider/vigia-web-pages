/* =========================================================================
   RESOLUCIÓN DE FAMILIA Y CARGA DE DATOS REALES
   ========================================================================= */

async function resolveFamilyId() {
  try {
    const meRes = await fetch('/api/auth/me', { credentials: 'include' });
    if (!meRes.ok) {
      // No autenticado: Limpiar token local obsoleto y redirigir inmediatamente a login/QR
      try { localStorage.removeItem('vigia_token'); } catch (_) {}
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return false;
    }
    const user = await meRes.json();
    state.currentUser = user;
    applyMasterRoleVisibility();

    // AISLAMIENTO ESTRICTO MULTI-FAMILIA (incluso para Master en la app):
    // Nunca permitir que query params (?family_id=) ni localStorage cambien de familia
    state.familyId = user.family_id || 'familia_juan';
    if (state.currentUser && state.currentUser.role === 'master') {
      if (state.familyId === 'familia_ron' || state.familyId === 'ron') {
        state.familyId = 'familia_juan';
      }
    }
    localStorage.setItem('vigia_active_family', state.familyId);
  } catch (err) {
    console.error('Error comprobando sesión:', err);
    window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return false;
  }

  const famDisplay = document.getElementById('familyNameDisplay');
  if (famDisplay && state.familyId) {
    const prettyName = state.familyId.replace(/^familia_/, '');
    famDisplay.textContent = `Familia ${prettyName.charAt(0).toUpperCase() + prettyName.slice(1)}`;
  }
  return true;
}

async function fetchInitialFamilyData() {
  await Promise.all([
    fetchDevices(),
    fetchGeofences(),
    fetchSafeRoutesList()
  ]);

  const targetDevId = state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : null);
  if (targetDevId) {
    state.activeDeviceId = targetDevId;
    await fetchHistory(targetDevId);
    if (typeof loadDeviceTrips === 'function') {
      loadDeviceTrips(targetDevId);
    const activeDevObj = state.devices.get(targetDevId);
    if (activeDevObj && activeDevObj.latitude && activeDevObj.longitude && typeof window.syncChildMapZone5km === 'function') {
      window.syncChildMapZone5km(activeDevObj.latitude, activeDevObj.longitude, targetDevId, false);
    }
    }
  } else {
    state.activeDeviceId = null;
    state.historyPoints = [];
    state.deviceTrips = [];
    if (typeof renderRouteOnMap === 'function') {
      renderRouteOnMap();
    }
  }
}

/* =========================================================================
   1. DISPOSITIVOS REALES DE LA FAMILIA CON MARCADORES BILLBOARD WEBGL
   ========================================================================= */

function openNoDevicesLinkedModal() {
  hapticFeedback();
  const modal = document.getElementById('noDevicesLinkedModal');
  if (modal) modal.classList.remove('hidden');
}

function closeNoDevicesLinkedModal() {
  const modal = document.getElementById('noDevicesLinkedModal');
  if (modal) modal.classList.add('hidden');
}

let _aliasesFetchedForFamily = null;

function _stripDeviceDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function resolveEffectiveClientDeviceId(rawDevId, candidateNamesOpt = null) {
  let devId = String(rawDevId || '').trim();
  if (!devId) return '';
  if (!state.deviceAliases) {
    state.deviceAliases = new Map();
    try {
      const saved = JSON.parse(localStorage.getItem(`vigia_dev_aliases_${state.familyId || 'default'}`) || '{}');
      Object.entries(saved).forEach(([k, v]) => {
        if (k && v) state.deviceAliases.set(String(k).toLowerCase(), String(v));
      });
    } catch (_) {}
  }
  const lower = devId.toLowerCase();
  const stripped = _stripDeviceDiacritics(devId);
  if (state.deviceAliases.has(lower)) {
    return state.deviceAliases.get(lower);
  }
  if (state.deviceAliases.has(stripped)) {
    return state.deviceAliases.get(stripped);
  }

  const pool = Array.isArray(candidateNamesOpt) && candidateNamesOpt.length > 0
    ? candidateNamesOpt
    : Array.from(state.devices.keys());

  const exactAccentMatch = pool.find(k => k && _stripDeviceDiacritics(k) === stripped && k !== devId);
  if (exactAccentMatch) {
    return exactAccentMatch;
  }

  if (lower === 'menor' || lower === 'hijo') {
    const namedChildren = pool.filter(
      k => k && !['menor', 'hijo', 'abuelo'].includes(_stripDeviceDiacritics(k))
    );
    if (namedChildren.length >= 1) {
      return namedChildren[0];
    }
  }
  return devId;
}

async function ensureServerDeviceAliasesLoaded() {
  const fam = state.familyId || 'default';
  if (_aliasesFetchedForFamily === fam && state.deviceAliases && state.deviceAliases.size > 0) {
    return;
  }
  if (!state.deviceAliases) state.deviceAliases = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(`vigia_dev_aliases_${fam}`) || '{}');
    Object.entries(saved).forEach(([k, v]) => {
      if (k && v) state.deviceAliases.set(String(k).trim().toLowerCase(), String(v).trim());
    });
  } catch (_) {}
  try {
    const res = await fetch(`/api/device-aliases?family_id=${encodeURIComponent(fam)}`, { credentials: 'include', cache: 'no-store' });
    if (res.ok) {
      const mapObj = await res.json();
      if (mapObj && typeof mapObj === 'object') {
        Object.entries(mapObj).forEach(([k, v]) => {
          if (k && v) state.deviceAliases.set(String(k).trim().toLowerCase(), String(v).trim());
        });
        localStorage.setItem(`vigia_dev_aliases_${fam}`, JSON.stringify(mapObj));
        if (window.VigiaNative && typeof window.VigiaNative.syncDeviceAliasesFromWeb === 'function') {
          try { window.VigiaNative.syncDeviceAliasesFromWeb(JSON.stringify(mapObj)); } catch (_) {}
        }
      }
      _aliasesFetchedForFamily = fam;
    }
  } catch (_) {}
}

async function fetchDevices() {
  try {
    const [resPrimary] = await Promise.all([
      fetch(`/api/devices-list?family_id=${encodeURIComponent(state.familyId)}&ui=shield3d_v2`, { credentials: 'include', cache: 'no-store' }),
      ensureServerDeviceAliasesLoaded()
    ]);
    let res = resPrimary;
    if (!res.ok) {
      res = await fetch(`/api/devices?family_id=${encodeURIComponent(state.familyId)}&ui=shield3d_v2`, { credentials: 'include', cache: 'no-store' });
    }
    let devicesList = [];
    let serverRespondedOk = false;
    if (res.ok) {
      serverRespondedOk = true;
      const parsed = await res.json();
      if (Array.isArray(parsed)) devicesList = parsed;
    }

    const seedNames = devicesList
      .map(d => d && d.device_id ? String(d.device_id).trim() : '')
      .filter(n => n && !['menor', 'hijo'].includes(n.toLowerCase()));

    const dedupedServer = [];
    const byKey = new Map();

    devicesList.forEach(d => {
      if (!d || !d.device_id) return;
      const canonId = resolveEffectiveClientDeviceId(d.device_id, seedNames);
      if (!canonId) return;
      d.device_id = canonId;
      const normKey = _stripDeviceDiacritics(canonId);
      if (!byKey.has(normKey)) {
        dedupedServer.push(d);
        byKey.set(normKey, dedupedServer.length - 1);
      } else {
        const existing = dedupedServer[byKey.get(normKey)];
        const exTs = existing && existing.last_seen ? new Date(existing.last_seen).getTime() : 0;
        const curTs = d.last_seen ? new Date(d.last_seen).getTime() : 0;
        if (curTs > exTs && d.latitude && d.longitude) {
          Object.assign(existing, d, { device_id: existing.device_id });
        }
      }
    });
    devicesList = dedupedServer;

    // Fusionar con la base de datos SQLite local del móvil del padre (ParentLocalDatabase)
    // unificando alias ('Menor' / 'Alvaro' -> 'Álvaro') para nunca duplicar fichas
    if (window.VigiaNative && typeof window.VigiaNative.getLocalDevicesJson === 'function') {
      try {
        const rawLocal = window.VigiaNative.getLocalDevicesJson(state.familyId || '');
        const localDevs = JSON.parse(rawLocal || '[]');
        if (Array.isArray(localDevs) && localDevs.length > 0) {
          const allCandidateNames = [
            ...devicesList.map(d => d.device_id),
            ...localDevs.map(ld => ld && ld.device_id ? String(ld.device_id).trim() : '')
          ].filter(n => n && !['menor', 'hijo'].includes(n.toLowerCase()));

          localDevs.forEach(ld => {
            if (!ld || !ld.device_id) return;
            const canonLocalId = resolveEffectiveClientDeviceId(ld.device_id, allCandidateNames);
            if (!canonLocalId) return;
            ld.device_id = canonLocalId;
            const k = _stripDeviceDiacritics(canonLocalId);
            if (!byKey.has(k)) {
              devicesList.push(ld);
              byKey.set(k, devicesList.length - 1);
            } else {
              const idx = byKey.get(k);
              const srvDev = devicesList[idx];
              const srvLastSeen = srvDev && srvDev.last_seen ? new Date(srvDev.last_seen).getTime() : 0;
              const srvGpsTs = srvDev && srvDev.gps_timestamp
                ? new Date(srvDev.gps_timestamp).getTime()
                : (srvDev && srvDev.is_placeholder ? 0 : srvLastSeen);
              const locTs = ld.last_seen ? new Date(ld.last_seen).getTime() : 0;
              const hasLocCoords = Number.isFinite(Number(ld.latitude)) && Number.isFinite(Number(ld.longitude)) &&
                (Math.abs(Number(ld.latitude)) >= 0.0001 || Math.abs(Number(ld.longitude)) >= 0.0001);
              if (hasLocCoords && (srvDev.is_placeholder || !srvDev.latitude || !srvDev.longitude || locTs >= srvGpsTs)) {
                srvDev.latitude = ld.latitude;
                srvDev.longitude = ld.longitude;
                if (ld.battery_level !== undefined && ld.battery_level !== null) srvDev.battery_level = ld.battery_level;
                if (ld.is_charging !== undefined && ld.is_charging !== null) srvDev.is_charging = ld.is_charging;
                if (ld.speed !== undefined && ld.speed !== null) srvDev.speed = ld.speed;
                if (ld.accuracy !== undefined && ld.accuracy !== null) srvDev.accuracy = ld.accuracy;
                srvDev.gps_timestamp = ld.last_seen || srvDev.gps_timestamp;
                srvDev.is_placeholder = false;
                if (srvDev.is_online && srvLastSeen > locTs) {
                  srvDev.last_seen = new Date(srvLastSeen).toISOString();
                } else if (ld.last_seen) {
                  srvDev.last_seen = ld.last_seen;
                }
              }
            }
          });
        }
      } catch (localErr) {
        console.warn('Aviso fusionando dispositivos locales SQLite:', localErr);
      }
    }

    const prevAvatars = new Map();
    const prevLiveCoords = new Map();
    state.devices.forEach((d, k) => {
      const lowK = String(k).toLowerCase();
      if (d && d.avatar) prevAvatars.set(lowK, d.avatar);
      if (d && (Math.abs(Number(d.latitude || 0)) >= 0.0001 || Math.abs(Number(d.longitude || 0)) >= 0.0001)) {
        prevLiveCoords.set(lowK, d);
      }
    });

    if (!serverRespondedOk && devicesList.length === 0) {
      // Si falló la red/servidor y además no hubo respuesta local, conservar estado en pantalla
      // para evitar borrar el mapa o mostrar falsamente "No hay hijos vinculados" por un corte puntual.
      if (!state.devices || state.devices.size === 0) {
        renderDeviceChips();
        updateBottomSheetUI();
      }
      return;
    }

    const incomingIds = new Set(devicesList.map(d => d.device_id));
    state.deviceMarkers.forEach((marker, devId) => {
      if (!incomingIds.has(devId)) {
        try { marker.remove(); } catch (_) {}
        state.deviceMarkers.delete(devId);
      }
    });
    state.devices.forEach((_, devId) => {
      if (!incomingIds.has(devId)) {
        state.devices.delete(devId);
      }
    });
    if (state.activeDeviceId && !incomingIds.has(state.activeDeviceId)) {
      state.activeDeviceId = null;
    }

    if (devicesList.length === 0) {
      state.activeDeviceId = null;
      renderDeviceChips();
      updateBottomSheetUI();
      if (window._noDevicesModalShownForFamily !== state.familyId) {
        window._noDevicesModalShownForFamily = state.familyId;
        if (typeof isVigiaTourActive === 'undefined' || !isVigiaTourActive) {
          openNoDevicesLinkedModal();
        }
      }
      return;
    }

    window._noDevicesModalShownForFamily = null;
    closeNoDevicesLinkedModal();

    const devsNeedingAvatarFetch = [];
    devicesList.forEach(dev => {
      const devKey = dev.device_id.toLowerCase();
      if (dev.avatar && String(dev.avatar).trim()) {
        try { localStorage.setItem(`vigia_avatar_${devKey}`, dev.avatar); } catch (_) {}
      } else {
        let cachedAv = prevAvatars.get(devKey) || '';
        if (!cachedAv) {
          try { cachedAv = localStorage.getItem(`vigia_avatar_${devKey}`) || ''; } catch (_) {}
        }
        if (cachedAv) {
          dev.avatar = cachedAv;
        } else {
          devsNeedingAvatarFetch.push(dev.device_id);
        }
      }
      const prevLive = prevLiveCoords.get(devKey);
      if (prevLive) {
        const srvHasCoords = !dev.is_placeholder && (Math.abs(Number(dev.latitude || 0)) >= 0.0001 || Math.abs(Number(dev.longitude || 0)) >= 0.0001);
        const prevCoordMs = prevLive._coordTs ? new Date(prevLive._coordTs).getTime() : (prevLive.gps_timestamp ? new Date(prevLive.gps_timestamp).getTime() : 0);
        const srvCoordMs = dev.gps_timestamp ? new Date(dev.gps_timestamp).getTime() : 0;
        if (!srvHasCoords || (prevCoordMs > 0 && srvCoordMs > 0 && prevCoordMs > srvCoordMs)) {
          dev.latitude = prevLive.latitude;
          dev.longitude = prevLive.longitude;
          dev.speed = prevLive.speed;
          dev.accuracy = prevLive.accuracy;
          dev.gps_timestamp = prevLive.gps_timestamp || prevLive._coordTs;
          dev._coordTs = prevLive._coordTs || prevLive.gps_timestamp;
          dev.is_placeholder = false;
        } else {
          dev._coordTs = dev.gps_timestamp || prevLive._coordTs || dev.last_seen;
        }
      } else if (dev.gps_timestamp) {
        dev._coordTs = dev.gps_timestamp;
      }
      state.devices.set(dev.device_id, dev);
      const isSosActive = Boolean(dev.is_sos) || dev.alert_type === 'fall_detected';
      if (isSosActive) {
        const silencedUntil = (typeof window.silencedSosDevices !== 'undefined' && window.silencedSosDevices)
          ? (window.silencedSosDevices.get(devKey) || 0)
          : 0;
        if (Date.now() >= silencedUntil) {
          window.activeSosDeviceId = dev.device_id;
          const isFall = dev.alert_type === 'fall_detected';
          const banner = document.getElementById('alertBanner');
          if (banner) {
            const titleEl = document.getElementById('alertPopupTitle');
            const subEl = document.getElementById('alertPopupSubtitle');
            if (titleEl) {
              titleEl.textContent = isFall
                ? `🚨 ¡CAÍDA DETECTADA: ${dev.device_id.toUpperCase()}!`
                : `¡ALERTA SOS: ${dev.device_id.toUpperCase()}!`;
            }
            if (subEl) {
              subEl.textContent = isFall
                ? 'El acelerómetro ha detectado un fuerte impacto contra el suelo'
                : 'Ha pulsado el botón de emergencia SOS';
            }
            banner.classList.remove('hidden');
          }
          try {
            if (window.VigiaNative && typeof window.VigiaNative.triggerAlert === 'function') {
              window.VigiaNative.triggerAlert(
                isFall ? 'fall' : 'sos',
                isFall ? `🚨 ¡CAÍDA DETECTADA: ${dev.device_id.toUpperCase()}!` : `¡ALERTA ${dev.device_id.toUpperCase()}!`,
                isFall ? 'Fuerte impacto contra el suelo detectado por el acelerómetro' : 'Ha pulsado el botón de emergencia SOS',
                dev.device_id
              );
            }
          } catch (_) {}
          if (isFall && typeof showFallAlert === 'function') {
            showFallAlert(dev.device_id, dev.latitude, dev.longitude, dev.battery_level, dev.last_seen);
          }
        }
      }
      const isChg = Boolean(dev.is_charging);
      const batLvl = dev.battery_level !== undefined && dev.battery_level !== null ? Number(dev.battery_level) : 100;
      if (isChg || batLvl > 25) {
        batteryAlertDismissed.delete(devKey);
        try { localStorage.removeItem(`vigia_bat_dismissed_${devKey}`); } catch (_) {}
      }
      if (batLvl <= 20 && !isChg) {
        showBatteryAlert(dev.device_id, batLvl, isChg, dev.latitude, dev.longitude);
      }
    });

    if (!state.activeDeviceId) {
      const primaryDev = devicesList[0];
      state.activeDeviceId = primaryDev.device_id;

      if (primaryDev.latitude && primaryDev.longitude) {
        map.flyTo({
          center: [primaryDev.longitude, primaryDev.latitude],
          zoom: 17,
          pitch: state.currentStyleKey === 'liberty' ? 55 : 0,
          duration: 1800,
          essential: true
        });
      }
    } else if (
      state.isFollowMode &&
      !state.isPickingGeofencePoint &&
      !state.pickerMode &&
      !isAnyHistoryModalOpen() &&
      !state.userExplicitlySelectedTrip &&
      (Date.now() - (state._lastUserMapDragTs || 0) > 4000)
    ) {
      const activeDev = state.devices.get(state.activeDeviceId);
      if (activeDev && activeDev.latitude && activeDev.longitude) {
        const c = map.getCenter();
        const distFromCenterKm = haversineKm(c.lat, c.lng, activeDev.latitude, activeDev.longitude);
        if (distFromCenterKm > 0.015) {
          map.easeTo({
            center: [activeDev.longitude, activeDev.latitude],
            duration: 1000
          });
        }
      }
    }

    renderDeviceChips();
    updateDeviceMarkers();
    updateBottomSheetUI();

    if (devsNeedingAvatarFetch.length > 0) {
      Promise.allSettled(
        devsNeedingAvatarFetch.map(async (devId) => {
          const profRes = await fetch(`/api/devices/${encodeURIComponent(devId)}/profile?family_id=${encodeURIComponent(state.familyId)}`, {
            credentials: 'include',
            cache: 'no-store'
          });
          if (!profRes.ok) return false;
          const prof = await profRes.json();
          const curDev = state.devices.get(devId);
          if (curDev && prof) {
            let changed = false;
            if (prof.avatar && String(prof.avatar).trim()) {
              curDev.avatar = prof.avatar;
              try { localStorage.setItem(`vigia_avatar_${String(devId).toLowerCase()}`, prof.avatar); } catch (_) {}
              changed = true;
            }
            if (prof.profile_type) curDev.profile_type = prof.profile_type;
            if (prof.is_special_needs !== undefined) curDev.is_special_needs = Boolean(prof.is_special_needs);
            return changed;
          }
          return false;
        })
      ).then((results) => {
        if (results.some(r => r.status === 'fulfilled' && r.value)) {
          renderDeviceChips();
          updateDeviceMarkers();
          updateBottomSheetUI();
        }
      });
    }
  } catch (err) {
    console.error('Error obteniendo dispositivos:', err);
  }
}

function renderDeviceChips() {
  const container = document.getElementById('deviceChipsBar');
  if (!container) return;

  container.innerHTML = '';
  if (state.devices.size === 0) {
    const emptyChip = document.createElement('button');
    emptyChip.type = 'button';
    emptyChip.className = 'px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xl bg-amber-600 hover:bg-amber-700 text-white ring-2 ring-amber-300';
    emptyChip.innerHTML = '<span>➕</span><span>Vincular Hijo / Persona</span>';
    emptyChip.addEventListener('click', (e) => {
      if (e) e.stopPropagation();
      hapticFeedback();
      openNoDevicesLinkedModal();
    });
    container.appendChild(emptyChip);
    return;
  }

  state.devices.forEach((dev, devId) => {
    const isActive = devId === state.activeDeviceId;
    const pType = String(dev.profile_type || 'child').toLowerCase();
    const isElder = pType === 'elderly' || pType === 'senior' || String(dev.device_id || '').toLowerCase().includes('abuel');

    // Nombre corto debajo del escudo al aire (ej. "Abuelo Antonio" -> "Abuelo")
    const rawName = String(dev.device_id || '').trim();
    const shortName = rawName.toLowerCase().startsWith('abuelo ')
      ? 'Abuelo'
      : (rawName.toLowerCase().startsWith('abuela ') ? 'Abuela' : rawName.split(' ')[0]);

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.id = `deviceChip_${devId}`;
    chip.className = `flex flex-col items-center justify-start cursor-pointer transition-all duration-200 active:scale-90 shrink-0 bg-transparent border-0 p-0 select-none ${
      isActive ? 'scale-105 opacity-100' : 'opacity-85 hover:opacity-100'
    }`;
    chip.title = isActive
      ? `Toca de nuevo para abrir el Menú Especial y Ajustes de ${escapeHtml(rawName)}`
      : `Toca para ver a ${escapeHtml(rawName)} en el mapa 3D`;

    const glowClass = isActive
      ? (isElder ? 'drop-shadow-[0_0_8px_rgba(245,158,11,0.95)]' : 'drop-shadow-[0_0_8px_rgba(14,165,233,0.95)]')
      : 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]';

    const nameColorClass = isActive
      ? (isElder ? 'text-amber-900 font-black' : 'text-sky-800 font-black')
      : 'text-[#2C251E] font-extrabold';

    chip.innerHTML = `
      <div class="relative flex items-center justify-center ${glowClass}">
        ${renderChildShield(dev.avatar, dev.device_id, Boolean(dev.is_sos), 'w-9 h-[39px] sm:w-10 sm:h-[43px]')}
      </div>
      <span class="mt-0.5 text-[10px] leading-none tracking-tight max-w-[50px] truncate ${nameColorClass}" style="text-shadow: 0 1px 3px rgba(255,255,255,0.98), 0 0 6px rgba(255,255,255,0.95), 0 -1px 2px rgba(255,255,255,0.95);">
        ${escapeHtml(shortName)}
      </span>
    `;

    chip.addEventListener('click', (e) => {
      if (e) e.stopPropagation();
      hapticFeedback();
      const wasAlreadyActive = (devId === state.activeDeviceId);
      selectDevice(devId);
      if (wasAlreadyActive || state.devices.size === 1) {
        openChildSettingsModal(devId);
      }
      if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 26) {
        goToVigiaTourStep(27, true);
      }
    });

    container.appendChild(chip);
  });

  if (state.devices.size > 1) {
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.id = 'deviceChip_ALL';
    allChip.className = 'flex flex-col items-center justify-start cursor-pointer transition-all duration-200 active:scale-90 shrink-0 bg-transparent border-0 p-0 select-none opacity-90 hover:opacity-100';
    allChip.title = 'Encuadrar a todos los miembros de la familia en el mapa 3D';
    allChip.innerHTML = `
      <div class="relative flex items-center justify-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">
        ${renderChildShield('👨‍👩‍👧‍👦', 'Todos', false, 'w-9 h-[39px] sm:w-10 sm:h-[43px]')}
      </div>
      <span class="mt-0.5 text-[10px] leading-none tracking-tight font-extrabold text-indigo-900" style="text-shadow: 0 1px 3px rgba(255,255,255,0.98), 0 0 6px rgba(255,255,255,0.95), 0 -1px 2px rgba(255,255,255,0.95);">
        Todos
      </span>
    `;
    allChip.addEventListener('click', (e) => {
      if (e) e.stopPropagation();
      hapticFeedback();
      fitAllFamilyDevicesOnMap();
    });
    container.appendChild(allChip);
  }
}

function fitAllFamilyDevicesOnMap() {
  if (!map || state.devices.size === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  let count = 0;
  state.devices.forEach((d) => {
    if (d.latitude && d.longitude) {
      bounds.extend([d.longitude, d.latitude]);
      count++;
    }
  });
  if (count > 0) {
    map.fitBounds(bounds, {
      padding: { top: 110, bottom: 220, left: 60, right: 60 },
      maxZoom: 16.5,
      pitch: state.currentStyleKey === 'liberty' ? 45 : 0,
      duration: 1400
    });
    showToast(`Mostrando los ${count} miembros de la familia en el mapa 3D`, 'info');
  }
}

function selectDevice(devId) {
  if (state.activeDeviceId !== devId) {
    state.userExplicitlySelectedTrip = false;
    state.selectedTripId = 'all';
    state.deviceTrips = [];
  }
  state.activeDeviceId = devId;
  renderDeviceChips();
  updateBottomSheetUI();

  const dev = state.devices.get(devId);
  if (dev && dev.latitude && dev.longitude) {
    const targetPitch = state.currentStyleKey === 'liberty' ? 55 : 0;
    map.flyTo({
      center: [dev.longitude, dev.latitude],
      zoom: 17.5,
      pitch: targetPitch,
      duration: 1500,
      essential: true
    });
  }

  state.isRouteVisible = true;
  fetchHistory(devId, getLocalDateStr());
  if (typeof loadDeviceTrips === 'function') {
    loadDeviceTrips(devId, getLocalDateStr());
  }
}

function updateDeviceMarkers() {
  state.devices.forEach((dev, devId) => {
    if (!dev.latitude || !dev.longitude) return;

    let marker = state.deviceMarkers.get(devId);
    if (!marker) {
      const el = createDeviceMarkerElement(dev);

      marker = new maplibregl.Marker({
        element: el,
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport'
      })
      .setLngLat([dev.longitude, dev.latitude])
      .addTo(map);

      state.deviceMarkers.set(devId, marker);
    } else {
      marker.setLngLat([dev.longitude, dev.latitude]);
      updateDeviceMarkerElement(marker.getElement(), dev);
    }

    const existingPopup = marker.getPopup();
    if (existingPopup) {
      existingPopup.setHTML(buildDevicePopupHtml(dev));
    } else {
      marker.setPopup(createDevicePopup(dev));
    }
  });
}

function createDeviceMarkerElement(dev) {
  const el = document.createElement('div');
  el.className = 'billboard-marker relative flex flex-col items-center cursor-pointer select-none';
  el.id = `marker-${dev.device_id}`;
  updateDeviceMarkerElement(el, dev);

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    hapticFeedback();
    selectDevice(dev.device_id);
    if (state.deviceMarkers) {
      state.deviceMarkers.forEach((otherMarker, otherId) => {
        if (otherId !== dev.device_id) {
          const p = otherMarker && typeof otherMarker.getPopup === 'function' ? otherMarker.getPopup() : null;
          if (p && typeof p.isOpen === 'function' && p.isOpen()) {
            otherMarker.togglePopup();
          }
        }
      });
      const marker = state.deviceMarkers.get(dev.device_id);
      if (marker && typeof marker.togglePopup === 'function') {
        marker.togglePopup();
      }
    }
  });

  return el;
}

window._deviceActiveRouteTransit = window._deviceActiveRouteTransit || {};

function _distMetersLatLng(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function _distPointToSegmentMeters(pLat, pLng, aLat, aLng, bLat, bLng) {
  const cosLat = Math.cos(((aLat + bLat) * 0.5 * Math.PI) / 180);
  const dx = (bLng - aLng) * cosLat;
  const dy = bLat - aLat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-12) return _distMetersLatLng(pLat, pLng, aLat, aLng);
  let t = (((pLng - aLng) * cosLat) * dx + (pLat - aLat) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projLat = aLat + t * dy;
  const projLng = aLng + (t * dx) / Math.max(cosLat, 1e-6);
  return _distMetersLatLng(pLat, pLng, projLat, projLng);
}

function _resolveTransportDescriptor(rModeRaw, rNameRaw, destNameRaw, devId) {
  const rMode = String(rModeRaw || 'pedestrian').toLowerCase();
  const combinedText = `${rNameRaw || ''} ${destNameRaw || ''}`.toLowerCase();
  const devObj = state.devices && state.devices.get(devId);
  const pType = String(devObj?.profile_type || '').toLowerCase();
  const isElder = (typeof window.isElderDevice === 'function' && window.isElderDevice(devId))
    || pType === 'elderly' || pType === 'senior' || String(devId || '').toLowerCase().includes('abuel');
  const isImsersoOrDayCenter =
    rMode === 'imserso' ||
    rMode === 'day_center' ||
    rMode === 'centro_dia' ||
    combinedText.includes('imserso') ||
    combinedText.includes('centro de d') ||
    combinedText.includes('centro dia') ||
    ((rMode === 'school' || rMode === 'bus') && isElder);

  if (isImsersoOrDayCenter) {
    return {
      type: 'imserso',
      icon: '🚐',
      plate: 'BUS IMSERSO',
      label: 'Bus IMSERSO',
      fullLabel: `🚐 En Autobús IMSERSO${destNameRaw ? ' hacia ' + destNameRaw : ' (Centro de Día)'}`,
      routeName: rNameRaw || 'Ruta Centro de Día',
      destName: destNameRaw || 'Centro de Día',
      pillClass: 'bg-teal-600 text-white border-teal-300',
      speedColorClass: 'text-teal-700'
    };
  }
  if (rMode === 'school' || rMode === 'bus') {
    return {
      type: 'school_bus',
      icon: '🚌',
      plate: 'BUS ESCOLAR',
      label: 'Bus Escolar',
      fullLabel: `🚌 En Autobús Escolar${destNameRaw ? ' hacia ' + destNameRaw : ''}`,
      routeName: rNameRaw || 'Ruta Escolar',
      destName: destNameRaw || 'Colegio',
      pillClass: 'bg-sky-600 text-white border-sky-300',
      speedColorClass: 'text-sky-700'
    };
  }
  if (rMode === 'car' || rMode === 'driving') {
    return {
      type: 'car',
      icon: '🚗',
      plate: 'EN COCHE',
      label: 'En Coche',
      fullLabel: `🚗 En Coche${destNameRaw ? ' hacia ' + destNameRaw : ''}`,
      routeName: rNameRaw || 'Ruta en Coche',
      destName: destNameRaw || 'Destino',
      pillClass: 'bg-amber-600 text-white border-amber-300',
      speedColorClass: 'text-amber-700'
    };
  }
  return null;
}

function getDeviceActiveTransportOnMap(dev) {
  if (!dev || !dev.latitude || !dev.longitude) return null;
  const devId = dev.device_id || '';
  const normDev = _stripDeviceDiacritics(devId);
  const speed = Number(dev.speed_kmh || dev.speed || 0);

  const activeTransit = window._deviceActiveRouteTransit && window._deviceActiveRouteTransit[devId];
  if (activeTransit && (Date.now() - (activeTransit.ts || 0)) < 90 * 60 * 1000) {
    const desc = _resolveTransportDescriptor(activeTransit.route_mode, activeTransit.route_name, activeTransit.destination_name, devId);
    if (desc) return desc;
  }

  if (state.safeRoutes && state.safeRoutes.size > 0) {
    let bestMatch = null;
    let bestDist = Infinity;

    state.safeRoutes.forEach(r => {
      if (!r || r.is_active === false) return;
      const rDev = r.device_id || '';
      const normRDev = _stripDeviceDiacritics(rDev);
      if (rDev && normRDev !== normDev && rDev !== devId) return;

      const desc = _resolveTransportDescriptor(r.route_mode, r.name, r.destination_name, devId);
      if (!desc) return;

      let waypoints = [];
      if (Array.isArray(r.waypoints) && r.waypoints.length >= 2) {
        waypoints = r.waypoints;
      } else if (typeof r.waypoints === 'string') {
        try { waypoints = JSON.parse(r.waypoints); } catch (_) {}
      } else if (r.waypoints_json) {
        try { waypoints = JSON.parse(r.waypoints_json); } catch (_) {}
      }
      if ((!waypoints || waypoints.length < 2) && r.origin_lat && r.destination_lat) {
        waypoints = [[r.origin_lat, r.origin_lng], [r.destination_lat, r.destination_lng]];
      }
      if (!waypoints || waypoints.length < 2) return;

      let minDist = Infinity;
      for (let i = 0; i < waypoints.length - 1; i++) {
        const pA = waypoints[i];
        const pB = waypoints[i + 1];
        const aLat = Array.isArray(pA) ? Number(pA[0]) : Number(pA.lat || pA.latitude);
        const aLng = Array.isArray(pA) ? Number(pA[1]) : Number(pA.lng || pA.longitude);
        const bLat = Array.isArray(pB) ? Number(pB[0]) : Number(pB.lat || pB.latitude);
        const bLng = Array.isArray(pB) ? Number(pB[1]) : Number(pB.lng || pB.longitude);
        const d = _distPointToSegmentMeters(dev.latitude, dev.longitude, aLat, aLng, bLat, bLng);
        if (d < minDist) minDist = d;
      }

      const corridorLimit = Math.max(Number(r.corridor_radius_meters || 50) + 65, 110);
      if (minDist <= corridorLimit) {
        const origLat = Number(r.origin_lat || waypoints[0][0]);
        const origLng = Number(r.origin_lng || waypoints[0][1]);
        const destLat = Number(r.destination_lat || waypoints[waypoints.length - 1][0]);
        const destLng = Number(r.destination_lng || waypoints[waypoints.length - 1][1]);
        const distOrig = _distMetersLatLng(dev.latitude, dev.longitude, origLat, origLng);
        const distDest = _distMetersLatLng(dev.latitude, dev.longitude, destLat, destLng);

        const isTravelingRoute = (speed >= 3) || (distOrig > 50 && distDest > 50);
        if (isTravelingRoute && minDist < bestDist) {
          bestDist = minDist;
          bestMatch = desc;
        }
      }
    });

    if (bestMatch) return bestMatch;
  }

  if (speed >= 20) {
    return {
      type: 'car',
      icon: '🚗',
      plate: 'EN COCHE',
      label: 'En Coche',
      fullLabel: '🚗 En desplazamiento en Coche',
      routeName: null,
      destName: null,
      pillClass: 'bg-amber-600 text-white border-amber-300',
      speedColorClass: 'text-amber-700'
    };
  }

  return null;
}

window._deviceVehicleOrientation = window._deviceVehicleOrientation || new Map();

function _resolveVehicleFacingRight(dev) {
  if (!dev || !dev.device_id) return true;
  const key = String(dev.device_id);
  const prev = window._deviceVehicleOrientation.get(key) || { lat: dev.latitude, lng: dev.longitude, facingRight: true };
  let facingRight = prev.facingRight;

  const rawHeading = dev.heading ?? dev.bearing ?? dev.course;
  if (rawHeading !== undefined && rawHeading !== null && Number.isFinite(Number(rawHeading))) {
    const h = ((Number(rawHeading) % 360) + 360) % 360;
    if (h > 10 && h < 170) facingRight = true;
    else if (h > 190 && h < 350) facingRight = false;
  } else if (prev.lat != null && prev.lng != null && dev.latitude != null && dev.longitude != null) {
    const dLng = Number(dev.longitude) - Number(prev.lng);
    if (Math.abs(dLng) > 0.000035) {
      facingRight = dLng >= 0;
    }
  }

  window._deviceVehicleOrientation.set(key, {
    lat: dev.latitude,
    lng: dev.longitude,
    facingRight
  });
  return facingRight;
}

function _build3dWheelSvg(cx, cy, rx, ry, rimHighlight = '#E2E8F0', rimDark = '#64748B') {
  return `
    <g>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx + 2.2}" ry="${ry + 2.2}" fill="#0B1120" />
      <ellipse cx="${cx + 1.2}" cy="${cy + 0.5}" rx="${rx}" ry="${ry}" fill="#1E293B" stroke="#0F172A" stroke-width="1.2" />
      <ellipse cx="${cx + 1.6}" cy="${cy + 0.6}" rx="${(rx * 0.62).toFixed(1)}" ry="${(ry * 0.62).toFixed(1)}" fill="${rimDark}" stroke="${rimHighlight}" stroke-width="1.3" />
      <line x1="${(cx + 1.6 - rx * 0.48).toFixed(1)}" y1="${(cy + 0.6).toFixed(1)}" x2="${(cx + 1.6 + rx * 0.48).toFixed(1)}" y2="${(cy + 0.6).toFixed(1)}" stroke="${rimHighlight}" stroke-width="1.4" stroke-linecap="round" />
      <line x1="${(cx + 1.6).toFixed(1)}" y1="${(cy + 0.6 - ry * 0.5).toFixed(1)}" x2="${(cx + 1.6).toFixed(1)}" y2="${(cy + 0.6 + ry * 0.5).toFixed(1)}" stroke="${rimHighlight}" stroke-width="1.4" stroke-linecap="round" />
      <ellipse cx="${cx + 1.8}" cy="${cy + 0.6}" rx="${(rx * 0.22).toFixed(1)}" ry="${(ry * 0.22).toFixed(1)}" fill="#0F172A" stroke="${rimHighlight}" stroke-width="0.9" />
    </g>
  `;
}

function _build3dCarSvg(uid, isSos, isMoving) {
  const cTop = isSos ? '#FCA5A5' : '#93C5FD';
  const cMid = isSos ? '#DC2626' : '#2563EB';
  const cDark = isSos ? '#7F1D1D' : '#1E3A8A';
  const cSide = isSos ? '#B91C1C' : '#1D4ED8';
  const cSideBot = isSos ? '#450A0A' : '#0F172A';
  const cFront = isSos ? '#991B1B' : '#1E40AF';

  return `
    <svg viewBox="0 0 148 96" class="w-[92px] h-[60px] overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}_sh" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0.52" />
          <stop offset="65%" stop-color="#020617" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="${uid}_roof" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${cTop}" />
          <stop offset="55%" stop-color="${cMid}" />
          <stop offset="100%" stop-color="${cDark}" />
        </linearGradient>
        <linearGradient id="${uid}_side" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${cMid}" />
          <stop offset="55%" stop-color="${cSide}" />
          <stop offset="100%" stop-color="${cSideBot}" />
        </linearGradient>
        <linearGradient id="${uid}_front" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${cFront}" />
          <stop offset="100%" stop-color="${cSideBot}" />
        </linearGradient>
        <linearGradient id="${uid}_glass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.92" />
          <stop offset="38%" stop-color="#1E293B" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0.98" />
        </linearGradient>
        <linearGradient id="${uid}_beam" x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#FEF08A" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- Sombra realista en asfalto -->
      <ellipse cx="75" cy="79" rx="57" ry="13" fill="url(#${uid}_sh)" />

      <!-- Haz de luz LED delantero -->
      <polygon points="124,54 147,62 142,74 118,62" fill="url(#${uid}_beam)" />

      <!-- Neumático delantero derecho asomando -->
      <ellipse cx="122" cy="69" rx="7.5" ry="9.5" fill="#090D16" />

      <!-- Carrocería lateral izquierda 3D -->
      <path d="M 19 42 L 26 39 L 76 46 L 99 51 L 98 73 L 21 59 Q 17 55 19 42 Z" fill="url(#${uid}_side)" stroke="#0F172A" stroke-width="0.8" />
      <!-- Faldón inferior SUV oscuro -->
      <path d="M 20 55 L 98 68 L 98 73 L 21 59 Z" fill="#0F172A" opacity="0.85" />
      <!-- Línea de carácter lateral y manillas -->
      <line x1="25" y1="48" x2="90" y2="57" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1" />
      <rect x="44" y="47" width="5" height="1.8" rx="0.9" transform="rotate(7 44 47)" fill="#E2E8F0" opacity="0.85" />
      <rect x="64" y="50" width="5" height="1.8" rx="0.9" transform="rotate(7 64 50)" fill="#E2E8F0" opacity="0.85" />

      <!-- Capó esculpido 3D -->
      <polygon points="76,46 116,38 131,43 99,51" fill="url(#${uid}_roof)" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="0.7" />
      <line x1="87" y1="44" x2="113" y2="47" stroke="#FFFFFF" stroke-opacity="0.32" stroke-width="1" />

      <!-- Frontal / Parrilla / Paragolpes 3D -->
      <polygon points="99,51 131,43 132,59 98,73" fill="url(#${uid}_front)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="107,53 127,48 126,57 108,63" fill="#090D16" stroke="#94A3B8" stroke-width="0.7" />
      <line x1="108" y1="57" x2="126" y2="52" stroke="#CBD5E1" stroke-width="1.1" />
      <polygon points="104,67 128,58 128,62 104,71" fill="#94A3B8" opacity="0.9" />

      <!-- Faros LED delanteros -->
      <polygon points="99,52 106,50.5 106,55 99,56.5" fill="#FEF9C3" stroke="#FDE047" stroke-width="0.7" />
      <polygon points="126,45 131,43.8 131,48.2 126,49.5" fill="#FEF9C3" stroke="#FDE047" stroke-width="0.7" />

      <!-- Piloto trasero LED rojo -->
      <polygon points="18,43 23,44 22.5,49.5 18,48.5" fill="#EF4444" stroke="#FCA5A5" stroke-width="0.6" />

      <!-- Cabina acristalada + Techo 3D -->
      <polygon points="28,24 68,18 100,22 64,29" fill="url(#${uid}_roof)" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="0.8" />
      <!-- Techo solar panorámico -->
      <polygon points="40,23.5 67,20 88,22.5 62,26.8" fill="#0F172A" opacity="0.75" />
      <!-- Barras de techo metálicas -->
      <line x1="32" y1="24.5" x2="62" y2="28.5" stroke="#E2E8F0" stroke-width="1.2" stroke-linecap="round" />
      <line x1="69" y1="18.5" x2="97" y2="22" stroke="#CBD5E1" stroke-width="1.1" stroke-linecap="round" />

      <!-- Parabrisas delantero inclinado con reflejo -->
      <polygon points="64,29 100,22 116,38 76,46" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.9" />
      <polygon points="73,30 84,28 91,39 79,41" fill="#FFFFFF" opacity="0.22" />

      <!-- Ventanillas laterales 3D con pilares B y C -->
      <polygon points="24,40 28,24 64,29 75,45" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.9" />
      <polygon points="47,26.8 51,27.3 53,43 49,42.5" fill="#0F172A" />
      <polygon points="31,24.8 34.5,25.2 35,41 31.5,40.5" fill="#0F172A" />

      <!-- Retrovisor lateral -->
      <path d="M 74 40 L 80 39 L 81 43 L 75 44 Z" fill="${cMid}" stroke="#0F172A" stroke-width="0.7" />

      ${isSos ? `<ellipse cx="64" cy="22" rx="4.5" ry="2.8" fill="#EF4444" stroke="#FEE2E2" stroke-width="0.8" class="vehicle-beacon-pulse" />` : ''}

      <!-- Ruedas 3D en perspectiva -->
      ${_build3dWheelSvg(36, 61, 9.5, 11.5)}
      ${_build3dWheelSvg(83, 69, 10, 12)}
    </svg>
  `;
}

function _build3dSchoolBusSvg(uid, isSos, isMoving) {
  const bRoof = isSos ? '#FCA5A5' : '#FEF08A';
  const bMain = isSos ? '#DC2626' : '#F59E0B';
  const bDark = isSos ? '#7F1D1D' : '#B45309';
  const bFront = isSos ? '#991B1B' : '#D97706';
  const bCap = isSos ? '#FEE2E2' : '#FFFBEB';

  return `
    <svg viewBox="0 0 164 104" class="w-[104px] h-[66px] overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}_sh" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0.52" />
          <stop offset="68%" stop-color="#020617" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="${uid}_side" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${bRoof}" />
          <stop offset="35%" stop-color="${bMain}" />
          <stop offset="100%" stop-color="${bDark}" />
        </linearGradient>
        <linearGradient id="${uid}_front" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bMain}" />
          <stop offset="100%" stop-color="${bDark}" />
        </linearGradient>
        <linearGradient id="${uid}_glass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.92" />
          <stop offset="42%" stop-color="#1E293B" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0.98" />
        </linearGradient>
        <linearGradient id="${uid}_beam" x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#FEF08A" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- Sombra realista en asfalto -->
      <ellipse cx="82" cy="87" rx="64" ry="13" fill="url(#${uid}_sh)" />

      <!-- Haz de luz delantero -->
      <polygon points="138,60 162,68 157,80 132,68" fill="url(#${uid}_beam)" />

      <!-- Neumático delantero derecho asomando -->
      <ellipse cx="136" cy="75" rx="8" ry="10" fill="#090D16" />

      <!-- Cuerpo lateral izquierdo del autobús -->
      <path d="M 14 23 L 88 30 L 96 52 L 112 56 L 111 78 L 15 62 Z" fill="url(#${uid}_side)" stroke="#451A03" stroke-width="0.9" />

      <!-- Franjas negras clásicas de seguridad escolar -->
      <polygon points="15,47 89,57 89,60 15,50" fill="#0F172A" opacity="0.88" />
      <polygon points="15,53 89,64 89,66.5 15,55.5" fill="#0F172A" opacity="0.72" />

      <!-- Techo 3D con cubierta blanca reflectante -->
      <polygon points="14,23 56,14 123,21 88,30" fill="${bCap}" stroke="#92400E" stroke-width="0.8" />
      <!-- Trampilla / Aire acondicionado de techo 3D -->
      <polygon points="44,21 63,17 75,19 56,23" fill="#CBD5E1" stroke="#64748B" stroke-width="0.7" />
      <polygon points="44,21 56,23 56,25 44,23" fill="#94A3B8" />

      <!-- Parabrisas panorámico dividido -->
      <polygon points="88,30 123,21 130,44 96,53" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.9" />
      <line x1="106" y1="25.5" x2="113" y2="48.5" stroke="#0F172A" stroke-width="1.3" />
      <polygon points="94,31 103,29 107,43 98,45" fill="#FFFFFF" opacity="0.22" />

      <!-- 4 Ventanas laterales escolares en perspectiva 3D -->
      <polygon points="19,27 33,28.5 33,42.5 19,40.5" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="36,29 50,30.5 50,44.5 36,42.5" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="53,31 67,32.5 67,46.5 53,44.5" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="70,32.8 83,34.2 83,48.2 70,46.5" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />

      <!-- Puerta acristalada plegable de subida -->
      <polygon points="88,34 97,36 99,71 89,69" fill="${bFront}" stroke="#451A03" stroke-width="0.8" />
      <polygon points="90,37 96,38.5 97,56 90.5,54.5" fill="url(#${uid}_glass)" />

      <!-- Morro / Capó escolar 3D -->
      <polygon points="96,53 130,44 143,48 112,57" fill="${bRoof}" stroke="#78350F" stroke-width="0.8" />
      <!-- Parrilla frontal y paragolpes acero -->
      <polygon points="112,57 143,48 143,66 111,78" fill="url(#${uid}_front)" stroke="#451A03" stroke-width="0.8" />
      <polygon points="119,58 138,52 138,62 119,69" fill="#1E293B" stroke="#CBD5E1" stroke-width="0.8" />
      <line x1="120" y1="62" x2="137" y2="56" stroke="#E2E8F0" stroke-width="0.9" />
      <line x1="120" y1="65" x2="137" y2="59" stroke="#E2E8F0" stroke-width="0.9" />
      <polygon points="110,73 144,62 144,66.5 110,78" fill="#0F172A" />

      <!-- Faros delanteros + Intermitentes superiores -->
      <circle cx="115" cy="63" r="2.6" fill="#FEF9C3" stroke="#FDE047" stroke-width="0.7" />
      <circle cx="140" cy="54" r="2.4" fill="#FEF9C3" stroke="#FDE047" stroke-width="0.7" />
      <circle cx="94" cy="30" r="1.8" fill="#F97316" />
      <circle cx="118" cy="24" r="1.8" fill="#F97316" />

      <!-- Piloto trasero rojo -->
      <polygon points="14,50 18,50.8 18,55.5 14,54.5" fill="#EF4444" />

      <!-- Retrovisores externos de brazo largo -->
      <path d="M 90 36 L 97 35 L 98 42 L 92 43 Z" fill="#0F172A" />
      <path d="M 124 27 L 131 26 L 132 33 L 126 34 Z" fill="#0F172A" />

      <!-- Baliza rotativa en techo -->
      <ellipse cx="96" cy="23" rx="4" ry="2.5" fill="${isSos ? '#EF4444' : '#F59E0B'}" stroke="#FFFBEB" stroke-width="0.8" class="${(isMoving || isSos) ? 'vehicle-beacon-pulse' : ''}" />

      <!-- Ruedas 3D -->
      ${_build3dWheelSvg(36, 66, 10.2, 12.2, '#E2E8F0', '#94A3B8')}
      ${_build3dWheelSvg(96, 76, 10.2, 12.2, '#E2E8F0', '#94A3B8')}
    </svg>
  `;
}

function _build3dImsersoBusSvg(uid, isSos, isMoving) {
  const wTop = isSos ? '#FCA5A5' : '#FFFFFF';
  const wBody = isSos ? '#EF4444' : '#F1F5F9';
  const tBand = isSos ? '#991B1B' : '#0D9488';
  const tDark = isSos ? '#450A0A' : '#115E59';

  return `
    <svg viewBox="0 0 160 102" class="w-[102px] h-[65px] overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="${uid}_sh" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#020617" stop-opacity="0.50" />
          <stop offset="68%" stop-color="#020617" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="${uid}_white" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${wTop}" />
          <stop offset="70%" stop-color="${wBody}" />
          <stop offset="100%" stop-color="#CBD5E1" />
        </linearGradient>
        <linearGradient id="${uid}_teal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${tBand}" />
          <stop offset="100%" stop-color="${tDark}" />
        </linearGradient>
        <linearGradient id="${uid}_glass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#CCFBF1" stop-opacity="0.90" />
          <stop offset="40%" stop-color="#1E293B" stop-opacity="0.96" />
          <stop offset="100%" stop-color="#020617" stop-opacity="0.98" />
        </linearGradient>
        <linearGradient id="${uid}_beam" x1="0%" y1="0%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#E0F2FE" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- Sombra realista -->
      <ellipse cx="80" cy="86" rx="62" ry="13" fill="url(#${uid}_sh)" />

      <!-- Haz LED delantero -->
      <polygon points="134,58 158,66 153,78 128,66" fill="url(#${uid}_beam)" />

      <!-- Neumático delantero derecho -->
      <ellipse cx="132" cy="73" rx="7.5" ry="9.5" fill="#090D16" />

      <!-- Flanco lateral blanco perlado -->
      <path d="M 17 24 L 82 29 L 106 58 L 105 76 L 18 61 Z" fill="url(#${uid}_white)" stroke="#475569" stroke-width="0.8" />
      <!-- Banda corporativa Teal / IMSERSO -->
      <path d="M 18 48 L 105 61 L 105 76 L 18 61 Z" fill="url(#${uid}_teal)" />
      <!-- Filete luminoso separador -->
      <line x1="18" y1="48" x2="105" y2="61" stroke="#5EEAD4" stroke-width="1.2" opacity="0.9" />

      <!-- Techo alto aerodinámico -->
      <polygon points="17,24 58,15 117,21 82,29" fill="${wTop}" stroke="#94A3B8" stroke-width="0.8" />

      <!-- Módulo Climatizador A/C 3D en el techo -->
      <polygon points="40,20 69,15 86,18 57,23" fill="#E2E8F0" stroke="#64748B" stroke-width="0.8" />
      <polygon points="40,20 57,23 57,26.5 40,23.5" fill="#94A3B8" />
      <polygon points="57,23 86,18 86,21.5 57,26.5" fill="#CBD5E1" />
      <line x1="45" y1="21.5" x2="53" y2="23" stroke="#334155" stroke-width="1.2" />

      <!-- Parabrisas panorámico inclinado Sprinter -->
      <polygon points="82,29 117,21 131,45 98,54" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.9" />
      <polygon points="88,30 98,28 106,45 96,47" fill="#FFFFFF" opacity="0.22" />

      <!-- Ventanales panorámicos enrasados 3D -->
      <polygon points="22,28 43,30.2 43,45 22,42.2" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="46,30.5 67,32.8 67,47.5 46,45" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="70,33.2 84,35 90,50 70,47.5" fill="url(#${uid}_glass)" stroke="#0F172A" stroke-width="0.8" />
      <!-- Puerta lateral amplia accesible -->
      <path d="M 68 33 L 85 35 L 91 71 L 68 67 Z" fill="none" stroke="#0F172A" stroke-width="0.7" opacity="0.65" />

      <!-- Morro corto aerodinámico + parrilla frontal -->
      <polygon points="98,54 131,45 140,51 108,61" fill="url(#${uid}_white)" stroke="#64748B" stroke-width="0.7" />
      <polygon points="108,61 140,51 139,66 105,76" fill="url(#${uid}_teal)" stroke="#0F172A" stroke-width="0.8" />
      <polygon points="116,58 135,52 135,60 116,66" fill="#0F172A" stroke="#94A3B8" stroke-width="0.7" />
      <line x1="117" y1="62" x2="134" y2="56" stroke="#E2E8F0" stroke-width="1" />

      <!-- Faros LED -->
      <polygon points="107,58 114,56 114,61 107,63" fill="#F0FDFA" stroke="#5EEAD4" stroke-width="0.7" />
      <polygon points="135,50 140,48.5 140,53 135,54.5" fill="#F0FDFA" stroke="#5EEAD4" stroke-width="0.7" />

      <!-- Piloto trasero rojo -->
      <polygon points="17,45 21,45.8 21,51 17,50" fill="#EF4444" />

      <!-- Retrovisor -->
      <path d="M 88 38 L 94 37 L 95 42 L 89 43 Z" fill="#0F172A" />

      ${isSos ? `<ellipse cx="92" cy="23" rx="4.2" ry="2.5" fill="#EF4444" stroke="#FEE2E2" stroke-width="0.8" class="vehicle-beacon-pulse" />` : ''}

      <!-- Ruedas 3D -->
      ${_build3dWheelSvg(38, 65, 9.8, 11.8)}
      ${_build3dWheelSvg(94, 75, 9.8, 11.8)}
    </svg>
  `;
}

function renderVehicleMarkerOnMap(dev, transport, isSos = false) {
  const type = (transport && transport.type) || 'car';
  const speed = Number(dev?.speed_kmh || dev?.speed || 0);
  const isMoving = speed > 2;
  const facingRight = _resolveVehicleFacingRight(dev);
  const safeId = String(dev?.device_id || 'dev').replace(/[^a-zA-Z0-9_-]/g, '_');
  const uid = `v3d_${safeId}_${type}`;

  let svgHtml = '';
  if (type === 'school_bus') {
    svgHtml = _build3dSchoolBusSvg(uid, isSos, isMoving);
  } else if (type === 'imserso') {
    svgHtml = _build3dImsersoBusSvg(uid, isSos, isMoving);
  } else {
    svgHtml = _build3dCarSvg(uid, isSos, isMoving);
  }

  const flipStyle = facingRight ? '' : 'transform: scaleX(-1);';

  return `
    <div class="relative flex items-center justify-center select-none ${isMoving ? 'vehicle-3d-driving' : ''}" style="filter: drop-shadow(0 8px 12px rgba(15,23,42,0.38));">
      <div style="${flipStyle} transition: transform 0.35s ease;">
        ${svgHtml}
      </div>
    </div>
  `;
}

function updateDeviceMarkerElement(el, dev) {
  const isSos = Boolean(dev.is_sos);
  const isCharging = Boolean(dev.is_charging);
  const batteryPct = dev.battery_level ?? 100;
  const speed = Math.round(dev.speed_kmh || dev.speed || 0);
  const activeTransport = getDeviceActiveTransportOnMap(dev);

  let batteryBg = 'bg-emerald-500';
  if (batteryPct < 20) batteryBg = 'bg-rose-500';
  else if (batteryPct < 50) batteryBg = 'bg-amber-500';

  if (activeTransport) {
    const floatingNameBg = isSos
      ? 'bg-rose-600 text-white border-rose-200'
      : 'bg-slate-900/95 text-white border-white/30';
    const floatingDot = isSos
      ? '<span class="w-2 h-2 rounded-full bg-white animate-ping shrink-0"></span>'
      : '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"></span>';
    const pointerColor = isSos ? 'border-t-rose-600' : 'border-t-slate-900';
    const chipClass = isSos ? 'bg-rose-600 text-white border-rose-300' : activeTransport.pillClass;

    el.innerHTML = `
      <div class="relative flex flex-col items-center">
        <!-- Nombre flotante limpio encima del vehículo 3D (sin foto del menor) -->
        <div class="vehicle-name-float relative z-30 -mb-0.5 flex flex-col items-center pointer-events-none">
          <div class="px-2.5 py-0.5 rounded-full ${floatingNameBg} border shadow-[0_6px_16px_rgba(0,0,0,0.35)] backdrop-blur-sm flex items-center gap-1.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap">
            ${floatingDot}
            <span>${escapeHtml(dev.device_id)}</span>
          </div>
          <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px] ${pointerColor}"></div>
        </div>

        <!-- Vehículo 3D realista sobre el mapa -->
        <div class="relative flex items-center justify-center">
          <div class="${isSos ? 'radar-pulse-sos' : 'radar-pulse'}"></div>
          ${renderVehicleMarkerOnMap(dev, activeTransport, isSos)}
          <div class="absolute bottom-0.5 right-0 z-20 px-1.5 py-0.2 rounded-full ${batteryBg} text-white font-black text-[9px] border border-white/80 shadow-md">
            ${isCharging ? '⚡' : ''}${batteryPct}%
          </div>
        </div>

        <!-- Telemetría compacta bajo el vehículo (sin repetir nombre ni foto) -->
        <div class="mt-0.5 px-2 py-0.5 rounded-full ${chipClass} border text-[9px] font-extrabold shadow flex items-center gap-1 whitespace-nowrap">
          <span>${escapeHtml(activeTransport.label)}${activeTransport.destName ? ' ➔ ' + escapeHtml(activeTransport.destName) : ''}</span>
          <span class="opacity-75">·</span>
          <span class="font-mono">${speed} km/h</span>
        </div>
      </div>
    `;
    return;
  }

  const visualMarkerHtml = renderChildShield(dev.avatar, dev.device_id, isSos, 'w-16 h-[68px]');

  el.innerHTML = `
    <div class="relative flex items-center justify-center">
      <div class="${isSos ? 'radar-pulse-sos' : 'radar-pulse'}"></div>
      <div class="absolute -bottom-1.5 w-11 h-3.5 rounded-full ${isSos ? 'bg-rose-500/60' : 'bg-emerald-400/55'} blur-md pointer-events-none"></div>
      ${visualMarkerHtml}
      <div class="absolute -bottom-0.5 -right-1 z-20 px-1.5 py-0.2 rounded-full ${batteryBg} text-white font-black text-[9px] border border-amber-200 shadow-md">
        ${isCharging ? '⚡' : ''}${batteryPct}%
      </div>
    </div>
    <div class="mt-1 px-2.5 py-0.5 rounded-full bg-[#FFFDF9]/95 text-[#2C251E] border border-[#D5C7B3] shadow-lg flex items-center gap-1.5 text-[11px] font-bold">
      <span>${escapeHtml(dev.device_id)}</span>
      <span class="text-emerald-700 font-mono text-[10px]">${speed} km/h</span>
    </div>
  `;
}

function buildDevicePopupHtml(dev) {
  const isCharging = Boolean(dev.is_charging);
  const batteryPct = dev.battery_level ?? 100;
  const gf = getDeviceGeofence(dev, state.geofences);
  const activeTransport = getDeviceActiveTransportOnMap(dev);
  const gfLabel = activeTransport
    ? `${escapeHtml(activeTransport.fullLabel)}${activeTransport.routeName ? ' · ' + escapeHtml(activeTransport.routeName) : ''}`
    : (gf ? `📍 En ${escapeHtml(gf.name)} (${gf.zone_type === 'danger' ? 'Peligro' : 'Zona Segura'})` : 'En tránsito / Ciudad');
  const safeJsDevId = (typeof escapeJsSingleQuote === 'function') ? escapeJsSingleQuote(dev.device_id) : escapeHtml(dev.device_id);

  return `
    <div class="space-y-2 min-w-[200px]">
      <div class="flex items-center gap-2.5">
        ${renderChildShield(dev.avatar, dev.device_id, Boolean(dev.is_sos), 'w-12 h-[52px] shrink-0')}
        <div>
          <div class="font-bold text-sm text-[#2C251E] flex items-center gap-1.5">
            <span>${escapeHtml(dev.device_id)}</span>
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
          <div class="text-[11px] text-sky-700 font-medium">${gfLabel}</div>
        </div>
      </div>
      <div class="pt-2 border-t border-[#E6DDD0] text-[11px] space-y-1 text-[#6B5E4E]">
        <div class="flex justify-between">
          <span class="text-[#8A7B6B]">Batería:</span>
          <strong class="text-[#2C251E]">${isCharging ? '⚡ ' : ''}${batteryPct}%</strong>
        </div>
        <div class="flex justify-between">
          <span class="text-[#8A7B6B]">Velocidad:</span>
          <strong class="text-sky-700">${Math.round(dev.speed_kmh || dev.speed || 0)} km/h</strong>
        </div>
        <div class="flex justify-between">
          <span class="text-[#8A7B6B]">Último reporte:</span>
          <span class="text-[#6B5E4E]">${formatLastSeen(dev.last_seen || dev.timestamp)}</span>
        </div>
      </div>
      <div class="pt-2 border-t border-[#E6DDD0] flex items-center gap-1.5">
        <button onclick="openAudioModal('${safeJsDevId}')" class="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow cursor-pointer transition active:scale-95">
          <span>🎙️</span><span>Escuchar</span>
        </button>
        <button onclick="triggerQuickCalmDown('${safeJsDevId}')" class="py-1.5 px-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow cursor-pointer transition active:scale-95" title="Enviar pauta de calma">
          <span>🕊️</span><span>Calma</span>
        </button>
        <button onclick="openChildSettingsModal('${safeJsDevId}')" class="py-1.5 px-2 rounded-lg bg-[#FAF7F2] hover:bg-[#F2EAE0] text-[#2C251E] border border-[#D5C7B3] font-bold text-[10px] flex items-center justify-center gap-1 shadow cursor-pointer transition active:scale-95" title="Ajustes del menor">
          <span>⚙️</span>
        </button>
      </div>
    </div>
  `;
}

function createDevicePopup(dev) {
  return new maplibregl.Popup({ offset: 25 }).setHTML(buildDevicePopupHtml(dev));
}

/* =========================================================================
   2. CONTROLADORES DE LOS DESPLEGABLES FLOTANTES (CAPAS Y HERRAMIENTAS)
   ========================================================================= */

function initFloatingDropdowns() {
  const btnLayers = document.getElementById('mapLayerToggleBtn');
  const panelLayers = document.getElementById('mapLayerPanel');

  const btnTools = document.getElementById('mapToolsToggleBtn');
  const panelTools = document.getElementById('mapToolsPanel');

  // Toggle panel capas
  btnLayers.addEventListener('click', (e) => {
    e.stopPropagation();
    hapticFeedback();
    panelLayers.classList.toggle('hidden');
    panelTools.classList.add('hidden');
  });

  // Toggle panel herramientas
  btnTools.addEventListener('click', (e) => {
    e.stopPropagation();
    hapticFeedback();
    panelTools.classList.toggle('hidden');
    panelLayers.classList.add('hidden');
  });

  // Cerrar al tocar fuera
  document.addEventListener('click', () => {
    panelLayers.classList.add('hidden');
    panelTools.classList.add('hidden');
  });

  // Conexión de Herramientas dentro del panel desplegable:
  // 1. Orientar al Norte (Brújula)
  document.getElementById('toolResetNorth').addEventListener('click', () => {
    hapticFeedback();
    map.easeTo({ bearing: 0, duration: 600 });
    panelTools.classList.add('hidden');
  });

  // 2. Alternar Inclinación 3D / 2D
  document.getElementById('toolTogglePitch').addEventListener('click', () => {
    hapticFeedback();
    const curPitch = map.getPitch();
    if (curPitch > 25) {
      map.easeTo({ pitch: 0, duration: 700 });
    } else {
      map.easeTo({ pitch: 55, duration: 700 });
    }
    panelTools.classList.add('hidden');
  });

  // 3. Edificios 3D (ON / OFF)
  document.getElementById('toolToggleBuildings').addEventListener('click', () => {
    hapticFeedback();
    state.areBuildingsActive = !state.areBuildingsActive;
    const badge = document.getElementById('toolBuildingsBadge');
    badge.textContent = state.areBuildingsActive ? 'ON' : 'OFF';
    badge.className = state.areBuildingsActive ? 'text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold' : 'text-[10px] px-1.5 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] font-mono font-bold';
    applyBuildingsVisibility();
  });

  // 4. Auto-Seguir menor (ACTIVO por defecto; solo se desactiva/activa si el usuario pulsa este botón)
  updateFollowUI();
  document.getElementById('toolToggleFollow').addEventListener('click', () => {
    hapticFeedback();
    state.isFollowMode = !state.isFollowMode;
    try { localStorage.setItem('vigia_auto_follow', state.isFollowMode ? 'true' : 'false'); } catch (_) {}
    updateFollowUI();
    if (state.isFollowMode) {
      state._lastUserMapDragTs = 0;
      focusActiveDevice();
      showToast('🔒 Auto-Seguir al menor activado', 'success');
    } else {
      showToast('🎯 Auto-Seguir al menor desactivado', 'info');
    }
    panelTools.classList.add('hidden');
  });

  // 5. Trazado de ruta (ON / OFF)
  document.getElementById('toolToggleRoute').addEventListener('click', () => {
    hapticFeedback();
    state.isRouteVisible = !state.isRouteVisible;
    const badge = document.getElementById('toolRouteBadge');

    if (state.isRouteVisible) {
      badge.textContent = 'VER';
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-300 font-mono font-bold';
      renderRouteOnMap();
      if (map.getLayer('layer-route-glow')) map.setLayoutProperty('layer-route-glow', 'visibility', 'visible');
      if (map.getLayer('layer-route-core')) map.setLayoutProperty('layer-route-core', 'visibility', 'visible');
      if (map.getLayer('layer-route-hitbox')) map.setLayoutProperty('layer-route-hitbox', 'visibility', 'visible');
      if (state.routeStartMarker) state.routeStartMarker.getElement().style.display = 'block';
    } else {
      badge.textContent = 'OCULTO';
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] font-mono font-bold';
      if (map.getLayer('layer-route-glow')) map.setLayoutProperty('layer-route-glow', 'visibility', 'none');
      if (map.getLayer('layer-route-core')) map.setLayoutProperty('layer-route-core', 'visibility', 'none');
      if (map.getLayer('layer-route-hitbox')) map.setLayoutProperty('layer-route-hitbox', 'visibility', 'none');
      if (state.routeStartMarker) state.routeStartMarker.getElement().style.display = 'none';
      if (state.routeClickPopup) { state.routeClickPopup.remove(); state.routeClickPopup = null; }
    }
  });

  // 6. Zoom a la ruta / Rutas del día
  document.getElementById('toolFitRoute').addEventListener('click', () => {
    hapticFeedback();
    openTripsControlPanel();
    panelTools.classList.add('hidden');
  });
}

function applyBuildingsVisibility() {
  if (state.currentStyleKey === 'satellite') return;
  const isVisible = state.areBuildingsActive && state.currentStyleKey !== 'day_3d';
  const layers = map.getStyle().layers || [];
  layers.forEach(l => {
    if (l.type === 'fill-extrusion' || l.id.includes('building')) {
      try {
        map.setLayoutProperty(l.id, 'visibility', isVisible ? 'visible' : 'none');
      } catch (_) {}
    }
  });
}

function updateFollowUI() {
  const badge = document.getElementById('toolFollowBadge');
  const icon = document.getElementById('toolFollowIcon');
  if (state.isFollowMode) {
    badge.textContent = 'ACTIVO';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold';
    icon.textContent = '🔒';
  } else {
    badge.textContent = 'OFF';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] font-mono font-bold';
    icon.textContent = '🎯';
  }
}

map.on('dragstart', () => {
  state._lastUserMapDragTs = Date.now();
});
map.on('dragend', () => {
  state._lastUserMapDragTs = Date.now();
});

// Actualización de ángulo y brújula interna
map.on('rotate', updateCameraOrientation);
map.on('pitch', updateCameraOrientation);

function updateCameraOrientation() {
  const p = Math.round(map.getPitch());
  const b = Math.round(map.getBearing());

  const miniCompass = document.getElementById('compassNeedleMini');
  if (miniCompass) miniCompass.style.transform = `rotate(${-b}deg)`;

  const toolBearingDisplay = document.getElementById('toolBearingDisplay');
  if (toolBearingDisplay) toolBearingDisplay.textContent = `${b}°`;

  const toolPitchBadge = document.getElementById('toolPitchBadge');
  if (toolPitchBadge) {
    toolPitchBadge.textContent = p >= 25 ? `3D (${p}°)` : `2D (${p}°)`;
  }
}

/* =========================================================================
   3. SELECTOR DE ESTILOS (VECTOR 3D | DIARIA 3D | SATÉLITE 2D)
   ========================================================================= */

document.querySelectorAll('[data-style]').forEach(btn => {
  btn.addEventListener('click', () => {
    hapticFeedback();
    const styleKey = btn.dataset.style;
    setMapStyle(styleKey);
    document.getElementById('mapLayerPanel').classList.add('hidden');
  });
});

function setMapStyle(styleKey) {
  if (styleKey === state.currentStyleKey) return;
  const prevKey = state.currentStyleKey;
  state.currentStyleKey = styleKey;

  // Actualizar botones dentro del panel desplegable
  document.querySelectorAll('[data-style]').forEach(b => {
    b.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#54483B] hover:text-[#2C251E] hover:bg-[#F2EAE0] transition text-left cursor-pointer';
  });
  const activeBtn = document.querySelector(`[data-style="${styleKey}"]`);
  if (activeBtn) {
    activeBtn.className = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition text-left cursor-pointer bg-sky-600 text-white shadow ring-1 ring-sky-300/40';
  }

  if (styleKey === 'satellite') {
    map.setMaxPitch(0);
    map.touchPitch.disable();
    map.easeTo({ pitch: 0, bearing: 0, duration: 700 });
    map.setStyle(MAP_STYLES.satellite);
  } else if (styleKey === 'day_3d') {
    map.setMaxPitch(85);
    map.touchPitch.enable();
    map.dragRotate.enable();
    map.easeTo({ pitch: 55, duration: 700 });
    state.areBuildingsActive = false;
    const badge = document.getElementById('toolBuildingsBadge');
    if (badge) {
      badge.textContent = 'OFF';
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] font-mono font-bold';
    }
    if (prevKey === 'satellite') {
      map.setStyle(MAP_STYLES.day_3d);
    } else {
      applyBuildingsVisibility();
    }
  } else { // 'liberty' (Vector 3D con edificios)
    map.setMaxPitch(85);
    map.touchPitch.enable();
    map.dragRotate.enable();
    map.easeTo({ pitch: 55, duration: 700 });
    state.areBuildingsActive = true;
    const badge = document.getElementById('toolBuildingsBadge');
    if (badge) {
      badge.textContent = 'ON';
      badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold';
    }
    if (prevKey === 'satellite') {
      map.setStyle(MAP_STYLES.liberty);
    } else {
      applyBuildingsVisibility();
    }
  }
}

/* =========================================================================
   4. BOTTOM SHEET SWIPEABLE & TELEMETRÍA AVANZADA (LIFE360 UX)
   ========================================================================= */

function initBottomSheetGestures() {
  const sheet = document.getElementById('bottomSheet');
  const handle = document.getElementById('sheetHandle');
  const peekBar = document.getElementById('sheetPeekBar');
  const btnQuickCenter = document.getElementById('btnQuickCenter');
  const btnDirections = document.getElementById('btnDirections');
  const btnViewRouteFull = document.getElementById('btnViewRouteFull');

  let startY = 0;
  let isDragging = false;

  handle.addEventListener('click', toggleBottomSheet);
  peekBar.addEventListener('click', (e) => {
    if (e.target.closest('#btnQuickCenter')) return;
    toggleBottomSheet();
  });

  sheet.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
    isDragging = true;
  }, { passive: true });

  sheet.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
  }, { passive: true });

  sheet.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    isDragging = false;
    const endY = e.changedTouches[0].clientY;
    const diff = endY - startY;

    if (diff < -35 && !state.isSheetExpanded) {
      expandBottomSheet();
    } else if (diff > 35 && state.isSheetExpanded) {
      collapseBottomSheet();
    }
  });

  btnQuickCenter.addEventListener('click', (e) => {
    e.stopPropagation();
    hapticFeedback();
    focusActiveDevice();
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 28) {
      goToVigiaTourStep(29, true);
    }
  });

  btnDirections.addEventListener('click', () => {
    hapticFeedback();
    const dev = state.devices.get(state.activeDeviceId);
    if (dev && dev.latitude && dev.longitude) {
      const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const navUrl = isIos
        ? `https://maps.apple.com/?daddr=${dev.latitude},${dev.longitude}`
        : `https://www.google.com/maps/dir/?api=1&destination=${dev.latitude},${dev.longitude}`;
      window.open(navUrl, '_blank');
    }
  });

  btnViewRouteFull.addEventListener('click', () => {
    hapticFeedback();
    collapseBottomSheet();
    openTripsControlPanel();
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 31) {
      goToVigiaTourStep(32, true);
    }
  });

  const btnQuickSosAlert = document.getElementById('btnQuickSosAlert');
  if (btnQuickSosAlert) {
    btnQuickSosAlert.addEventListener('click', () => {
      hapticFeedback();
      const dev = state.devices.get(state.activeDeviceId);
      if (!dev) {
        openNoDevicesLinkedModal();
        return;
      }
      const hasSos = Boolean(dev.is_sos) || dev.alert_type === 'fall_detected' ||
        window.activeSosDeviceId === dev.device_id || window.activeFallDeviceId === dev.device_id;
      if (hasSos && typeof openParentSosEmergencyModal === 'function') {
        openParentSosEmergencyModal(dev.device_id, dev.alert_type === 'fall_detected' ? 'fall' : 'sos');
      } else {
        expandBottomSheet();
        const calmBox = document.getElementById('sheetCalmDownBox');
        if (calmBox && typeof calmBox.scrollIntoView === 'function') {
          calmBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        showToast(`🛡️ ${dev.device_id}: Sin alertas SOS activas. Puedes enviar un aviso o configurar contactos de emergencia.`, 'info');
      }
    });
  }
}

function toggleBottomSheet() {
  hapticFeedback();
  if (state.isSheetExpanded) {
    collapseBottomSheet();
  } else {
    expandBottomSheet();
  }
}

function expandBottomSheet() {
  state.isSheetExpanded = true;
  document.getElementById('sheetExpandedContent').classList.remove('hidden');
  document.getElementById('sheetArrow').textContent = '▼';
}

function collapseBottomSheet() {
  state.isSheetExpanded = false;
  document.getElementById('sheetExpandedContent').classList.add('hidden');
  document.getElementById('sheetArrow').textContent = '▲';
}

function updateBottomSheetUI() {
  const curLang = localStorage.getItem('vigia_lang') || 'es';
  const dict = (typeof VIGIA_APP_I18N !== 'undefined' && VIGIA_APP_I18N[curLang]) ? VIGIA_APP_I18N[curLang] : (typeof VIGIA_APP_I18N !== 'undefined' ? VIGIA_APP_I18N.es : null);
  const dev = state.devices.get(state.activeDeviceId);

  if (!dev) {
    const sheetNameEl = document.getElementById('sheetDeviceName');
    if (sheetNameEl) sheetNameEl.textContent = 'Sin hijos ni personas vinculadas';
    const avatarBox = document.getElementById('sheetAvatarContainer');
    if (avatarBox) {
      avatarBox.innerHTML = renderChildShield('/static/avatar_aguila.png', 'Vigía', false, 'w-14 h-[60px]');
      avatarBox.onclick = (e) => {
        e.stopPropagation();
        openNoDevicesLinkedModal();
      };
    }
    const drawerChildBtnName = document.getElementById('drawerChildSettingsName');
    if (drawerChildBtnName) {
      drawerChildBtnName.textContent = dict ? dict.drawer_child_settings_default : 'Ajustes del Menor';
    }
    const drawerChildAvatar = document.getElementById('drawerChildSettingsAvatar');
    if (drawerChildAvatar) {
      drawerChildAvatar.innerHTML = '👦';
    }
    const bBadge = document.getElementById('sheetBatteryBadge');
    if (bBadge) {
      bBadge.innerHTML = '🔋 --%';
      bBadge.onclick = null;
    }
    const gfStatus = document.getElementById('sheetGeofenceStatus');
    if (gfStatus) {
      gfStatus.innerHTML = '<span>📲 Toca aquí para vincular un hijo o familiar</span>';
      gfStatus.className = 'text-xs text-amber-800 font-bold truncate mt-0.5 flex items-center gap-1 cursor-pointer hover:underline';
      gfStatus.onclick = (e) => {
        e.stopPropagation();
        openNoDevicesLinkedModal();
      };
    }
    renderGeofencesSheetList();
    return;
  }
  const gfStatusEl = document.getElementById('sheetGeofenceStatus');
  if (gfStatusEl) gfStatusEl.onclick = null;

  document.getElementById('sheetDeviceName').textContent = dev.device_id;
  const avatarBox = document.getElementById('sheetAvatarContainer');
  if (avatarBox) {
    avatarBox.innerHTML = renderChildShield(dev.avatar, dev.device_id, Boolean(dev.is_sos), 'w-14 h-[60px]');
    avatarBox.title = `Ajustes del menor (${escapeHtml(dev.device_id)})`;
    avatarBox.onclick = (e) => {
      e.stopPropagation();
      openChildSettingsModal(dev.device_id);
    };
  }

  const pType = String(dev.profile_type || 'child').toLowerCase();
  const isElder = pType === 'elderly' || pType === 'senior' || String(dev.device_id || '').toLowerCase().includes('abuel');
  const seniorBox = document.getElementById('sheetSeniorCareBox');
  if (seniorBox) {
    if (isElder) {
      seniorBox.classList.remove('hidden');
      if (typeof loadElderMedications === 'function') {
        loadElderMedications(dev.device_id, true);
      }
    } else {
      seniorBox.classList.add('hidden');
    }
  }
  const calmSubEl = document.getElementById('sheetCalmDownSub');
  if (calmSubEl) {
    calmSubEl.textContent = isElder
      ? 'Enviar mensaje de voz o recordatorio al altavoz del abuelo'
      : 'Enviar mensaje tranquilizador al menor';
  }
  const telemTitleEl = document.getElementById('sheetTelemetryTitle');
  if (telemTitleEl) {
    telemTitleEl.textContent = isElder
      ? `Telemetría · Modo Asistencia Mayor (${dev.device_id})`
      : `Telemetría del menor (${dev.device_id})`;
  }

  // Sincronizar título y avatar en el menú lateral drawer
  const drawerChildBtnName = document.getElementById('drawerChildSettingsName');
  if (drawerChildBtnName) {
    if (isElder) {
      drawerChildBtnName.textContent = `Menú Especial de ${dev.device_id}`;
    } else {
      const prefix = dict ? dict.drawer_child_settings_prefix : 'Ajustes de ';
      drawerChildBtnName.textContent = `${prefix}${dev.device_id}`;
    }
  }
  const drawerChildAvatar = document.getElementById('drawerChildSettingsAvatar');
  if (drawerChildAvatar) {
    drawerChildAvatar.innerHTML = renderAvatarSmall(dev.avatar, dev.device_id);
  }

  const isCharging = Boolean(dev.is_charging);
  const batteryPct = dev.battery_level ?? 100;
  const bBadge = document.getElementById('sheetBatteryBadge');
  if (bBadge) {
    bBadge.innerHTML = `${isCharging ? '⚡' : '🔋'} ${batteryPct}%`;
    bBadge.className = `px-2.5 py-0.5 rounded-full text-[10px] font-black ${
      batteryPct < 20 ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
    } border shrink-0 cursor-pointer hover:scale-105 transition shadow-sm`;
    bBadge.title = `Toca para ver o modificar ajustes de ${escapeHtml(dev.device_id)}`;
    bBadge.onclick = (e) => {
      e.stopPropagation();
      openChildSettingsModal(dev.device_id);
    };
  }

  const gf = getDeviceGeofence(dev, state.geofences);
  const activeTransport = getDeviceActiveTransportOnMap(dev);
  const gfStatus = document.getElementById('sheetGeofenceStatus');
  const strIn = dict ? dict.telemetry_in : 'En';
  const strSafe = dict ? dict.telemetry_safe_zone : 'Zona Segura';
  const strDanger = dict ? dict.telemetry_danger_zone : 'Peligro';
  const strOutside = dict ? dict.telemetry_outside_zones : 'Fuera de zonas conocidas';

  if (activeTransport) {
    gfStatus.innerHTML = `<span>${escapeHtml(activeTransport.fullLabel)}</span>`;
    gfStatus.className = `text-xs font-extrabold truncate mt-0.5 flex items-center gap-1 ${activeTransport.speedColorClass || 'text-sky-700'}`;
  } else if (gf) {
    const isDanger = gf.zone_type === 'danger';
    gfStatus.innerHTML = `<span>📍 ${strIn} ${escapeHtml(gf.name)} (${isDanger ? strDanger : strSafe})</span>`;
    gfStatus.className = `text-xs font-semibold truncate mt-0.5 flex items-center gap-1 ${isDanger ? 'text-rose-700' : 'text-emerald-700'}`;
  } else {
    gfStatus.innerHTML = `<span>🚶 ${strOutside}</span>`;
    gfStatus.className = 'text-xs text-sky-800 font-semibold truncate mt-0.5 flex items-center gap-1';
  }

  const speedVal = Math.round(dev.speed_kmh || dev.speed || 0);
  document.getElementById('sheetSpeed').textContent = `${speedVal} km/h`;
  document.getElementById('sheetLastSeen').textContent = formatLastSeen(dev.last_seen || dev.timestamp);

  const strMoving = dict ? dict.telemetry_moving : '(En movimiento)';
  const strStopped = dict ? dict.telemetry_stopped : '(Parado)';
  const strCharging = dict ? dict.telemetry_charging : 'En carga ⚡';
  const strDischarging = dict ? dict.telemetry_discharging : 'Descargando';
  const strExcellent = dict ? dict.telemetry_excellent : '(Excelente)';

  document.getElementById('sheetDetailedSpeed').textContent = `${speedVal} km/h ${speedVal > 2 ? strMoving : strStopped}`;
  document.getElementById('sheetChargingStatus').textContent = `${batteryPct}% · ${isCharging ? strCharging : strDischarging}`;
  document.getElementById('sheetAccuracy').textContent = dev.accuracy ? `±${Math.round(dev.accuracy)} m ${strExcellent}` : `±10 m ${strExcellent}`;

  document.getElementById('sheetExactTime').textContent = formatMadridTime(dev.last_seen || dev.timestamp || Date.now(), true);

  const btnSosQuick = document.getElementById('btnQuickSosAlert');
  if (btnSosQuick) {
    const isEmergency = Boolean(dev.is_sos) || dev.alert_type === 'fall_detected';
    const spans = btnSosQuick.querySelectorAll('span');
    if (isEmergency) {
      btnSosQuick.className = 'p-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 border border-rose-800 shadow-md flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer text-center group animate-pulse';
      if (spans[1]) {
        spans[1].className = 'text-[11px] font-extrabold text-white';
        spans[1].textContent = dev.alert_type === 'fall_detected' ? '¡CAÍDA!' : '¡SOS ACTIVO!';
      }
      if (spans[2]) {
        spans[2].className = 'text-[9px] text-rose-100 font-bold';
        spans[2].textContent = 'Toca para ver';
      }
    } else {
      btnSosQuick.className = 'p-2.5 rounded-2xl bg-[#FFFDF9] hover:bg-rose-50 border border-rose-300 shadow-sm flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer text-center group';
      if (spans[1]) {
        spans[1].className = 'text-[11px] font-bold text-rose-800';
        spans[1].textContent = dict && dict.sheet_sos_btn_title ? dict.sheet_sos_btn_title : 'Alerta SOS';
      }
      if (spans[2]) {
        spans[2].className = 'text-[9px] text-[#6B5E4E]';
        spans[2].textContent = dict && dict.sheet_sos_status_ok ? dict.sheet_sos_status_ok : 'Estado normal';
      }
    }
  }

  renderGeofencesSheetList();
}

function renderGeofencesSheetList() {
  const container = document.getElementById('sheetGeofencesList');
  if (!container) return;

  container.innerHTML = '';
  const countEl = document.getElementById('sheetGeofencesCount');
  if (countEl) countEl.textContent = `${state.geofences.size} zonas`;

  state.geofences.forEach(gf => {
    const item = document.createElement('div');
    const isDanger = gf.zone_type === 'danger' || gf.is_danger || gf.color === '#ef4444';
    const icon = getGeofenceIcon(gf.name, isDanger);
    const notifIcons = [];
    if (gf.notify_on_enter !== false) notifIcons.push('🟢 Entrar');
    if (gf.notify_on_exit !== false) notifIcons.push('🚪 Salir');
    const notifStr = notifIcons.length ? ` · ${notifIcons.join(' ')}` : '';

    item.className = 'bg-[#FFFDF9] hover:bg-[#F5EFE6] p-2.5 rounded-2xl flex items-center justify-between cursor-pointer transition active:scale-[0.98] border border-[#E6DDD0] shadow-sm';
    item.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="text-base">${icon}</span>
        <div class="min-w-0">
          <div class="font-bold text-[#2C251E] text-xs truncate">${escapeHtml(gf.name)}</div>
          <div class="text-[10px] ${isDanger ? 'text-rose-700 font-bold' : 'text-emerald-700 font-medium'}">${isDanger ? '🚫 Peligro' : '🛡️ Segura'} · ${Math.round(gf.radius_meters || 100)}m${notifStr}</div>
        </div>
      </div>
      <button class="px-2.5 py-1 rounded-xl bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-bold hover:bg-sky-200 transition">
        Ver 3D
      </button>
    `;

    item.addEventListener('click', () => {
      hapticFeedback();
      collapseBottomSheet();
      map.flyTo({
        center: [gf.longitude, gf.latitude],
        zoom: 17.5,
        pitch: state.currentStyleKey === 'liberty' ? 50 : 0,
        duration: 1600,
        essential: true
      });
    });

    container.appendChild(item);
  });
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.resolveFamilyId = resolveFamilyId;
window.fetchInitialFamilyData = fetchInitialFamilyData;
window.openNoDevicesLinkedModal = openNoDevicesLinkedModal;
window.closeNoDevicesLinkedModal = closeNoDevicesLinkedModal;
window._stripDeviceDiacritics = _stripDeviceDiacritics;
window.resolveEffectiveClientDeviceId = resolveEffectiveClientDeviceId;
window.ensureServerDeviceAliasesLoaded = ensureServerDeviceAliasesLoaded;
window.getDeviceActiveTransportOnMap = getDeviceActiveTransportOnMap;
window.renderVehicleMarkerOnMap = renderVehicleMarkerOnMap;
window.fetchDevices = fetchDevices;
window.renderDeviceChips = renderDeviceChips;
window.fitAllFamilyDevicesOnMap = fitAllFamilyDevicesOnMap;
window.selectDevice = selectDevice;
window.updateDeviceMarkers = updateDeviceMarkers;
window.createDeviceMarkerElement = createDeviceMarkerElement;
window.updateDeviceMarkerElement = updateDeviceMarkerElement;
window.createDevicePopup = createDevicePopup;
window.initFloatingDropdowns = initFloatingDropdowns;
window.applyBuildingsVisibility = applyBuildingsVisibility;
window.updateFollowUI = updateFollowUI;
window.updateCameraOrientation = updateCameraOrientation;
window.setMapStyle = setMapStyle;
window.initBottomSheetGestures = initBottomSheetGestures;
window.toggleBottomSheet = toggleBottomSheet;
window.expandBottomSheet = expandBottomSheet;
window.collapseBottomSheet = collapseBottomSheet;
window.updateBottomSheetUI = updateBottomSheetUI;
window.renderGeofencesSheetList = renderGeofencesSheetList;
