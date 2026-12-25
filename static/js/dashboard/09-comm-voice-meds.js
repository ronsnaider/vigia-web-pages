// =========================================================================
// PASTILLERO INTERACTIVO POR VOZ Y CONFIRMACIÓN DEL ABUELO
// =========================================================================
const elderMedicationsCache = {};
let activeElderScreenDeviceId = null;
let activeElderScreenMedId = null;

async function loadElderMedications(devId, silent = false) {
  const targetDev = (devId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  if (!targetDev) return null;
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications?family_id=${encodeURIComponent(state.familyId)}`, {
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      return data;
    }
  } catch (e) {
    if (!silent) console.warn('Error cargando pastillero:', e);
  }
  return elderMedicationsCache[targetDev] || null;
}

function updateElderMedSummaryInSheet(devId) {
  const targetDev = (devId || state.activeDeviceId || 'Abuelo Antonio').trim();
  const data = elderMedicationsCache[targetDev];
  if (!data) return;

  const timesEl = document.getElementById('sheetSeniorMedTimes');
  const statusEl = document.getElementById('sheetSeniorMedStatus');
  const notifyBadgeEl = document.getElementById('sheetSeniorMedNotifyBadge');
  const graceLabelEl = document.getElementById('sheetSeniorMedGraceLabel');

  const items = Array.isArray(data.items) ? data.items : [];
  const summary = data.summary || {};

  if (timesEl) {
    timesEl.textContent = summary.times_label || (items.length ? items.map(i => i.time).join(' · ') : 'Sin horarios');
  }
  if (statusEl) {
    const confCount = summary.confirmed_count ?? items.filter(i => i.confirmed_today).length;
    const total = items.length;
    if (total === 0) {
      statusEl.textContent = 'Pulsa para añadir';
      statusEl.className = 'text-[9px] text-[#8A7B6B] font-bold truncate';
    } else if (confCount === total) {
      statusEl.textContent = `✓ Todas tomadas (${confCount}/${total})`;
      statusEl.className = 'text-[9px] text-emerald-700 font-bold truncate';
    } else {
      statusEl.textContent = `✓ ${confCount}/${total} confirmadas hoy`;
      statusEl.className = 'text-[9px] text-emerald-700 font-bold truncate';
    }
  }
  if (notifyBadgeEl) {
    if (data.notify_if_unconfirmed) {
      notifyBadgeEl.textContent = 'Aviso Padres ON';
      notifyBadgeEl.className = 'font-extrabold text-emerald-700 mt-0.5';
    } else {
      notifyBadgeEl.textContent = 'Aviso Padres OFF';
      notifyBadgeEl.className = 'font-extrabold text-stone-500 mt-0.5';
    }
  }
  if (graceLabelEl) {
    graceLabelEl.textContent = data.notify_if_unconfirmed
      ? `Margen ${data.grace_minutes || 30} min`
      : 'Sin alerta si olvida';
  }
}

function renderElderMedicationsUI(devId) {
  const targetDev = (devId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  const data = elderMedicationsCache[targetDev];
  const listEl = document.getElementById('elderMedicationListContainer');
  if (!listEl || !data) return;

  const toggleEl = document.getElementById('elderMedNotifyParentsToggle');
  if (toggleEl) toggleEl.checked = Boolean(data.notify_if_unconfirmed);

  const graceSel = document.getElementById('elderMedGraceMinutesSelect');
  if (graceSel && data.grace_minutes) {
    graceSel.value = String(data.grace_minutes);
  }

  const graceRow = document.getElementById('elderMedGraceRow');
  if (graceRow) {
    graceRow.style.opacity = data.notify_if_unconfirmed ? '1' : '0.45';
  }

  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="p-3 rounded-xl bg-[#FAF7F2] border border-dashed border-amber-300 text-center text-[11px] text-[#6B5E4E]">
        No hay pastillas programadas todavía. Añade una hora y el nombre del medicamento aquí abajo.
      </div>
    `;
    return;
  }

  const safeDevJs = escapeJsSingleQuote(targetDev);
  listEl.innerHTML = items.map((item) => {
    const isConfirmed = Boolean(item.confirmed_today);
    const safeMedJs = escapeJsSingleQuote(item.id);
    const statusBadge = isConfirmed
      ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9px] font-extrabold">✓ Tomada ${escapeHtml(item.last_confirmed_time || '')}</span>`
      : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold">⏰ Pendiente de confirmar</span>`;

    const actionConfirmBtn = isConfirmed
      ? `<button type="button" onclick="unconfirmElderMedication('${safeDevJs}', '${safeMedJs}')" class="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[10px] border border-stone-300 cursor-pointer" title="Desmarcar toma para volver a probar">↺ Desmarcar</button>`
      : `<button type="button" onclick="confirmElderMedication('${safeDevJs}', '${safeMedJs}')" class="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-sm cursor-pointer">✅ Confirmar</button>`;

    return `
      <div class="p-2.5 rounded-xl ${isConfirmed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-[#FAF7F2] border-[#E6DDD0]'} border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-black text-amber-950 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-200">${escapeHtml(item.time)}</span>
            <span class="text-xs font-extrabold text-[#2C251E] truncate">${escapeHtml(item.name)}</span>
            ${statusBadge}
          </div>
          ${item.notes ? `<div class="text-[10px] text-[#6B5E4E] mt-0.5 truncate">📝 ${escapeHtml(item.notes)}</div>` : ''}
        </div>
        <div class="flex items-center gap-1 shrink-0 justify-end">
          <button type="button" onclick="sendMedicationReminderToElder('${safeDevJs}', '${safeMedJs}')" class="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] shadow-sm cursor-pointer" title="Hacer sonar el recordatorio y mostrar el botón YA ME LA HE TOMADO en el móvil del abuelo">
            🔊 Avisar al Abuelo
          </button>
          ${actionConfirmBtn}
          <button type="button" onclick="deleteElderMedicationSchedule('${safeDevJs}', '${safeMedJs}')" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[10px] cursor-pointer" title="Eliminar este horario">
            🗑️
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function addElderMedicationSchedule() {
  hapticFeedback();
  const targetDev = (activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  const timeEl = document.getElementById('newMedTimeInput');
  const nameEl = document.getElementById('newMedNameInput');
  const notesEl = document.getElementById('newMedNotesInput');

  const timeVal = (timeEl?.value || '09:00').trim();
  const nameVal = (nameEl?.value || '').trim();
  const notesVal = (notesEl?.value || '').trim();

  if (!nameVal) {
    showToast('💊 Escribe el nombre de la pastilla o medicamento (ej. Sintrom, Tensión...)', 'warning');
    if (nameEl) nameEl.focus();
    return;
  }

  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        action: 'add',
        time: timeVal,
        name: nameVal,
        notes: notesVal
      })
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      if (nameEl) nameEl.value = '';
      if (notesEl) notesEl.value = '';
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      showToast(`💊 Añadida toma «${nameVal}» a las ${timeVal} en el pastillero de ${targetDev}`, 'success');
    }
  } catch (e) {
    showToast('Error al guardar el horario en el pastillero', 'error');
  }
}

async function deleteElderMedicationSchedule(devId, medId) {
  hapticFeedback();
  const targetDev = (devId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications/${encodeURIComponent(medId)}?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      showToast('🗑️ Horario eliminado del pastillero', 'info');
    }
  } catch (e) {
    showToast('No se pudo eliminar el horario', 'error');
  }
}

async function onElderMedNotifyToggleChange() {
  hapticFeedback();
  const targetDev = (activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  const toggleEl = document.getElementById('elderMedNotifyParentsToggle');
  const graceSel = document.getElementById('elderMedGraceMinutesSelect');
  const notifyOn = toggleEl ? Boolean(toggleEl.checked) : true;
  const graceMins = graceSel ? Number(graceSel.value || 30) : 30;

  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        action: 'settings',
        notify_if_unconfirmed: notifyOn,
        grace_minutes: graceMins
      })
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      showToast(
        notifyOn
          ? `🔔 Activado: Se avisará a los progenitores si ${targetDev} no confirma su pastilla en ${graceMins} min.`
          : `🔕 Desactivado: No se enviará alerta a los progenitores si no pulsa confirmar.`,
        notifyOn ? 'success' : 'info'
      );
    }
  } catch (_) {}
}

async function confirmElderMedication(devId, medId) {
  hapticFeedback([100, 50, 150]);
  const targetDev = (devId || activeElderScreenDeviceId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications/${encodeURIComponent(medId)}/confirm?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({})
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      syncGrandfatherScreenContent(targetDev, medId);
    }
  } catch (_) {}
}

async function unconfirmElderMedication(devId, medId) {
  hapticFeedback();
  const targetDev = (devId || activeElderScreenDeviceId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications/${encodeURIComponent(medId)}/unconfirm?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ simulate_missed_alert: false })
    });
    if (res.ok) {
      const data = await res.json();
      elderMedicationsCache[targetDev] = data;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      syncGrandfatherScreenContent(targetDev, medId);
      showToast('↺ Toma marcada de nuevo como pendiente', 'info');
    }
  } catch (_) {}
}

async function simulateMissedMedicationAlert() {
  hapticFeedback();
  const targetDev = (activeElderScreenDeviceId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  let data = elderMedicationsCache[targetDev];
  if (!data) data = await loadElderMedications(targetDev, true);
  const items = (data && Array.isArray(data.items)) ? data.items : [];
  if (!items.length) {
    showToast('Añade primero una pastilla al pastillero', 'warning');
    return;
  }

  if (!data.notify_if_unconfirmed) {
    showToast('🔕 El interruptor «Avisar a los progenitores si NO confirma» está DESACTIVADO. Actívalo si quieres recibir alertas cuando olvide confirmar.', 'warning');
    return;
  }

  const pendingItem = items.find(i => i.id === activeElderScreenMedId) || items.find(i => !i.confirmed_today) || items[0];
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications/${encodeURIComponent(pendingItem.id)}/unconfirm?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ simulate_missed_alert: true })
    });
    if (res.ok) {
      const updated = await res.json();
      elderMedicationsCache[targetDev] = updated;
      renderElderMedicationsUI(targetDev);
      updateElderMedSummaryInSheet(targetDev);
      syncGrandfatherScreenContent(targetDev, pendingItem.id);
    }
  } catch (_) {}
}

async function sendMedicationReminderToElder(devId, medId = 'next') {
  hapticFeedback();
  const targetDev = (devId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio').trim();
  const targetMed = medId || 'next';
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(targetDev)}/medications/${encodeURIComponent(targetMed)}/remind?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include'
    });
    if (res.ok) {
      const info = await res.json();
      const medLabel = info.med_name ? `«${info.med_name}» (${info.med_time || ''})` : 'su medicación';
      showToast(`📡💊 Aviso enviado al móvil de ${targetDev} para ${medLabel}. En SU pantalla le ha saltado el botón «✅ YA ME LA HE TOMADO».`, 'success');
      return;
    }
    showToast(`⚠️ No se pudo enviar el aviso de pastillero al móvil de ${targetDev}`, 'warning');
  } catch (e) {
    console.warn('Error enviando recordatorio de pastilla:', e);
    showToast(`Error de conexión al enviar aviso de pastillero a ${targetDev}`, 'error');
  }
}

async function openGrandfatherMedicationScreen(devId, medId = null) {
  // Redirigir siempre al envío remoto hacia el móvil del abuelo (nunca abrir la pantalla del abuelo en el móvil del tutor)
  return sendMedicationReminderToElder(devId, medId || 'next');
}

function closeGrandfatherMedicationScreen() {
  hapticFeedback();
  const modal = document.getElementById('elderMedConfirmModal');
  if (modal) modal.classList.add('hidden');
  try {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch (_) {}
}

function onElderScreenMedSelectChange(newMedId) {
  activeElderScreenMedId = newMedId;
  syncGrandfatherScreenContent(activeElderScreenDeviceId || 'Abuelo Antonio', newMedId);
}

function syncGrandfatherScreenContent(devId, medId) {
  const targetDev = (devId || activeElderScreenDeviceId || 'Abuelo Antonio').trim();
  const data = elderMedicationsCache[targetDev];
  const items = (data && Array.isArray(data.items)) ? data.items : [];

  const devNameEl = document.getElementById('elderScreenDeviceName');
  if (devNameEl) devNameEl.textContent = targetDev;

  const selEl = document.getElementById('elderScreenMedSelect');
  if (selEl) {
    selEl.innerHTML = items.map(i =>
      `<option value="${escapeHtml(i.id)}" ${i.id === medId ? 'selected' : ''}>${escapeHtml(i.time)} - ${escapeHtml(i.name)} ${i.confirmed_today ? '(✓ Tomada)' : '(Pendiente)'}</option>`
    ).join('');
  }

  const item = items.find(i => i.id === medId) || items[0] || { id: 'med_demo', time: '14:00', name: 'Medicación', notes: 'Con un vaso de agua', confirmed_today: false };
  activeElderScreenMedId = item.id;

  const timeEl = document.getElementById('elderScreenTimeDisplay');
  if (timeEl) timeEl.textContent = item.time || '09:00';

  const nameEl = document.getElementById('elderScreenMedName');
  if (nameEl) nameEl.textContent = item.name || 'Medicación';

  const notesEl = document.getElementById('elderScreenMedNotes');
  if (notesEl) notesEl.textContent = item.notes || 'Tomar con un vaso de agua tranquilo';

  const statusEl = document.getElementById('elderScreenCurrentStatus');
  const giantBtn = document.getElementById('elderScreenConfirmGiantBtn');
  if (item.confirmed_today) {
    if (statusEl) {
      statusEl.textContent = `✅ Confirmada hoy a las ${item.last_confirmed_time || item.time}. ¡Tus hijos ya han recibido el aviso!`;
      statusEl.className = 'text-xs font-extrabold text-emerald-700 pt-1';
    }
    if (giantBtn) {
      giantBtn.innerHTML = `
        <span class="text-2xl sm:text-3xl">✓ TOMADA (${escapeHtml(item.last_confirmed_time || 'HOY')})</span>
        <span class="text-xs font-bold text-emerald-100">Familia avisada · Toca si quieres volver a confirmar</span>
      `;
    }
  } else {
    if (statusEl) {
      statusEl.textContent = '⏳ Esperando que pulses el botón verde tras tomarla';
      statusEl.className = 'text-xs font-extrabold text-amber-800 pt-1';
    }
    if (giantBtn) {
      giantBtn.innerHTML = `
        <span class="text-2xl sm:text-3xl">✅ ¡YA ME LA HE TOMADO!</span>
        <span class="text-xs font-bold text-emerald-100">Toca aquí para avisar a tus hijos de que estás bien</span>
      `;
    }
  }
}

function speakGrandfatherMedicationPrompt() {
  const targetDev = activeElderScreenDeviceId || 'Abuelo Antonio';
  const data = elderMedicationsCache[targetDev];
  const items = (data && Array.isArray(data.items)) ? data.items : [];
  const item = items.find(i => i.id === activeElderScreenMedId) || items[0] || { time: '14:00', name: 'tu medicación', notes: 'con un vaso de agua' };
  const phrase = `Hola ${targetDev}. Son las ${item.time}. Recuerda tomar tu pastilla: ${item.name}, ${item.notes || 'con un vaso de agua'}. Cuando te la hayas tomado, pulsa el botón verde grande de la pantalla.`;

  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.lang = 'es-ES';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  } catch (_) {}
  triggerQuickCalmDown(targetDev, phrase);
}

async function confirmGrandfatherMedicationFromScreen() {
  const targetDev = activeElderScreenDeviceId || activeChildSettingsDevId || state.activeDeviceId || 'Abuelo Antonio';
  const medId = activeElderScreenMedId || 'med_1400';
  await confirmElderMedication(targetDev, medId);
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance('Perfecto, muchas gracias. Hemos avisado a tus hijos de que ya te has tomado la pastilla.');
      utter.lang = 'es-ES';
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    }
  } catch (_) {}
}
/* =========================================================================
   13. SISTEMA DE TOASTS Y NOTIFICACIONES HUD (provisto por shared/ui-feedback.js)
   ========================================================================= */

/* =========================================================================
   14. PROTOCOLO DE CALMA Y AUXILIO (CALM DOWN)
   ========================================================================= */

function setQuickCalmPreset(preset) {
  hapticFeedback();
  const el = document.getElementById('childSettingsEmergencyInstructions');
  if (!el) return;

  if (preset === 'calm') {
    el.value = 'Por favor háblame despacio y con calma. No me asustes. Contacta a mi familia de inmediato.';
  } else if (preset === 'lost') {
    el.value = 'Estoy desorientado/a. Por favor acompáñame a un lugar seguro y tranquilo y llama al teléfono de mis padres.';
  } else if (preset === 'sensory') {
    el.value = 'Tengo hipersensibilidad sensorial y me abruman los ruidos fuertes o multitudes. Háblame despacio y con serenidad.';
  }
}

async function triggerQuickCalmDown(deviceId, customMessage, promptTypeOverride) {
  const devId = deviceId || state.activeDeviceId;
  if (!devId) return;
  hapticFeedback();

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 30) {
    goToVigiaTourStep(31, true);
  }

  const defaultMsg = "Tus padres ya han recibido el aviso y saben exactamente dónde te encuentras. Mantén la calma.";
  const cleanCustom = typeof customMessage === 'string' ? customMessage.trim() : '';
  const msgToSend = cleanCustom || defaultMsg;
  const pType = promptTypeOverride || (cleanCustom ? 'text_msg' : 'calm');

  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/calm-down`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ message: msgToSend, prompt_type: pType })
    });

    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const deliveredNow = data.sent_to_device !== false;
      if (!deliveredNow && state.ws && state.ws.readyState === WebSocket.OPEN) {
        try {
          state.ws.send(JSON.stringify({ type: 'wake_up_now', device_id: devId }));
        } catch (_) {}
      }
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const isAudio = pType === 'direct_msg';
      if (deliveredNow) {
        showToast(isAudio ? `🔊 Audio enviado y sonando en el móvil de ${devId}` : `💬 Mensaje entregado en directo a ${devId}`, 'success');
      } else {
        showToast(isAudio ? `🔊 Audio enviado a ${devId} (sonará al instante al conectar)` : `💬 Mensaje enviado a ${devId} (en cola para entrega inmediata)`, 'info');
      }
      const calmStatus = document.getElementById('audioCalmStatusMessage');
      if (calmStatus) {
        calmStatus.className = 'text-[11px] text-teal-800 font-semibold bg-teal-50 p-2 rounded-lg border border-teal-300';
        calmStatus.textContent = deliveredNow
          ? `✅ ${isAudio ? 'Audio' : 'Mensaje'} entregado en el móvil de ${devId} a las ${timeStr}.`
          : `⏳ ${isAudio ? 'Audio' : 'Mensaje'} enviado a las ${timeStr} (pendiente de recepción inmediata en cuanto el móvil de ${devId} envíe señal).`;
        calmStatus.classList.remove('hidden');
      }
      if (typeof loadCommChannelHistory === 'function') {
        loadCommChannelHistory(devId);
      }
    } else {
      showToast('⚠️ No se pudo enviar el mensaje al menor', 'warning');
    }
  } catch (err) {
    console.error('Error enviando mensaje al menor:', err);
    showToast('Error de conexión al enviar mensaje al menor', 'error');
  }
}

