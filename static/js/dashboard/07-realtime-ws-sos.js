/* =========================================================================
   7. WEBSOCKET REACTIVO EN VIVO
   ========================================================================= */

function connectWebSocket() {
  if (typeof safeCloseWebSocket === 'function') {
    safeCloseWebSocket(state.ws);
  } else if (state.ws) {
    try {
      state.ws.onclose = null;
      state.ws.onerror = null;
      state.ws.onmessage = null;
      state.ws.close();
    } catch (_) {}
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/live?family_id=${encodeURIComponent(state.familyId)}`;

  const ws = new WebSocket(wsUrl);
  ws.binaryType = 'arraybuffer';

  ws.onmessage = (event) => {
    // Fragmento binario de audio PCM 16kHz (omitir duplicado si llega por canal P2P UDP directo)
    if (event.data instanceof ArrayBuffer) {
      if (!window._lastDirectP2PAudioMs || (Date.now() - window._lastDirectP2PAudioMs) > 1500) {
        playLivePcmChunk(event.data);
      }
      return;
    }

    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'listening_status') {
        handleListeningStatus(msg);
      } else if (msg.type === 'listen_started') {
        handleListenStartedEvent(msg);
      } else if (msg.type === 'listen_stopped') {
        handleListenStoppedEvent(msg);
      } else if (msg.type === 'device_status') {
        handleDeviceStatusEvent(msg);
      } else if (msg.type === 'calm_down_alert') {
        if (msg.auto_tea) {
          const reasonLabel = msg.prompt_type === 'deviation' ? 'desvío de ruta' : 'inmovilidad prolongada';
          showToast(`🎙️ Modo TEA: Reproduciendo tu mensaje de voz en el móvil de ${msg.device_id || 'el menor'} por ${reasonLabel}`, 'info');
        } else {
          showToast(`🕊️ Mensaje enviado a ${msg.device_id || 'el menor'}`, 'success');
        }
        if (typeof loadCommChannelHistory === 'function' && msg.device_id) {
          loadCommChannelHistory(msg.device_id);
        }
      } else if (msg.type === 'child_reply') {
        if (typeof handleIncomingChildReply === 'function') {
          handleIncomingChildReply(msg);
        }
      } else if (msg.type === 'medication_confirmed') {
        hapticFeedback([120, 60, 180]);
        showToast(msg.message || `💊✅ ${msg.device_id || 'Abuelo'} ha confirmado la toma de su medicación`, 'success');
        if (msg.device_id && msg.medications && typeof elderMedicationsCache !== 'undefined') {
          elderMedicationsCache[msg.device_id] = msg.medications;
          if (typeof renderElderMedicationsUI === 'function') renderElderMedicationsUI(msg.device_id);
          if (typeof updateElderMedSummaryInSheet === 'function') updateElderMedSummaryInSheet(msg.device_id);
        }
      } else if (msg.type === 'medication_missed_alert') {
        playAlertChime('battery');
        hapticFeedback([300, 120, 300, 120, 400]);
        showToast(msg.message || `⚠️💊 ¡Pastilla sin confirmar! ${msg.device_id || 'Abuelo'} aún no ha confirmado su toma.`, 'error');
        if (msg.device_id && msg.medications && typeof elderMedicationsCache !== 'undefined') {
          elderMedicationsCache[msg.device_id] = msg.medications;
          if (typeof renderElderMedicationsUI === 'function') renderElderMedicationsUI(msg.device_id);
          if (typeof updateElderMedSummaryInSheet === 'function') updateElderMedSummaryInSheet(msg.device_id);
        }
      } else if (msg.type === 'medication_updated') {
        if (msg.device_id && msg.medications && typeof elderMedicationsCache !== 'undefined') {
          elderMedicationsCache[msg.device_id] = msg.medications;
          if (typeof renderElderMedicationsUI === 'function') renderElderMedicationsUI(msg.device_id);
          if (typeof updateElderMedSummaryInSheet === 'function') updateElderMedSummaryInSheet(msg.device_id);
        }
      } else if (msg.type === 'sync_voice_prompts') {
        if (msg.device_id) {
          parentVoicePromptsCache[msg.device_id] = msg.prompts || {};
          renderParentVoiceSlotsUI(msg.device_id);
        }
      } else if (msg.type === 'route_milestone') {
        hapticFeedback();
        const rMode = (msg.route_mode || 'standard').toLowerCase();
        const icon = (rMode === 'imserso' || rMode === 'day_center' || rMode === 'centro_dia')
          ? '🚐'
          : ((rMode === 'school' || rMode === 'bus') ? '🚌' : (rMode === 'car' || rMode === 'driving' ? '🚗' : '🚶'));
        if (!window._deviceActiveRouteTransit) window._deviceActiveRouteTransit = {};
        const mDevId = (typeof window.resolveEffectiveClientDeviceId === 'function' && msg.device_id)
          ? window.resolveEffectiveClientDeviceId(msg.device_id)
          : msg.device_id;
        if (mDevId) {
          if (msg.milestone === 'departed') {
            window._deviceActiveRouteTransit[mDevId] = {
              route_id: msg.route_id,
              route_name: msg.route_name,
              route_mode: rMode,
              destination_name: msg.destination_name,
              ts: Date.now()
            };
          } else if (msg.milestone === 'arrived') {
            delete window._deviceActiveRouteTransit[mDevId];
          }
          const mMarker = state.deviceMarkers && state.deviceMarkers.get(mDevId);
          const mDevObj = state.devices && state.devices.get(mDevId);
          if (mMarker && mDevObj && typeof updateDeviceMarkerElement === 'function') {
            updateDeviceMarkerElement(mMarker.getElement(), mDevObj);
          }
          if (typeof updateBottomSheetUI === 'function') updateBottomSheetUI();
        }
        showToast(`${icon} ${msg.message || 'Hito de ruta alcanzado'}`, 'info');
      } else if (msg.type === 'geofence_alert') {
        hapticFeedback([200, 100, 200]);
        const data = msg.data || msg;
        const isDanger = Boolean(data.is_danger_zone || msg.is_danger_zone);
        const evType = data.event_type || msg.event_type || data.action || 'enter';
        const toastType = isDanger ? 'error' : (evType === 'vehicle' ? 'warning' : (evType === 'vehicle_accompanied' ? 'success' : 'info'));
        showToast(data.message || msg.message || '📍 Aviso de zona segura', toastType);
      } else if (msg.type === 'route_alert') {
        hapticFeedback();
        showToast(`⚠️ ${msg.message || 'Alerta en ruta supervisada'}`, 'warning');
      } else if (msg.type === 'route_alert_dismissed') {
        handleRemoteAlertDismissed(msg);
      } else if (msg.type === 'battery_alert') {
        const data = msg.data || msg;
        const bPct = data.battery_level !== undefined ? data.battery_level : data.battery;
        showBatteryAlert(data.device_id || msg.device_id, bPct, Boolean(data.is_charging), data.latitude, data.longitude);
      } else if (msg.type === 'fall_alert' || msg.type === 'impact_alert') {
        const data = msg.data || msg;
        const bPct = data.battery_level !== undefined ? data.battery_level : (data.battery !== undefined ? data.battery : msg.battery_level);
        const fallDevId = data.device_id || msg.device_id;
        if (typeof window.markLiveAudioEmergencyActive === 'function' && fallDevId) {
          window.markLiveAudioEmergencyActive(fallDevId);
        }
        showFallAlert(fallDevId, data.latitude, data.longitude, bPct, data.timestamp || msg.timestamp);
        handleIncomingLivePing(data, true);
      } else if (msg.type === 'sos_audio') {
        const data = msg.data || msg;
        if (typeof window.handleIncomingSosAudioEvent === 'function') {
          window.handleIncomingSosAudioEvent(data);
        }
      } else if (msg.type === 'route_created' || msg.type === 'route_updated' || msg.type === 'route_deleted') {
        fetchSafeRoutesList();
      } else if (msg.type === 'geofence_created' || msg.type === 'geofence_updated' || msg.type === 'geofence_deleted') {
        fetchGeofences();
      } else if (msg.type === 'device_renamed') {
        const data = msg.data || msg;
        if (data.old_device_id && data.new_device_id && typeof applyLocalDeviceRename === 'function') {
          applyLocalDeviceRename(data.old_device_id, data.new_device_id);
        }
      } else if (msg.type === 'device_profile_updated') {
        const data = msg.data || msg;
        if (data.device_id) {
          const dev = state.devices.get(data.device_id);
          if (data.avatar && String(data.avatar).trim()) {
            try { localStorage.setItem(`vigia_avatar_${String(data.device_id).toLowerCase()}`, data.avatar); } catch (_) {}
            if (dev) dev.avatar = data.avatar;
          }
          if (dev) {
            if (data.profile_type) dev.profile_type = data.profile_type;
            if (data.is_special_needs !== undefined) dev.is_special_needs = Boolean(data.is_special_needs);
            renderDeviceChips();
            updateDeviceMarkers();
            updateBottomSheetUI();
          }
        }
      } else if (msg.type === 'app_update') {
        if (typeof checkMobileApkUpdateBanner === 'function') checkMobileApkUpdateBanner(true);
      } else if (msg.type === 'pc_config_snapshot' || msg.type === 'pc_mutation_result') {
        if (typeof window.onVigiaPcWsMessage === 'function') {
          window.onVigiaPcWsMessage(msg);
        }
      } else if (msg.type === 'p2p_mailbox_ready') {
        if (typeof window.isAndroidParentLocalMode === 'function' && window.isAndroidParentLocalMode()) {
          if (window.VigiaNative && typeof window.VigiaNative.triggerTutorMailboxSync === 'function') {
            window.VigiaNative.triggerTutorMailboxSync();
          }
        }
      } else if (msg.type === 'location_ping' || msg.type === 'p2p_location_ping' || msg.type === 'sos_alert') {
        const data = msg.data || msg;
        if ((msg.type === 'sos_alert' || data.is_sos) && typeof window.markLiveAudioEmergencyActive === 'function' && data.device_id) {
          window.markLiveAudioEmergencyActive(data.device_id);
        }
        handleIncomingLivePing(data, msg.type === 'sos_alert');
      }
    } catch (_) {}
  };

  ws.onopen = () => {
    checkAndRolloverDateToToday(false);
    if (state.activeDeviceId && state.currentRouteDate === getLocalDateStr()) {
      fetchDevices();
      fetchHistory(state.activeDeviceId, state.currentRouteDate);
    }
    try {
      const inNativeAndroid = typeof window.isAndroidParentLocalMode === 'function' && window.isAndroidParentLocalMode();
      if (!inNativeAndroid && typeof window.sendPcRamRequest === 'function') {
        window.sendPcRamRequest('pc_request_config_snapshot').catch(() => {});
      }
    } catch (_) {}
  };

  ws.onclose = () => {
    if (state.ws !== ws) return;
    if (typeof scheduleVigiaWsReconnect === 'function') {
      scheduleVigiaWsReconnect(() => connectWebSocket(), 4000);
    } else {
      setTimeout(() => connectWebSocket(), 4000);
    }
  };

  state.ws = ws;
}

const _recentLiveMsgIds = new Map(); // msgId -> { ts, isSos }
const _liveJumpCandidates = new Map(); // devKey -> { lat, lng, count }

function handleRemoteAlertDismissed(msg) {
  const dismissedDev = String((msg && msg.device_id) || '').trim();
  const dismissedLow = dismissedDev.toLowerCase();
  if (
    !dismissedLow ||
    (activeSosDeviceId && activeSosDeviceId.toLowerCase() === dismissedLow) ||
    (activeFallDeviceId && activeFallDeviceId.toLowerCase() === dismissedLow)
  ) {
    activeSosDeviceId = null;
    activeFallDeviceId = null;
    const banner = document.getElementById('alertBanner');
    if (banner) banner.classList.add('hidden');
    const fallModal = document.getElementById('fallAlertModal');
    if (fallModal) fallModal.classList.add('hidden');
  }
  if (dismissedLow) {
    state.devices.forEach((dev, id) => {
      if (String(id).toLowerCase() === dismissedLow) {
        dev.is_sos = false;
        dev.alert_type = null;
      }
    });
    updateDeviceMarkers();
    renderDeviceChips();
    updateBottomSheetUI();
  }
}

function handleIncomingLivePing(rawPing, isSos = false) {
  if (!rawPing || !rawPing.device_id) return;
  const ping = { ...rawPing };
  const devId = (typeof window.resolveEffectiveClientDeviceId === 'function')
    ? window.resolveEffectiveClientDeviceId(ping.device_id)
    : ping.device_id;
  if (!devId) return;
  ping.device_id = devId;
  const devKey = String(devId).toLowerCase();
  const effectiveSos = isSos || Boolean(ping.is_sos);

  const msgId = ping.msg_id ? String(ping.msg_id).trim() : '';
  if (msgId) {
    const prevSeen = _recentLiveMsgIds.get(msgId);
    if (prevSeen && !(effectiveSos && !prevSeen.isSos)) {
      return;
    }
    _recentLiveMsgIds.set(msgId, { ts: Date.now(), isSos: effectiveSos });
    if (_recentLiveMsgIds.size > 256) {
      const oldestKey = _recentLiveMsgIds.keys().next().value;
      if (oldestKey !== undefined) _recentLiveMsgIds.delete(oldestKey);
    }
  }

  const existing = state.devices.get(devId) || {};
  const rawLat = Number(ping.latitude || 0);
  const rawLng = Number(ping.longitude || 0);
  if (Math.abs(rawLat) < 0.0001 && Math.abs(rawLng) < 0.0001) {
    if (!effectiveSos) return;
    if (existing.latitude && existing.longitude) {
      ping.latitude = existing.latitude;
      ping.longitude = existing.longitude;
    }
  }

  let wasClamped = false;
  if (!effectiveSos && existing.latitude && existing.longitude && ping.latitude && ping.longitude) {
    const distPrev = calculateHaversineDistance(Number(existing.latitude), Number(existing.longitude), Number(ping.latitude), Number(ping.longitude));
    const spd = Number(ping.speed_kmh !== undefined ? ping.speed_kmh : (ping.speed || 0));
    const acc = Number(ping.accuracy || 0);
    const refPrevIso = existing._coordTs || existing.gps_timestamp || existing.last_seen;
    const tPrev = refPrevIso ? new Date(refPrevIso).getTime() : 0;
    const tCur = ping.timestamp ? new Date(ping.timestamp).getTime() : Date.now();
    const dtSec = (tPrev && tCur) ? Math.max(1.0, Math.abs(tCur - tPrev) / 1000.0) : 10.0;
    const impliedSpd = (distPrev / dtSec) * 3.6;
    if (spd < 2.2 && distPrev >= 25.0 && (acc >= 22.0 || impliedSpd > 13.0)) {
      const prevCand = _liveJumpCandidates.get(devKey);
      let candCount = 1;
      if (prevCand && calculateHaversineDistance(prevCand.lat, prevCand.lng, Number(ping.latitude), Number(ping.longitude)) <= 25.0) {
        candCount = prevCand.count + 1;
      }
      _liveJumpCandidates.set(devKey, { lat: Number(ping.latitude), lng: Number(ping.longitude), count: candCount });
      const canRecover = (acc > 0 && acc <= 25.0 && candCount >= 2) || (acc > 0 && acc <= 50.0 && candCount >= 3);
      if (!canRecover) {
        ping.latitude = existing.latitude;
        ping.longitude = existing.longitude;
        ping.speed = 0;
        ping.speed_kmh = 0;
        wasClamped = true;
      } else {
        _liveJumpCandidates.delete(devKey);
      }
    } else {
      _liveJumpCandidates.delete(devKey);
    }
  } else if (effectiveSos) {
    _liveJumpCandidates.delete(devKey);
  }

  const pingIso = ping.timestamp || new Date().toISOString();
  const coordIso = wasClamped
    ? (existing._coordTs || existing.gps_timestamp || existing.last_seen || pingIso)
    : (ping.coord_timestamp || pingIso);
  const updated = {
    ...existing,
    ...ping,
    device_id: devId,
    is_sos: effectiveSos,
    is_placeholder: false,
    gps_timestamp: coordIso,
    _coordTs: coordIso,
    last_seen: pingIso
  };
  state.devices.set(devId, updated);
  if (ping.latitude && ping.longitude && typeof window.syncChildMapZone5km === 'function') {
    window.syncChildMapZone5km(ping.latitude, ping.longitude, devId, false);
  }

  if (devId === state.activeDeviceId && ping.latitude && ping.longitude) {
    const todayStr = getLocalDateStr();
    if (state.lastKnownTodayStr !== todayStr) {
      state.lastKnownTodayStr = todayStr;
      if (!isAnyHistoryModalOpen()) {
        state.currentRouteDate = todayStr;
        state.historyPoints = [];
        state.snappedHistoryCoords = null;
        fetchHistory(devId, todayStr);
      }
    }

    if (state.currentRouteDate === todayStr && !wasClamped) {
      const lastPt = state.historyPoints.length > 0 ? state.historyPoints[state.historyPoints.length - 1] : null;
      const movedMeters = lastPt
        ? calculateHaversineDistance(lastPt.latitude, lastPt.longitude, ping.latitude, ping.longitude)
        : 9999;

      const pingAcc = (ping.accuracy != null && Number.isFinite(Number(ping.accuracy))) ? Number(ping.accuracy) : null;
      const isSosPing = Boolean(updated.is_sos);
      const tooInaccurateForRoute = (!isSosPing && pingAcc !== null && pingAcc > 90.0);
      if (!tooInaccurateForRoute) {
        let skipRouteAppend = false;
        if (!lastPt || movedMeters >= 4.0) {
          const nowPingMs = new Date(updated.last_seen).getTime() || Date.now();
          const lastPingMs = lastPt && lastPt.timestamp ? (new Date(lastPt.timestamp).getTime() || nowPingMs) : nowPingMs;
          const dtSec = Math.max((nowPingMs - lastPingMs) / 1000.0, 1.0);
          const jumpSpdMs = lastPt ? (movedMeters / dtSec) : 0;

          if (lastPt && !isSosPing && movedMeters > 90.0 && (jumpSpdMs > 40.0 || (pingAcc !== null && pingAcc > 38.0))) {
            if (state._pendingLiveRoutePing) {
              const distFromPending = calculateHaversineDistance(
                state._pendingLiveRoutePing.latitude, state._pendingLiveRoutePing.longitude,
                ping.latitude, ping.longitude
              );
              if (distFromPending <= 95.0) {
                state.historyPoints.push(state._pendingLiveRoutePing);
                state._pendingLiveRoutePing = null;
              } else {
                state._pendingLiveRoutePing = {
                  latitude: ping.latitude,
                  longitude: ping.longitude,
                  timestamp: updated.last_seen,
                  speed: ping.speed_kmh || ping.speed || 0,
                  accuracy: pingAcc,
                  is_sos: isSosPing
                };
                skipRouteAppend = true;
              }
            } else {
              state._pendingLiveRoutePing = {
                latitude: ping.latitude,
                longitude: ping.longitude,
                timestamp: updated.last_seen,
                speed: ping.speed_kmh || ping.speed || 0,
                accuracy: pingAcc,
                is_sos: isSosPing
              };
              skipRouteAppend = true;
            }
          } else {
            state._pendingLiveRoutePing = null;
          }

          if (!skipRouteAppend) {
            state.historyPoints.push({
              latitude: ping.latitude,
              longitude: ping.longitude,
              timestamp: updated.last_seen,
              speed: ping.speed_kmh || ping.speed || 0,
              accuracy: pingAcc,
              is_sos: isSosPing
            });
            state.historyPoints = sanitizeGpsTrackPoints(state.historyPoints, false);
            state.snappedHistoryCoords = null;
          }
        } else if (lastPt) {
          lastPt.timestamp = updated.last_seen;
          lastPt.speed = ping.speed_kmh || ping.speed || 0;
        }

        if (!skipRouteAppend) {
          const countText = `${state.historyPoints.length} pts`;
          const sheetRouteCount = document.getElementById('sheetRoutePointsCount');
          if (sheetRouteCount) sheetRouteCount.textContent = countText;
          const toolFitRouteCount = document.getElementById('toolFitRouteCount');
          if (toolFitRouteCount) toolFitRouteCount.textContent = countText;

          if (!(state.userExplicitlySelectedTrip && state.selectedTripId && state.selectedTripId !== 'all' && state.selectedTripId !== 'none')) {
            state.isRouteVisible = true;
            renderRouteOnMap();
          }
        }
      }
    }

    if (
      state.isFollowMode &&
      !state.isPickingGeofencePoint &&
      !state.pickerMode &&
      !isAnyHistoryModalOpen() &&
      !state.userExplicitlySelectedTrip &&
      state.currentRouteDate === todayStr &&
      (Date.now() - (state._lastUserMapDragTs || 0) > 4000)
    ) {
      map.easeTo({
        center: [ping.longitude, ping.latitude],
        duration: 1000
      });
    }
  }

  updateDeviceMarkers();
  renderDeviceChips();
  if (devId === state.activeDeviceId) {
    updateBottomSheetUI();
  }

  if (effectiveSos || ping.alert_type === 'fall_detected') {
    const devKey = devId.toLowerCase();
    const silencedUntil = silencedSosDevices.get(devKey) || 0;
    if (Date.now() < silencedUntil) {
      return; // Alarma SOS silenciada y apagada explícitamente
    }
    activeSosDeviceId = devId;
    const isFallAlert = ping.alert_type === 'fall_detected';
    const banner = document.getElementById('alertBanner');
    if (banner) {
      document.getElementById('alertPopupTitle').textContent = isFallAlert
        ? `🚨 ¡CAÍDA DETECTADA: ${devId.toUpperCase()}!`
        : `¡ALERTA SOS: ${devId.toUpperCase()}!`;
      document.getElementById('alertPopupSubtitle').textContent = isFallAlert
        ? `El acelerómetro ha detectado un fuerte impacto contra el suelo`
        : `Ha pulsado el botón de emergencia SOS`;
      banner.classList.remove('hidden');
      hapticFeedback([200, 100, 200, 100, 400]);
    }
    try {
      if (window.VigiaNative && typeof window.VigiaNative.triggerAlert === 'function') {
        window.VigiaNative.triggerAlert(
          isFallAlert ? 'fall' : 'sos',
          isFallAlert ? `🚨 ¡CAÍDA DETECTADA: ${devId.toUpperCase()}!` : `¡ALERTA ${devId.toUpperCase()}!`,
          isFallAlert ? 'Fuerte impacto contra el suelo detectado por el acelerómetro' : 'Ha pulsado el botón de emergencia SOS',
          devId
        );
      }
    } catch (_) {}
    if (isFallAlert) {
      showFallAlert(devId, ping.latitude, ping.longitude, ping.battery_level, ping.timestamp);
    }
  } else if (ping.battery_level !== undefined && ping.battery_level !== null) {
    const pBat = Number(ping.battery_level);
    const pChg = Boolean(ping.is_charging);
    const devKey = devId.toLowerCase();
    if (pChg || pBat > 25) {
      batteryAlertDismissed.delete(devKey);
      try { localStorage.removeItem(`vigia_bat_dismissed_${devKey}`); } catch (_) {}
    }
    if (pBat <= 20 && !pChg) {
      showBatteryAlert(devId, pBat, pChg, ping.latitude, ping.longitude);
    }
  }
}

let activeSosDeviceId = null;
const silencedSosDevices = new Map(); // devId -> timestamp ms

async function handleClearSos(fromNative = false) {
  hapticFeedback();
  const targetDevId = activeSosDeviceId || activeFallDeviceId || state.activeDeviceId;
  if (targetDevId) {
    silencedSosDevices.set(targetDevId.toLowerCase(), Date.now() + 5 * 60 * 1000);
    const dev = state.devices.get(targetDevId);
    if (dev) {
      dev.is_sos = false;
      dev.alert_type = null;
    }
    try {
      await fetch(`/api/devices/${encodeURIComponent(targetDevId)}/clear-sos?family_id=${encodeURIComponent(state.familyId)}`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch (_) {}
  }
  state.devices.forEach((dev) => {
    if (dev.is_sos || dev.alert_type === 'fall_detected') {
      silencedSosDevices.set(String(dev.device_id || '').toLowerCase(), Date.now() + 5 * 60 * 1000);
      dev.is_sos = false;
      dev.alert_type = null;
      try {
        fetch(`/api/devices/${encodeURIComponent(dev.device_id)}/clear-sos?family_id=${encodeURIComponent(state.familyId)}`, {
          method: 'POST',
          credentials: 'include'
        }).catch(() => {});
      } catch (_) {}
    }
  });
  if (!fromNative) {
    try {
      if (window.VigiaNative && typeof window.VigiaNative.dismissNativeAlert === 'function') {
        window.VigiaNative.dismissNativeAlert(targetDevId || '');
      }
    } catch (_) {}
  }
  activeSosDeviceId = null;
  activeFallDeviceId = null;
  const banner = document.getElementById('alertBanner');
  if (banner) banner.classList.add('hidden');
  const fallModal = document.getElementById('fallAlertModal');
  if (fallModal) fallModal.classList.add('hidden');
  updateDeviceMarkers();
  renderDeviceChips();
  updateBottomSheetUI();
  showToast('🛡️ Alarma apagada. Alerta SOS desactivada.', 'success');
}

// Exponer interfaz global para interoperabilidad con Android Kotlin Native Bridge
function openParentSosEmergencyModal(devId, alertType = null) {
  const targetId = devId || activeSosDeviceId || activeFallDeviceId || state.activeDeviceId;
  if (targetId && typeof selectDevice === 'function') {
    selectDevice(targetId);
  }
  focusActiveDevice(targetId);
  const dev = targetId ? state.devices.get(targetId) : null;
  const isFall = alertType === 'fall' || (dev && dev.alert_type === 'fall_detected');
  if (targetId) {
    activeSosDeviceId = targetId;
    if (isFall) activeFallDeviceId = targetId;
  }
  const banner = document.getElementById('alertBanner');
  if (banner) {
    const titleEl = document.getElementById('alertPopupTitle');
    const subEl = document.getElementById('alertPopupSubtitle');
    if (targetId && titleEl) {
      titleEl.textContent = isFall
        ? `🚨 ¡CAÍDA DETECTADA: ${String(targetId).toUpperCase()}!`
        : `¡ALERTA SOS: ${String(targetId).toUpperCase()}!`;
    }
    if (subEl) {
      subEl.textContent = isFall
        ? 'El acelerómetro ha detectado un fuerte impacto contra el suelo'
        : 'Ha pulsado el botón de emergencia SOS';
    }
    banner.classList.remove('hidden');
  }
  if (isFall && targetId) {
    showFallAlert(
      targetId,
      dev ? dev.latitude : null,
      dev ? dev.longitude : null,
      dev ? dev.battery_level : undefined,
      dev ? dev.last_seen : null
    );
  }
}

window.vigiaApp = window.vigiaApp || {};
window.vigiaApp.deactivateActiveSos = () => handleClearSos(true);
window.vigiaApp.focusDevice = focusActiveDevice;
window.vigiaApp.dismissBatteryAlert = (devId) => dismissBatteryAlert(devId, true);
window.vigiaApp.openParentSosEmergencyModal = openParentSosEmergencyModal;

window.onVigiaLocalEngineAlert = function(msg) {
  if (!msg || !msg.type) return;
  if (msg.type === 'geofence_alert') {
    hapticFeedback([200, 100, 200]);
    const data = msg.data || msg;
    const isDanger = Boolean(data.is_danger_zone || msg.is_danger_zone);
    const evType = data.event_type || msg.event_type || data.action || 'enter';
    const toastType = isDanger ? 'error' : (evType === 'vehicle' ? 'warning' : (evType === 'vehicle_accompanied' ? 'success' : 'info'));
    showToast(data.message || msg.message || '📍 Aviso de zona segura', toastType);
  } else if (msg.type === 'route_alert') {
    hapticFeedback();
    showToast(`⚠️ ${msg.message || 'Alerta en ruta supervisada'}`, 'warning');
  } else if (msg.type === 'route_alert_dismissed') {
    handleRemoteAlertDismissed(msg);
  }
};

function focusActiveDevice(targetDeviceId) {
  if (targetDeviceId && state.devices.has(targetDeviceId)) {
    state.activeDeviceId = targetDeviceId;
  }
  if (!state.activeDeviceId && state.devices.size === 0) {
    if (typeof isVigiaTourActive === 'undefined' || !isVigiaTourActive) {
      openNoDevicesLinkedModal();
    }
    return;
  }
  const dev = state.devices.get(state.activeDeviceId);
  if (!dev || !dev.latitude || !dev.longitude) return;

  const targetPitch = state.currentStyleKey === 'liberty' ? 55 : 0;
  map.flyTo({
    center: [dev.longitude, dev.latitude],
    zoom: 17.5,
    pitch: targetPitch,
    bearing: state.currentStyleKey === 'liberty' ? -20 : 0,
    duration: 1500,
    essential: true
  });
}

async function handleEagleRefreshClick(btn) {
  hapticFeedback(30);
  const icon = document.getElementById('headerEagleIcon') || (btn ? btn.querySelector('span') : null);
  if (icon) {
    icon.classList.add('rotate-[360deg]', 'scale-125');
    setTimeout(() => {
      icon.classList.remove('rotate-[360deg]', 'scale-125');
    }, 600);
  }

  showToast('🦅 Actualizando posición y telemetría...', 'info');

  try {
    await fetchDevices();
    focusActiveDevice();
    if (state.activeDeviceId) {
      const todayStr = getLocalDateStr();
      state.currentRouteDate = todayStr;
      state.lastKnownTodayStr = todayStr;
      state.isRouteVisible = true;
      await fetchHistory(state.activeDeviceId, todayStr);
      if (typeof loadDeviceTrips === 'function') {
        loadDeviceTrips(state.activeDeviceId, todayStr);
      }
    }
    if (typeof fetchSafeRoutesList === 'function') fetchSafeRoutesList();
    if (typeof fetchGeofences === 'function') fetchGeofences();
  } catch (_) {}

  try {
    if (typeof connectWebSocket === 'function' && (!state.ws || state.ws.readyState !== WebSocket.OPEN)) {
      connectWebSocket();
    }
  } catch (_) {}

  showToast('🦅 ¡Vigía actualizado en vivo!', 'success');
}

/* =========================================================================
   UTILIDADES MATEMÁTICAS Y HELPERS DE RENDERIZADO
   (createGeoJsonCircle y calculateHaversineDistance provienen de shared/geo.js)
   ========================================================================= */

function getDeviceGeofence(dev, geofences) {
  if (!dev || !dev.latitude || !dev.longitude || !geofences) return null;
  for (const [_, gf] of geofences.entries()) {
    if (typeof isPointInGeofence === 'function') {
      if (isPointInGeofence(dev.latitude, dev.longitude, gf, 0)) {
        return gf;
      }
    } else {
      const dist = calculateHaversineDistance(dev.latitude, dev.longitude, gf.latitude, gf.longitude);
      if (dist <= (gf.radius_meters || 100)) {
        return gf;
      }
    }
  }
  return null;
}

function getGeofenceIcon(name, isDanger = false) {
  if (isDanger) return '🚫';
  const n = (name || '').toLowerCase();
  if (n.includes('prohibid') || n.includes('peligro')) return '🚫';
  if (n.includes('casa') && n.includes('abuelo')) return '👴';
  if (n.includes('casa') || n.includes('hogar')) return '🏠';
  if (n.includes('colegio') || n.includes('escuela') || n.includes('instituto') || n.includes('cole')) return '🏫';
  if (n.includes('parque')) return '🌳';
  if (n.includes('musica') || n.includes('academia')) return '🎵';
  return '📍';
}

function renderAvatarImage(avatar, name) {
  if (avatar === '🦅' || avatar === 'aguila' || avatar === '/static/avatar_aguila.png') {
    return `<img src="/static/avatar_aguila.png" alt="${escapeHtml(name)}" class="w-full h-full object-cover scale-105" onerror="this.parentElement.innerHTML='🦅';" />`;
  }
  if (avatar && (avatar.startsWith('data:image') || avatar.startsWith('http') || avatar.startsWith('/'))) {
    return `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" class="w-full h-full object-cover" onerror="this.parentElement.innerHTML='👦';" />`;
  }
  if (avatar && avatar.length <= 4) {
    return `<span class="text-xl leading-none select-none drop-shadow-sm">${escapeHtml(avatar)}</span>`;
  }
  return `<img src="/static/avatar_aguila.png" alt="${escapeHtml(name)}" class="w-full h-full object-cover scale-105" onerror="this.parentElement.innerHTML='👦';" />`;
}

