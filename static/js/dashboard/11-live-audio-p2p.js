/* =========================================================================
   15. ESCUCHA AMBIENTAL EN DIRECTO Y STREAMING DE AUDIO WEBGL
   ========================================================================= */

let isLiveListening = false;
let liveListeningDeviceId = null;
let liveAudioCtx = null;
let liveAudioFilterInput = null;
let nextAudioStartTime = 0;
let liveAudioCountdownInterval = null;
let liveAudioRemainingSeconds = 60;
let hasReceivedFirstAudioPacket = false;
let pendingLiveSessionMaxSeconds = 60;
let liveAudioWakeRetryTimer = null;
let _pendingStartListenTimer = null;
const cooldownIntervals = new Map();
const cooldownRemainingMap = new Map();
let audioOnlinePollInterval = null;
let liveSessionEmergencyConfirmed = false;
let liveEmergencyPcmChunks = [];
let liveEmergencyPcmBytes = 0;
const MAX_EMERGENCY_LIVE_WAV_PCM_BYTES = 10 * 1024 * 1024;
const EMERGENCY_IDB_NAME = 'VigiaEmergencyAudioDB';
const EMERGENCY_IDB_STORE = 'recordings';
const _activeAudioObjectUrls = new Set();
let _emergencyControlsBound = false;

function initLiveAudioContext() {
  if (!liveAudioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      liveAudioCtx = new AudioCtx();
    } catch (_) {
      try {
        liveAudioCtx = new AudioCtx({ sampleRate: 16000 });
      } catch (__) {}
    }
  }
  if (liveAudioCtx) {
    if (!liveAudioFilterInput) {
      try {
        // Cadena WebAudio anti-niebla: Paso-Alto (160 Hz) + Paso-Bajo (3900 Hz) + Compresor suave de voz
        const hpFilter = liveAudioCtx.createBiquadFilter();
        hpFilter.type = 'highpass';
        hpFilter.frequency.value = 160;
        hpFilter.Q.value = 0.707;

        const lpFilter = liveAudioCtx.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.value = 3900;
        lpFilter.Q.value = 0.707;

        const compressor = liveAudioCtx.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 18;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.16;

        hpFilter.connect(lpFilter);
        lpFilter.connect(compressor);
        compressor.connect(liveAudioCtx.destination);
        liveAudioFilterInput = hpFilter;
      } catch (_) {
        liveAudioFilterInput = liveAudioCtx.destination;
      }
    }
    if (liveAudioCtx.state === 'suspended') {
      liveAudioCtx.resume().catch(() => {});
    }
    try {
      const silentBuf = liveAudioCtx.createBuffer(1, 1, 22050);
      const src = liveAudioCtx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(liveAudioCtx.destination);
      src.start(0);
    } catch (_) {}
  }
}

window.onVigiaDirectP2PAudio = function(base64Pcm) {
  if (!isLiveListening || !base64Pcm) return;
  try {
    window._lastDirectP2PAudioMs = Date.now();
    const binStr = atob(base64Pcm);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    playLivePcmChunk(bytes.buffer);
  } catch (_) {}
};

window.onVigiaRatchetStatusUpdated = function(st) {
  if (!st) return;
  try {
    const keyBadge = document.getElementById('p2pShortKeyBadge');
    const subEl = document.getElementById('p2pRatchetSubtitle');
    if (keyBadge) {
      keyBadge.textContent = '******';
    }
    if (subEl) {
      const minRem = Math.max(1, Math.ceil((st.next_rotation_seconds || 900) / 60));
      const linkMode = st.is_direct_udp_active ? '⚡ UDP Directo P2P' : (st.is_ecdh_verified ? '🔐 ECDH-256 Verificado' : '🔐 Clave Activa');
      subEl.textContent = `${linkMode} · Rota en ${minRem} min`;
    }
  } catch (_) {}
};

function refreshP2PRatchetBanner() {
  try {
    if (window.VigiaNative && typeof window.VigiaNative.getP2PRatchetStatusJson === 'function') {
      const raw = window.VigiaNative.getP2PRatchetStatusJson();
      if (raw && raw.startsWith('{')) {
        window.onVigiaRatchetStatusUpdated(JSON.parse(raw));
      }
    }
  } catch (_) {}
}

function triggerManualP2PKeyRotation() {
  hapticFeedback();
  try {
    if (window.VigiaNative && typeof window.VigiaNative.rotateP2PSessionKeyNow === 'function') {
      const raw = window.VigiaNative.rotateP2PSessionKeyNow();
      if (raw && raw.startsWith('{')) {
        window.onVigiaRatchetStatusUpdated(JSON.parse(raw));
      }
      showToast('🔐 Reconectando con Código Fuerte ECDH-256 y rotando Código Corto de sesión...', 'success');
      setTimeout(refreshP2PRatchetBanner, 600);
      return;
    }
  } catch (_) {}
  showToast('🔐 Rotación de clave de sesión P2P solicitada', 'info');
}

function playLivePcmChunk(arrayBuffer) {
  if (!isLiveListening || !arrayBuffer) return;
  initLiveAudioContext();
  if (!liveAudioCtx) return;
  if (liveAudioCtx.state === 'suspended') {
    liveAudioCtx.resume().catch(() => {});
  }

  const evenByteLen = arrayBuffer.byteLength & ~1;
  if (evenByteLen <= 0) return;

  // Regla legal estricta: SOLO almacenar tramas PCM si hay una emergencia SOS/caída confirmada.
  if (liveSessionEmergencyConfirmed && (liveEmergencyPcmBytes + evenByteLen) <= MAX_EMERGENCY_LIVE_WAV_PCM_BYTES) {
    liveEmergencyPcmChunks.push(new Uint8Array(arrayBuffer.slice(0, evenByteLen)));
    liveEmergencyPcmBytes += evenByteLen;
  }

  const int16 = new Int16Array(arrayBuffer, 0, evenByteLen / 2);
  if (int16.length === 0) return;

  let maxAbs = 0;
  const len = int16.length;
  const float32 = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const s = int16[i];
    const absS = s < 0 ? -s : s;
    if (absS > maxAbs) maxAbs = absS;
    // Puerta de silencio en receptor para eliminar siseo residual (< 25 LSB)
    const gated = absS <= 22 ? 0 : s;
    const raw = (gated / 32768.0) * 1.15;
    float32[i] = raw > 1.0 ? 1.0 : (raw < -1.0 ? -1.0 : raw);
  }

  // Micro-fade de 24 muestras (1.5 ms) en los bordes del paquete para evitar chasquidos entre tramas
  const fadeSamples = Math.min(24, Math.floor(len / 8));
  for (let f = 0; f < fadeSamples; f++) {
    const w = (f + 1) / (fadeSamples + 1);
    float32[f] *= w;
    float32[len - 1 - f] *= w;
  }

  // Ignorar tramas 100% mudas (0x0000) mientras Android despierta el micrófono en segundo plano
  if (maxAbs === 0) return;

  if (!hasReceivedFirstAudioPacket) {
    hasReceivedFirstAudioPacket = true;
    if (liveAudioWakeRetryTimer) {
      clearTimeout(liveAudioWakeRetryTimer);
      liveAudioWakeRetryTimer = null;
    }
    const badge = document.getElementById('liveAudioStatusBadge');
    const statusMsg = document.getElementById('liveAudioStatusMessage');
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping"></span><span>En directo</span>';
    }
    if (statusMsg) statusMsg.textContent = 'Micrófono activo. Escuchando audio ambiental en tiempo real.';
    startCountdownTimer(pendingLiveSessionMaxSeconds || 60);
  }

  const audioBuf = liveAudioCtx.createBuffer(1, float32.length, 16000);
  audioBuf.getChannelData(0).set(float32);

  const source = liveAudioCtx.createBufferSource();
  source.buffer = audioBuf;
  source.connect(liveAudioFilterInput || liveAudioCtx.destination);

  const currentTime = liveAudioCtx.currentTime;
  if (nextAudioStartTime < currentTime || nextAudioStartTime > currentTime + 1.5) {
    nextAudioStartTime = currentTime + 0.08;
  }

  source.start(nextAudioStartTime);
  nextAudioStartTime += audioBuf.duration;

  const vis = document.getElementById('liveAudioVisualizer');
  if (vis) vis.classList.remove('hidden');
}

