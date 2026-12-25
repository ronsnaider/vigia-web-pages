/* ==========================================================================
   VIGÍA TRACKER MÓVIL — DETECCIÓN INERCIAL DE CAÍDAS (TELEASISTENCIA)
   (02-fall-detection.js)
   ========================================================================== */

(function () {
  'use strict';

  const state = window.trackerState;
  const DOM = window.trackerDOM;
  const showToast = window.showTrackerToast || window.showToast;
  const sendLocationPing = window.sendLocationPing;
  const handlePositionUpdate = window.handlePositionUpdate;

  if (!state || !DOM) return;

  const fallState = {
    enabled: false,
    sensitivity: 'medium', // low, medium, high
    countdownSeconds: 20,
    remainingSeconds: 20,
    phase: 'idle', // 'idle', 'post_impact', 'pre_alarm'
    currentFreeFallStart: 0,
    currentFreeFallSamples: 0,
    currentFreeFallMinMag: 99,
    lastValidFreeFallEnd: 0,
    impactTimestamp: 0,
    peakImpactMag: 0,
    activeMotionPostBounceCount: 0,
    postBounceReadings: [],
    countdownTimer: null,
    audioTimer: null,
    audioCtx: null,
    listeningMotion: false,
  };

  function getFallThresholds(sensitivity) {
    if (sensitivity === 'low') {
      return { freeFallPeakMax: 2.6, freeFallSustainMax: 4.0, minFreeFallDurationMs: 200, minFreeFallSamples: 6, impactMin: 35.0, stillnessVarianceMax: 0.65 };
    } else if (sensitivity === 'high') {
      return { freeFallPeakMax: 3.8, freeFallSustainMax: 4.8, minFreeFallDurationMs: 145, minFreeFallSamples: 4, impactMin: 26.0, stillnessVarianceMax: 1.00 };
    } else {
      return { freeFallPeakMax: 3.2, freeFallSustainMax: 4.3, minFreeFallDurationMs: 175, minFreeFallSamples: 5, impactMin: 30.0, stillnessVarianceMax: 0.80 };
    }
  }

  function clearFallPreAlarmTimers() {
    if (fallState.countdownTimer !== null) {
      clearInterval(fallState.countdownTimer);
      fallState.countdownTimer = null;
    }
    if (fallState.audioTimer !== null) {
      clearInterval(fallState.audioTimer);
      fallState.audioTimer = null;
    }
  }

  function playFallAlertBeep() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!fallState.audioCtx) {
        fallState.audioCtx = new AudioContext();
      }
      const ctx = fallState.audioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.6, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    } catch (_) {}
  }

  function handleDeviceMotion(event) {
    if (!fallState.enabled || fallState.phase === 'pre_alarm') return;
    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;
    const magnitude = Math.sqrt(x * x + y * y + z * z);

    if (DOM.currentAccelMagnitude) {
      DOM.currentAccelMagnitude.textContent = `${magnitude.toFixed(1)} m/s²`;
      DOM.currentAccelMagnitude.className = magnitude > 18
        ? 'font-mono text-red-400 font-bold text-[11px]'
        : 'font-mono text-emerald-400 font-bold text-[11px]';
    }

    const now = performance.now();
    const th = getFallThresholds(fallState.sensitivity);

    if (fallState.phase === 'idle') {
      if (magnitude <= th.freeFallSustainMax) {
        if (fallState.currentFreeFallStart === 0) {
          fallState.currentFreeFallStart = now;
          fallState.currentFreeFallSamples = 1;
          fallState.currentFreeFallMinMag = magnitude;
        } else {
          fallState.currentFreeFallSamples++;
          if (magnitude < fallState.currentFreeFallMinMag) {
            fallState.currentFreeFallMinMag = magnitude;
          }
        }
        const ffDuration = now - fallState.currentFreeFallStart;
        if (
          fallState.currentFreeFallMinMag <= th.freeFallPeakMax &&
          ffDuration >= th.minFreeFallDurationMs &&
          fallState.currentFreeFallSamples >= th.minFreeFallSamples
        ) {
          fallState.lastValidFreeFallEnd = now;
        }
        return;
      }

      fallState.currentFreeFallStart = 0;
      fallState.currentFreeFallSamples = 0;
      fallState.currentFreeFallMinMag = 99;

      const hadValidFreeFall =
        fallState.lastValidFreeFallEnd > 0 &&
        (now - fallState.lastValidFreeFallEnd) <= 350;

      if (hadValidFreeFall && magnitude >= 20.0) {
        fallState.phase = 'post_impact';
        fallState.impactTimestamp = now;
        fallState.peakImpactMag = magnitude;
        fallState.activeMotionPostBounceCount = 0;
        fallState.postBounceReadings = [];
        fallState.lastValidFreeFallEnd = 0;
      }
    } else if (fallState.phase === 'post_impact') {
      const elapsed = now - fallState.impactTimestamp;

      if (elapsed <= 700) {
        if (magnitude > fallState.peakImpactMag) {
          fallState.peakImpactMag = magnitude;
        }
        return;
      }

      if (fallState.peakImpactMag < th.impactMin) {
        fallState.phase = 'idle';
        return;
      }

      if (elapsed <= 2200) {
        fallState.postBounceReadings.push(magnitude);
        if (magnitude > 14.5 || magnitude < 5.5) {
          fallState.activeMotionPostBounceCount++;
          if (fallState.activeMotionPostBounceCount >= 3) {
            fallState.phase = 'idle';
            return;
          }
        }
      }

      if (elapsed >= 2200) {
        const mags = fallState.postBounceReadings;
        let confirmed = false;
        if (mags.length >= 8) {
          const mean = mags.reduce((a, b) => a + b, 0) / mags.length;
          const variance = mags.reduce((accVal, m) => accVal + Math.pow(m - mean, 2), 0) / mags.length;
          const stationaryCount = mags.filter(m => Math.abs(m - 9.81) <= 1.2).length;
          const stationaryRatio = stationaryCount / mags.length;
          confirmed = variance <= th.stillnessVarianceMax && mean >= 8.5 && mean <= 11.2 && stationaryRatio >= 0.85;
        }

        fallState.phase = 'idle';

        if (confirmed) {
          triggerFallPreAlarm(false);
        }
      }
    }
  }

  async function dispatchFallAlertPing() {
    showToast('🚨 ¡CAÍDA DETECTADA! Transmitiendo alerta urgente a la familia...', true);
    if (state.lastPosition) {
      await sendLocationPing(state.lastPosition.latitude, state.lastPosition.longitude, true, 'fall_detected');
    }
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          handlePositionUpdate(pos, true);
          await sendLocationPing(pos.coords.latitude, pos.coords.longitude, true, 'fall_detected');
          showToast('🚨 ALERTA DE CAÍDA Y UBICACIÓN ENVIADA A TU FAMILIA');
        },
        async () => {
          if (!state.lastPosition) {
            await sendLocationPing(0.0, 0.0, true, 'fall_detected');
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    }
  }

  function triggerFallPreAlarm(isTest = false) {
    // Limpiar temporizadores previos si existían para evitar pitido infinito (BUG-F07)
    clearFallPreAlarmTimers();

    fallState.phase = 'pre_alarm';
    fallState.remainingSeconds = isTest ? 10 : fallState.countdownSeconds;
    if (DOM.fallCountdownTimer) DOM.fallCountdownTimer.textContent = fallState.remainingSeconds;
    if (DOM.fallCountdownModal) DOM.fallCountdownModal.classList.remove('hidden');

    playFallAlertBeep();
    if ('vibrate' in navigator) {
      try { navigator.vibrate([400, 200, 400, 200, 400]); } catch (_) {}
    }

    fallState.audioTimer = setInterval(() => {
      playFallAlertBeep();
      if ('vibrate' in navigator) {
        try { navigator.vibrate([400, 200, 400]); } catch (_) {}
      }
    }, 1200);

    fallState.countdownTimer = setInterval(async () => {
      fallState.remainingSeconds--;
      if (DOM.fallCountdownTimer) DOM.fallCountdownTimer.textContent = fallState.remainingSeconds;

      if (fallState.remainingSeconds <= 0) {
        clearFallPreAlarmTimers();
        if (DOM.fallCountdownModal) DOM.fallCountdownModal.classList.add('hidden');
        fallState.phase = 'idle';

        await dispatchFallAlertPing();
      }
    }, 1000);
  }

  async function cancelFallPreAlarm() {
    clearFallPreAlarmTimers();
    if (DOM.fallCountdownModal) DOM.fallCountdownModal.classList.add('hidden');
    fallState.phase = 'idle';
    showToast('🟢 Alarma cancelada. ¡Nos alegra que estés bien!');

    const familyId = (DOM.familyIdInput && DOM.familyIdInput.value.trim()) || 'familia_juan';
    const deviceId = DOM.deviceIdInput ? DOM.deviceIdInput.value.trim() : '';
    if (deviceId) {
      try {
        const headers = (typeof buildDeviceHeaders === 'function') ? buildDeviceHeaders() : {};
        await fetch(`/api/devices/${encodeURIComponent(deviceId)}/clear-sos?family_id=${encodeURIComponent(familyId)}`, {
          method: 'POST',
          headers,
          credentials: 'include'
        });
      } catch (_) {}
    }
  }

  if (DOM.cancelFallBtn) {
    DOM.cancelFallBtn.addEventListener('click', cancelFallPreAlarm);
  }

  if (DOM.testFallSimulationBtn) {
    DOM.testFallSimulationBtn.addEventListener('click', () => {
      triggerFallPreAlarm(true);
    });
  }

  async function enableFallDetection() {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm !== 'granted') {
          alert('Permiso de sensores de movimiento denegado.');
          if (DOM.fallDetectionToggle) DOM.fallDetectionToggle.checked = false;
          return false;
        }
      } catch (e) {
        console.warn('Error solicitando permisos DeviceMotion:', e);
      }
    }

    fallState.enabled = true;
    fallState.sensitivity = DOM.fallSensitivitySelect ? DOM.fallSensitivitySelect.value : 'medium';
    localStorage.setItem('vigia_fall_detection_enabled', 'true');
    localStorage.setItem('vigia_fall_sensitivity', fallState.sensitivity);

    if (DOM.fallStatusLabel) {
      DOM.fallStatusLabel.textContent = '🟢 Vigilancia activa con acelerómetro';
      DOM.fallStatusLabel.className = 'text-[11px] text-rose-400 font-semibold';
    }
    if (DOM.fallSettingsContainer) DOM.fallSettingsContainer.classList.remove('hidden');

    if (!fallState.listeningMotion) {
      window.addEventListener('devicemotion', handleDeviceMotion, { passive: true });
      fallState.listeningMotion = true;
    }
    return true;
  }

  function disableFallDetection() {
    fallState.enabled = false;
    localStorage.setItem('vigia_fall_detection_enabled', 'false');
    if (fallState.listeningMotion) {
      window.removeEventListener('devicemotion', handleDeviceMotion);
      fallState.listeningMotion = false;
    }
    if (DOM.fallStatusLabel) {
      DOM.fallStatusLabel.textContent = 'Sensor inercial desactivado';
      DOM.fallStatusLabel.className = 'text-[11px] text-slate-400';
    }
    if (DOM.fallSettingsContainer) DOM.fallSettingsContainer.classList.add('hidden');
    showToast('Detección de caídas desactivada.');
  }

  if (DOM.fallDetectionToggle) {
    DOM.fallDetectionToggle.addEventListener('change', async (e) => {
      if (e.target.checked) {
        await enableFallDetection();
        showToast('👴 Detección de caídas por acelerómetro activada.');
      } else {
        disableFallDetection();
      }
    });
  }

  if (DOM.fallSensitivitySelect) {
    DOM.fallSensitivitySelect.addEventListener('change', (e) => {
      fallState.sensitivity = e.target.value;
      localStorage.setItem('vigia_fall_sensitivity', fallState.sensitivity);
    });
  }

  // Sincronizar configuración remota desde el perfil en el servidor enviando X-Vigia-Key (BUG-F07)
  async function syncProfileFallConfig() {
    const familyId = (DOM.familyIdInput && DOM.familyIdInput.value.trim()) || 'familia_juan';
    const deviceId = DOM.deviceIdInput ? DOM.deviceIdInput.value.trim() : '';
    if (!deviceId) return;
    try {
      const headers = (typeof buildDeviceHeaders === 'function') ? buildDeviceHeaders() : {};
      const res = await fetch(`/api/devices/${encodeURIComponent(deviceId)}/profile?family_id=${encodeURIComponent(familyId)}`, {
        headers,
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.fall_countdown_seconds) {
          fallState.countdownSeconds = data.fall_countdown_seconds;
        }
        if (data.fall_sensitivity && DOM.fallSensitivitySelect) {
          DOM.fallSensitivitySelect.value = data.fall_sensitivity;
          fallState.sensitivity = data.fall_sensitivity;
        }
        if (data.fall_detection_enabled && !fallState.enabled) {
          if (DOM.fallDetectionToggle) DOM.fallDetectionToggle.checked = true;
          await enableFallDetection();
        }
      }
    } catch (_) {}
  }

  const localFallEn = localStorage.getItem('vigia_fall_detection_enabled') !== 'false';
  const localFallSens = localStorage.getItem('vigia_fall_sensitivity') || 'medium';
  if (DOM.fallSensitivitySelect) DOM.fallSensitivitySelect.value = localFallSens;
  if (localFallEn) {
    if (DOM.fallDetectionToggle) DOM.fallDetectionToggle.checked = true;
    enableFallDetection();
  }
  setTimeout(syncProfileFallConfig, 1000);

  window.fallState = fallState;
  window.triggerFallPreAlarm = triggerFallPreAlarm;
  window.cancelFallPreAlarm = cancelFallPreAlarm;
  window.dispatchFallAlertPing = dispatchFallAlertPing;
})();