function renderAvatarSmall(avatar, name) {
  if (avatar === '🦅' || avatar === 'aguila' || avatar === '/static/avatar_aguila.png') {
    return `<img src="/static/avatar_aguila.png" alt="${escapeHtml(name)}" class="w-4 h-4 rounded-full object-cover inline-block ring-1 ring-amber-400" onerror="this.outerHTML='🦅';" />`;
  }
  if (avatar && (avatar.startsWith('data:image') || avatar.startsWith('http') || avatar.startsWith('/'))) {
    return `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" class="w-4 h-4 rounded-full object-cover inline-block" onerror="this.outerHTML='👦';" />`;
  }
  if (avatar && avatar.length <= 4) return escapeHtml(avatar);
  return '👦';
}

let _shieldUidCounter = 0;
function renderChildShield(avatar, name, isSos = false, sizeClass = 'w-14 h-[60px]') {
  const uid = ++_shieldUidCounter;
  const leftStop1 = isSos ? '#FCA5A5' : '#34D399';
  const leftStop2 = isSos ? '#EF4444' : '#059669';
  const leftStop3 = isSos ? '#991B1B' : '#064E3B';
  const rightStop1 = isSos ? '#EF4444' : '#10B981';
  const rightStop2 = isSos ? '#B91C1C' : '#047857';
  const rightStop3 = isSos ? '#7F1D1D' : '#022C22';
  const innerBg = isSos ? 'bg-[#7F1D1D]' : 'bg-[#064E3B]';
  return `
    <div class="relative ${sizeClass} flex items-center justify-center select-none" style="filter: drop-shadow(0 6px 10px rgba(0,0,0,0.42));">
      <svg viewBox="0 0 100 108" class="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="vigiaShieldGold_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF6B7"/>
            <stop offset="28%" stop-color="#F59E0B"/>
            <stop offset="55%" stop-color="#B45309"/>
            <stop offset="80%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#78350F"/>
          </linearGradient>
          <linearGradient id="vigiaShieldLeft_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${leftStop1}"/>
            <stop offset="55%" stop-color="${leftStop2}"/>
            <stop offset="100%" stop-color="${leftStop3}"/>
          </linearGradient>
          <linearGradient id="vigiaShieldRight_${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${rightStop1}"/>
            <stop offset="55%" stop-color="${rightStop2}"/>
            <stop offset="100%" stop-color="${rightStop3}"/>
          </linearGradient>
        </defs>
        <!-- Reborde exterior metálico dorado 3D -->
        <path d="M50 3 C34 9 18 11 9 11 C9 47 16 79 50 104 C84 79 91 47 91 11 C82 11 66 9 50 3 Z"
              fill="url(#vigiaShieldGold_${uid})" stroke="#5C2D0C" stroke-width="1.5"/>
        <!-- Bisel interior dorado brillante -->
        <path d="M50 7 C35 12.5 21 14.5 13 14.5 C13 46.5 19.5 75.5 50 98.5 C80.5 75.5 87 46.5 87 14.5 C79 14.5 65 12.5 50 7 Z"
              fill="none" stroke="#FEF08A" stroke-width="1.2" opacity="0.85"/>
        <!-- Faceta esmeralda izquierda (iluminada) -->
        <path d="M50 9.5 C36 14.5 23 16 15.5 16 C15.5 45.5 21.5 72.5 50 94.5 L50 9.5 Z"
              fill="url(#vigiaShieldLeft_${uid})"/>
        <!-- Faceta esmeralda derecha (sombreada 3D) -->
        <path d="M50 9.5 L50 94.5 C78.5 72.5 84.5 45.5 84.5 16 C77 16 64 14.5 50 9.5 Z"
              fill="url(#vigiaShieldRight_${uid})"/>
        <!-- Arista central vertical de relieve 3D -->
        <line x1="50" y1="9.5" x2="50" y2="94.5" stroke="#A7F3D0" stroke-width="0.9" stroke-dasharray="1,0" opacity="0.5"/>
      </svg>
      <!-- Medallón central circular con anillo de oro 3D para foto/avatar del hijo -->
      <div class="absolute rounded-full p-[2.5px] bg-gradient-to-br from-[#FFF6B7] via-[#D97706] to-[#78350F] shadow-inner flex items-center justify-center"
           style="left: 20%; top: 14%; width: 60%; aspect-ratio: 1 / 1;">
        <div class="w-full h-full rounded-full overflow-hidden ${innerBg} border border-[#FEF08A]/70 flex items-center justify-center">
          ${renderAvatarImage(avatar, name)}
        </div>
      </div>
    </div>
  `;
}