function sendCalmDownFromModal() {
  const input = document.getElementById('audioModalCalmCustomMsg');
  if (input) {
    try { input.blur(); } catch (_) {}
  }
  const val = ((input && input.value) ? input.value : (window._lastTypedCalmMsg || '')).trim();
  if (!val) {
    showToast('✍️ Escribe primero en el recuadro el mensaje que quieres mandar al menor', 'warning');
    if (input) input.focus();
    return;
  }
  window._lastTypedCalmMsg = '';
  if (input) input.value = '';
  triggerQuickCalmDown(liveListeningDeviceId || state.activeDeviceId, val, 'text_msg');
}

function toggleDirectAudioToChild() {
  const devId = liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  if (activeVoiceRecState && activeVoiceRecState.promptType === 'direct_msg') {
    stopAndSaveParentVoiceRecording();
  } else {
    startParentVoiceRecording('direct_msg', devId);
  }
}

function updateDirectAudioBtnUI() {
  const btn = document.getElementById('btnSendDirectAudioToChild');
  const iconEl = document.getElementById('btnSendDirectAudioIcon');
  const textEl = document.getElementById('btnSendDirectAudioText');
  if (!btn || !iconEl || !textEl) return;
  const isDirectRec = activeVoiceRecState && activeVoiceRecState.promptType === 'direct_msg';
  if (isDirectRec) {
    btn.className = 'py-2 px-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-[11px] font-bold rounded-xl transition shadow flex items-center justify-center gap-1 cursor-pointer animate-pulse';
    iconEl.textContent = '⏹';
    textEl.textContent = `Enviar audio (${activeVoiceRecState.seconds || 0}s)`;
  } else {
    btn.className = 'py-2 px-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-[11px] font-bold rounded-xl transition shadow flex items-center justify-center gap-1 cursor-pointer';
    iconEl.textContent = '🎤';
    textEl.textContent = 'Mandar audio al menor';
  }
}