function startCountdownTimer(seconds = 60) {
  stopCountdownTimer();
  liveAudioRemainingSeconds = seconds;
  const container = document.getElementById('liveAudioCountdownContainer');
  const timerEl = document.getElementById('liveAudioCountdownTimer');

  if (container) {
    container.classList.remove('hidden');
    container.style.display = 'flex';
  }
  if (timerEl) {
    timerEl.textContent = `${liveAudioRemainingSeconds}s`;
  }

  liveAudioCountdownInterval = setInterval(() => {
    liveAudioRemainingSeconds--;
    if (timerEl) timerEl.textContent = `${liveAudioRemainingSeconds}s`;

    if (liveAudioRemainingSeconds <= 10 && timerEl) {
      timerEl.classList.add('text-rose-600', 'animate-pulse');
    }

    if (liveAudioRemainingSeconds <= 0) {
      stopCountdownTimer();
      if (isLiveListening) {
        showToast('⏱️ Límite ético de 60s alcanzado. Desconectando escucha.', 'info');
        stopLiveAudio(true);
      }
    }
  }, 1000);
}

function stopCountdownTimer() {
  if (liveAudioCountdownInterval) {
    clearInterval(liveAudioCountdownInterval);
    liveAudioCountdownInterval = null;
  }
  const container = document.getElementById('liveAudioCountdownContainer');
  const timerEl = document.getElementById('liveAudioCountdownTimer');
  if (container) {
    container.classList.add('hidden');
    container.style.display = 'none';
  }
  if (timerEl) {
    timerEl.classList.remove('text-rose-600', 'text-rose-400', 'animate-pulse');
    timerEl.textContent = '60s';
  }
}

function startCooldownTimer(deviceId, seconds = 300) {
  if (!deviceId) return;
  if (cooldownIntervals.has(deviceId)) {
    clearInterval(cooldownIntervals.get(deviceId));
  }
  cooldownRemainingMap.set(deviceId, seconds);

  const updateCooldownUI = () => {
    const remaining = cooldownRemainingMap.get(deviceId) || 0;
    if (deviceId === liveListeningDeviceId) {
      const notice = document.getElementById('cooldownNotice');
      const secEl = document.getElementById('cooldownSeconds');
      const startBtn = document.getElementById('startLiveAudioBtn');

      if (remaining > 0) {
        if (notice) {
          notice.classList.remove('hidden');
          notice.style.display = 'block';
        }
        if (secEl) secEl.textContent = `${remaining}`;
        if (startBtn) {
          startBtn.disabled = true;
          startBtn.classList.add('opacity-50', 'cursor-not-allowed');
          startBtn.title = `En enfriamiento ético (${remaining}s)`;
        }
      } else {
        if (notice) {
          notice.classList.add('hidden');
          notice.style.display = 'none';
        }
        if (startBtn && !startBtn.dataset.quotaExceeded) {
          startBtn.disabled = false;
          startBtn.classList.remove('opacity-50', 'cursor-not-allowed');
          startBtn.title = '';
        }
      }
    }
  };

  updateCooldownUI();

  const intervalId = setInterval(() => {
    let current = cooldownRemainingMap.get(deviceId) || 0;
    current--;
    if (current <= 0) {
      clearInterval(intervalId);
      cooldownIntervals.delete(deviceId);
      cooldownRemainingMap.delete(deviceId);
      updateCooldownUI();
    } else {
      cooldownRemainingMap.set(deviceId, current);
      updateCooldownUI();
    }
  }, 1000);

  cooldownIntervals.set(deviceId, intervalId);
}

async function fetchAuditStats(deviceId) {
  if (!deviceId) return;
  try {
    const famParam = (state && state.familyId) ? `?family_id=${encodeURIComponent(state.familyId)}` : '';
    const res = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/listen-stats${famParam}`, {
      credentials: 'include'
    });
    if (!res.ok) return;
    const data = await res.json();

    const todayEl = document.getElementById('audioTodayCount');
    const totalEl = document.getElementById('audioTotalCount');
    const lastEl = document.getElementById('audioLastListenText');
    const listEl = document.getElementById('audioAuditList');
    const startBtn = document.getElementById('startLiveAudioBtn');

    if (todayEl) todayEl.textContent = data.today_count ?? 0;
    if (totalEl) totalEl.textContent = data.total_count ?? 0;

    if (lastEl) {
      if (data.last_listen) {
        const dt = new Date(data.last_listen.created_at);
        const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const durStr = data.last_listen.duration_seconds > 0 ? ` (${data.last_listen.duration_seconds}s)` : '';
        lastEl.textContent = `${data.last_listen.username} a las ${timeStr}${durStr}`;
      } else {
        lastEl.textContent = 'Ninguna registrada';
      }
    }

    if (listEl) {
      if (data.recent_logs && data.recent_logs.length > 0) {
        listEl.innerHTML = data.recent_logs.map(log => {
          const dt = new Date(log.created_at);
          const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateStr = dt.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
          return `
            <div class="flex items-center justify-between text-[10px] bg-[#FAF7F2] px-2 py-1 rounded-xl border border-[#E6DDD0]">
              <span class="text-[#2C251E] font-medium">👤 ${escapeHtml(log.username)}</span>
              <span class="text-[#6B5E4E]">${escapeHtml(log.reason || 'Seguridad')}</span>
              <span class="text-[#8A7B6B] font-mono">${dateStr} ${timeStr} (${log.duration_seconds}s)</span>
            </div>
          `;
        }).join('');
      } else {
        listEl.innerHTML = '<div class="text-[10px] text-[#8A7B6B] italic">No hay activaciones registradas.</div>';
      }
    }

    if (data.is_quota_reached) {
      if (startBtn) {
        startBtn.disabled = true;
        startBtn.classList.add('opacity-50', 'cursor-not-allowed');
        startBtn.dataset.quotaExceeded = "true";
        startBtn.title = "Cupo ético diario de 5 escuchas alcanzado.";
      }
    } else {
      if (startBtn) {
        delete startBtn.dataset.quotaExceeded;
        if (!cooldownRemainingMap.has(deviceId)) {
          startBtn.disabled = false;
          startBtn.classList.remove('opacity-50', 'cursor-not-allowed');
          startBtn.title = "";
        }
      }
    }

    if (data.is_cooldown_active && data.cooldown_remaining_seconds > 0) {
      startCooldownTimer(deviceId, data.cooldown_remaining_seconds);
    }
  } catch (err) {
    console.warn('Error cargando listen-stats:', err);
  }
}

async function checkLiveAudioDeviceOnline(deviceId) {
  if (!deviceId) return;
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/online`, {
      credentials: 'include'
    });
    if (!res.ok) return;
    const info = await res.json();

    if (!isLiveListening) {
      const badge = document.getElementById('liveAudioStatusBadge');
      const msg = document.getElementById('liveAudioStatusMessage');
      if (!badge || !msg) return;

      const dev = state.devices.get(deviceId);
      if (info.last_seen && dev) {
        dev.last_seen = info.last_seen;
      }
      const isRecentlySeen = Boolean(dev && dev.last_seen && ((Date.now() - new Date(dev.last_seen).getTime()) < 900000));
      const isWsOnline = Boolean(info.ws_connected || info.can_listen_live);
      const hasRecentSignal = Boolean(info.is_recent_ping || info.recent_ping || info.online || isRecentlySeen);

      if (isWsOnline) {
        badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-300';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span><span>' + window.t('aud_badge_available_live', 'Disponible en directo') + '</span>';
        const remSec = cooldownRemainingMap.get(deviceId) || 0;
        if (remSec <= 0) {
          msg.textContent = window.t('aud_status_msg', 'Pulsa el botón para abrir el micrófono del menor y escuchar el sonido ambiente en vivo.');
        } else {
          msg.textContent = 'Dispositivo en línea. Esperando finalización del periodo de enfriamiento ético.';
        }
      } else if (hasRecentSignal) {
        badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 border border-amber-300';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse"></span><span>' + window.t('aud_badge_linking', 'Móvil activo · Enlazando audio...') + '</span>';
        msg.innerHTML = `📡 El teléfono de <strong>${escapeHtml(deviceId)}</strong> reporta GPS. La conexión directa de audio en segundo plano se está estableciendo.`;
      } else {
        badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-100 text-rose-800 flex items-center gap-1 border border-rose-300';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span><span>' + window.t('aud_badge_offline', 'Móvil no conectado') + '</span>';
        msg.innerHTML = `⚠️ El teléfono de <strong>${escapeHtml(deviceId)}</strong> no ha reportado señal reciente. Asegúrate de tener la app abierta.`;
      }
    }
  } catch (_) {}
}