// formatLastSeen y escapeHtml provienen de shared/datetime.js y shared/ui-feedback.js

// 3. ALERTA CRÍTICA DE CAÍDA / IMPACTO
let activeFallDeviceId = null;
function playWebFallAlarmSirens() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [0, 0.35, 0.7].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime + offset);
      osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + offset + 0.22);
      gain.gain.setValueAtTime(0.45, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + offset + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.3);
    });
  } catch (_) {}
}

function showFallAlert(devId, lat, lng, battery, timestampStr) {
  hapticFeedback([300, 150, 300, 150, 600]);
  playWebFallAlarmSirens();
  activeFallDeviceId = devId || state.activeDeviceId || 'Menor';
  try {
    if (window.VigiaNative && typeof window.VigiaNative.triggerAlert === 'function') {
      window.VigiaNative.triggerAlert(
        'fall',
        '🚨 ¡CAÍDA DETECTADA: ' + String(activeFallDeviceId).toUpperCase() + '!',
        'Fuerte impacto contra el suelo detectado por el acelerómetro.',
        activeFallDeviceId
      );
    }
  } catch (_) {}
  const modal = document.getElementById('fallAlertModal');
  if (!modal) return;
  
  const devNameEl = document.getElementById('fallAlertDeviceName');
  if (devNameEl) devNameEl.textContent = activeFallDeviceId;
  
  const timeEl = document.getElementById('fallAlertTime');
  if (timeEl) timeEl.textContent = timestampStr || new Date().toLocaleTimeString('es-ES');
  
  const battEl = document.getElementById('fallAlertBattery');
  if (battEl) battEl.textContent = (battery !== undefined ? battery : 100) + '%';
  
  // Buscar teléfono de emergencia del menor
  fetch(`/api/devices/${encodeURIComponent(activeFallDeviceId)}/profile?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include' })
    .then(r => r.ok ? r.json() : null)
    .then(prof => {
      const callBtn = document.getElementById('fallAlertCallBtn');
      if (callBtn) {
        if (prof && prof.emergency_phone) {
          callBtn.href = `tel:${prof.emergency_phone}`;
        } else {
          callBtn.href = 'tel:112';
        }
      }
    }).catch(() => {});
    
  const mapBtn = document.getElementById('fallAlertMapBtn');
  if (mapBtn && lat && lng) {
    mapBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  
  modal.classList.remove('hidden');
}

function closeFallAlertModal() {
  const modal = document.getElementById('fallAlertModal');
  if (modal) modal.classList.add('hidden');
}

function dismissFallAlertModal() {
  closeFallAlertModal();
  handleClearSos(false);
}

function triggerFallListen() {
  closeFallAlertModal();
  if (activeFallDeviceId) {
    openAudioModal(activeFallDeviceId);
  }
}

// 3.1 ALERTA CRÍTICA DE BATERÍA BAJA (<=20% Y DESCONECTADO)
let activeBatteryDeviceId = null;
const lastBatteryAlertTimestamp = {}; // devId -> timestamp ms
const batteryAlertDismissed = new Set(); // devKey (lowercase)

try {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('vigia_bat_dismissed_')) {
      batteryAlertDismissed.add(k.replace('vigia_bat_dismissed_', '').toLowerCase());
    }
  }
} catch (_) {}

function playAlertChime(type = 'battery') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (type === 'battery') {
      // Secuencia de advertencia de batería (dos tonos 880Hz -> 587Hz)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(587, now + 0.18);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.5);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(950, now);
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.65);
    }
  } catch (_) {}
}

function showBatteryAlert(devId, batteryPct, isCharging = false, lat = null, lng = null) {
  const devName = devId || state.activeDeviceId || 'Menor';
  const devKey = devName.toLowerCase();
  const pct = (batteryPct !== undefined && batteryPct !== null) ? Number(batteryPct) : 15;

  // Si el terminal se conecta o la batería sube por encima del 25%, rehabilitar alertas
  if (isCharging || pct > 25) {
    batteryAlertDismissed.delete(devKey);
    try { localStorage.removeItem(`vigia_bat_dismissed_${devKey}`); } catch (_) {}
    if (isCharging) return;
  }

  if (pct > 20) return; // Umbral de seguridad

  // Si ya fue apagada/silenciada explícitamente por el padre, NO volver a sonar ni mostrar
  if (batteryAlertDismissed.has(devKey) || localStorage.getItem(`vigia_bat_dismissed_${devKey}`) === 'true') {
    return;
  }

  const now = Date.now();
  const lastTime = lastBatteryAlertTimestamp[devName] || 0;
  // Debounce: avisar como máximo cada 10 minutos
  if (now - lastTime < 10 * 60 * 1000) return;
  lastBatteryAlertTimestamp[devName] = now;

  activeBatteryDeviceId = devName;

  // 1. Sonido y vibración
  playAlertChime('battery');
  hapticFeedback([200, 100, 200, 100, 400]);

  // 2. Si corre en Android WebView dentro de la app Padres, invocar Native Bridge
  try {
    if (window.VigiaNative && typeof window.VigiaNative.triggerAlert === 'function') {
      const severity = pct <= 10 ? 'CRÍTICA' : 'BAJA';
      window.VigiaNative.triggerAlert(
        'battery',
        `🔋 ¡Batería ${severity}: ${devName} (${pct}%)!`,
        `El teléfono de ${devName} tiene solo un ${pct}% de batería. ¡Conéctalo al cargador!`,
        devName
      );
    }
  } catch (_) {}

  // 3. Mostrar banner flotante tipo toast
  showToast(`🔋 ¡Alerta de Batería Baja (${pct}%) en ${devName}!`, 'warning');

  // 4. Mostrar modal de advertencia visual
  const modal = document.getElementById('batteryAlertModal');
  if (modal) {
    const titleEl = document.getElementById('batteryAlertModalTitle');
    if (titleEl) titleEl.textContent = pct <= 10 ? `¡BATERÍA CRÍTICA: ${devName.toUpperCase()}!` : `¡BATERÍA BAJA: ${devName.toUpperCase()}!`;
    const devEl = document.getElementById('batteryAlertDeviceName');
    if (devEl) devEl.textContent = devName;
    const lvlEl = document.getElementById('batteryAlertLevel');
    if (lvlEl) {
      lvlEl.textContent = `${pct}%`;
      lvlEl.className = `px-2.5 py-0.5 rounded-full text-xs font-black shadow-sm ${
        pct <= 10 ? 'bg-rose-500/40 text-rose-100 border border-rose-300/50' : 'bg-white/25 text-white border border-white/30'
      }`;
    }
    const chgEl = document.getElementById('batteryAlertCharging');
    if (chgEl) chgEl.textContent = isCharging ? 'Cargando ⚡' : 'Desconectado ⚠️';
    const timeEl = document.getElementById('batteryAlertTime');
    if (timeEl) timeEl.textContent = new Date().toLocaleTimeString('es-ES');

    // Teléfono de contacto
    fetch(`/api/devices/${encodeURIComponent(devName)}/profile?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(prof => {
        const callBtn = document.getElementById('batteryAlertCallBtn');
        if (callBtn) {
          if (prof && prof.emergency_phone) {
            callBtn.href = `tel:${prof.emergency_phone}`;
          } else {
            callBtn.href = 'tel:112';
          }
        }
      }).catch(() => {});

    modal.classList.remove('hidden');
  }
}