async function loadCommChannelHistory(deviceId) {
  const devId = deviceId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  try {
    const famParam = state.familyId ? `?family_id=${encodeURIComponent(state.familyId)}` : '';
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/comm-history${famParam}`, {
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      renderCommChannelHistory(devId, data.messages || []);
    }
  } catch (e) {
    console.warn('Error cargando canal de comunicación:', e);
  }
}

function renderCommChannelHistory(devId, messages) {
  const listEl = document.getElementById('familyCommChannelList');
  if (!listEl) return;
  if (!messages || !messages.length) {
    listEl.innerHTML = `<div class="text-[10px] text-[#8A7B6B] italic text-center py-1">Envía un mensaje o un audio a ${escapeHtml(devId)}. Cuando ${escapeHtml(devId)} conteste desde su pantalla, aparecerá y sonará aquí al instante.</div>`;
    return;
  }
  const recent = messages.slice(-12);
  listEl.innerHTML = recent.map(m => {
    const isChild = m.sender === 'child';
    const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const safeAudioUrl = m.audio_url ? String(m.audio_url).replace(/"/g, '&quot;').replace(/'/g, "\\'") : '';
    return `
      <div class="flex ${isChild ? 'justify-start' : 'justify-end'}">
        <div class="max-w-[88%] px-2.5 py-1.5 rounded-xl text-[11px] shadow-xs border ${
          isChild
            ? 'bg-amber-50 border-amber-300 text-[#2C251E]'
            : 'bg-teal-50 border-teal-300 text-teal-950'
        }">
          <div class="flex items-center justify-between gap-2 text-[9px] font-bold ${isChild ? 'text-amber-800' : 'text-teal-800'} mb-0.5">
            <span>${isChild ? `👦 ${escapeHtml(devId)} (Menor)` : '👨‍👩‍👦 Mamá / Papá'}</span>
            <span class="font-normal opacity-80">${timeStr}</span>
          </div>
          <div class="leading-snug break-words">${escapeHtml(m.message || '')}</div>
          ${safeAudioUrl ? `
            <button type="button" onclick="playCommChannelAudio('${safeAudioUrl}')" class="mt-1 px-2 py-0.5 rounded-lg ${isChild ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer">
              <span>▶️</span> <span>Escuchar audio</span>
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
  listEl.scrollTop = listEl.scrollHeight;
}

let activeVoicePreviewObjectUrl = null;

function stopActiveVoicePreviewAudio() {
  if (activeVoicePreviewAudio) {
    try { activeVoicePreviewAudio.pause(); } catch (_) {}
    activeVoicePreviewAudio = null;
  }
  if (activeVoicePreviewObjectUrl) {
    try { URL.revokeObjectURL(activeVoicePreviewObjectUrl); } catch (_) {}
    activeVoicePreviewObjectUrl = null;
  }
}

async function playBlobOrBase64Audio(blob, inlineBase64) {
  if (inlineBase64 && window.VigiaNative && typeof window.VigiaNative.playBase64Audio === 'function') {
    try {
      if (window.VigiaNative.playBase64Audio(inlineBase64)) return;
    } catch (_) {}
  }
  if (blob && window.VigiaNative && typeof window.VigiaNative.playBase64Audio === 'function') {
    try {
      const b64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const s = String(reader.result || '');
          resolve(s.includes(',') ? s.split(',')[1] : s);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      if (b64 && window.VigiaNative.playBase64Audio(b64)) return;
    } catch (_) {}
  }
  if (!blob && inlineBase64) {
    const clean = inlineBase64.includes(',') ? inlineBase64.split(',')[1] : inlineBase64;
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    blob = new Blob([bytes], { type: 'audio/wav' });
  }
  if (!blob) return;
  stopActiveVoicePreviewAudio();
  const objUrl = URL.createObjectURL(blob);
  activeVoicePreviewObjectUrl = objUrl;
  const audio = new Audio(objUrl);
  activeVoicePreviewAudio = audio;
  const cleanupUrl = () => {
    if (activeVoicePreviewObjectUrl === objUrl) {
      try { URL.revokeObjectURL(objUrl); } catch (_) {}
      activeVoicePreviewObjectUrl = null;
    }
    if (activeVoicePreviewAudio === audio) activeVoicePreviewAudio = null;
  };
  audio.onended = cleanupUrl;
  audio.onerror = cleanupUrl;
  try {
    await audio.play();
  } catch (playErr) {
    cleanupUrl();
    throw playErr;
  }
}

async function playCommChannelAudio(audioUrl, inlineBase64) {
  if (!audioUrl && !inlineBase64) return;
  try {
    stopActiveVoicePreviewAudio();
    if (inlineBase64) {
      await playBlobOrBase64Audio(null, inlineBase64);
      return;
    }
    const sep = audioUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${audioUrl}${sep}_t=${Date.now()}`, { credentials: 'include' });
    if (!res.ok) {
      showToast('⚠️ No se pudo cargar el audio', 'warning');
      return;
    }
    const blob = await res.blob();
    await playBlobOrBase64Audio(blob, null);
  } catch (e) {
    console.error('Error reproduciendo audio del canal:', e);
    showToast('Error al reproducir el audio', 'error');
  }
}