/* =========================================================================
   BLINDAJE DE PRIVACIDAD ESCOLAR (DOCENTES Y AULAS - SCHOOL PRIVACY SHIELD)
   ========================================================================= */

function checkIsDeviceInSchool(deviceId) {
  if (!deviceId) return { inSchool: false, schoolName: '' };
  const dev = state.devices.get(deviceId);
  if (!dev || dev.latitude == null || dev.longitude == null) return { inSchool: false, schoolName: '' };

  const schoolKeywords = ['colegio', 'escuela', 'instituto', 'school', 'ceip', 'ies', 'cp', 'infantil', 'primaria', 'secundaria', 'guarderia', 'aula'];

  // 1. Comprobar contra geocercas configuradas en la familia (poligonales o circulares)
  for (const gf of state.geofences.values()) {
    const gfName = (gf.name || '').toLowerCase();
    const zoneType = (gf.zone_type || '').toLowerCase();
    const isSchoolGf = schoolKeywords.some(k => gfName.includes(k)) || zoneType === 'colegio' || zoneType === 'school';

    if (isSchoolGf) {
      const inside = typeof isPointInGeofence === 'function'
        ? isPointInGeofence(dev.latitude, dev.longitude, gf, 25)
        : (gf.latitude != null && gf.longitude != null && calculateHaversineDistance(dev.latitude, dev.longitude, gf.latitude, gf.longitude) <= (gf.radius_meters || 100) + 25);
      if (inside) {
        return { inSchool: true, schoolName: gf.name || 'Centro Educativo' };
      }
    }
  }

  return { inSchool: false, schoolName: '' };
}

function openSchoolPrivacyModal(schoolName, customMessage) {
  hapticFeedback();
  const modal = document.getElementById('schoolPrivacyModal');
  const nameEl = document.getElementById('schoolPrivacyModalSchoolName');
  const titleEl = document.getElementById('schoolPrivacyModalTitle');
  const descEl = document.getElementById('schoolPrivacyModalDesc');
  const cleanName = schoolName || 'Centro Educativo';
  if (nameEl) nameEl.textContent = cleanName;
  if (titleEl) titleEl.textContent = `Recinto escolar: ${cleanName}`;
  if (descEl && customMessage) descEl.textContent = customMessage;
  if (modal) modal.classList.remove('hidden');
}

function closeSchoolPrivacyModal() {
  const modal = document.getElementById('schoolPrivacyModal');
  if (modal) modal.classList.add('hidden');
}

function proceedWithOpenAudioModal(deviceId) {
  proceedWithOpenAudioModalInner(deviceId);
}

async function openAudioModal(deviceId) {
  const targetDev = deviceId || state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : null);
  if (!targetDev && (typeof isVigiaTourActive === 'undefined' || !isVigiaTourActive)) {
    closeSettingsDrawer();
    openNoDevicesLinkedModal();
    return;
  }
  const effectiveDev = targetDev || 'Menor';
  // Si el tour guiado está activo, abrir inmediatamente sin esperas de red ni bloqueos
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    state.legalTermsAccepted = true;
    proceedWithOpenAudioModalInner(effectiveDev);
    return;
  }
  // Si ya estaban aceptados previamente (en estado o localStorage), abrir de inmediato con latencia cero
  if (state.legalTermsAccepted || (typeof localStorage !== 'undefined' && localStorage.getItem('vigia_legal_accepted') === 'true')) {
    state.legalTermsAccepted = true;
    proceedWithOpenAudioModalInner(effectiveDev);
    return;
  }
  const legalOk = await checkLegalTermsAccepted();
  if (!legalOk) {
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
      state.legalTermsAccepted = true;
      proceedWithOpenAudioModalInner(effectiveDev);
      return;
    }
    openLegalGatekeeperModal(effectiveDev);
    return;
  }
  proceedWithOpenAudioModalInner(effectiveDev);
}

function proceedWithOpenAudioModalInner(deviceId) {
  hapticFeedback();
  const modal = document.getElementById('audioModal');
  if (!modal) return;

  const targetDev = deviceId || state.activeDeviceId || (state.devices.keys().next().value) || 'Menor';
  liveListeningDeviceId = targetDev;

  const devNameEl = document.getElementById('audioModalDeviceName');
  if (devNameEl) devNameEl.textContent = targetDev;

  stopLiveAudio(false);

  const vis = document.getElementById('liveAudioVisualizer');
  if (vis) vis.classList.add('hidden');

  const calmStatus = document.getElementById('audioCalmStatusMessage');
  if (calmStatus) calmStatus.classList.add('hidden');

  // Comprobar si el menor está en el colegio
  const schoolCheck = checkIsDeviceInSchool(targetDev);
  const schoolNotice = document.getElementById('schoolPrivacyShieldNotice');
  const schoolNoticeText = document.getElementById('schoolPrivacyNoticeText');
  if (schoolCheck.inSchool) {
    if (schoolNotice) schoolNotice.classList.remove('hidden');
    if (schoolNoticeText) {
      schoolNoticeText.textContent = `El menor se encuentra en el recinto educativo '${schoolCheck.schoolName}'. Conforme a la normativa educativa y de protección de datos (RGPD / AEPD), la escucha ambiental remota está inhabilitada.`;
    }
    const badge = document.getElementById('liveAudioStatusBadge');
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-blue-100 text-blue-800 flex items-center gap-1 border border-blue-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-blue-600"></span><span>' + window.t('aud_badge_school', 'Entorno escolar protegido') + '</span>';
    }
  } else {
    if (schoolNotice) schoolNotice.classList.add('hidden');
  }

  modal.classList.remove('hidden');

  if (typeof initEmergencyAudioControls === 'function') initEmergencyAudioControls();
  if (typeof updateAudioRecordingPolicyBanner === 'function') updateAudioRecordingPolicyBanner(targetDev);
  refreshP2PRatchetBanner();
  fetchAuditStats(targetDev);
  checkLiveAudioDeviceOnline(targetDev);
  loadAudioHistory(targetDev);
  loadParentVoicePrompts(targetDev);
  loadCommChannelHistory(targetDev);

  if (audioOnlinePollInterval) {
    clearInterval(audioOnlinePollInterval);
    audioOnlinePollInterval = null;
  }
  audioOnlinePollInterval = setInterval(() => {
    if (modal && !modal.classList.contains('hidden') && liveListeningDeviceId) {
      checkLiveAudioDeviceOnline(liveListeningDeviceId);
    } else {
      clearInterval(audioOnlinePollInterval);
      audioOnlinePollInterval = null;
    }
  }, 3500);
}

