/* ==========================================================================
   VIGÍA TRACKER MÓVIL — NÚCLEO DE TELEMETRÍA, GPS, BATERÍA Y SOS
   (01-tracker-core.js)
   ========================================================================== */

(function () {
  'use strict';

  // Registro del Service Worker para funcionamiento como PWA instalable
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/static/sw.js?v=5.6.2-77').catch(console.warn);
  }

  // Estado local del transmisor
  const state = {
    isTracking: false,
    intervalId: null,
    watchId: null,
    wakeLock: null,
    lastPosition: null,
    batteryLevel: 100,
    isCharging: false,
    intervalSeconds: 30,
  };

  // Referencias a elementos DOM
  const DOM = {
    familyIdInput: document.getElementById('familyIdInput'),
    deviceIdInput: document.getElementById('deviceIdInput'),
    backendUrlInput: document.getElementById('backendUrlInput'),
    toggleTrackingBtn: document.getElementById('toggleTrackingBtn'),
    toggleTrackingText: document.getElementById('toggleTrackingText'),
    serviceStatusLabel: document.getElementById('serviceStatusLabel'),
    batteryStatusText: document.getElementById('batteryStatusText'),
    gpsCoordsText: document.getElementById('gpsCoordsText'),
    gpsAccuracyText: document.getElementById('gpsAccuracyText'),
    lastTransmissionText: document.getElementById('lastTransmissionText'),
    sosButton: document.getElementById('sosButton'),
    pwaInstallBtn: document.getElementById('pwaInstallBtn'),
    toast: document.getElementById('toastNotification'),
    toastIcon: document.getElementById('toastIcon'),
    toastMessage: document.getElementById('toastMessage'),
    toastCloseBtn: document.getElementById('toastCloseBtn'),
    // Detección de Caídas
    fallDetectionToggle: document.getElementById('fallDetectionToggle'),
    fallStatusLabel: document.getElementById('fallStatusLabel'),
    fallSettingsContainer: document.getElementById('fallSettingsContainer'),
    fallSensitivitySelect: document.getElementById('fallSensitivitySelect'),
    currentAccelMagnitude: document.getElementById('currentAccelMagnitude'),
    testFallSimulationBtn: document.getElementById('testFallSimulationBtn'),
    fallCountdownModal: document.getElementById('fallCountdownModal'),
    fallCountdownTimer: document.getElementById('fallCountdownTimer'),
    cancelFallBtn: document.getElementById('cancelFallBtn'),
  };

  if (DOM.toastCloseBtn && DOM.toast) {
    DOM.toastCloseBtn.addEventListener('click', () => {
      DOM.toast.classList.add('hidden');
    });
  }

  // 1. Inicializar configuración desde parámetros URL, localStorage o auto-detectar
  const urlParams = new URLSearchParams(window.location.search);
  const urlFamily = urlParams.get('family_id');
  const urlDevice = urlParams.get('device_id');
  const urlToken = urlParams.get('token');

  const savedFamilyId = urlFamily || localStorage.getItem('vigia_family_id') || '';
  const savedDeviceId = urlDevice || localStorage.getItem('vigia_device_id') || '';
  if (urlToken) {
    localStorage.setItem('vigia_device_token', urlToken.trim());
  }
  const defaultBackendUrl = `${window.location.origin}/api/location`;
  const savedBackendUrl = localStorage.getItem('vigia_backend_url') || defaultBackendUrl;

  if (DOM.familyIdInput) DOM.familyIdInput.value = savedFamilyId;
  if (DOM.deviceIdInput) DOM.deviceIdInput.value = savedDeviceId;
  if (DOM.backendUrlInput) DOM.backendUrlInput.value = savedBackendUrl;

  function saveSettings() {
    if (DOM.familyIdInput) localStorage.setItem('vigia_family_id', DOM.familyIdInput.value.trim());
    if (DOM.deviceIdInput) localStorage.setItem('vigia_device_id', DOM.deviceIdInput.value.trim());
    if (DOM.backendUrlInput) localStorage.setItem('vigia_backend_url', DOM.backendUrlInput.value.trim());
  }

  if (DOM.familyIdInput) DOM.familyIdInput.addEventListener('change', saveSettings);
  if (DOM.deviceIdInput) DOM.deviceIdInput.addEventListener('change', saveSettings);
  if (DOM.backendUrlInput) DOM.backendUrlInput.addEventListener('change', saveSettings);

  if (urlFamily || urlDevice) {
    saveSettings();
  }

  // 2. Detección de Batería mediante BatteryManager
  async function initBattery() {
    try {
      if ('getBattery' in navigator) {
        const battery = await navigator.getBattery();
        const updateBat = () => {
          state.batteryLevel = Math.round(battery.level * 100);
          state.isCharging = Boolean(battery.charging);
          if (!DOM.batteryStatusText) return;
          DOM.batteryStatusText.textContent = `${state.batteryLevel}% ${battery.charging ? '⚡' : ''}`;
          if (state.batteryLevel > 50) {
            DOM.batteryStatusText.className = 'font-bold text-emerald-400';
          } else if (state.batteryLevel > 15) {
            DOM.batteryStatusText.className = 'font-bold text-amber-400';
          } else {
            DOM.batteryStatusText.className = 'font-bold text-red-400';
          }
        };
        updateBat();
        battery.addEventListener('levelchange', updateBat);
        battery.addEventListener('chargingchange', updateBat);
      } else if (DOM.batteryStatusText) {
        DOM.batteryStatusText.textContent = '100% (No soportado)';
      }
    } catch (_) {
      if (DOM.batteryStatusText) DOM.batteryStatusText.textContent = '100%';
    }
  }
  initBattery();

  // 3. Soporte para Screen WakeLock con re-adquisición automática en visibilitychange (BUG-F07)
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !state.wakeLock) {
        state.wakeLock = await navigator.wakeLock.request('screen');
        state.wakeLock.addEventListener('release', () => {
          state.wakeLock = null;
        });
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.isTracking) {
      requestWakeLock();
    }
  });

  // 4. Toast de notificación sin condición de carrera de temporizadores (BUG-F07)
  let _toastTimeoutId = null;
  function showTrackerToast(msg, isError = false) {
    if (!DOM.toast || !DOM.toastIcon || !DOM.toastMessage) return;
    DOM.toastIcon.textContent = isError ? '❌' : '✔';
    DOM.toastMessage.textContent = msg;
    DOM.toast.className = `fixed top-16 inset-x-4 z-50 p-3 ${
      isError ? 'bg-red-600' : 'bg-emerald-600'
    } text-white text-xs font-semibold rounded-xl shadow-xl flex items-center justify-between transition-all duration-300`;
    DOM.toast.classList.remove('hidden');
    if (_toastTimeoutId !== null) {
      clearTimeout(_toastTimeoutId);
    }
    _toastTimeoutId = setTimeout(() => {
      DOM.toast.classList.add('hidden');
      _toastTimeoutId = null;
    }, 4000);
  }

  // 5. Envío de Telemetría al Backend + Recepción de Calma y Pastillero
  async function sendLocationPing(lat, lng, isSos = false, alertType = null) {
    saveSettings();
    const familyId = DOM.familyIdInput ? DOM.familyIdInput.value.trim() : '';
    const deviceId = DOM.deviceIdInput ? DOM.deviceIdInput.value.trim() : '';
    const url = (DOM.backendUrlInput && DOM.backendUrlInput.value.trim()) || defaultBackendUrl;

    if (!familyId || !deviceId) {
      showTrackerToast('⚠️ Introduce el nombre del menor y la familia para transmitir.', true);
      return false;
    }

    const isEffectiveSos = Boolean(isSos || (alertType === 'fall_detected'));

    let devUuid = localStorage.getItem('vigia_tracker_uuid');
    if (!devUuid) {
      devUuid = 'vgt_trk_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
      localStorage.setItem('vigia_tracker_uuid', devUuid);
    }

    const payload = {
      family_id: familyId,
      device_id: deviceId,
      latitude: Number(Number(lat).toFixed(6)),
      longitude: Number(Number(lng).toFixed(6)),
      battery_level: state.batteryLevel,
      is_charging: Boolean(state.isCharging),
      is_sos: isEffectiveSos,
      alert_type: alertType,
      device_uuid: devUuid,
      timestamp: new Date().toISOString(),
    };

    try {
      const deviceKey = (typeof getDeviceToken === 'function')
        ? getDeviceToken()
        : (urlParams.get('token') || localStorage.getItem('vigia_device_token') || '').trim();
      if (!deviceKey) {
        if (DOM.lastTransmissionText) {
          DOM.lastTransmissionText.textContent = 'Dispositivo no enlazado (Falta token)';
          DOM.lastTransmissionText.className = 'text-amber-400 font-medium';
        }
        showTrackerToast('⚠️ Este dispositivo no está enlazado. Escanea el código QR de vinculación desde el panel familiar.', true);
        return false;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Vigia-Key': deviceKey
        },
        body: JSON.stringify(payload),
      });

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (res.ok) {
        try {
          const resData = await res.json();
          if (resData && resData.calm_down_alert && resData.calm_down_alert.message) {
            const calmObj = resData.calm_down_alert;
            const calmMsg = calmObj.message;
            const pType = calmObj.prompt_type || 'calm';
            const isMedAlert = pType === 'medication' || calmMsg.toLowerCase().includes('pastilla') || calmMsg.toLowerCase().includes('medicaci');
            if (isMedAlert) {
              const medModal = document.getElementById('trackerMedConfirmModal');
              const medMsgEl = document.getElementById('trackerMedMessage');
              const medTitleEl = document.getElementById('trackerMedTitle');
              if (medMsgEl) medMsgEl.textContent = calmMsg;
              if (medTitleEl) medTitleEl.textContent = calmObj.med_name ? `💊 ${calmObj.med_time || ''} · ${calmObj.med_name}` : 'HORA DE TU PASTILLA';
              if (medModal) {
                medModal.dataset.medId = calmObj.med_id || 'next';
                medModal.classList.remove('hidden');
              }
              const confirmBtn = document.getElementById('trackerConfirmMedBtn');
              if (confirmBtn) {
                confirmBtn.onclick = async () => {
                  const medId = (medModal && medModal.dataset.medId) || 'next';
                  try {
                    await fetch(`/api/devices/${encodeURIComponent(deviceId)}/medications/${encodeURIComponent(medId)}/confirm?family_id=${encodeURIComponent(familyId)}`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', 'X-Vigia-Key': deviceKey },
                      body: JSON.stringify({})
                    });
                  } catch (_) {}
                  if (medModal) medModal.classList.add('hidden');
                  showTrackerToast('✅ ¡Confirmado! Hemos avisado a tu familia de que ya te has tomado la pastilla.', false);
                };
              }
              const closeBtn = document.getElementById('trackerCloseMedBtn');
              if (closeBtn) {
                closeBtn.onclick = () => {
                  if (medModal) medModal.classList.add('hidden');
                };
              }
            } else {
              showTrackerToast(`🕊️ Mensaje de tus padres: ${calmMsg}`, false);
            }
            if ('vibrate' in navigator) {
              try { navigator.vibrate([250, 200, 250]); } catch (_) {}
            }
            let _speechDone = false;
            const speakFallback = () => {
              if (_speechDone) return;
              _speechDone = true;
              if ('speechSynthesis' in window) {
                try {
                  window.speechSynthesis.cancel();
                  const utter = new SpeechSynthesisUtterance(calmMsg);
                  utter.lang = 'es-ES';
                  utter.rate = 0.92;
                  window.speechSynthesis.speak(utter);
                } catch (_) {}
              }
            };
            // Guard contra doble disparo de parentAudio.onerror + .play().catch() (BUG-F07)
            try {
              const audioUrl = `/api/devices/${encodeURIComponent(deviceId)}/voice-prompts/${encodeURIComponent(pType)}/audio?family_id=${encodeURIComponent(familyId)}&token=${encodeURIComponent(deviceKey)}&t=${Date.now()}`;
              const parentAudio = new Audio(audioUrl);
              let _primaryFallbackRun = false;
              const triggerPrimaryFallback = () => {
                if (_primaryFallbackRun) return;
                _primaryFallbackRun = true;
                if (pType !== 'calm') {
                  const fallbackUrl = `/api/devices/${encodeURIComponent(deviceId)}/voice-prompts/calm/audio?family_id=${encodeURIComponent(familyId)}&token=${encodeURIComponent(deviceKey)}&t=${Date.now()}`;
                  const fallbackAudio = new Audio(fallbackUrl);
                  fallbackAudio.onerror = speakFallback;
                  fallbackAudio.play().catch(speakFallback);
                } else {
                  speakFallback();
                }
              };
              parentAudio.onerror = triggerPrimaryFallback;
              parentAudio.play().catch(triggerPrimaryFallback);
            } catch (_) {
              speakFallback();
            }
          }
        } catch (_) {}
        if (DOM.lastTransmissionText) {
          DOM.lastTransmissionText.textContent = `${timeStr} (Lat: ${payload.latitude}, Lng: ${payload.longitude})`;
          DOM.lastTransmissionText.className = 'text-emerald-400 font-semibold';
        }
        return true;
      } else {
        if (DOM.lastTransmissionText) {
          DOM.lastTransmissionText.textContent = `Error ${res.status} a las ${timeStr}`;
          DOM.lastTransmissionText.className = 'text-red-400 font-medium';
        }
        return false;
      }
    } catch (err) {
      console.error('Error enviando ping:', err);
      if (DOM.lastTransmissionText) {
        DOM.lastTransmissionText.textContent = 'Error de conexión de red';
        DOM.lastTransmissionText.className = 'text-red-400 font-medium';
      }
      return false;
    }
  }

  // 6. Manejo de Geolocalización Continua (limpiando timers previos para evitar fugas — BUG-F07)
  function startTracking() {
    const familyId = DOM.familyIdInput ? DOM.familyIdInput.value.trim() : '';
    const deviceId = DOM.deviceIdInput ? DOM.deviceIdInput.value.trim() : '';
    if (!familyId || !deviceId) {
      showTrackerToast('⚠️ Introduce el nombre del menor y la familia antes de iniciar el rastreo.', true);
      return;
    }

    if (!('geolocation' in navigator)) {
      alert('Tu navegador no soporta geolocalización.');
      return;
    }

    if (state.watchId !== null) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }
    if (state.intervalId !== null) {
      clearInterval(state.intervalId);
      state.intervalId = null;
    }

    state.isTracking = true;
    if (DOM.toggleTrackingText) DOM.toggleTrackingText.textContent = 'Detener Rastreo';
    if (DOM.toggleTrackingBtn) {
      DOM.toggleTrackingBtn.className = 'px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-1.5';
    }
    if (DOM.serviceStatusLabel) {
      DOM.serviceStatusLabel.textContent = `Transmitiendo cada ${state.intervalSeconds} s`;
      DOM.serviceStatusLabel.className = 'text-xs text-emerald-400 font-semibold';
    }

    requestWakeLock();

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handlePositionUpdate(pos);
        sendLocationPing(pos.coords.latitude, pos.coords.longitude, false);
      },
      (err) => {
        console.warn('Error en lectura inicial:', err);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    state.watchId = navigator.geolocation.watchPosition(
      (pos) => handlePositionUpdate(pos),
      (err) => console.warn('GPS watch error:', err),
      { enableHighAccuracy: true, maximumAge: 30000 }
    );

    state.intervalId = setInterval(() => {
      if (state.lastPosition) {
        sendLocationPing(state.lastPosition.latitude, state.lastPosition.longitude, false);
      } else {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            handlePositionUpdate(pos);
            sendLocationPing(pos.coords.latitude, pos.coords.longitude, false);
          },
          null,
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }
    }, state.intervalSeconds * 1000);

    showTrackerToast('Rastreo familiar en tiempo real iniciado.');
  }

  function stopTracking() {
    state.isTracking = false;
    if (DOM.toggleTrackingText) DOM.toggleTrackingText.textContent = 'Iniciar Rastreo';
    if (DOM.toggleTrackingBtn) {
      DOM.toggleTrackingBtn.className = 'px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/30 transition flex items-center gap-1.5';
    }
    if (DOM.serviceStatusLabel) {
      DOM.serviceStatusLabel.textContent = 'Transmisor en reposo';
      DOM.serviceStatusLabel.className = 'text-xs text-slate-400';
    }

    if (state.watchId !== null) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }
    if (state.intervalId !== null) {
      clearInterval(state.intervalId);
      state.intervalId = null;
    }

    releaseWakeLock();
    showTrackerToast('Rastreo detenido.');
  }

  function handlePositionUpdate(pos) {
    state.lastPosition = {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
    if (DOM.gpsCoordsText) {
      DOM.gpsCoordsText.textContent = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
    }
    if (DOM.gpsAccuracyText) {
      DOM.gpsAccuracyText.textContent = `± ${Math.round(pos.coords.accuracy)} metros`;
    }
  }

  if (DOM.toggleTrackingBtn) {
    DOM.toggleTrackingBtn.addEventListener('click', () => {
      if (state.isTracking) {
        stopTracking();
      } else {
        startTracking();
      }
    });
  }

  // 7. Botón SOS Inmediato
  if (DOM.sosButton) {
    DOM.sosButton.addEventListener('click', async () => {
      if ('vibrate' in navigator) {
        try { navigator.vibrate([400, 150, 400]); } catch (_) {}
      }

      DOM.sosButton.disabled = true;
      DOM.sosButton.classList.add('opacity-75');

      showTrackerToast('🚨 Obteniendo coordenadas satelitales para SOS...');

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          handlePositionUpdate(pos);
          const ok = await sendLocationPing(pos.coords.latitude, pos.coords.longitude, true);
          DOM.sosButton.disabled = false;
          DOM.sosButton.classList.remove('opacity-75');

          if (ok) {
            showTrackerToast('¡ALERTA SOS TRANSMITIDA AL PANEL CON ÉXITO!');
          } else {
            showTrackerToast('Error al transmitir la alerta SOS', true);
          }
        },
        async (err) => {
          console.error('Error GPS en SOS:', err);
          if (state.lastPosition) {
            const ok = await sendLocationPing(state.lastPosition.latitude, state.lastPosition.longitude, true);
            DOM.sosButton.disabled = false;
            DOM.sosButton.classList.remove('opacity-75');
            showTrackerToast(ok ? '¡SOS enviado con última ubicación!' : 'Error enviando SOS', !ok);
          } else {
            DOM.sosButton.disabled = false;
            DOM.sosButton.classList.remove('opacity-75');
            showTrackerToast('No se pudo fijar satélite GPS', true);
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    });
  }

  // 8. Instalación de PWA nativa en la pantalla de inicio
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (DOM.pwaInstallBtn) DOM.pwaInstallBtn.classList.remove('hidden');
  });

  if (DOM.pwaInstallBtn) {
    DOM.pwaInstallBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        DOM.pwaInstallBtn.classList.add('hidden');
      }
      deferredPrompt = null;
    });
  }

  // Exposición controlada para 02-fall-detection.js
  window.trackerState = state;
  window.trackerDOM = DOM;
  window.showTrackerToast = showTrackerToast;
  window.sendLocationPing = sendLocationPing;
  window.handlePositionUpdate = handlePositionUpdate;
})();