function handleIncomingChildReply(msg) {
  hapticFeedback([200, 100, 250]);
  const devId = msg.device_id || 'El menor';
  const isAudio = msg.msg_type === 'audio' && (msg.audio_url || msg.audio_base64);
  const textMsg = msg.message || (isAudio ? `🎤 Mensaje de voz de ${devId}` : `✅ Respuesta de ${devId}`);

  showToast(`👦 ${devId} ha contestado: "${textMsg}"`, 'success');
  loadCommChannelHistory(devId);

  // Reproducir automáticamente el audio enviado por el menor
  if (isAudio) {
    playCommChannelAudio(msg.audio_url, msg.audio_base64);
  }

  // Mostrar banner flotante de respuesta del menor en la parte superior
  let banner = document.getElementById('childReplyFloatingBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'childReplyFloatingBanner';
    banner.className = 'fixed top-16 inset-x-3 sm:max-w-md sm:mx-auto z-[95] bg-[#FFFDF9] border-2 border-amber-500 rounded-2xl shadow-2xl p-3 flex flex-col gap-2 transition-all';
    document.body.appendChild(banner);
  }
  const safeDev = String(devId).replace(/"/g, '&quot;').replace(/'/g, "\\'");
  const safeAudio = msg.audio_url ? String(msg.audio_url).replace(/"/g, '&quot;').replace(/'/g, "\\'") : '';
  banner.innerHTML = `
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-xl">👦</span>
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-amber-900 uppercase tracking-wide">Respuesta de ${escapeHtml(devId)}</div>
          <div class="text-xs font-semibold text-[#2C251E] break-words">${escapeHtml(textMsg)}</div>
        </div>
      </div>
      <button type="button" onclick="document.getElementById('childReplyFloatingBanner').classList.add('hidden')" class="text-[#8A7B6B] hover:text-[#2C251E] font-bold text-sm px-1.5 cursor-pointer">✕</button>
    </div>
    <div class="flex items-center gap-2">
      ${safeAudio ? `
        <button type="button" onclick="playCommChannelAudio('${safeAudio}')" class="flex-1 py-1.5 px-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shadow">
          <span>🔊</span> <span>Escuchar voz de ${escapeHtml(devId)}</span>
        </button>
      ` : ''}
      <button type="button" onclick="document.getElementById('childReplyFloatingBanner').classList.add('hidden'); openAudioModal('${safeDev}');" class="flex-1 py-1.5 px-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shadow">
        <span>💬</span> <span>Contestar a ${escapeHtml(devId)}</span>
      </button>
    </div>
  `;
  banner.classList.remove('hidden');
}

/* =========================================================================
   14B. GRABACIÓN Y SINCRONIZACIÓN DE MENSAJES DE VOZ PATERNA (MODO TEA Y CALMA)
   ========================================================================= */
const parentVoicePromptsCache = {};
let activeVoiceRecState = null; // { deviceId, promptType, recorder, stream, chunks, timer, seconds }
let activeVoicePreviewAudio = null;

const PARENT_VOICE_SLOTS = [
  {
    type: 'calm',
    icon: '🕊️',
    title: 'Voz de Calma General (Botón de Calma)',
    hint: 'Ej: "Cariño, soy mamá/papá. Todo está bien, respira despacio que ya sabemos dónde estás y vamos a por ti."'
  },
  {
    type: 'deviation',
    icon: '🛤️',
    title: 'Voz por Desvío de Ruta (Modo TEA automático)',
    hint: 'Ej: "Cielo, te has salido del camino. Fíjate en la calle y vuelve despacito hacia la ruta habitual o espéranos ahí."'
  },
  {
    type: 'immobility',
    icon: '🛑',
    title: 'Voz por Parada Prolongada (Modo TEA automático)',
    hint: 'Ej: "Hola campeón/a, vemos que llevas un ratito parado/a. Tranquilo/a, respira hondo, estamos pendientes de ti."'
  }
];

async function loadParentVoicePrompts(deviceId) {
  const devId = deviceId || activeChildSettingsDevId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  renderParentVoiceSlotsUI(devId);
  try {
    const famParam = state.familyId ? `?family_id=${encodeURIComponent(state.familyId)}` : '';
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/voice-prompts${famParam}`, {
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      parentVoicePromptsCache[devId] = data.prompts || {};
      renderParentVoiceSlotsUI(devId);
    }
  } catch (e) {
    console.warn('No se pudieron cargar los mensajes de voz paterna:', e);
  }
}

function renderParentVoiceSlotsUI(deviceId) {
  const devId = deviceId || activeChildSettingsDevId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  const containers = document.querySelectorAll('.parent-voice-prompts-container');
  if (!containers.length) return;

  const prompts = parentVoicePromptsCache[devId] || {};
  const safeDevAttr = String(devId).replace(/"/g, '&quot;').replace(/'/g, "\\'");

  const html = `
    <div class="flex items-center justify-between">
      <span class="text-[11px] font-bold text-teal-900 flex items-center gap-1">
        <span>🎙️</span> <span>Tu Voz Pregrabada en el Móvil del Menor (Modo TEA y Calma)</span>
      </span>
      <span class="text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-300">
        Sincronización automática
      </span>
    </div>
    <p class="text-[10px] text-[#6B5E4E] leading-tight">
      Graba con tu propia voz los mensajes que se guardarán en la memoria del teléfono del menor. Si está en <b>Modo TEA</b> y se desvía de la ruta o se queda quieto mucho tiempo, o cuando pulses el <b>Botón de Calma</b>, escuchará tu voz al instante.
    </p>
    <div class="space-y-1.5 pt-0.5">
      ${PARENT_VOICE_SLOTS.map(slot => {
        const info = prompts[slot.type] || { exists: false };
        const isRecordingThis = activeVoiceRecState && activeVoiceRecState.deviceId === devId && activeVoiceRecState.promptType === slot.type;
        return `
          <div class="p-2 rounded-xl bg-[#FAF7F2] border ${info.exists ? 'border-teal-400 bg-teal-50/40' : 'border-[#D5C7B3]'} flex flex-col gap-1">
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-[11px] font-bold text-[#2C251E] flex items-center gap-1">
                  <span>${slot.icon}</span>
                  <span class="truncate">${slot.title}</span>
                  ${info.exists
                    ? `<span class="ml-1 px-1.5 py-0.2 text-[9px] font-bold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-300">✓ Grabado</span>`
                    : `<span class="ml-1 px-1.5 py-0.2 text-[9px] font-medium bg-amber-100/80 text-amber-800 rounded-full">Sin grabar (usa voz sintética)</span>`
                  }
                </div>
                <div class="text-[9.5px] text-[#6B5E4E] italic leading-tight mt-0.5">${slot.hint}</div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${isRecordingThis ? `
                  <button type="button" onclick="stopAndSaveParentVoiceRecording()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1 animate-pulse cursor-pointer shadow-sm">
                    <span>⏹</span> <span>Guardar (${activeVoiceRecState.seconds || 0}s)</span>
                  </button>
                ` : `
                  <button type="button" onclick="startParentVoiceRecording('${slot.type}', '${safeDevAttr}')" class="px-2 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-sm" title="Grabar con el micrófono (máx. 25 s)">
                    <span>🎤</span> <span>${info.exists ? 'Regrabar' : 'Grabar'}</span>
                  </button>
                `}
                ${info.exists && !isRecordingThis ? `
                  <button type="button" onclick="playParentVoicePreview('${slot.type}', '${safeDevAttr}')" class="px-2 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300 text-[10px] font-bold cursor-pointer" title="Escuchar grabación">
                    ▶️
                  </button>
                  <button type="button" onclick="deleteParentVoicePrompt('${slot.type}', '${safeDevAttr}')" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer" title="Borrar grabación">
                    🗑️
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  containers.forEach(c => { c.innerHTML = html; });
}

async function convertBlobToWavBase64(blob) {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx({ sampleRate: 16000 });
    let audioBuffer;
    try {
      audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    } finally {
      try { await ctx.close(); } catch (_) {}
    }
    const channelData = audioBuffer.getChannelData(0);
    const targetRate = 16000;
    let samples = channelData;
    if (audioBuffer.sampleRate !== targetRate) {
      const ratio = audioBuffer.sampleRate / targetRate;
      const newLen = Math.round(channelData.length / ratio);
      samples = new Float32Array(newLen);
      for (let i = 0; i < newLen; i++) {
        samples[i] = channelData[Math.min(channelData.length - 1, Math.floor(i * ratio))];
      }
    }

    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return { base64: btoa(binary), mimeType: 'audio/wav' };
  } catch (err) {
    // Fallback: enviar blob original en base64 si AudioContext falla
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const b64 = res.includes(',') ? res.split(',')[1] : res;
        resolve({ base64: b64, mimeType: blob.type || 'audio/webm' });
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}

async function uploadParentVoicePromptBase64(devId, promptType, base64Audio, mimeType) {
  showToast('⏳ Procesando y sincronizando tu voz con el móvil del menor...', 'info');
  try {
    const famParam = state.familyId ? `?family_id=${encodeURIComponent(state.familyId)}` : '';
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/voice-prompts/${encodeURIComponent(promptType)}${famParam}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        audio_base64: base64Audio,
        mime_type: mimeType || 'audio/wav',
        family_id: state.familyId || undefined
      })
    });

    if (res.ok) {
      const data = await res.json();
      parentVoicePromptsCache[devId] = data.prompts || {};
      renderParentVoiceSlotsUI(devId);
      if (promptType === 'direct_msg') {
        const input = document.getElementById('audioModalCalmCustomMsg');
        const customVal = ((input && input.value) ? input.value : (window._lastTypedCalmMsg || '')).trim();
        window._lastTypedCalmMsg = '';
        if (input && customVal) input.value = '';
        await triggerQuickCalmDown(
          devId,
          customVal || '🔊 Audio de Mamá / Papá',
          'direct_msg'
        );
      } else if (data.synced_to_device) {
        showToast('🎙️ Grabación guardada y sincronizada en directo en el móvil del menor', 'success');
      } else {
        showToast('🎙️ Grabación guardada. Se descargará en el móvil del menor en cuanto envíe señal', 'success');
      }
    } else {
      const errData = await res.json().catch(() => ({}));
      const detailMsg = Array.isArray(errData.detail)
        ? errData.detail.map(d => d.msg || JSON.stringify(d)).join(', ')
        : (typeof errData.detail === 'object' && errData.detail !== null ? JSON.stringify(errData.detail) : (errData.detail || res.statusText));
      showToast(`⚠️ Error guardando grabación: ${detailMsg}`, 'error');
    }
  } catch (uploadErr) {
    console.error('Error subiendo mensaje de voz paterna:', uploadErr);
    showToast('Error al subir el mensaje de voz', 'error');
  }
}

window.onNativeVoiceRecStarted = function(promptType, devId) {
  if (activeVoiceRecState && activeVoiceRecState.timer) {
    clearInterval(activeVoiceRecState.timer);
  }
  activeVoiceRecState = {
    deviceId: devId,
    promptType,
    isNative: true,
    seconds: 0,
    timer: setInterval(() => {
      if (!activeVoiceRecState) return;
      activeVoiceRecState.seconds += 1;
      if (activeVoiceRecState.seconds >= 25) {
        stopAndSaveParentVoiceRecording();
      } else {
        renderParentVoiceSlotsUI(devId);
        updateDirectAudioBtnUI();
      }
    }, 1000)
  };
  renderParentVoiceSlotsUI(devId);
  updateDirectAudioBtnUI();
  showToast(
    promptType === 'direct_msg'
      ? '🎤 Grabando audio para el menor... Pulsa "Enviar audio" al terminar (máx. 25 s)'
      : '🎤 Grabando tu voz... Habla con claridad y pulsa "Guardar" al terminar (máx. 25 s)',
    'info'
  );
};

async function startParentVoiceRecording(promptType, deviceId) {
  const devId = deviceId || activeChildSettingsDevId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;

  if (activeVoiceRecState) {
    await stopAndSaveParentVoiceRecording();
    return;
  }

  // 1. Grabador nativo Android (AudioRecord -> WAV 16kHz 16-bit mono): evita bloqueos de getUserMedia en WebView
  if (window.VigiaNative && typeof window.VigiaNative.hasNativeVoiceRecorder === 'function') {
    try {
      const status = window.VigiaNative.startNativeVoiceRecording(devId, promptType);
      if (status === 'STARTED') {
        window.onNativeVoiceRecStarted(promptType, devId);
        return;
      } else if (status === 'PERMISSION_REQUESTED') {
        showToast('🎙️ Pulsa "Permitir" en el aviso del sistema para comenzar a grabar', 'info');
        return;
      }
    } catch (nativeErr) {
      console.warn('Fallback a grabador web:', nativeErr);
    }
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Tu navegador no permite grabar audio desde el micrófono.', 'error');
    return;
  }

  if (window.VigiaNative && typeof window.VigiaNative.ensureMicrophonePermission === 'function') {
    try {
      const hasPerm = window.VigiaNative.ensureMicrophonePermission();
      if (!hasPerm) {
        showToast('🎙️ Concede el permiso de micrófono en pantalla y vuelve a pulsar Grabar', 'info');
        return;
      }
    } catch (_) {}
  }

  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = async () => {
      const recInfo = activeVoiceRecState;
      activeVoiceRecState = null;
      if (recInfo && recInfo.timer) clearInterval(recInfo.timer);
      try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      renderParentVoiceSlotsUI(devId);
      updateDirectAudioBtnUI();

      if (!chunks.length) return;
      const rawBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      try {
        const encoded = await convertBlobToWavBase64(rawBlob);
        await uploadParentVoicePromptBase64(devId, promptType, encoded.base64, encoded.mimeType);
      } catch (uploadErr) {
        console.error('Error procesando audio web:', uploadErr);
        showToast('Error al procesar el mensaje de voz', 'error');
      }
    };

    activeVoiceRecState = {
      deviceId: devId,
      promptType,
      isNative: false,
      recorder,
      stream,
      chunks,
      seconds: 0,
      timer: setInterval(() => {
        if (!activeVoiceRecState) return;
        activeVoiceRecState.seconds += 1;
        if (activeVoiceRecState.seconds >= 25) {
          stopAndSaveParentVoiceRecording();
        } else {
          renderParentVoiceSlotsUI(devId);
          updateDirectAudioBtnUI();
        }
      }, 1000)
    };

    recorder.start();
    renderParentVoiceSlotsUI(devId);
    updateDirectAudioBtnUI();
    showToast(
      promptType === 'direct_msg'
        ? '🎤 Grabando audio para el menor... Pulsa "Enviar audio" al terminar (máx. 25 s)'
        : '🎤 Grabando tu voz... Habla con claridad y pulsa "Guardar" al terminar (máx. 25 s)',
      'info'
    );
  } catch (err) {
    if (stream) {
      try { stream.getTracks().forEach(t => t.stop()); } catch (_) {}
    }
    if (activeVoiceRecState && activeVoiceRecState.timer) {
      clearInterval(activeVoiceRecState.timer);
      activeVoiceRecState = null;
    }
    console.error('No se pudo acceder al micrófono:', err);
    showToast('⚠️ Permite el acceso al micrófono para grabar tu mensaje de voz', 'warning');
  }
}

function cancelActiveParentVoiceRecording() {
  stopActiveVoicePreviewAudio();
  if (!activeVoiceRecState) return;
  const recInfo = activeVoiceRecState;
  activeVoiceRecState = null;
  if (recInfo.timer) {
    clearInterval(recInfo.timer);
  }
  if (recInfo.isNative) {
    try {
      if (window.VigiaNative && typeof window.VigiaNative.stopNativeVoiceRecording === 'function') {
        window.VigiaNative.stopNativeVoiceRecording();
      }
    } catch (_) {}
  } else {
    if (recInfo.recorder) {
      try {
        recInfo.recorder.ondataavailable = null;
        recInfo.recorder.onstop = null;
        if (recInfo.recorder.state !== 'inactive') {
          recInfo.recorder.stop();
        }
      } catch (_) {}
    }
    if (recInfo.stream) {
      try { recInfo.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
    }
  }
  if (recInfo.deviceId) {
    renderParentVoiceSlotsUI(recInfo.deviceId);
  }
  updateDirectAudioBtnUI();
}

async function stopAndSaveParentVoiceRecording() {
  if (!activeVoiceRecState) return;
  if (activeVoiceRecState.isNative) {
    const recInfo = activeVoiceRecState;
    activeVoiceRecState = null;
    if (recInfo.timer) clearInterval(recInfo.timer);
    renderParentVoiceSlotsUI(recInfo.deviceId);
    updateDirectAudioBtnUI();
    try {
      const wavBase64 = window.VigiaNative.stopNativeVoiceRecording();
      if (!wavBase64 || wavBase64.length < 100) {
        showToast('⚠️ Grabación demasiado corta, mantén pulsado al menos 1 segundo', 'warning');
        return;
      }
      await uploadParentVoicePromptBase64(recInfo.deviceId, recInfo.promptType, wavBase64, 'audio/wav');
    } catch (e) {
      console.error('Error deteniendo grabador nativo:', e);
      showToast('Error al finalizar la grabación de voz', 'error');
    }
    return;
  }
  try {
    if (activeVoiceRecState.recorder && activeVoiceRecState.recorder.state !== 'inactive') {
      activeVoiceRecState.recorder.stop();
    }
  } catch (e) {
    console.warn('Error deteniendo grabación:', e);
  }
}

async function playParentVoicePreview(promptType, deviceId) {
  const devId = deviceId || activeChildSettingsDevId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  try {
    stopActiveVoicePreviewAudio();
    const url = `/api/devices/${encodeURIComponent(devId)}/voice-prompts/${encodeURIComponent(promptType)}/audio?family_id=${encodeURIComponent(state.familyId || '')}&t=${Date.now()}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) {
      showToast('No se pudo cargar el audio grabado', 'warning');
      return;
    }
    const blob = await res.blob();
    await playBlobOrBase64Audio(blob, null);
  } catch (e) {
    console.warn('Error reproduciendo vista previa:', e);
    showToast('No se pudo reproducir el audio', 'warning');
  }
}

async function deleteParentVoicePrompt(promptType, deviceId) {
  const devId = deviceId || activeChildSettingsDevId || liveListeningDeviceId || state.activeDeviceId;
  if (!devId) return;
  try {
    const famParam = state.familyId ? `?family_id=${encodeURIComponent(state.familyId)}` : '';
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/voice-prompts/${encodeURIComponent(promptType)}${famParam}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      parentVoicePromptsCache[devId] = data.prompts || {};
      renderParentVoiceSlotsUI(devId);
      showToast('🗑️ Mensaje de voz eliminado', 'info');
    }
  } catch (e) {
    showToast('Error al eliminar la grabación', 'error');
  }
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.loadElderMedications = loadElderMedications;
window.updateElderMedSummaryInSheet = updateElderMedSummaryInSheet;
window.renderElderMedicationsUI = renderElderMedicationsUI;
window.addElderMedicationSchedule = addElderMedicationSchedule;
window.deleteElderMedicationSchedule = deleteElderMedicationSchedule;
window.onElderMedNotifyToggleChange = onElderMedNotifyToggleChange;
window.confirmElderMedication = confirmElderMedication;
window.unconfirmElderMedication = unconfirmElderMedication;
window.simulateMissedMedicationAlert = simulateMissedMedicationAlert;
window.sendMedicationReminderToElder = sendMedicationReminderToElder;
window.openGrandfatherMedicationScreen = openGrandfatherMedicationScreen;
window.closeGrandfatherMedicationScreen = closeGrandfatherMedicationScreen;
window.onElderScreenMedSelectChange = onElderScreenMedSelectChange;
window.syncGrandfatherScreenContent = syncGrandfatherScreenContent;
window.speakGrandfatherMedicationPrompt = speakGrandfatherMedicationPrompt;
window.confirmGrandfatherMedicationFromScreen = confirmGrandfatherMedicationFromScreen;
window.showToast = showToast;
window.setQuickCalmPreset = setQuickCalmPreset;
window.triggerQuickCalmDown = triggerQuickCalmDown;
window.sendCalmDownFromModal = sendCalmDownFromModal;
window.toggleDirectAudioToChild = toggleDirectAudioToChild;
window.updateDirectAudioBtnUI = updateDirectAudioBtnUI;
window.loadCommChannelHistory = loadCommChannelHistory;
window.renderCommChannelHistory = renderCommChannelHistory;
window.playBlobOrBase64Audio = playBlobOrBase64Audio;
window.playCommChannelAudio = playCommChannelAudio;
window.handleIncomingChildReply = handleIncomingChildReply;
window.loadParentVoicePrompts = loadParentVoicePrompts;
window.renderParentVoiceSlotsUI = renderParentVoiceSlotsUI;
window.convertBlobToWavBase64 = convertBlobToWavBase64;
window.uploadParentVoicePromptBase64 = uploadParentVoicePromptBase64;
if (typeof window._lastTypedCalmMsg === 'undefined') {
  window._lastTypedCalmMsg = '';
}
window.stopActiveVoicePreviewAudio = stopActiveVoicePreviewAudio;
window.cancelActiveParentVoiceRecording = cancelActiveParentVoiceRecording;
window.startParentVoiceRecording = startParentVoiceRecording;
window.stopAndSaveParentVoiceRecording = stopAndSaveParentVoiceRecording;
window.playParentVoicePreview = playParentVoicePreview;
window.deleteParentVoicePrompt = deleteParentVoicePrompt;