function closeAudioModal(fromTour = false) {
  hapticFeedback();
  if (typeof cancelActiveParentVoiceRecording === 'function') {
    cancelActiveParentVoiceRecording();
  }
  const modal = document.getElementById('audioModal');
  if (modal) modal.classList.add('hidden');
  stopLiveAudio(true);

  if (audioOnlinePollInterval) {
    clearInterval(audioOnlinePollInterval);
    audioOnlinePollInterval = null;
  }

  // Si el usuario cierra el modal de escucha manualmente estando en el paso 30 del tour, auto-avanzar al paso 31 (Calma)
  if (!fromTour && typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 29) {
    goToVigiaTourStep(30, true);
  }
}

function startLiveAudio() {
  if (!liveListeningDeviceId) return;
  hapticFeedback();

  const dev = state.devices.get(liveListeningDeviceId);
  const isSos = Boolean(dev && dev.is_sos);

  // Comprobación de Privacidad Escolar: si está en el colegio y no hay SOS activo
  const schoolCheck = checkIsDeviceInSchool(liveListeningDeviceId);
  if (schoolCheck.inSchool && !isSos) {
    openSchoolPrivacyModal(schoolCheck.schoolName);
    showToast(`🏫 Escucha inhabilitada: ${liveListeningDeviceId} se encuentra en recinto escolar (${schoolCheck.schoolName})`, 'warning');
    return;
  }

  const remCooldown = cooldownRemainingMap.get(liveListeningDeviceId) || 0;
  if (remCooldown > 0) {
    showToast(`⏳ Espera ${remCooldown}s por tiempo de enfriamiento ético.`, 'warning');
    return;
  }

  initLiveAudioContext();
  isLiveListening = true;
  hasReceivedFirstAudioPacket = false;
  pendingLiveSessionMaxSeconds = 60;
  liveSessionEmergencyConfirmed = Boolean(dev && (dev.is_sos || dev.alert_type === 'fall_detected'));
  liveEmergencyPcmChunks = [];
  liveEmergencyPcmBytes = 0;
  if (typeof updateAudioRecordingPolicyBanner === 'function') {
    updateAudioRecordingPolicyBanner(liveListeningDeviceId, liveSessionEmergencyConfirmed);
  }
  if (liveAudioWakeRetryTimer) {
    clearTimeout(liveAudioWakeRetryTimer);
    liveAudioWakeRetryTimer = null;
  }

  const badge = document.getElementById('liveAudioStatusBadge');
  const msg = document.getElementById('liveAudioStatusMessage');
  const startBtn = document.getElementById('startLiveAudioBtn');
  const stopBtn = document.getElementById('stopLiveAudioBtn');

  if (badge) {
    badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 border border-amber-300';
    badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse"></span><span>Conectando con el móvil...</span>';
  }
  if (msg) msg.textContent = 'Solicitando al móvil activar el micrófono en directo...';

  if (startBtn) startBtn.classList.add('hidden');
  if (stopBtn) stopBtn.classList.remove('hidden');

  const reasonSelect = document.getElementById('audioListenReasonSelect');
  const selectedReason = reasonSelect ? reasonSelect.value : 'Comprobación de seguridad';

  if (_pendingStartListenTimer) {
    clearTimeout(_pendingStartListenTimer);
    _pendingStartListenTimer = null;
  }

  const sendCmd = () => {
    _pendingStartListenTimer = null;
    if (!isLiveListening || !liveListeningDeviceId) return;
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      try {
        state.ws.send(JSON.stringify({
          type: 'wake_up_now',
          device_id: liveListeningDeviceId,
        }));
      } catch (_) {}
      state.ws.send(JSON.stringify({
        type: 'start_listen',
        device_id: liveListeningDeviceId,
        reason: selectedReason,
      }));
    }
  };

  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    sendCmd();
  } else {
    connectWebSocket();
    _pendingStartListenTimer = setTimeout(sendCmd, 500);
  }
}

function stopLiveAudio(notifyServer = true) {
  const wasListening = isLiveListening;
  const targetDev = liveListeningDeviceId;
  const wasEmergency = Boolean(liveSessionEmergencyConfirmed);
  const emergencyChunks = wasEmergency ? liveEmergencyPcmChunks.slice() : [];
  const emergencyBytes = wasEmergency ? liveEmergencyPcmBytes : 0;

  isLiveListening = false;
  hasReceivedFirstAudioPacket = false;
  liveSessionEmergencyConfirmed = false;
  liveEmergencyPcmChunks = [];
  liveEmergencyPcmBytes = 0;

  if (typeof updateAudioRecordingPolicyBanner === 'function' && targetDev) {
    updateAudioRecordingPolicyBanner(targetDev, false);
  }
  if (wasEmergency && targetDev && emergencyBytes >= 3200 && typeof saveEmergencyLiveWavLocally === 'function') {
    saveEmergencyLiveWavLocally(targetDev, emergencyChunks, emergencyBytes);
  }
  if (_pendingStartListenTimer) {
    clearTimeout(_pendingStartListenTimer);
    _pendingStartListenTimer = null;
  }
  if (liveAudioWakeRetryTimer) {
    clearTimeout(liveAudioWakeRetryTimer);
    liveAudioWakeRetryTimer = null;
  }
  stopCountdownTimer();

  const vis = document.getElementById('liveAudioVisualizer');
  if (vis) vis.classList.add('hidden');

  const badge = document.getElementById('liveAudioStatusBadge');
  const msg = document.getElementById('liveAudioStatusMessage');
  const startBtn = document.getElementById('startLiveAudioBtn');
  const stopBtn = document.getElementById('stopLiveAudioBtn');

  if (badge) {
    badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] flex items-center gap-1';
    badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-[#8A7B6B]"></span><span>En espera</span>';
  }
  if (msg) msg.textContent = 'Pulsa el botón para abrir el micrófono del menor y escuchar el sonido ambiente en vivo.';

  if (startBtn) startBtn.classList.remove('hidden');
  if (stopBtn) stopBtn.classList.add('hidden');

  if (wasListening && liveListeningDeviceId) {
    startCooldownTimer(liveListeningDeviceId, 300);
    fetchAuditStats(liveListeningDeviceId);
  }

  if (notifyServer && wasListening && liveListeningDeviceId && state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify({
      type: 'stop_listen',
      device_id: liveListeningDeviceId,
    }));
  }
}