function closeBatteryAlertModal() {
  dismissBatteryAlert(activeBatteryDeviceId);
}

function dismissBatteryAlert(devId = null, fromNative = false) {
  const target = devId || activeBatteryDeviceId || state.activeDeviceId;
  if (target) {
    const devKey = target.toLowerCase();
    batteryAlertDismissed.add(devKey);
    try {
      localStorage.setItem(`vigia_bat_dismissed_${devKey}`, 'true');
    } catch (_) {}
  }
  if (!fromNative) {
    try {
      if (window.VigiaNative && typeof window.VigiaNative.dismissNativeAlert === 'function') {
        window.VigiaNative.dismissNativeAlert(target || '');
      }
    } catch (_) {}
  }
  const modal = document.getElementById('batteryAlertModal');
  if (modal) modal.classList.add('hidden');
  showToast('🔕 Alarma de batería apagada. No volverá a sonar hasta la próxima recarga.', 'info');
}

function focusBatteryDevice() {
  dismissBatteryAlert(activeBatteryDeviceId);
  if (activeBatteryDeviceId) {
    selectDevice(activeBatteryDeviceId);
    focusActiveDevice();
  }
}

async function sendChargeReminder(devId) {
  hapticFeedback();
  const target = devId || activeBatteryDeviceId || state.activeDeviceId;
  if (!target) return;
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(target)}/calm-down?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        message: '🔋 Tu teléfono tiene poca batería. Por favor, conéctalo a un cargador para no quedarte incomunicado.',
        custom_instructions: 'Busca un cargador o pide ayuda a un adulto responsable.'
      })
    });
    if (res.ok) {
      showToast(`🔔 Aviso de recarga enviado a ${target}`, 'success');
      dismissBatteryAlert(target);
    } else {
      showToast('No se pudo enviar el aviso al menor', 'error');
    }
  } catch (e) {
    showToast('Error de conexión al enviar aviso', 'error');
  }
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.connectWebSocket = connectWebSocket;
window.handleIncomingLivePing = handleIncomingLivePing;
window.handleRemoteAlertDismissed = handleRemoteAlertDismissed;
window.handleClearSos = handleClearSos;
window.focusActiveDevice = focusActiveDevice;
window.handleEagleRefreshClick = handleEagleRefreshClick;
window.getDeviceGeofence = getDeviceGeofence;
window.getGeofenceIcon = getGeofenceIcon;
window.renderAvatarImage = renderAvatarImage;
window.renderAvatarSmall = renderAvatarSmall;
window.renderChildShield = renderChildShield;
window.playWebFallAlarmSirens = playWebFallAlarmSirens;
window.showFallAlert = showFallAlert;
window.closeFallAlertModal = closeFallAlertModal;
window.dismissFallAlertModal = dismissFallAlertModal;
window.triggerFallListen = triggerFallListen;
window.playAlertChime = playAlertChime;
window.showBatteryAlert = showBatteryAlert;
window.closeBatteryAlertModal = closeBatteryAlertModal;
window.dismissBatteryAlert = dismissBatteryAlert;
window.focusBatteryDevice = focusBatteryDevice;
window.sendChargeReminder = sendChargeReminder;
window.openParentSosEmergencyModal = openParentSosEmergencyModal;
window.silencedSosDevices = silencedSosDevices;

Object.defineProperty(window, 'activeSosDeviceId', {
  get: () => activeSosDeviceId,
  set: (v) => { activeSosDeviceId = v; },
  configurable: true
});

Object.defineProperty(window, 'activeFallDeviceId', {
  get: () => activeFallDeviceId,
  set: (v) => { activeFallDeviceId = v; },
  configurable: true
});

Object.defineProperty(window, 'activeBatteryDeviceId', {
  get: () => activeBatteryDeviceId,
  set: (v) => { activeBatteryDeviceId = v; },
  configurable: true
});