function handleListeningStatus(msg) {
  const badge = document.getElementById('liveAudioStatusBadge');
  const statusMsg = document.getElementById('liveAudioStatusMessage');
  const startBtn = document.getElementById('startLiveAudioBtn');
  const stopBtn = document.getElementById('stopLiveAudioBtn');
  const vis = document.getElementById('liveAudioVisualizer');

  if (msg.status === 'streaming') {
    pendingLiveSessionMaxSeconds = msg.session_max_seconds || 60;
    if (startBtn) startBtn.classList.add('hidden');
    if (stopBtn) stopBtn.classList.remove('hidden');
    isLiveListening = true;
    fetchAuditStats(msg.device_id || liveListeningDeviceId);

    if (hasReceivedFirstAudioPacket) {
      if (badge) {
        badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1 border border-emerald-300';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping"></span><span>En directo</span>';
      }
      if (statusMsg) statusMsg.textContent = 'Micrófono activo. Escuchando audio ambiental en tiempo real.';
      if (vis) vis.classList.remove('hidden');
    } else {
      if (badge) {
        badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 border border-amber-300';
        badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse"></span><span>Despertando micrófono...</span>';
      }
      if (statusMsg) statusMsg.textContent = 'Despertando micrófono del móvil del menor (en reposo) y sincronizando audio...';
      if (liveAudioWakeRetryTimer) clearTimeout(liveAudioWakeRetryTimer);
      liveAudioWakeRetryTimer = setTimeout(() => {
        if (isLiveListening && !hasReceivedFirstAudioPacket && state.ws && state.ws.readyState === WebSocket.OPEN && liveListeningDeviceId) {
          try {
            state.ws.send(JSON.stringify({ type: 'wake_up_now', device_id: liveListeningDeviceId }));
          } catch (_) {}
        }
      }, 2500);
    }

  } else if (msg.status === 'cooldown_active') {
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-800 flex items-center gap-1 border border-amber-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-600"></span><span>Enfriamiento activo</span>';
    }
    if (statusMsg) statusMsg.innerHTML = `<span class="text-amber-800 font-semibold">⏳ ${escapeHtml(msg.message || 'Periodo de enfriamiento ético activo.')}</span>`;
    if (startBtn) startBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
    if (vis) vis.classList.add('hidden');
    isLiveListening = false;
    stopCountdownTimer();
    if (msg.cooldown_remaining_seconds) {
      startCooldownTimer(msg.device_id || liveListeningDeviceId, msg.cooldown_remaining_seconds);
    }

  } else if (msg.status === 'quota_exceeded') {
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-100 text-rose-800 flex items-center gap-1 border border-rose-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span><span>Cupo agotado</span>';
    }
    if (statusMsg) statusMsg.innerHTML = `<span class="text-rose-700 font-semibold">🛡️ ${escapeHtml(msg.message || 'Cupo ético diario alcanzado (5/5).')}</span>`;
    if (startBtn) {
      startBtn.classList.remove('hidden');
      startBtn.disabled = true;
      startBtn.classList.add('opacity-50', 'cursor-not-allowed');
      startBtn.dataset.quotaExceeded = "true";
    }
    if (stopBtn) stopBtn.classList.add('hidden');
    if (vis) vis.classList.add('hidden');
    isLiveListening = false;
    stopCountdownTimer();

  } else if (msg.status === 'offline') {
    const devName = escapeHtml(msg.device_id || liveListeningDeviceId || 'menor');
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-100 text-rose-800 flex items-center gap-1 border border-rose-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span><span>Móvil no conectado</span>';
    }
    if (statusMsg) {
      statusMsg.innerHTML = `<span class="text-rose-700 font-semibold">⚠️ El teléfono de "${devName}" no responde.</span><br><span class="text-[#6B5E4E] text-[10px]">Abre la aplicación Vigía Tracker en el móvil y asegúrate de tener cobertura.</span>`;
    }
    if (startBtn) startBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
    if (vis) vis.classList.add('hidden');
    isLiveListening = false;
    stopCountdownTimer();

  } else if (msg.status === 'school_privacy_protected') {
    const schoolName = msg.school_name || 'Centro Educativo';
    if (badge) {
      badge.className = 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-blue-100 text-blue-800 flex items-center gap-1 border border-blue-300';
      badge.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-blue-600"></span><span>Entorno escolar protegido</span>';
    }
    if (statusMsg) {
      statusMsg.innerHTML = `<span class="text-blue-800 font-semibold">🏫 ${escapeHtml(msg.message || 'La escucha ambiental está inhabilitada en recinto escolar.')}</span>`;
    }
    const schoolNotice = document.getElementById('schoolPrivacyShieldNotice');
    const schoolNoticeText = document.getElementById('schoolPrivacyNoticeText');
    if (schoolNotice) schoolNotice.classList.remove('hidden');
    if (schoolNoticeText && msg.message) schoolNoticeText.textContent = msg.message;

    if (startBtn) startBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
    if (vis) vis.classList.add('hidden');
    isLiveListening = false;
    stopCountdownTimer();
    openSchoolPrivacyModal(schoolName, msg.message);
    showToast(`🏫 Escucha inhabilitada en recinto escolar (${schoolName})`, 'warning');

  } else if (msg.status === 'stopped') {
    stopLiveAudio(false);
  }
}

function handleListenStartedEvent(msg) {
  if (liveListeningDeviceId && msg.device_id === liveListeningDeviceId) {
    fetchAuditStats(liveListeningDeviceId);
  }
}

function handleListenStoppedEvent(msg) {
  if (liveListeningDeviceId && msg.device_id === liveListeningDeviceId) {
    fetchAuditStats(liveListeningDeviceId);
  }
}

function handleDeviceStatusEvent(msg) {
  const data = msg.data || msg;
  if (!data || !data.device_id) return;
  if (liveListeningDeviceId && data.device_id.toLowerCase() === liveListeningDeviceId.toLowerCase()) {
    checkLiveAudioDeviceOnline(liveListeningDeviceId);
  }
}

function hasNativeEmergencyAudioStore() {
  return Boolean(window.VigiaNative && typeof window.VigiaNative.hasLocalEmergencyAudioStore === 'function');
}

function getEmergencyRetentionDaysValue() {
  if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.getEmergencyRetentionDays === 'function') {
    try {
      const days = Number(window.VigiaNative.getEmergencyRetentionDays());
      return [0, 7, 30, 90].includes(days) ? days : 0;
    } catch (_) {}
  }
  try {
    const raw = Number(localStorage.getItem('vigia_emergency_retention_days') || '0');
    return [0, 7, 30, 90].includes(raw) ? raw : 0;
  } catch (_) {
    return 0;
  }
}

function setEmergencyRetentionDaysValue(days) {
  const clean = [0, 7, 30, 90].includes(Number(days)) ? Number(days) : 0;
  if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.setEmergencyRetentionDays === 'function') {
    try {
      window.VigiaNative.setEmergencyRetentionDays(clean);
    } catch (_) {}
  }
  try {
    localStorage.setItem('vigia_emergency_retention_days', String(clean));
  } catch (_) {}
  return clean;
}

function updateAudioRecordingPolicyBanner(deviceId, forcedEmergency = null) {
  const banner = document.getElementById('liveAudioRecordingPolicyBanner');
  const titleEl = document.getElementById('liveAudioPolicyTitle');
  const descEl = document.getElementById('liveAudioPolicyDesc');
  if (!banner || !titleEl || !descEl) return;

  const dev = deviceId && state.devices ? state.devices.get(deviceId) : null;
  const isEmergency = forcedEmergency !== null
    ? Boolean(forcedEmergency)
    : Boolean(dev && (dev.is_sos || dev.alert_type === 'fall_detected'));

  if (isEmergency) {
    banner.className = 'p-2 rounded-xl bg-rose-50 border border-rose-300 flex items-start gap-2 text-[10px] text-rose-900';
    titleEl.textContent = '🚨 Emergencia SOS Activa · Grabación Local Autorizada';
    descEl.textContent = 'Mientras exista alerta SOS/caída activa, el audio de auxilio se guardará exclusivamente en tu dispositivo móvil o navegador para tu tutela o el 112 (cero archivo permanente en el servidor).';
    descEl.className = 'leading-tight block text-rose-800';
  } else {
    banner.className = 'p-2 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-[10px] text-emerald-900';
    titleEl.textContent = '🔒 Escucha Directa Volátil (Sin grabación)';
    descEl.textContent = 'Sin alerta SOS o caída activa, el audio fluye únicamente en directo y nunca se graba ni se guarda en ningún servidor ni dispositivo.';
    descEl.className = 'leading-tight block text-emerald-800';
  }
}

function markLiveAudioEmergencyActive(deviceId) {
  if (!deviceId) return;
  if (isLiveListening && liveListeningDeviceId && liveListeningDeviceId.toLowerCase() === String(deviceId).toLowerCase()) {
    liveSessionEmergencyConfirmed = true;
    updateAudioRecordingPolicyBanner(liveListeningDeviceId, true);
  }
}

function bytesToBase64Chunked(uint8Arr) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < uint8Arr.length; i += chunkSize) {
    const slice = uint8Arr.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

function encodePcm16ChunksToWavUint8(chunks, totalPcmBytes, sampleRate = 16000) {
  const wavBytes = new Uint8Array(44 + totalPcmBytes);
  const view = new DataView(wavBytes.buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalPcmBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalPcmBytes, true);

  let offset = 44;
  for (const chunk of chunks) {
    wavBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return wavBytes;
}

function openBrowserEmergencyAudioDb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(EMERGENCY_IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(EMERGENCY_IDB_STORE)) {
          db.createObjectStore(EMERGENCY_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
}

async function idbPutEmergencyAudio(record) {
  const db = await openBrowserEmergencyAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EMERGENCY_IDB_STORE, 'readwrite');
      tx.objectStore(EMERGENCY_IDB_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

async function idbListEmergencyAudios(familyId, deviceId) {
  const db = await openBrowserEmergencyAudioDb();
  if (!db) return [];
  const retentionDays = getEmergencyRetentionDaysValue();
  const cutoffMs = retentionDays > 0 ? (Date.now() - retentionDays * 86400000) : 0;
  const cleanFam = String(familyId || '').trim().toLowerCase();
  const cleanDev = String(deviceId || '').trim().toLowerCase();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EMERGENCY_IDB_STORE, 'readwrite');
      const store = tx.objectStore(EMERGENCY_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? req.result : [];
        const matched = [];
        for (const rec of all) {
          if (cutoffMs > 0 && rec.created_at_ms > 0 && rec.created_at_ms < cutoffMs) {
            try { store.delete(rec.id); } catch (_) {}
            continue;
          }
          const famOk = !cleanFam || String(rec.family_id || '').trim().toLowerCase() === cleanFam;
          const devOk = !cleanDev || String(rec.device_id || '').trim().toLowerCase() === cleanDev;
          if (famOk && devOk) matched.push(rec);
        }
        matched.sort((a, b) => (b.created_at_ms || 0) - (a.created_at_ms || 0));
        resolve(matched);
      };
      req.onerror = () => resolve([]);
    } catch (_) {
      resolve([]);
    }
  });
}

async function idbGetEmergencyAudio(recordingId) {
  const db = await openBrowserEmergencyAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EMERGENCY_IDB_STORE, 'readonly');
      const req = tx.objectStore(EMERGENCY_IDB_STORE).get(recordingId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
}

async function idbDeleteEmergencyAudio(recordingId) {
  const db = await openBrowserEmergencyAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EMERGENCY_IDB_STORE, 'readwrite');
      tx.objectStore(EMERGENCY_IDB_STORE).delete(recordingId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) {
      resolve(false);
    }
  });
}

async function idbDeleteAllEmergencyAudios(familyId, deviceId) {
  const list = await idbListEmergencyAudios(familyId, deviceId);
  const db = await openBrowserEmergencyAudioDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(EMERGENCY_IDB_STORE, 'readwrite');
      const store = tx.objectStore(EMERGENCY_IDB_STORE);
      for (const item of list) store.delete(item.id);
      tx.oncomplete = () => resolve(list.length);
      tx.onerror = () => resolve(0);
    } catch (_) {
      resolve(0);
    }
  });
}

async function persistEmergencyBlobToLocalStore({ familyId, deviceId, filename, mimeType, sourceType, recordedAtIso, bytesUint8, durationSeconds, isEmergencyConfirmed }) {
  if (!isEmergencyConfirmed || !bytesUint8 || bytesUint8.byteLength === 0) return false;
  const cleanFam = String(familyId || (state && state.familyId) || 'familia_juan').trim();
  const cleanDev = String(deviceId || 'Menor').trim();
  const cleanIso = recordedAtIso || new Date().toISOString();

  if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.saveLocalEmergencyAudio === 'function') {
    try {
      const b64 = bytesToBase64Chunked(bytesUint8);
      const savedJson = window.VigiaNative.saveLocalEmergencyAudio(
        cleanDev,
        filename,
        mimeType,
        sourceType,
        cleanIso,
        b64,
        Number(durationSeconds || 0),
        true
      );
      if (savedJson) return true;
    } catch (_) {}
  }

  const blob = new Blob([bytesUint8], { type: mimeType });
  const id = `${cleanFam.replace(/[^a-zA-Z0-9_-]/g, '_')}__${filename}`;
  return idbPutEmergencyAudio({
    id,
    family_id: cleanFam,
    device_id: cleanDev,
    filename,
    mime_type: mimeType,
    source_type: sourceType,
    recorded_at: cleanIso,
    created_at_ms: Date.now(),
    size_bytes: bytesUint8.byteLength,
    duration_seconds: Number(durationSeconds || 0),
    storage: 'browser_local',
    blob,
  });
}

async function saveEmergencyLiveWavLocally(deviceId, chunks, totalPcmBytes) {
  try {
    const wavBytes = encodePcm16ChunksToWavUint8(chunks, totalPcmBytes, 16000);
    const durationSec = Math.max(1, Math.round(totalPcmBytes / 32000));
    const tsCompact = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15).replace('T', '_');
    const safeDev = String(deviceId || 'Menor').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeDev}_sos_direct_${tsCompact}.wav`;
    const ok = await persistEmergencyBlobToLocalStore({
      familyId: state && state.familyId,
      deviceId,
      filename,
      mimeType: 'audio/wav',
      sourceType: 'sos_live',
      recordedAtIso: new Date().toISOString(),
      bytesUint8: wavBytes,
      durationSeconds: durationSec,
      isEmergencyConfirmed: true,
    });
    if (ok) {
      showToast('🚨 Grabación de emergencia SOS guardada solo en tu dispositivo', 'info');
      if (liveListeningDeviceId && liveListeningDeviceId.toLowerCase() === String(deviceId).toLowerCase()) {
        loadAudioHistory(deviceId);
      }
    }
  } catch (_) {}
}

async function syncServerSosClipsIntoLocalDevice(serverItems, familyId, deviceId, existingLocalFilenames) {
  if (!Array.isArray(serverItems) || serverItems.length === 0) return false;
  let downloadedAny = false;
  for (const item of serverItems) {
    if (!item || !item.filename || !item.audio_url) continue;
    if (existingLocalFilenames.has(item.filename)) continue;
    try {
      const resp = await fetch(item.audio_url, { credentials: 'include' });
      if (!resp.ok) continue;
      const arrBuf = await resp.arrayBuffer();
      if (!arrBuf || arrBuf.byteLength === 0) continue;
      const ok = await persistEmergencyBlobToLocalStore({
        familyId,
        deviceId,
        filename: item.filename,
        mimeType: 'audio/mp4',
        sourceType: 'sos_clip',
        recordedAtIso: item.recorded_at || new Date().toISOString(),
        bytesUint8: new Uint8Array(arrBuf),
        durationSeconds: 15,
        isEmergencyConfirmed: true,
      });
      if (ok) {
        existingLocalFilenames.add(item.filename);
        downloadedAny = true;
      }
    } catch (_) {}
  }
  return downloadedAny;
}

async function listLocalEmergencyItemsUnified(familyId, deviceId) {
  if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.listLocalEmergencyRecordingsJson === 'function') {
    try {
      const raw = window.VigiaNative.listLocalEmergencyRecordingsJson(String(deviceId || ''));
      const parsed = JSON.parse(raw || '[]');
      if (Array.isArray(parsed)) return parsed;
    } catch (_) {}
  }
  return idbListEmergencyAudios(familyId, deviceId);
}

function revokeTrackedObjectUrls() {
  _activeAudioObjectUrls.forEach((u) => {
    try { URL.revokeObjectURL(u); } catch (_) {}
  });
  _activeAudioObjectUrls.clear();
}

async function resolveLocalAudioPlaybackSrc(recordingId) {
  if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.getLocalEmergencyRecordingDataUrl === 'function') {
    const dataUrl = window.VigiaNative.getLocalEmergencyRecordingDataUrl(recordingId);
    if (dataUrl) return dataUrl;
  }
  const rec = await idbGetEmergencyAudio(recordingId);
  if (rec && rec.blob) {
    const objUrl = URL.createObjectURL(rec.blob);
    _activeAudioObjectUrls.add(objUrl);
    return objUrl;
  }
  return '';
}

async function handleLocalRecordingAction(action, recordingId, filename, deviceId, rowEl) {
  if (!recordingId) return;
  hapticFeedback();
  if (action === 'play') {
    const src = await resolveLocalAudioPlaybackSrc(recordingId);
    if (!src) {
      showToast('No se encontró el archivo local en el dispositivo', 'warning');
      return;
    }
    const audioHolder = rowEl ? rowEl.querySelector('[data-audio-holder]') : null;
    if (audioHolder) {
      audioHolder.innerHTML = '';
      const audioEl = document.createElement('audio');
      audioEl.controls = true;
      audioEl.autoplay = true;
      audioEl.className = 'w-full h-8 mt-1.5';
      audioEl.src = src;
      audioHolder.appendChild(audioEl);
    }
  } else if (action === 'share') {
    if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.shareLocalEmergencyRecording === 'function') {
      const ok = window.VigiaNative.shareLocalEmergencyRecording(recordingId);
      if (!ok) showToast('No se pudo compartir la grabación local', 'warning');
      return;
    }
    const rec = await idbGetEmergencyAudio(recordingId);
    if (rec && rec.blob) {
      const url = URL.createObjectURL(rec.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rec.filename || filename || 'emergencia_sos.wav';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  } else if (action === 'delete') {
    if (!confirm('¿Eliminar permanentemente esta grabación de emergencia de tu dispositivo?')) return;
    if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.deleteLocalEmergencyRecording === 'function') {
      window.VigiaNative.deleteLocalEmergencyRecording(recordingId);
    } else {
      await idbDeleteEmergencyAudio(recordingId);
    }
    if (filename) {
      try {
        await fetch(`/api/audio/${encodeURIComponent(filename)}`, { method: 'DELETE', credentials: 'include' });
      } catch (_) {}
    }
    showToast('Grabación eliminada permanentemente de tu dispositivo', 'success');
    loadAudioHistory(deviceId);
  }
}

function initEmergencyAudioControls() {
  const retentionSel = document.getElementById('emergencyAudioRetentionSelect');
  if (retentionSel) {
    retentionSel.value = String(getEmergencyRetentionDaysValue());
  }
  if (_emergencyControlsBound) return;
  _emergencyControlsBound = true;

  if (retentionSel) {
    retentionSel.addEventListener('change', (e) => {
      const days = setEmergencyRetentionDaysValue(e.target.value);
      const label = days > 0 ? `Auto-eliminación local fijada a ${days} días` : 'Conservación manual hasta que decidas eliminarlas';
      showToast(`📁 ${label}`, 'info');
      loadAudioHistory(liveListeningDeviceId || state.activeDeviceId);
    });
  }

  const deleteAllBtn = document.getElementById('btnDeleteAllLocalAudio');
  if (deleteAllBtn) {
    deleteAllBtn.addEventListener('click', async () => {
      const devId = liveListeningDeviceId || state.activeDeviceId;
      if (!devId) return;
      if (!confirm(`¿Eliminar TODAS las grabaciones locales de emergencia de ${devId}? Esta acción es irreversible.`)) return;
      hapticFeedback();
      let deletedCount = 0;
      if (hasNativeEmergencyAudioStore() && typeof window.VigiaNative.deleteAllLocalEmergencyRecordings === 'function') {
        deletedCount = window.VigiaNative.deleteAllLocalEmergencyRecordings(String(devId));
      } else {
        deletedCount = await idbDeleteAllEmergencyAudios(state && state.familyId, devId);
      }
      try {
        const res = await fetch(`/api/audio/list/${encodeURIComponent(devId)}`, { credentials: 'include' });
        if (res.ok) {
          const items = await res.json();
          for (const it of items) {
            if (it && it.filename) {
              await fetch(`/api/audio/${encodeURIComponent(it.filename)}`, { method: 'DELETE', credentials: 'include' });
            }
          }
        }
      } catch (_) {}
      showToast(`🗑️ ${deletedCount} grabaciones eliminadas de tu dispositivo`, 'success');
      loadAudioHistory(devId);
    });
  }

  const listEl = document.getElementById('audioHistoryList');
  if (listEl) {
    listEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-rec-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-rec-action');
      const recId = btn.getAttribute('data-rec-id') || '';
      const fname = btn.getAttribute('data-rec-filename') || '';
      const devId = btn.getAttribute('data-rec-device') || liveListeningDeviceId || state.activeDeviceId;
      const rowEl = btn.closest('[data-rec-row]');
      handleLocalRecordingAction(action, recId, fname, devId, rowEl);
    });
  }
}

async function handleIncomingSosAudioEvent(data) {
  if (!data || !data.device_id) return;
  const famId = data.family_id || (state && state.familyId) || 'familia_juan';
  if (data.filename && data.audio_url) {
    const localItems = await listLocalEmergencyItemsUnified(famId, data.device_id);
    const known = new Set(localItems.map((x) => x.filename));
    const saved = await syncServerSosClipsIntoLocalDevice([data], famId, data.device_id, known);
    if (saved) {
      showToast(`🎙️ Audio de emergencia SOS de ${data.device_id} guardado en tu dispositivo`, 'warning');
    }
  }
  const modal = document.getElementById('audioModal');
  if (modal && !modal.classList.contains('hidden') && liveListeningDeviceId && liveListeningDeviceId.toLowerCase() === String(data.device_id).toLowerCase()) {
    loadAudioHistory(liveListeningDeviceId);
  }
}

async function loadAudioHistory(deviceId) {
  const listEl = document.getElementById('audioHistoryList');
  if (!listEl) return;
  const devId = deviceId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;

  initEmergencyAudioControls();
  revokeTrackedObjectUrls();
  listEl.innerHTML = '<div class="text-[11px] text-[#8A7B6B] italic text-center py-2">Cargando grabaciones...</div>';

  const famId = (state && state.familyId) || 'familia_juan';
  let serverList = [];
  try {
    const res = await fetch(`/api/audio/list/${encodeURIComponent(devId)}`, { credentials: 'include' });
    if (res.ok) serverList = await res.json();
  } catch (_) {}

  let localItems = await listLocalEmergencyItemsUnified(famId, devId);
  const existingFilenames = new Set(localItems.map((it) => it.filename));
  const newlyDownloaded = await syncServerSosClipsIntoLocalDevice(serverList, famId, devId, existingFilenames);
  if (newlyDownloaded) {
    localItems = await listLocalEmergencyItemsUnified(famId, devId);
  }

  const pendingServerItems = (Array.isArray(serverList) ? serverList : []).filter(
    (s) => s && s.filename && !existingFilenames.has(s.filename)
  );

  const deleteAllBtn = document.getElementById('btnDeleteAllLocalAudio');
  if (deleteAllBtn) {
    if (localItems.length > 0) deleteAllBtn.classList.remove('hidden');
    else deleteAllBtn.classList.add('hidden');
  }

  if (localItems.length === 0 && pendingServerItems.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-[#8A7B6B] italic text-center py-2">${window.t('aud_sos_empty', 'No hay grabaciones de emergencia SOS guardadas en este dispositivo (las escuchas normales sin SOS nunca se graban).')}</div>`;
    return;
  }

  listEl.innerHTML = '';
  const storageLabel = hasNativeEmergencyAudioStore() ? '📱 En tu móvil' : '💻 En tu navegador';

  localItems.forEach((item) => {
    const dt = new Date(item.recorded_at || item.created_at_ms || Date.now());
    const dateStr = dt.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' });
    const timeStr = dt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const sizeKb = Math.max(1, Math.round((Number(item.size_bytes) || 0) / 1024));
    const typeLabel = item.source_type === 'sos_live' ? 'SOS Directo' : 'SOS 15s';
    const recIdEsc = escapeHtml(item.id || item.filename);
    const fnameEsc = escapeHtml(item.filename || 'sos_audio');
    const devEsc = escapeHtml(devId);

    const row = document.createElement('div');
    row.setAttribute('data-rec-row', '1');
    row.className = 'p-2.5 bg-[#FFFDF9] border border-[#E6DDD0] rounded-xl hover:border-[#D5C7B3] transition shadow-sm text-[#2C251E]';
    row.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="text-rose-600 text-base flex-shrink-0">🎙️</span>
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-bold text-[#2C251E] flex items-center gap-1.5 flex-wrap">
            <span>${dateStr} ${timeStr}</span>
            <span class="text-[9px] px-1.5 py-0.5 bg-rose-100 text-rose-800 border border-rose-200 rounded font-semibold">${typeLabel}</span>
            <span class="text-[9px] px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded font-medium">${storageLabel}</span>
          </div>
          <div class="text-[10px] text-[#8A7B6B] mt-0.5 truncate">${sizeKb} KB · ${fnameEsc}</div>
        </div>
        <div class="flex items-center gap-1 flex-shrink-0">
          <button type="button" data-rec-action="play" data-rec-id="${recIdEsc}" data-rec-filename="${fnameEsc}" data-rec-device="${devEsc}" class="px-2 py-1 text-[10px] font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg cursor-pointer" title="Reproducir">▶️</button>
          <button type="button" data-rec-action="share" data-rec-id="${recIdEsc}" data-rec-filename="${fnameEsc}" data-rec-device="${devEsc}" class="px-2 py-1 text-[10px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg cursor-pointer" title="Compartir o descargar (112/Autoridades)">📤</button>
          <button type="button" data-rec-action="delete" data-rec-id="${recIdEsc}" data-rec-filename="${fnameEsc}" data-rec-device="${devEsc}" class="px-1.5 py-1 text-[11px] text-[#8A7B6B] hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer" title="Eliminar de mi dispositivo">🗑️</button>
        </div>
      </div>
      <div data-audio-holder></div>
    `;
    listEl.appendChild(row);
  });

  pendingServerItems.forEach((item) => {
    const dt = new Date(item.recorded_at);
    const dateStr = dt.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
    const timeStr = dt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const sizeKb = (item.size_bytes / 1024).toFixed(0);
    const remMinutes = item.expires_in_seconds ? Math.max(1, Math.ceil(item.expires_in_seconds / 60)) : 15;

    const row = document.createElement('div');
    row.className = 'flex items-center gap-2 p-2 bg-[#FFFDF9] border border-amber-200 rounded-xl shadow-sm text-[#2C251E]';
    row.innerHTML = `
      <span class="text-amber-600 text-base flex-shrink-0">⏳</span>
      <div class="min-w-0 flex-1">
        <div class="text-[11px] font-bold text-[#2C251E] flex items-center gap-1.5 flex-wrap">
          <span>${dateStr} ${timeStr}</span>
          <span class="text-[9px] px-1 bg-amber-100 text-amber-900 border border-amber-300 rounded font-mono">Relé temporal ${remMinutes} min</span>
        </div>
        <div class="text-[10px] text-[#8A7B6B] mt-0.5">${sizeKb} KB · ${escapeHtml(item.filename)}</div>
      </div>
      <audio controls preload="none" class="h-7 max-w-[125px] flex-shrink-0" src="${escapeHtml(item.audio_url)}"></audio>
      <button onclick="deleteAudioFile('${escapeJsSingleQuote(item.filename)}', '${escapeJsSingleQuote(devId)}')" class="p-1.5 text-[#8A7B6B] hover:text-rose-700 hover:bg-rose-50 rounded transition flex-shrink-0 cursor-pointer" title="Eliminar grabación temporal">🗑️</button>
    `;
    listEl.appendChild(row);
  });
}

async function deleteAudioFile(filename, deviceId) {
  if (!confirm('¿Deseas eliminar permanentemente esta grabación de emergencia del relé temporal?')) return;
  hapticFeedback();
  try {
    const res = await fetch(`/api/audio/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      showToast('Grabación de emergencia eliminada', 'success');
      loadAudioHistory(deviceId);
    } else {
      showToast('No se pudo eliminar la grabación', 'warning');
    }
  } catch (err) {
    console.error('Error eliminando audio:', err);
    showToast('Error al conectar para eliminar grabación', 'error');
  }
}

// Cerrar modal de audio al pulsar en el backdrop
const audioModalBackdrop = document.getElementById('audioModal');
if (audioModalBackdrop) {
  audioModalBackdrop.addEventListener('click', (e) => {
    if (e.target === audioModalBackdrop) closeAudioModal();
  });
}

// Cerrar modal de protección escolar al pulsar en el backdrop
const schoolPrivacyModalBackdrop = document.getElementById('schoolPrivacyModal');
if (schoolPrivacyModalBackdrop) {
  schoolPrivacyModalBackdrop.addEventListener('click', (e) => {
    if (e.target === schoolPrivacyModalBackdrop) closeSchoolPrivacyModal();
  });
}
  

// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.initLiveAudioContext = initLiveAudioContext;
window.refreshP2PRatchetBanner = refreshP2PRatchetBanner;
window.triggerManualP2PKeyRotation = triggerManualP2PKeyRotation;
window.playLivePcmChunk = playLivePcmChunk;
window.startCountdownTimer = startCountdownTimer;
window.stopCountdownTimer = stopCountdownTimer;
window.startCooldownTimer = startCooldownTimer;
window.fetchAuditStats = fetchAuditStats;
window.checkLiveAudioDeviceOnline = checkLiveAudioDeviceOnline;
window.checkIsDeviceInSchool = checkIsDeviceInSchool;
window.openSchoolPrivacyModal = openSchoolPrivacyModal;
window.closeSchoolPrivacyModal = closeSchoolPrivacyModal;
window.proceedWithOpenAudioModal = proceedWithOpenAudioModal;
window.openAudioModal = openAudioModal;
window.proceedWithOpenAudioModalInner = proceedWithOpenAudioModalInner;
window.closeAudioModal = closeAudioModal;
window.startLiveAudio = startLiveAudio;
window.stopLiveAudio = stopLiveAudio;
window.handleListeningStatus = handleListeningStatus;
window.handleListenStartedEvent = handleListenStartedEvent;
window.handleListenStoppedEvent = handleListenStoppedEvent;
window.handleDeviceStatusEvent = handleDeviceStatusEvent;
Object.defineProperty(window, 'liveListeningDeviceId', {
  get: () => liveListeningDeviceId,
  set: (v) => { liveListeningDeviceId = v; },
  configurable: true
});
Object.defineProperty(window, 'isLiveListening', {
  get: () => isLiveListening,
  set: (v) => { isLiveListening = Boolean(v); },
  configurable: true
});
Object.defineProperty(window, 'liveListeningActive', {
  get: () => isLiveListening,
  set: (v) => { isLiveListening = Boolean(v); },
  configurable: true
});
window.loadAudioHistory = loadAudioHistory;
window.deleteAudioFile = deleteAudioFile;
window.handleIncomingSosAudioEvent = handleIncomingSosAudioEvent;
window.markLiveAudioEmergencyActive = markLiveAudioEmergencyActive;
window.updateAudioRecordingPolicyBanner = updateAudioRecordingPolicyBanner;
