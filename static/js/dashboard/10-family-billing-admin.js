// 4. CUENTAS Y CONTRASEÑA (VER FAMILIARES Y CAMBIO DE CLAVE)
function onDrawerAccountsBtnClick() {
  closeSettingsDrawer();
  openAccountsModal('members');
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 20) {
    goToVigiaTourStep(21, true);
  }
}

function openAccountsModal(initialTab = 'members') {
  hapticFeedback();
  const modal = document.getElementById('accountsModal');
  if (modal) {
    modal.classList.remove('hidden');
    switchAccountTab(initialTab);
    fetchFamilyMembers();
  }
}

function closeAccountsModal() {
  const modal = document.getElementById('accountsModal');
  if (modal) modal.classList.add('hidden');
}

function onAccountTabClick(tab) {
  hapticFeedback();
  switchAccountTab(tab);
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (tab === 'password' && vigiaTourCurrentStep <= 21) {
      goToVigiaTourStep(22, true);
    } else if (tab === 'invite' && vigiaTourCurrentStep <= 22) {
      goToVigiaTourStep(23, true);
    }
  }
}

function switchAccountTab(tab) {
  const btnMem = document.getElementById('tabAccountMembersBtn');
  const btnPass = document.getElementById('tabAccountPasswordBtn');
  const btnInv = document.getElementById('tabAccountInviteBtn');
  const contMem = document.getElementById('accountTabMembersContent');
  const contPass = document.getElementById('accountTabPasswordContent');
  const contInv = document.getElementById('accountTabInviteContent');

  // Reset
  if (btnMem) btnMem.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition cursor-pointer';
  if (btnPass) btnPass.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition cursor-pointer';
  if (btnInv) btnInv.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition cursor-pointer';
  if (contMem) contMem.classList.add('hidden');
  if (contPass) contPass.classList.add('hidden');
  if (contInv) contInv.classList.add('hidden');

  if (tab === 'members') {
    if (btnMem) btnMem.className = 'py-2 px-3 text-indigo-700 border-b-2 border-indigo-600 font-bold transition cursor-pointer';
    if (contMem) contMem.classList.remove('hidden');
  } else if (tab === 'password') {
    if (btnPass) btnPass.className = 'py-2 px-3 text-indigo-700 border-b-2 border-indigo-600 font-bold transition cursor-pointer';
    if (contPass) contPass.classList.remove('hidden');
  } else if (tab === 'invite') {
    if (btnInv) btnInv.className = 'py-2 px-3 text-indigo-700 border-b-2 border-indigo-600 font-bold transition cursor-pointer';
    if (contInv) contInv.classList.remove('hidden');
    renderFamilyQrCode();
  }
}

async function fetchFamilyMembers() {
  const container = document.getElementById('accountMembersListContainer');
  const badge = document.getElementById('accountMembersCountBadge');
  if (!container) return;

  try {
    const res = await fetch(`/api/family/members?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    let members = await res.json();
    if (!Array.isArray(members)) {
      members = [];
    }
    if (members.length === 0 && state.currentUser && state.currentUser.username) {
      members = [
        {
          username: state.currentUser.username,
          role: state.currentUser.role || 'parent',
          email: state.currentUser.email || '',
          is_verified: true
        }
      ];
    }

    const totalProtected = state.devices ? state.devices.size : 0;
    if (badge) badge.textContent = `${members.length} tutores · ${totalProtected} supervisados`;
    container.innerHTML = '';

    const parentsHeader = document.createElement('div');
    parentsHeader.className = 'text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 px-1 pt-1 flex items-center justify-between';
    parentsHeader.innerHTML = `<span>👨‍👩‍👧 Progenitores / Tutores con Mando (Padre y Madre)</span><span class="font-mono">${members.length}</span>`;
    container.appendChild(parentsHeader);

    members.forEach(m => {
      const card = document.createElement('div');
      card.className = 'p-3 bg-[#FFFDF9] hover:bg-[#F2EAE0] border border-[#E6DDD0] rounded-2xl flex items-center justify-between gap-3 transition shadow-sm text-[#2C251E]';
      const unameLower = String(m.username || '').toLowerCase();
      const isMother = unameLower.includes('sara') || unameLower.includes('mama') || unameLower.includes('mamá') || unameLower.includes('madre');
      const roleBadge = m.role === 'master'
        ? `<span class="text-[9px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold border border-amber-300">👑 ${window.t('acc_role_master', 'Administrador Master')}</span>`
        : isMother
        ? `<span class="text-[9px] px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 font-bold border border-pink-300">👩 Madre / Co-Tutora</span>`
        : m.role === 'parent' || m.role === 'admin'
        ? `<span class="text-[9px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-semibold border border-indigo-200">👨 ${window.t('acc_role_parent', 'Padre / Tutor')}</span>`
        : `<span class="text-[9px] px-2 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] font-semibold border border-[#D5C7B3]">${window.t('acc_role_member', 'Familiar')}</span>`;

      const initial = (m.username || 'U').charAt(0).toUpperCase();

      card.innerHTML = `
        <div class="flex items-center gap-2.5 min-w-0 flex-1">
          <div class="w-9 h-9 rounded-xl ${isMother ? 'bg-gradient-to-tr from-pink-600 to-rose-500' : 'bg-gradient-to-tr from-indigo-600 to-sky-600'} flex items-center justify-center text-white font-extrabold text-sm shadow flex-shrink-0">
            ${isMother ? '👩' : initial}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-[#2C251E] text-xs truncate">${escapeHtml(m.username)}</span>
              ${roleBadge}
            </div>
            <div class="text-[10px] text-[#6B5E4E] truncate mt-0.5">${escapeHtml(m.email || 'Acceso activo a la familia')} · Recibe alertas SOS y audio</div>
          </div>
        </div>
        <div class="flex-shrink-0">
          <span class="w-2 h-2 rounded-full bg-emerald-500 inline-block" title="Conectado"></span>
        </div>
      `;
      container.appendChild(card);
    });

    if (state.devices && state.devices.size > 0) {
      const protectedHeader = document.createElement('div');
      protectedHeader.className = 'text-[10px] font-extrabold uppercase tracking-wider text-sky-900 px-1 pt-3 flex items-center justify-between border-t border-[#E6DDD0] mt-2';
      protectedHeader.innerHTML = `<span>🧒👴 Miembros Protegidos en el Mapa (Hijos y Abuelo)</span><span class="font-mono">${state.devices.size}</span>`;
      container.appendChild(protectedHeader);

      state.devices.forEach((dev, devId) => {
        const pType = String(dev.profile_type || 'child').toLowerCase();
        const isElder = pType === 'elderly' || pType === 'senior' || String(dev.device_id || '').toLowerCase().includes('abuel');
        const isTea = Boolean(dev.is_special_needs) && !isElder;
        const roleBadge = isElder
          ? `<span class="text-[9px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold border border-amber-300">👴 Modo Asistencia Mayor</span>`
          : isTea
          ? `<span class="text-[9px] px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-bold border border-teal-300">👧 Modo Infantil · TEA</span>`
          : `<span class="text-[9px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 font-bold border border-sky-300">👦 Hijo · Supervisión</span>`;

        const gf = getDeviceGeofence(dev, state.geofences);
        const locText = gf ? `📍 En ${gf.name}` : '🚗 En tránsito';
        const battPct = dev.battery_level ?? 100;
        const safeDevJs = escapeJsSingleQuote(devId);

        const dCard = document.createElement('div');
        dCard.className = 'p-3 bg-[#FFFDF9] hover:bg-[#F2EAE0] border border-[#E6DDD0] rounded-2xl flex items-center justify-between gap-2 transition shadow-sm text-[#2C251E]';
        dCard.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <div class="shrink-0">${renderChildShield(dev.avatar, dev.device_id, Boolean(dev.is_sos), 'w-10 h-[44px]')}</div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-extrabold text-[#2C251E] text-xs truncate">${escapeHtml(dev.device_id)}</span>
                ${roleBadge}
              </div>
              <div class="text-[10px] text-[#6B5E4E] truncate mt-0.5">${escapeHtml(locText)} · 🔋 ${battPct}%</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="closeAccountsModal(); selectDevice('${safeDevJs}');" class="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-[10px] shadow cursor-pointer">
              🎯 Mapa
            </button>
            <button type="button" onclick="closeAccountsModal(); selectDevice('${safeDevJs}'); openChildSettingsModal('${safeDevJs}');" class="px-2.5 py-1.5 rounded-xl ${isElder ? 'bg-amber-600 hover:bg-amber-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white font-bold text-[10px] shadow cursor-pointer">
              ⚙️ ${isElder ? 'Menú Mayor' : 'Ajustes'}
            </button>
          </div>
        `;
        container.appendChild(dCard);
      });
    }

  } catch (err) {
    console.error('Error cargando miembros:', err);
    container.innerHTML = `
      <div class="text-center py-4 text-[#8A7B6B] text-xs">
        No se pudieron cargar los miembros familiares.
      </div>
    `;
  }
}

async function handleAccountPasswordSubmit(e) {
  e.preventDefault();
  const curInp = document.getElementById('accCurrentPassword');
  const newInp = document.getElementById('accNewPassword');
  const confInp = document.getElementById('accConfirmPassword');
  const msgEl = document.getElementById('accPasswordMessage');
  const btn = document.getElementById('accSavePasswordBtn');

  if (!curInp || !newInp || !confInp || !msgEl) return;

  const current_password = curInp.value;
  const new_password = newInp.value;
  const confirm_password = confInp.value;

  if (new_password.length < 4) {
    msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
    msgEl.textContent = 'La nueva contraseña debe tener al menos 4 caracteres.';
    msgEl.classList.remove('hidden');
    return;
  }

  if (new_password !== confirm_password) {
    msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
    msgEl.textContent = 'Las contraseñas no coinciden. Por favor, revísalas.';
    msgEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Guardando...';

  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ current_password, new_password })
    });

    if (res.ok) {
      msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300';
      msgEl.textContent = '✅ ¡Contraseña cambiada con éxito!';
      msgEl.classList.remove('hidden');
      curInp.value = '';
      newInp.value = '';
      confInp.value = '';
    } else {
      const errData = await res.json().catch(() => ({}));
      msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      msgEl.textContent = errData.detail || 'Error: la contraseña actual no es correcta.';
      msgEl.classList.remove('hidden');
    }
  } catch (err) {
    msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
    msgEl.textContent = 'Error de conexión al actualizar la contraseña.';
    msgEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Guardar y Actualizar Contraseña';
  }
}

/* =========================================================================
   5. AJUSTES DEL MENOR (MODIFICAR PIN, FECHA DE NACIMIENTO, AVATAR Y PERFIL)
   ========================================================================= */

let activeChildSettingsDevId = null;

function openChildSettingsModal(targetDevId) {
  hapticFeedback();
  const modal = document.getElementById('childSettingsModal');
  if (!modal) return;

  const devId = targetDevId || state.activeDeviceId || (state.devices.keys().next().value);
  if (!devId && (typeof isVigiaTourActive === 'undefined' || !isVigiaTourActive)) {
    closeSettingsDrawer();
    openNoDevicesLinkedModal();
    return;
  }
  activeChildSettingsDevId = devId || 'Menor';

  // Poblar selector de dispositivos
  const select = document.getElementById('childSettingsDeviceSelect');
  if (select) {
    select.innerHTML = '';
    state.devices.forEach((d, id) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `${d.device_id}`;
      if (id === devId) opt.selected = true;
      select.appendChild(opt);
    });
  }

  switchChildSettingsTab('profile');
  modal.classList.remove('hidden');
  loadChildSettings(devId);
  if (typeof applyAppLanguage === 'function') { try { applyAppLanguage(); } catch (_) {} }
}

function closeChildSettingsModal(fromTour = false) {
  if (typeof cancelActiveParentVoiceRecording === 'function') {
    cancelActiveParentVoiceRecording();
  }
  const modal = document.getElementById('childSettingsModal');
  if (modal) modal.classList.add('hidden');
  if (!fromTour && typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 27) {
    goToVigiaTourStep(28, true);
  }
}

function onChildSettingsDeviceChange(newDevId) {
  if (typeof cancelActiveParentVoiceRecording === 'function') {
    cancelActiveParentVoiceRecording();
  }
  activeChildSettingsDevId = newDevId;
  loadChildSettings(newDevId);
}

function onChildSettingsNameInput(val) {
  const trimmed = (val || '').trim();
  const display = trimmed || activeChildSettingsDevId || 'Menor';
  const titleEl = document.getElementById('childModalTitle');
  if (titleEl) {
    const pfx = (typeof window.t === 'function') ? window.t('cs_title_prefix', 'Ajustes de') : 'Ajustes de';
    titleEl.textContent = `${pfx} ${display}`;
  }
}

function applyLocalDeviceRename(oldId, newId) {
  if (!oldId || !newId || oldId === newId) return;

  if (state.devices.has(oldId)) {
    const devObj = state.devices.get(oldId);
    state.devices.delete(oldId);
    devObj.device_id = newId;
    state.devices.set(newId, devObj);
  }

  if (state.deviceMarkers && state.deviceMarkers.has(oldId)) {
    const oldMarker = state.deviceMarkers.get(oldId);
    try { oldMarker.remove(); } catch (_) {}
    state.deviceMarkers.delete(oldId);
  }

  if (state.activeDeviceId === oldId) {
    state.activeDeviceId = newId;
  }
  if (activeChildSettingsDevId === oldId) {
    activeChildSettingsDevId = newId;
  }

  if (state.safeRoutes) {
    state.safeRoutes.forEach((rt) => {
      if (rt && rt.device_id === oldId) {
        rt.device_id = newId;
      }
    });
  }

  const select = document.getElementById('childSettingsDeviceSelect');
  if (select) {
    Array.from(select.options).forEach((opt) => {
      if (opt.value === oldId) {
        opt.value = newId;
        opt.textContent = newId;
      }
    });
  }

  renderDeviceChips();
  updateDeviceMarkers();
  updateBottomSheetUI();
}

function syncRoleSpecificSpecialMenu(profileTypeVal) {
  const pType = String(profileTypeVal || 'child').toLowerCase();
  const devName = (document.getElementById('childSettingsNameInput')?.value || activeChildSettingsDevId || '').trim();
  const isElder = pType === 'elderly' || pType === 'senior' || devName.toLowerCase().includes('abuel');
  const elderSec = document.getElementById('elderSpecialMenuSection');
  if (elderSec) {
    if (isElder) {
      elderSec.classList.remove('hidden');
    } else {
      elderSec.classList.add('hidden');
    }
  }
  const titleEl = document.getElementById('childModalTitle');
  if (titleEl && devName) {
    titleEl.textContent = isElder
      ? `👴 Menú Especial de ${devName}`
      : `${window.t('cs_title_prefix', 'Ajustes de')} ${devName}`;
  }
  const nameLbl = document.getElementById('childSettingsNameTitle');
  if (nameLbl) {
    nameLbl.textContent = isElder ? 'Nombre de la Persona Mayor' : window.t('cs_name_title', 'Nombre del Menor');
  }
  const calmTitle = document.getElementById('childSettingsCalmTitle');
  if (calmTitle) {
    calmTitle.textContent = isElder
      ? 'Mensajes Hablados y Pautas ante Desorientación'
      : 'Pautas de Calma y Auxilio (Calm Down)';
  }
  if (isElder) {
    loadElderMedications(activeChildSettingsDevId || state.activeDeviceId || devName);
  }
}


let _childSettingsReqSeq = 0;

async function loadChildSettings(devId) {
  const reqSeq = ++_childSettingsReqSeq;
  const dev = state.devices.get(devId) || { device_id: devId, avatar: '👦', battery_level: 100 };
  
  // Actualizar título y encabezado
  const titleEl = document.getElementById('childModalTitle');
  if (titleEl) { const pfx = window.t('cs_title_prefix', 'Ajustes de'); titleEl.textContent = `${pfx} ${dev.device_id}`; }

  // Actualizar píldora de batería en vivo
  const battPill = document.getElementById('childModalLiveBatteryPill');
  if (battPill) {
    const isCharging = Boolean(dev.is_charging);
    const battPct = dev.battery_level ?? 100;
    battPill.innerHTML = `${isCharging ? '⚡' : '🔋'} ${battPct}%`;
    battPill.className = `px-2.5 py-1 rounded-full text-[11px] font-black ${
      battPct < 20 ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-emerald-100 text-emerald-800 border-emerald-300'
    } border shrink-0`;
  }

  // Reset mensaje
  const msgEl = document.getElementById('childSettingsMessage');
  if (msgEl) msgEl.classList.add('hidden');

  // Valores por defecto
  const nameInput = document.getElementById('childSettingsNameInput');
  const pinInput = document.getElementById('childSettingsPinInput');
  const birthInput = document.getElementById('childSettingsBirthDateInput');
  const avatarInput = document.getElementById('childSettingsAvatarInput');
  const phoneInput = document.getElementById('childSettingsEmergencyPhone');
  const profileSelect = document.getElementById('childSettingsProfileType');
  const specialNeedsCheck = document.getElementById('childSettingsSpecialNeeds');
  const fallCheck = document.getElementById('childSettingsFallDetection');
  const instructionsInput = document.getElementById('childSettingsEmergencyInstructions');

  if (nameInput) nameInput.value = dev.device_id || devId || '';
  if (pinInput) pinInput.value = '1234';
  if (birthInput) birthInput.value = '';
  if (avatarInput) avatarInput.value = dev.avatar || '👦';
  if (phoneInput) phoneInput.value = '';
  if (profileSelect) profileSelect.value = 'child';
  if (specialNeedsCheck) specialNeedsCheck.checked = false;
  if (fallCheck) fallCheck.checked = true;
  if (instructionsInput) instructionsInput.value = '';

  updateChildAvatarPreview(dev.avatar || '👦');
  updateChildAgeBadge('');

  // Cargar datos reales desde el backend
  try {
    const res = await fetch(`/api/devices/${encodeURIComponent(devId)}/profile?family_id=${encodeURIComponent(state.familyId)}`, {
      credentials: 'include'
    });
    if (reqSeq !== _childSettingsReqSeq) return;
    if (res.ok) {
      const profile = await res.json();
      if (reqSeq !== _childSettingsReqSeq) return;
      if (nameInput && profile.device_id) nameInput.value = profile.device_id;
      if (pinInput && profile.parental_pin) pinInput.value = profile.parental_pin;
      if (birthInput && profile.birth_date) {
        birthInput.value = profile.birth_date;
        updateChildAgeBadge(profile.birth_date);
      }
      if (avatarInput && (profile.avatar || dev.avatar)) {
        const av = profile.avatar || dev.avatar;
        avatarInput.value = av;
        updateChildAvatarPreview(av);
        if (profile.avatar && String(profile.avatar).trim()) {
          try { localStorage.setItem(`vigia_avatar_${String(devId).toLowerCase()}`, profile.avatar); } catch (_) {}
          const stDev = state.devices.get(devId);
          if (stDev && stDev.avatar !== profile.avatar) {
            stDev.avatar = profile.avatar;
            renderDeviceChips();
            updateDeviceMarkers();
            updateBottomSheetUI();
          }
        }
      }
      if (phoneInput && profile.emergency_phone) phoneInput.value = profile.emergency_phone;
      if (instructionsInput && profile.emergency_instructions) instructionsInput.value = profile.emergency_instructions;
      if (profileSelect && profile.profile_type) profileSelect.value = profile.profile_type;
      if (specialNeedsCheck) specialNeedsCheck.checked = Boolean(profile.is_special_needs);
      if (fallCheck) fallCheck.checked = profile.fall_detection_enabled !== undefined ? Boolean(profile.fall_detection_enabled) : true;
      syncRoleSpecificSpecialMenu(profile.profile_type || (profileSelect ? profileSelect.value : 'child'));
    } else {
      syncRoleSpecificSpecialMenu(dev.profile_type || 'child');
    }
  } catch (err) {
    if (reqSeq !== _childSettingsReqSeq) return;
    console.warn('No se pudo cargar el perfil detallado del menor:', err);
    syncRoleSpecificSpecialMenu(dev.profile_type || 'child');
  }

  loadParentVoicePrompts(devId);
}

function selectQuickAvatar(emoji) {
  hapticFeedback();
  const input = document.getElementById('childSettingsAvatarInput');
  if (input) {
    input.value = emoji;
    updateChildAvatarPreview(emoji);
  }
}

function updateChildAvatarPreview(val) {
  const preview = document.getElementById('childSettingsAvatarPreview');
  const headerAvatar = document.getElementById('childModalHeaderAvatar');
  const nameInput = document.getElementById('childSettingsNameInput');
  const devName = (nameInput && nameInput.value.trim()) || activeChildSettingsDevId || 'Menor';

  const html = renderChildShield(val, devName, false, 'w-12 h-[52px]');
  if (preview) preview.innerHTML = html;
  if (headerAvatar) headerAvatar.innerHTML = html;
}

function handleChildAvatarPhotoUpload(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  if (!file.type.startsWith('image/')) {
    alert('Por favor selecciona una imagen válida (JPG, PNG, WebP).');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const size = Math.min(img.width, img.height);
        const startX = (img.width - size) / 2;
        const startY = (img.height - size) / 2;
        ctx.drawImage(img, startX, startY, size, size, 0, 0, 128, 128);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

        const avatarInput = document.getElementById('childSettingsAvatarInput');
        if (avatarInput) avatarInput.value = dataUrl;
        updateChildAvatarPreview(dataUrl);
        hapticFeedback();
        showToast('Foto cargada correctamente. Guarda para confirmar.', 'info');
      } catch (err) {
        console.error('Error procesando imagen de avatar:', err);
        alert('No se pudo procesar la imagen seleccionada.');
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearChildAvatarPhoto() {
  hapticFeedback();
  const avatarInput = document.getElementById('childSettingsAvatarInput');
  if (avatarInput) avatarInput.value = '👦';
  updateChildAvatarPreview('👦');
  showToast('Avatar restablecido a emoji predeterminado', 'info');
}

function updateChildAgeBadge(dateStr) {
  const badge = document.getElementById('childSettingsAgeBadge');
  if (!badge) return;

  if (!dateStr) {
    badge.textContent = window.t('cs_age_undefined', 'Edad: No definida');
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold border border-indigo-300';
    return;
  }

  const birth = new Date(dateStr);
  if (isNaN(birth.getTime())) {
    badge.textContent = window.t('cs_age_invalid', 'Fecha inválida');
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-300';
    return;
  }

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  const safeAge = Math.max(0, age);
  const yearUnit = safeAge === 1 ? window.t('cs_year_single', 'año') : window.t('cs_year_multi', 'años');
  badge.textContent = `🎂 ${safeAge} ${yearUnit}`;
  badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300';
}

function toggleChildPinVisibility() {
  const pinInput = document.getElementById('childSettingsPinInput');
  const icon = document.getElementById('childPinToggleIcon');
  if (!pinInput || !icon) return;

  if (pinInput.type === 'password') {
    pinInput.type = 'text';
    icon.textContent = '🙈';
  } else {
    pinInput.type = 'password';
    icon.textContent = '👁️';
  }
}

function resetChildPinToDefault() {
  hapticFeedback();
  const pinInput = document.getElementById('childSettingsPinInput');
  if (pinInput) pinInput.value = '1234';
}

async function handleChildSettingsSubmit(e) {
  e.preventDefault();
  hapticFeedback();

  const devId = activeChildSettingsDevId || state.activeDeviceId;
  if (!devId) return;

  const nameInput = document.getElementById('childSettingsNameInput');
  const pinInput = document.getElementById('childSettingsPinInput');
  const birthInput = document.getElementById('childSettingsBirthDateInput');
  const avatarInput = document.getElementById('childSettingsAvatarInput');
  const phoneInput = document.getElementById('childSettingsEmergencyPhone');
  const profileSelect = document.getElementById('childSettingsProfileType');
  const specialNeedsCheck = document.getElementById('childSettingsSpecialNeeds');
  const fallCheck = document.getElementById('childSettingsFallDetection');
  const instructionsInput = document.getElementById('childSettingsEmergencyInstructions');
  const msgEl = document.getElementById('childSettingsMessage');
  const btn = document.getElementById('childSettingsSaveBtn');

  const new_name = (nameInput ? nameInput.value : '').trim();
  if (!new_name || new_name.length > 64) {
    if (msgEl) {
      msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      msgEl.textContent = 'El nombre del menor debe tener entre 1 y 64 caracteres.';
      msgEl.classList.remove('hidden');
    }
    return;
  }

  const parental_pin = (pinInput ? pinInput.value : '').trim();
  if (parental_pin.length < 4 || parental_pin.length > 16) {
    if (msgEl) {
      msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      msgEl.textContent = 'El PIN de bloqueo debe contener entre 4 y 16 dígitos o caracteres.';
      msgEl.classList.remove('hidden');
    }
    return;
  }

  const birth_date = (birthInput ? birthInput.value : '').trim();
  const avatar = (avatarInput ? avatarInput.value : '').trim() || '👦';
  const emergency_phone = (phoneInput ? phoneInput.value : '').trim();
  const emergency_instructions = (instructionsInput ? instructionsInput.value : '').trim();
  const profile_type = (profileSelect ? profileSelect.value : 'child');
  const is_special_needs = specialNeedsCheck ? specialNeedsCheck.checked : false;
  const fall_detection_enabled = fallCheck ? fallCheck.checked : false;

  btn.disabled = true;
  btn.innerHTML = '<span class="animate-spin inline-block mr-1">🔄</span> Guardando...';

  try {
    let effectiveDevId = devId;

    if (new_name !== devId) {
      const renameRes = await fetch(`/api/devices/${encodeURIComponent(devId)}/rename?family_id=${encodeURIComponent(state.familyId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ new_name })
      });
      if (!renameRes.ok && renameRes.status !== 404) {
        const errRename = await renameRes.json().catch(() => ({}));
        if (msgEl) {
          msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
          msgEl.textContent = errRename.detail || 'Error al cambiar el nombre del menor.';
          msgEl.classList.remove('hidden');
        }
        return;
      }
      applyLocalDeviceRename(devId, new_name);
      effectiveDevId = new_name;
    }

    const payload = {
      new_name,
      parental_pin,
      birth_date,
      avatar,
      emergency_phone,
      emergency_instructions,
      profile_type,
      is_special_needs,
      fall_detection_enabled
    };

    const res = await fetch(`/api/devices/${encodeURIComponent(effectiveDevId)}/profile?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });

    // Asegurar persistencia de avatar
    try {
      await fetch(`/api/devices/${encodeURIComponent(effectiveDevId)}/avatar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ avatar })
      });
    } catch (_) {}

    if (res.ok) {
      // Actualizar en el estado local de dispositivos y localStorage
      try { localStorage.setItem(`vigia_avatar_${String(effectiveDevId).toLowerCase()}`, avatar); } catch (_) {}
      const localDev = state.devices.get(effectiveDevId);
      if (localDev) {
        localDev.device_id = effectiveDevId;
        localDev.avatar = avatar;
      }

      // Reactivar renderizado de UI
      renderDeviceChips();
      updateBottomSheetUI();
      updateDeviceMarkers();

      if (msgEl) {
        msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300';
        msgEl.textContent = `✅ ¡Ajustes de ${effectiveDevId} guardados correctamente!`;
        msgEl.classList.remove('hidden');
      }

      setTimeout(() => {
        closeChildSettingsModal();
      }, 1100);
    } else {
      const errData = await res.json().catch(() => ({}));
      if (msgEl) {
        msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
        msgEl.textContent = errData.detail || 'Error al guardar los ajustes del menor.';
        msgEl.classList.remove('hidden');
      }
    }
  } catch (err) {
    console.error('Error guardando ajustes del menor:', err);
    if (msgEl) {
      msgEl.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      msgEl.textContent = 'Error de conexión al guardar los ajustes del menor.';
      msgEl.classList.remove('hidden');
    }
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>💾</span><span>Guardar Ajustes</span>';
  }
}

// Cerrar modal al pulsar en el backdrop
const childModalBackdrop = document.getElementById('childSettingsModal');
if (childModalBackdrop) {
  childModalBackdrop.addEventListener('click', (e) => {
    if (e.target === childModalBackdrop) closeChildSettingsModal();
  });
}

/* =========================================================================
   PESTAÑAS EN AJUSTES DEL MENOR E HISTORIAL DE RECORRIDOS POR FECHA
   ========================================================================= */

function switchChildSettingsTab(tab) {
  hapticFeedback();
  const btnProf = document.getElementById('tabChildSettingsProfileBtn');
  const btnHist = document.getElementById('tabChildSettingsHistoryBtn');
  const formProf = document.getElementById('childSettingsForm');
  const contHist = document.getElementById('childSettingsHistoryContent');

  if (tab === 'profile') {
    if (btnProf) btnProf.className = 'py-2 px-4 text-sky-700 border-b-2 border-sky-600 font-bold transition flex items-center gap-1.5 cursor-pointer';
    if (btnHist) btnHist.className = 'py-2 px-4 text-[#6B5E4E] hover:text-[#2C251E] transition flex items-center gap-1.5 cursor-pointer';
    if (formProf) formProf.classList.remove('hidden');
    if (contHist) contHist.classList.add('hidden');
  } else {
    if (btnHist) btnHist.className = 'py-2 px-4 text-sky-700 border-b-2 border-sky-600 font-bold transition flex items-center gap-1.5 cursor-pointer';
    if (btnProf) btnProf.className = 'py-2 px-4 text-[#6B5E4E] hover:text-[#2C251E] transition flex items-center gap-1.5 cursor-pointer';
    if (formProf) formProf.classList.add('hidden');
    if (contHist) contHist.classList.remove('hidden');

    // Inicializar siempre con la fecha local de hoy al abrir la pestaña de historial
    const dateInput = document.getElementById('childHistoryDateInput');
    if (dateInput) {
      dateInput.value = getLocalDateStr();
    }
    const devId = activeChildSettingsDevId || state.activeDeviceId;
    if (dateInput && dateInput.value && devId) {
      loadChildHistoryForSelectedDate(dateInput.value);
    }
  }
}

async function loadChildHistoryForSelectedDate(dateStr) {
  const devId = activeChildSettingsDevId || state.activeDeviceId;
  if (!devId) return;

  const countBadge = document.getElementById('childHistoryPointsCountBadge');
  const distStat = document.getElementById('childHistoryDistanceStat');
  const pointsStat = document.getElementById('childHistoryPointsStat');
  const listEl = document.getElementById('childHistoryPointsList');

  if (countBadge) countBadge.textContent = window.t('cs_hist_loading_badge', 'Cargando...');
  if (listEl) listEl.innerHTML = `<div class="text-center py-4 text-[#8A7B6B] text-xs">${window.t('cs_hist_loading_list', 'Cargando puntos de recorrido...')}</div>`;

  await fetchHistory(devId, dateStr);

  const pts = state.historyPoints || [];
  if (countBadge) countBadge.textContent = `${pts.length} ${window.t('cs_hist_points_suffix', 'puntos')}`;
  if (pointsStat) pointsStat.textContent = `${pts.length}`;

  let totalMeters = 0;
  for (let i = 1; i < pts.length; i++) {
    totalMeters += calculateHaversineDistance(pts[i - 1].latitude, pts[i - 1].longitude, pts[i].latitude, pts[i].longitude);
  }
  const km = (totalMeters / 1000).toFixed(2);
  if (distStat) distStat.textContent = `${km} km`;

  if (listEl) {
    if (pts.length === 0) {
      listEl.innerHTML = `<div class="text-center py-4 text-[#8A7B6B] text-xs">${window.t('cs_hist_no_data', 'No hay registros de GPS para esta fecha.')}</div>`;
    } else {
      listEl.innerHTML = '';
      const displayPts = [...pts].reverse().slice(0, 30);
      displayPts.forEach((p) => {
        const timeStr = p.timestamp ? formatMadridTime(p.timestamp, true) : 'Hora desc.';
        const batt = p.battery_level != null ? `${p.battery_level}%` : '';
        const item = document.createElement('div');
        item.className = 'p-2 bg-[#FFFDF9] rounded-lg flex items-center justify-between border border-[#E6DDD0] text-[11px]';
        item.innerHTML = `
          <div class="flex items-center gap-2">
            <span class="text-sky-600 font-bold">📍</span>
            <span class="text-[#2C251E] font-mono">${timeStr}</span>
          </div>
          <div class="flex items-center gap-2 text-[#6B5E4E] text-[10px]">
            ${batt ? `<span>🔋 ${batt}</span>` : ''}
            <span>${(p.speed_kmh || 0).toFixed(1)} km/h</span>
          </div>
        `;
        listEl.appendChild(item);
      });
    }
  }
}

function setChildHistoryPresetDate(preset) {
  const dateInput = document.getElementById('childHistoryDateInput');
  if (!dateInput) return;
  const d = new Date();
  if (preset === 'yesterday') {
    d.setDate(d.getDate() - 1);
  } else if (preset === 'dayBefore') {
    d.setDate(d.getDate() - 2);
  }
  dateInput.value = getLocalDateStr(d);
  loadChildHistoryForSelectedDate(dateInput.value);
}

function showChildHistoryOn3DMap() {
  hapticFeedback();
  closeChildSettingsModal();
  renderRouteOnMap();
  fitRouteBounds();
  showToast('Ruta proyectada en el mapa 3D. Pincha en el trazado para guardarla como Ruta Segura.', 'info');
}

/* =========================================================================
   INVITACIÓN A LA FAMILIA, DESCARGA DE APK DEL MENOR Y CÓDIGO QR
   ========================================================================= */

let currentInviteSubtab = 'child';

function switchInviteSubtab(subtab) {
  hapticFeedback();
  currentInviteSubtab = subtab;
  const btnChild = document.getElementById('inviteSubtabChildBtn');
  const btnParent = document.getElementById('inviteSubtabParentBtn');
  const contChild = document.getElementById('inviteSubtabChildContent');
  const contParent = document.getElementById('inviteSubtabParentContent');

  if (subtab === 'child') {
    if (btnChild) btnChild.className = 'flex-1 py-1.5 px-2 rounded-lg bg-indigo-600 text-white shadow font-bold transition cursor-pointer flex items-center justify-center gap-1.5';
    if (btnParent) btnParent.className = 'flex-1 py-1.5 px-2 rounded-lg bg-transparent text-[#6B5E4E] hover:text-[#2C251E] transition cursor-pointer flex items-center justify-center gap-1.5';
    if (contChild) contChild.classList.remove('hidden');
    if (contParent) contParent.classList.add('hidden');
  } else {
    if (btnChild) btnChild.className = 'flex-1 py-1.5 px-2 rounded-lg bg-transparent text-[#6B5E4E] hover:text-[#2C251E] transition cursor-pointer flex items-center justify-center gap-1.5';
    if (btnParent) btnParent.className = 'flex-1 py-1.5 px-2 rounded-lg bg-indigo-600 text-white shadow font-bold transition cursor-pointer flex items-center justify-center gap-1.5';
    if (contChild) contChild.classList.add('hidden');
    if (contParent) contParent.classList.remove('hidden');
  }
  renderFamilyQrCode();
}

function copyChildApkDownloadLink() {
  hapticFeedback();
  const apkUrl = `${window.location.origin}/download/tracker`;
  navigator.clipboard.writeText(apkUrl).then(() => {
    showToast('Enlace de descarga de APK copiado al portapapeles', 'success');
  }).catch(() => {
    prompt('Copia este enlace de descarga de la APK:', apkUrl);
  });
}

function shareChildApkWhatsapp() {
  hapticFeedback();
  const uriToShare = (window._latestChildP2pUri || `${window.location.origin}/download/tracker`).trim();
  const shortTag = (document.getElementById('inviteChildShortPairCode')?.textContent || '').trim();
  const msg = `🛡️ Vinculación Vigía (${shortTag || 'P2P'}):\nAbre Vigía en el móvil del menor y escanea el QR o pega este código completo:\n${uriToShare}`;
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank');
}

function copyInviteShortPairCode() {
  hapticFeedback();
  const shortCode = (document.getElementById('inviteChildShortPairCode')?.textContent || '').trim();
  const toCopy = (window._latestChildP2pUri && (!shortCode || shortCode === '------' || shortCode.startsWith('P2P')))
    ? window._latestChildP2pUri
    : shortCode;
  if (!toCopy || toCopy === '------') return;
  if (typeof safeCopyClipboardText === 'function') {
    safeCopyClipboardText(toCopy, '🔑 Código P2P completo copiado (listo para pegar)');
  } else {
    navigator.clipboard.writeText(toCopy).then(() => {
      showToast('🔑 Código P2P completo copiado', 'success');
    }).catch(() => {
      prompt('Copia este código P2P:', toCopy);
    });
  }
}

function copyInviteFamilyCode() {
  hapticFeedback();
  const famCode = state.familyId || 'familia_juan';
  navigator.clipboard.writeText(famCode).then(() => {
    showToast(`Código '${famCode}' copiado al portapapeles`, 'success');
  }).catch(() => {
    prompt('Copia este código de familia:', famCode);
  });
}

function shareFamilyInviteLink() {
  hapticFeedback();
  const famCode = state.familyId || 'familia_juan';
  const url = `${window.location.origin}/login?family=${encodeURIComponent(famCode)}`;
  if (navigator.share) {
    navigator.share({
      title: 'Únete a mi familia en Vigía',
      text: `Usa el código ${famCode} para unirte a nuestro grupo de supervisión en Vigía:`,
      url: url
    }).catch(() => {});
  } else {
    navigator.clipboard.writeText(url).then(() => {
      showToast('Enlace de invitación copiado al portapapeles', 'success');
    }).catch(() => {
      prompt('Copia este enlace de invitación:', url);
    });
  }
}

let _familyQrReqSeq = 0;

function _getOrCreateLocalP2pSecretB64Url(famCode) {
  const storageKey = `vigia_p2p_v2_secret_${famCode || 'familia_juan'}`;
  try {
    const existing = (localStorage.getItem(storageKey) || '').trim();
    if (existing.length >= 40) return existing;
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem(storageKey, b64url);
    return b64url;
  } catch (_) {
    return '';
  }
}

function _sanitizePairId(raw, fallback = 'Hijo') {
  const clean = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return clean.length >= 2 ? clean : fallback;
}

function _buildServerlessPairUri(famCode, devName, role = 'child') {
  try {
    if (
      window.VigiaNative &&
      typeof window.VigiaNative.getOfflineQrPairingUri === 'function'
    ) {
      const nativeUri = window.VigiaNative.getOfflineQrPairingUri(devName, devName, role);
      if (nativeUri && nativeUri.startsWith('vigia://pair')) return nativeUri;
    }
  } catch (_) {}

  const k = _getOrCreateLocalP2pSecretB64Url(famCode);
  if (!k) return `${window.location.origin}/download/tracker`;
  const rawAlias = (devName || (role === 'parent' ? `tutor_${famCode}` : 'Hijo')).trim();
  const safeFid = _sanitizePairId(famCode, 'familia_juan');
  const safeDid = _sanitizePairId(rawAlias, role === 'parent' ? 'tutor_vigia' : 'Hijo');
  return (
    `vigia://pair?v=2` +
    `&fid=${encodeURIComponent(safeFid)}` +
    `&did=${encodeURIComponent(safeDid)}` +
    `&name=${encodeURIComponent(rawAlias)}` +
    `&k=${encodeURIComponent(k)}` +
    `&role=${encodeURIComponent(role)}`
  );
}

function _extractPairKeyTag(uri, famCode) {
  try {
    const m = String(uri || '').match(/[?&]k=([^&]+)/);
    if (m && m[1]) {
      return decodeURIComponent(m[1]).replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
    }
  } catch (_) {}
  return _getOrCreateLocalP2pSecretB64Url(famCode).replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
}

async function renderFamilyQrCode() {
  const reqSeq = ++_familyQrReqSeq;
  const famCode = state.familyId || 'familia_juan';
  const devName = state.activeDeviceId || 'Hijo';

  // Actualizar textos de código de familia en ambas sub-pestañas
  const textCode = document.getElementById('inviteFamilyCodeText');
  const stepCode = document.getElementById('inviteStepsCode');
  const childTextCode = document.getElementById('inviteChildFamilyCodeText');
  const childStepCode = document.getElementById('inviteChildStepsCode');
  const childShortCodeEl = document.getElementById('inviteChildShortPairCode');
  const childContainer = document.getElementById('inviteChildApkQrContainer');
  const parentContainer = document.getElementById('inviteQrCodeContainer');

  if (textCode) textCode.textContent = famCode;
  if (stepCode) stepCode.textContent = famCode;
  if (childTextCode) childTextCode.textContent = famCode;
  if (childContainer) childContainer.innerHTML = '';
  if (parentContainer) parentContainer.innerHTML = '';

  // Generar URI P2P E2E v2 sin servidor (funciona directo con v6.0.0 - v6.0.2+)
  let childApkUrl = _buildServerlessPairUri(famCode, devName, 'child');
  let parentPairUrl = _buildServerlessPairUri(famCode, `tutor_${famCode}`, 'parent');
  let isServerlessP2p = true;

  try {
    const pairRes = await fetch(
      `/api/pairing/code?target_role=child&family_id=${encodeURIComponent(famCode)}&device_id=${encodeURIComponent(devName)}`,
      { method: 'POST', credentials: 'include' }
    );
    if (reqSeq !== _familyQrReqSeq) return;
    if (pairRes.ok) {
      const pData = await pairRes.json();
      if (reqSeq !== _familyQrReqSeq) return;
      if (pData && pData.token) {
        isServerlessP2p = false;
        if (childShortCodeEl && pData.code) childShortCodeEl.textContent = pData.code;
        if (childStepCode && pData.code) childStepCode.textContent = pData.code;
        childApkUrl = `${window.location.origin}/download/tracker?family_id=${encodeURIComponent(famCode)}&device_id=${encodeURIComponent(pData.device_id || devName)}&token=${encodeURIComponent(pData.token)}&role=child&pair_code=${encodeURIComponent(pData.code || '')}`;
      }
    }
  } catch (err) {
    if (reqSeq !== _familyQrReqSeq) return;
  }

  if (isServerlessP2p) {
    window._latestChildP2pUri = childApkUrl;
    const keyTag = _extractPairKeyTag(childApkUrl, famCode);
    if (childShortCodeEl) childShortCodeEl.textContent = `P2P-${keyTag}`;
    if (childStepCode) childStepCode.textContent = 'Escanea el QR o copia el enlace P2P';
  }

  // 1. QR P2P E2E Sin Servidor para Vincular al Hijo/Menor (CorrectLevel.L = cuadros grandes fáciles de escanear)
  if (childContainer) {
    childContainer.innerHTML = '';
    try {
      if (typeof QRCode !== 'undefined') {
        new QRCode(childContainer, {
          text: childApkUrl,
          width: 185,
          height: 185,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.L
        });
      } else {
        childContainer.innerHTML = `<div class="p-3 text-xs text-slate-600 text-center">Usa el código visible inferior para vincular.</div>`;
      }
    } catch (e) {
      console.warn('QRCode error for child APK:', e);
      childContainer.innerHTML = `<div class="p-3 text-xs text-slate-600 text-center">Usa el código visible inferior para vincular.</div>`;
    }

    // Mostrar código P2P completo VISIBLE en pantalla + botones de copiar / activar
    const parentWrap = childContainer.parentElement;
    if (parentWrap) {
      const oldBar = document.getElementById('p2pV2ActionHelperBar');
      if (oldBar) oldBar.remove();
      const bar = document.createElement('div');
      bar.id = 'p2pV2ActionHelperBar';
      bar.className = 'w-full mt-2 flex flex-col gap-1.5';
      bar.innerHTML = `
        <div class="text-[10px] font-bold text-[#54483B] text-left">🔑 Código P2P completo (visible y listo para copiar):</div>
        <input id="childP2pUriVisibleInput" type="text" readonly class="w-full bg-white border border-[#D5C7B3] rounded-lg px-2.5 py-1.5 text-[10px] font-mono text-[#2C251E] select-all" />
        <button type="button" id="btnCopyChildP2pUri" class="w-full py-1.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold shadow-sm transition cursor-pointer">
          📋 Copiar código P2P del hijo
        </button>
        <button type="button" id="btnActivateParentP2pKey" class="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition cursor-pointer">
          📲 Activar clave P2P en este móvil (Tutor)
        </button>
        <div class="text-[10px] text-[#6B5E4E] text-center leading-tight">
          1) Pulsa el botón verde y pega la clave copiada en este móvil.<br/>
          2) Escanea el QR de arriba (o pega el código) en el móvil del menor.
        </div>
      `;
      parentWrap.appendChild(bar);
      const visInp = document.getElementById('childP2pUriVisibleInput');
      if (visInp) visInp.value = childApkUrl;
      const copyBtn = document.getElementById('btnCopyChildP2pUri');
      if (copyBtn) {
        copyBtn.onclick = () => {
          if (typeof safeCopyClipboardText === 'function') {
            safeCopyClipboardText(childApkUrl, '🔗 Código P2P del hijo copiado');
          }
        };
      }
      const actBtn = document.getElementById('btnActivateParentP2pKey');
      if (actBtn) {
        actBtn.onclick = async () => {
          if (typeof safeCopyClipboardText === 'function') {
            await safeCopyClipboardText(parentPairUrl, '🔑 Clave de tutor copiada: pégala en el cuadro que se abrirá ahora');
          }
          if (window.VigiaNative && typeof window.VigiaNative.openQrScanner === 'function') {
            window.VigiaNative.openQrScanner('parent');
          } else if (typeof showToast === 'function') {
            showToast('Abre el escáner/código de tutor en la app móvil para activarlo.', 'info');
          }
        };
      }
    }
  }

  // 2. QR P2P E2E para otro Tutor / Progenitor
  if (parentContainer) {
    const inviteUrl = isServerlessP2p ? parentPairUrl : `${window.location.origin}/login?family=${encodeURIComponent(famCode)}`;
    parentContainer.innerHTML = '';
    try {
      if (typeof QRCode !== 'undefined') {
        new QRCode(parentContainer, {
          text: inviteUrl,
          width: 185,
          height: 185,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.L
        });
      } else {
        parentContainer.innerHTML = `<div class="p-3 text-xs text-slate-600 text-center">Comparte el enlace de invitación inferior.</div>`;
      }
    } catch (e) {
      console.warn('QRCode library error:', e);
      parentContainer.innerHTML = `<div class="p-3 text-xs text-slate-600 text-center">Comparte el enlace de invitación inferior.</div>`;
    }
    const pWrap = parentContainer.parentElement;
    if (pWrap) {
      const oldPBar = document.getElementById('p2pV2ParentHelperBar');
      if (oldPBar) oldPBar.remove();
      const pbar = document.createElement('div');
      pbar.id = 'p2pV2ParentHelperBar';
      pbar.className = 'w-full mt-2 flex flex-col gap-1.5';
      pbar.innerHTML = `
        <div class="text-[10px] font-bold text-[#54483B] text-left">🔑 Código P2P de Tutor (visible y listo para copiar):</div>
        <input id="parentP2pUriVisibleInput" type="text" readonly class="w-full bg-white border border-[#D5C7B3] rounded-lg px-2.5 py-1.5 text-[10px] font-mono text-[#2C251E] select-all" />
        <button type="button" id="btnCopyParentP2pUri" class="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold shadow-sm transition cursor-pointer">
          📋 Copiar código P2P de tutor
        </button>
      `;
      pWrap.appendChild(pbar);
      const pvInp = document.getElementById('parentP2pUriVisibleInput');
      if (pvInp) pvInp.value = inviteUrl;
      const pvBtn = document.getElementById('btnCopyParentP2pUri');
      if (pvBtn) {
        pvBtn.onclick = () => {
          if (typeof safeCopyClipboardText === 'function') {
            safeCopyClipboardText(inviteUrl, '🔑 Código P2P de tutor copiado');
          }
        };
      }
    }
  }
}

/* =========================================================================
   PLAN Y SUSCRIPCIÓN FAMILIAR
   ========================================================================= */

async function openSubscriptionModal() {
  hapticFeedback();
  const modal = document.getElementById('subscriptionModal');
  if (!modal) return;
  modal.classList.remove('hidden');

  try {
    const res = await fetch('/api/subscription/status', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      const badge = document.getElementById('subModalStatusBadge');
      const planName = document.getElementById('subModalPlanName');
      const daysEl = document.getElementById('subModalDaysRemaining');
      const quotaEl = document.getElementById('subModalDeviceQuota');
      const benefitQuotaEl = document.getElementById('subBenefitItemQuota');

      const maxD = data.max_devices || 5;
      const usedD = data.used_devices !== undefined ? data.used_devices : 0;
      const remD = data.remaining_devices !== undefined ? data.remaining_devices : Math.max(0, maxD - usedD);

      if (quotaEl) {
        quotaEl.textContent = `${usedD} / ${maxD} vinculados (${remD} libres)`;
        quotaEl.className = usedD >= maxD
          ? 'font-extrabold text-rose-700'
          : 'font-extrabold text-[#2C251E]';
      }
      if (benefitQuotaEl) {
        benefitQuotaEl.innerHTML = `Hasta <strong>${maxD} dispositivos vinculados</strong> por cuenta (ej. padre, madre y hasta ${Math.max(1, maxD - 2)} niños o mayores)`;
      }

      if (data.tier === 'free_open') {
        if (planName) planName.textContent = window.t('sub_free_open_name', 'App en periodo de prueba (Gratis)');
        if (daysEl) daysEl.textContent = window.t('sub_lifetime', 'Gratis · Sin restricciones');
        if (badge) {
          badge.textContent = window.t('drawer_subscription_badge', '100% Gratis');
          badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black border border-emerald-300';
        }
      } else if (data.tier === 'unlimited' || data.tier === 'vip' || data.status === 'active') {
        if (planName) planName.textContent = `Plan Familiar Activo (Hasta ${maxD} Dispositivos)`;
        if (daysEl) daysEl.textContent = window.t('sub_lifetime', 'Acceso Vitalicio / Activo');
        if (badge) {
          badge.textContent = window.t('sub_badge_vip_lifetime', 'Activo');
          badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-black border border-purple-300';
        }
      } else if (data.status === 'trial') {
        if (planName) planName.textContent = `${window.t('sub_trial_name', 'Prueba Gratuita Premium')} (Hasta ${maxD} Disp.)`;
        if (daysEl) daysEl.textContent = `${data.days_remaining || 0} ${window.t('sub_days_left', 'días restantes')}`;
        if (badge) {
          badge.textContent = window.t('cp_sub_badge', 'Periodo de Prueba');
          badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black border border-amber-300';
        }
      } else {
        if (planName) planName.textContent = `${window.t('sub_standard_name', 'Plan Estándar Activo')} (Hasta ${maxD} Disp.)`;
        if (daysEl) daysEl.textContent = `${data.days_remaining || 30} ${window.t('sub_days_left', 'días restantes')}`;
      }
    }
  } catch (err) {
    console.warn('No se pudo consultar el estado de suscripción:', err);
  }
}

function launchGooglePlaySubscription() {
  hapticFeedback();
  showToast('Vigía está en periodo de prueba abierto y es 100% gratis. No necesitas suscripción.', 'success');
}

function openGooglePlaySubscriptionsManage() {
  hapticFeedback();
  showToast('Las suscripciones están desactivadas: la app es gratuita y sin restricciones.', 'success');
}

window.onGooglePlayPurchaseCompleted = async function(purchaseToken, productId, orderId) {
  try {
    const pkg = typeof getVigiaAndroidPackageName === 'function' ? getVigiaAndroidPackageName() : 'com.vigia.tracker';
    const res = await fetch('/api/billing/google-play/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        purchase_token: purchaseToken,
        subscription_id: productId || 'vigia_tracker_premium',
        package_name: pkg,
        order_id: orderId || null
      })
    });
    if (res.ok) {
      showToast('🎉 ¡Suscripción de Google Play activada con éxito!', 'success');
      openSubscriptionModal();
    } else {
      showToast('Suscripción registrada en Google Play. Sincronizando cuenta...', 'info');
    }
  } catch (err) {
    console.warn('Error verificando compra Google Play:', err);
  }
};

function closeSubscriptionModal() {
  const modal = document.getElementById('subscriptionModal');
  if (modal) modal.classList.add('hidden');
}

/* =========================================================================
   SELECTOR DE IDIOMAS
   ========================================================================= */

function openLanguageModal() {
  hapticFeedback();
  const modal = document.getElementById('languageModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  updateLanguageModalUI();
}

function closeLanguageModal() {
  const modal = document.getElementById('languageModal');
  if (modal) modal.classList.add('hidden');
}

function selectAppLanguage(langCode) {
  hapticFeedback();
  localStorage.setItem('vigia_lang', langCode);
  updateLanguageModalUI();
  if (typeof applyAppLanguage === 'function') {
    applyAppLanguage(langCode);
  }
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    renderVigiaTourStep(vigiaTourCurrentStep);
  }
  const names = { es: 'Español', en: 'English', fr: 'Français', pt: 'Português', de: 'Deutsch', it: 'Italiano' };
  showToast(`Idioma cambiado a ${names[langCode] || langCode}`, 'success');
  setTimeout(() => {
    closeLanguageModal();
  }, 500);
}

function updateLanguageModalUI() {
  const currentLang = localStorage.getItem('vigia_lang') || 'es';
  document.querySelectorAll('.lang-option-btn').forEach(btn => {
    const l = btn.getAttribute('data-lang');
    const check = btn.querySelector('.lang-check');
    if (l === currentLang) {
      btn.classList.add('ring-2', 'ring-teal-600', 'bg-[#F2EAE0]');
      btn.classList.remove('bg-[#FFFDF9]');
      if (check) check.classList.remove('hidden');
    } else {
      btn.classList.remove('ring-2', 'ring-teal-600', 'bg-[#F2EAE0]');
      btn.classList.add('bg-[#FFFDF9]');
      if (check) check.classList.add('hidden');
    }
  });
}

/* =========================================================================
   ADMINISTRACIÓN MASTER (GESTIÓN COMPLETA DE CUENTAS FAMILIARES)
   ========================================================================= */

let masterFamiliesData = [];

async function openMasterAdminModal() {
  hapticFeedback();
  const modal = document.getElementById('masterAdminModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  loadMasterMetricsAndFamilies();
}

function closeMasterAdminModal() {
  const modal = document.getElementById('masterAdminModal');
  if (modal) modal.classList.add('hidden');
}

function toggleMasterCreateFamilyForm() {
  const box = document.getElementById('masterCreateFamilyBox');
  if (box) box.classList.toggle('hidden');
}

async function loadMasterMetricsAndFamilies() {
  // Cargar KPIs
  try {
    const metRes = await fetch('/api/admin/metrics', { credentials: 'include' });
    if (metRes.ok) {
      const m = await metRes.json();
      const fEl = document.getElementById('masterKpiFamilies');
      const aEl = document.getElementById('masterKpiActive');
      const tEl = document.getElementById('masterKpiTrial');
      const dEl = document.getElementById('masterKpiDevices');
      if (fEl) fEl.textContent = m.total_families || 0;
      if (aEl) aEl.textContent = m.active_subscriptions || 0;
      if (tEl) tEl.textContent = m.trial_subscriptions || 0;
      if (dEl) dEl.textContent = `${m.devices_online || 0} / ${m.total_devices || 0}`;
    }
  } catch (err) {
    console.warn('Error cargando KPIs master:', err);
  }

  // Cargar listado de familias
  const container = document.getElementById('masterFamiliesListContainer');
  if (!container) return;
  try {
    const res = await fetch('/api/admin/families', { credentials: 'include' });
    if (!res.ok) {
      if (res.status === 403) {
        container.innerHTML = '<div class="p-6 text-center text-rose-700 font-bold">⚠️ Se requiere rol Master para administrar cuentas.</div>';
        return;
      }
      throw new Error(`HTTP ${res.status}`);
    }
    masterFamiliesData = await res.json();
    renderMasterFamiliesList(masterFamiliesData);
    populateDrawerFamilies();
  } catch (err) {
    console.error('Error cargando familias master:', err);
    container.innerHTML = '<div class="p-6 text-center text-[#6B5E4E]">Error al cargar las cuentas familiares del sistema.</div>';
  }
}

function filterMasterFamilies(query) {
  const q = (query || '').toLowerCase().trim();
  if (!q) {
    renderMasterFamiliesList(masterFamiliesData);
    return;
  }
  const filtered = masterFamiliesData.filter(f =>
    (f.name && f.name.toLowerCase().includes(q)) ||
    (f.id && f.id.toLowerCase().includes(q)) ||
    (f.users && f.users.some(u => (u.username && u.username.toLowerCase().includes(q)) || (u.email && u.email.toLowerCase().includes(q))))
  );
  renderMasterFamiliesList(filtered);
}

function renderMasterFamiliesList(families) {
  const container = document.getElementById('masterFamiliesListContainer');
  if (!container) return;

  if (!Array.isArray(families) || families.length === 0) {
    container.innerHTML = '<div class="p-6 text-center text-[#6B5E4E]">No se encontraron cuentas familiares.</div>';
    return;
  }

  container.innerHTML = '';
  families.forEach(fam => {
    const card = document.createElement('div');
    card.className = 'p-3.5 bg-[#FFFDF9] hover:bg-[#FAF7F2] border border-[#E6DDD0] rounded-xl space-y-2.5 transition shadow-sm';

    const daysLeft = fam.trial_days_remaining !== undefined && fam.trial_days_remaining !== null 
      ? fam.trial_days_remaining 
      : (fam.days_remaining !== undefined ? fam.days_remaining : 14);
    const isMasterOrUnlimited = fam.id === 'familia_juan' || fam.id === 'familia_ron' || fam.subscription_tier === 'unlimited' || fam.subscription_tier === 'vip' || fam.subscription_status === 'active';
    const isPaused = fam.subscription_status === 'canceled' || fam.subscription_status === 'paused';
    const isTrial = !isMasterOrUnlimited && (fam.subscription_status === 'trial' || daysLeft > 0);

    let statusBadge = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px]">Activa</span>';
    if (isPaused) {
      statusBadge = '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[10px]">Bloqueada / Pausada</span>';
    } else if (isMasterOrUnlimited) {
      statusBadge = '<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300 font-bold text-[10px]">VIP Activo</span>';
    } else if (isTrial) {
      statusBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[10px]">Prueba (${daysLeft}d)</span>`;
    }

    const usersCount = (fam.users && fam.users.length) || 0;
    const devsCount = (fam.devices && fam.devices.length) || 0;
    const maxDevices = fam.max_devices || 5;
    const usedDevices = fam.used_devices !== undefined ? fam.used_devices : (devsCount + usersCount);
    const isProtected = fam.id === 'familia_juan' || fam.id === 'familia_ron';
    const safeFamJs = escapeJsSingleQuote(fam.id);

    card.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E6DDD0] pb-2">
        <div class="flex items-center gap-2 min-w-0">
          <div class="w-8 h-8 rounded-lg bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
            🏠
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-extrabold text-[#2C251E] text-xs truncate">${escapeHtml(fam.name || fam.id)}</span>
              <span class="text-[10px] text-[#7A6C5B] font-mono">(${escapeHtml(fam.id)})</span>
            </div>
            <div class="text-[10px] text-[#7A6C5B]">
              👥 ${usersCount} miembros · 📱 ${usedDevices} / ${maxDevices} disp. vinculados
            </div>
          </div>
        </div>
        <div>
          ${statusBadge}
        </div>
      </div>

      <!-- Barra de Acciones Master -->
      <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
        <button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'activate_vip')" class="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 text-[10px] font-bold transition active:scale-95 cursor-pointer" title="Dar acceso vitalicio">
          💎 Activar VIP
        </button>
        <button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'add_device_slot', 1)" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold transition active:scale-95 cursor-pointer" title="Ampliar +1 dispositivo vinculado para esta cuenta familiar">
          ➕ +1 Disp. (${maxDevices})
        </button>
        <button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'extend_trial', 15)" class="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-[10px] font-bold transition active:scale-95 cursor-pointer" title="Extender +15 días de prueba">
          +15 Días
        </button>
        <button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'extend_trial', 30)" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold transition active:scale-95 cursor-pointer" title="Extender +30 días de prueba">
          +30 Días
        </button>
        ${isPaused
          ? `<button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'unpause')" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold transition active:scale-95 cursor-pointer">
              ▶️ Desbloquear
            </button>`
          : `<button type="button" onclick="executeMasterFamilyAction('${safeFamJs}', 'pause')" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold transition active:scale-95 cursor-pointer">
              ⏸️ Bloquear
            </button>`
        }
        ${!isProtected
          ? `<button type="button" onclick="executeMasterDeleteFamily('${safeFamJs}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold transition active:scale-95 cursor-pointer ml-auto">
              🗑️ Eliminar
            </button>`
          : `<span class="text-[9px] text-[#8C7E6E] ml-auto italic">Cuenta Raíz</span>`
        }
      </div>
    `;
    container.appendChild(card);
  });
}

async function executeMasterFamilyAction(familyId, action, days = 15) {
  hapticFeedback();
  try {
    const res = await fetch(`/api/admin/families/${encodeURIComponent(familyId)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ action, days })
    });
    if (res.ok) {
      const data = await res.json();
      showToast(data.message || 'Acción ejecutada correctamente', 'success');
      loadMasterMetricsAndFamilies();
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.detail || 'Error al ejecutar la acción', 'error');
    }
  } catch (e) {
    showToast('Error de red al conectar con Master API', 'error');
  }
}

async function executeMasterDeleteFamily(familyId) {
  hapticFeedback();
  if (!confirm(`¿Estás SEGURO de eliminar por completo la cuenta familiar '${familyId}'? Esta acción no se puede deshacer.`)) {
    return;
  }
  try {
    const res = await fetch(`/api/admin/families/${encodeURIComponent(familyId)}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      showToast(`Cuenta '${familyId}' eliminada`, 'success');
      loadMasterMetricsAndFamilies();
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.detail || 'Error al eliminar cuenta', 'error');
    }
  } catch (e) {
    showToast('Error de red al eliminar cuenta', 'error');
  }
}

async function handleMasterCreateFamilySubmit(e) {
  e.preventDefault();
  hapticFeedback();
  const name = document.getElementById('mCreateName').value.trim();
  const username = document.getElementById('mCreateUser').value.trim();
  const password = document.getElementById('mCreatePass').value.trim();
  const email = document.getElementById('mCreateEmail').value.trim() || null;
  const btn = document.getElementById('mCreateSubmitBtn');

  btn.disabled = true;
  btn.textContent = 'Creando...';

  try {
    const res = await fetch('/api/admin/families', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, username, password, email, trial_days: 30 })
    });
    if (res.ok) {
      showToast(`Familia '${name}' creada exitosamente`, 'success');
      toggleMasterCreateFamilyForm();
      document.getElementById('mCreateName').value = '';
      document.getElementById('mCreateUser').value = '';
      document.getElementById('mCreatePass').value = '';
      document.getElementById('mCreateEmail').value = '';
      loadMasterMetricsAndFamilies();
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.detail || 'Error al crear cuenta familiar', 'error');
    }
  } catch (e) {
    showToast('Error de red al crear cuenta', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Crear Cuenta';
  }
}

// Cerrar nuevos modales al pulsar en el backdrop
const subModalBackdrop = document.getElementById('subscriptionModal');
if (subModalBackdrop) {
  subModalBackdrop.addEventListener('click', (e) => {
    if (e.target === subModalBackdrop) closeSubscriptionModal();
  });
}

const langModalBackdrop = document.getElementById('languageModal');
if (langModalBackdrop) {
  langModalBackdrop.addEventListener('click', (e) => {
    if (e.target === langModalBackdrop) closeLanguageModal();
  });
}

const masterModalBackdrop = document.getElementById('masterAdminModal');
if (masterModalBackdrop) {
  masterModalBackdrop.addEventListener('click', (e) => {
    if (e.target === masterModalBackdrop) closeMasterAdminModal();
  });
}

/* =========================================================================
   MÓDULOS DE COMPAÑERO PC, VINCULACIÓN QR, ALERTA CAÍDA, LEGAL, GPX Y DIAGNÓSTICO
   ========================================================================= */

// 1. WEB COMPANION / CONECTAR PC
let qrPcInstance = null;

window.authorizePcQrCodeFromMobile = async function(rawCode) {
  const clean = String(rawCode || '').trim();
  if (!clean) {
    showToast('Introduce o escanea el código que aparece en la pantalla de tu ordenador', 'warning');
    return;
  }
  try {
    const res = await fetch('/api/auth/pc-qr/authorize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        code: clean,
        family_id: state.familyId || localStorage.getItem('vigia_active_family') || ''
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.status === 'authorized') {
      showToast('💻 ¡Ordenador conectado! Ya tienes el mapa abierto en la pantalla de tu PC.', 'success');
      closePcModal();
    } else if (res.status === 401) {
      showToast('Inicia sesión como tutor en el móvil para autorizar el ordenador (401).', 'error');
    } else if (res.status === 403) {
      showToast(data.detail || 'No tienes permiso para autorizar sesiones en ordenador (403).', 'error');
    } else {
      showToast(data.detail || `Error HTTP ${res.status} al validar el código en el servidor.`, 'error');
    }
  } catch (err) {
    showToast('Error de conexión al vincular con el ordenador', 'error');
  }
};

window.scanPcScreenQrFromMobile = function() {
  if (window.VigiaNative && typeof window.VigiaNative.scanPcQrCode === 'function') {
    window.VigiaNative.scanPcQrCode();
  } else {
    const codeInp = document.getElementById('pcScreenManualCodeInput');
    if (codeInp) codeInp.focus();
    showToast('Escribe los 6 números que aparecen bajo el QR en la pantalla de tu ordenador', 'info');
  }
};

window.submitPcScreenCodeFromMobile = function() {
  const codeInp = document.getElementById('pcScreenManualCodeInput');
  const val = codeInp ? codeInp.value.trim() : '';
  window.authorizePcQrCodeFromMobile(val);
};
async function openPcModal() {
  hapticFeedback();
  const modal = document.getElementById('pcModal');
  const famId = state.familyId;
  if (!famId) {
    alert('Debes iniciar sesión con tu cuenta de familia.');
    return;
  }

  // En Android Padres podemos mostrar además el diálogo nativo con enlace mágico de 1 clic si se prefiere
  const fallbackUrl = `${window.location.origin}/login?redirect=${encodeURIComponent('/?family_id=' + encodeURIComponent(famId))}`;
  const input = document.getElementById('pcUrlInput');
  const waBtn = document.getElementById('sharePcWhatsAppBtn');
  const qrBox = document.getElementById('qrcodePc');

  function applyPcUrlUi(url) {
    if (input) input.value = url;
    if (waBtn) {
      waBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent('Pulsa este enlace mágico en tu ordenador para ver tu mapa Vigía al instante (uso único, 5 min):\n' + url)}`;
    }
    if (qrBox) {
      qrBox.innerHTML = '';
      if (window.QRCode) {
        qrPcInstance = new QRCode(qrBox, {
          text: url,
          width: 140,
          height: 140,
          colorDark: '#0f172a',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
      }
    }
  }

  applyPcUrlUi(fallbackUrl);
  modal.classList.remove('hidden');

  try {
    const res = await fetch('/api/auth/pc-magic-link/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: '{}'
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.magic_url) {
        applyPcUrlUi(data.magic_url);
      }
    }
  } catch (_) {}
}

function closePcModal() {
  const modal = document.getElementById('pcModal');
  if (modal) modal.classList.add('hidden');
}

function copyPcUrl() {
  const input = document.getElementById('pcUrlInput');
  if (input) {
    input.select();
    if (typeof safeCopyClipboardText === 'function') {
      safeCopyClipboardText(input.value, '📋 Enlace de sesión en PC copiado');
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).catch(() => {});
      showToast('📋 Enlace de sesión en PC copiado', 'success');
    }
    const icon = document.getElementById('copyPcUrlIcon');
    if (icon) icon.textContent = '✓';
    setTimeout(() => { if (icon) icon.textContent = '📋'; }, 2000);
  }
}

// 2. VINCULAR DISPOSITIVO CON QR O CÓDIGO DE ENLACE (HIJO, MAYOR, TUTOR)
let qrPairInstance = null;
let qrPairDebounceTimer = null;
let currentPairTargetRole = 'child';

function setPairTargetRole(role) {
  hapticFeedback();
  currentPairTargetRole = (role === 'senior' || role === 'parent') ? role : 'child';
  const btnChild = document.getElementById('pairRoleBtnChild');
  const btnSenior = document.getElementById('pairRoleBtnSenior');
  const btnParent = document.getElementById('pairRoleBtnParent');
  const activeCls = 'py-1.5 px-2 rounded-lg bg-indigo-600 text-white shadow transition cursor-pointer flex items-center justify-center gap-1';
  const idleCls = 'py-1.5 px-2 rounded-lg text-[#54483B] hover:text-[#2C251E] transition cursor-pointer flex items-center justify-center gap-1';
  if (btnChild) btnChild.className = currentPairTargetRole === 'child' ? activeCls : idleCls;
  if (btnSenior) btnSenior.className = currentPairTargetRole === 'senior' ? activeCls : idleCls;
  if (btnParent) btnParent.className = currentPairTargetRole === 'parent' ? activeCls : idleCls;

  const devCol = document.getElementById('pairDeviceNameCol');
  const devInp = document.getElementById('pairDeviceInput');
  const devLbl = document.getElementById('pairDeviceNameLabel');
  if (currentPairTargetRole === 'parent') {
    if (devCol) devCol.classList.add('hidden');
  } else {
    if (devCol) devCol.classList.remove('hidden');
    if (devLbl) devLbl.textContent = currentPairTargetRole === 'senior' ? 'Nombre Persona Mayor' : 'Nombre del Menor';
    if (devInp && (!devInp.value || devInp.value === 'Menor' || devInp.value === 'Abuelo')) {
      devInp.value = currentPairTargetRole === 'senior' ? 'Abuelo' : (state.activeDeviceId || 'Menor');
    }
  }
  generatePairQrUrl(true);
}

function openPairDeviceModal(defaultRole = 'child') {
  hapticFeedback();
  const modal = document.getElementById('pairDeviceModal');
  if (!modal) return;
  const famInp = document.getElementById('pairFamilyInput');
  const devInp = document.getElementById('pairDeviceInput');
  if (famInp) famInp.value = state.familyId || 'familia_juan';
  if (devInp) devInp.value = state.activeDeviceId || 'Menor';
  setPairTargetRole(defaultRole);
  modal.classList.remove('hidden');
}

function closePairDeviceModal() {
  if (qrPairDebounceTimer) {
    clearTimeout(qrPairDebounceTimer);
    qrPairDebounceTimer = null;
  }
  const modal = document.getElementById('pairDeviceModal');
  if (modal) modal.classList.add('hidden');
}

function generatePairQrUrl(immediate = false) {
  if (qrPairDebounceTimer) {
    clearTimeout(qrPairDebounceTimer);
    qrPairDebounceTimer = null;
  }
  if (!immediate) {
    qrPairDebounceTimer = setTimeout(() => {
      _executeGeneratePairQrUrl();
    }, 550);
    return;
  }
  _executeGeneratePairQrUrl();
}

let _pairQrReqSeq = 0;

async function _executeGeneratePairQrUrl() {
  const reqSeq = ++_pairQrReqSeq;
  const fam = (document.getElementById('pairFamilyInput')?.value || state.familyId || 'familia_juan').trim();
  const dev = (document.getElementById('pairDeviceInput')?.value || state.activeDeviceId || (currentPairTargetRole === 'senior' ? 'Abuelo' : 'Menor')).trim();

  const quotaBanner = document.getElementById('pairDeviceQuotaBanner');
  const quotaText = document.getElementById('pairDeviceQuotaText');
  const quotaPill = document.getElementById('pairDeviceQuotaPill');
  const helperText = document.getElementById('pairQrHelperText');
  const shortCodeEl = document.getElementById('pairShortCodeDisplay');

  let token = '';
  let shortCode = '';
  let serverPairingUrl = '';
  let quotaExceededMsg = '';
  try {
    const quotaRes = await fetch(`/api/family/device-quota?family_id=${encodeURIComponent(fam)}`, { credentials: 'include' });
    if (reqSeq !== _pairQrReqSeq) return;
    if (quotaRes.ok) {
      const q = await quotaRes.json();
      if (reqSeq !== _pairQrReqSeq) return;
      const maxD = q.max_devices || 5;
      const usedD = q.used_devices !== undefined ? q.used_devices : 0;
      const remD = q.remaining_devices !== undefined ? q.remaining_devices : Math.max(0, maxD - usedD);
      if (quotaText) {
        quotaText.textContent = `${usedD} de ${maxD} dispositivos vinculados (${remD} libres)`;
      }
      if (quotaPill) {
        quotaPill.textContent = `${usedD} / ${maxD}`;
        quotaPill.className = usedD >= maxD
          ? 'px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[10px]'
          : 'px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px]';
      }
      if (quotaBanner) {
        quotaBanner.className = usedD >= maxD
          ? 'px-3 py-2 bg-rose-50 border border-rose-300 rounded-xl flex items-center justify-between gap-2 text-[11px] text-rose-900'
          : 'px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-[11px] text-[#54483B]';
      }
    }

    const pairRes = await fetch(
      `/api/pairing/code?target_role=${encodeURIComponent(currentPairTargetRole)}&family_id=${encodeURIComponent(fam)}&device_id=${encodeURIComponent(dev)}`,
      { method: 'POST', credentials: 'include' }
    );
    if (reqSeq !== _pairQrReqSeq) return;
    if (pairRes.ok) {
      const pData = await pairRes.json();
      if (reqSeq !== _pairQrReqSeq) return;
      shortCode = pData.code || '';
      token = pData.token || '';
      serverPairingUrl = pData.pairing_url || '';
    } else if (pairRes.status === 403) {
      const errData = await pairRes.json().catch(() => ({}));
      if (reqSeq !== _pairQrReqSeq) return;
      quotaExceededMsg = errData.detail || 'Límite máximo de dispositivos vinculados alcanzado en esta cuenta familiar.';
    }
  } catch (err) {
    if (reqSeq !== _pairQrReqSeq) return;
    console.warn('Error generando código de enlace y QR:', err);
  }

  const qrBox = document.getElementById('qrcodePair');
  const input = document.getElementById('pairUrlInput');
  const waBtn = document.getElementById('sharePairWhatsAppBtn');

  if (quotaExceededMsg) {
    if (qrBox) {
      qrBox.innerHTML = `
        <div class="p-3 text-center max-w-[230px] space-y-2">
          <div class="text-2xl">🔒</div>
          <div class="text-xs font-extrabold text-rose-800">Límite de dispositivos alcanzado</div>
          <div class="text-[10px] text-[#54483B] leading-snug">${escapeHtml(quotaExceededMsg)}</div>
          <button type="button" onclick="closePairDeviceModal(); openSubscriptionModal();" class="mt-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow cursor-pointer">
            ℹ️ Ver estado de dispositivos
          </button>
        </div>
      `;
    }
    if (shortCodeEl) shortCodeEl.textContent = '------';
    if (input) input.value = '';
    if (waBtn) {
      waBtn.href = '#';
      waBtn.onclick = (e) => {
        if (!waBtn.getAttribute('href') || waBtn.getAttribute('href') === '#') {
          e.preventDefault();
          showToast(quotaExceededMsg, 'warning');
        }
      };
    }
    return;
  }

  let url = serverPairingUrl;
  if (!url) {
    url = _buildServerlessPairUri(fam, dev, currentPairTargetRole);
  }

  if (shortCodeEl) {
    const keyTag = _extractPairKeyTag(url, fam);
    shortCodeEl.textContent = shortCode || `P2P-${keyTag}`;
  }
  if (input) input.value = url;

  if (waBtn) {
    const roleLabel = currentPairTargetRole === 'parent' ? 'Nuevo Tutor' : (currentPairTargetRole === 'senior' ? 'Persona Mayor' : 'Menor');
    const waMsg = `🛡️ Vinculación Vigía (${roleLabel}):\n🔢 Código de Enlace: ${shortCode || fam}\n🔗 Enlace directo:\n${url}`;
    waBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(waMsg)}`;
  }

  if (qrBox) {
    qrBox.innerHTML = '';
    if (window.QRCode) {
      qrPairInstance = new QRCode(qrBox, {
        text: url,
        width: 185,
        height: 185,
        colorDark: '#0f172a',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.L
      });
    }
  }
}

function copyPairShortCode() {
  const codeEl = document.getElementById('pairShortCodeDisplay');
  const codeTxt = (codeEl?.textContent || '').trim();
  const fullUrl = (document.getElementById('pairUrlInput')?.value || '').trim();
  const toCopy = (fullUrl && (!codeTxt || codeTxt === '------' || codeTxt.startsWith('P2P')))
    ? fullUrl
    : codeTxt;
  if (!toCopy || toCopy === '------') return;
  if (typeof safeCopyClipboardText === 'function') {
    safeCopyClipboardText(toCopy, '🔑 Código P2P completo copiado (listo para pegar)');
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(toCopy).catch(() => {});
    showToast('🔑 Código P2P completo copiado', 'success');
  }
  const icon = document.getElementById('copyPairShortCodeIcon');
  if (icon) icon.textContent = '✓';
  setTimeout(() => { if (icon) icon.textContent = '📋'; }, 2000);
}

function copyPairUrl() {
  const input = document.getElementById('pairUrlInput');
  if (input) {
    input.select();
    if (typeof safeCopyClipboardText === 'function') {
      safeCopyClipboardText(input.value, '📋 Enlace de vinculación copiado');
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).catch(() => {});
      showToast('📋 Enlace de vinculación copiado', 'success');
    }
    const icon = document.getElementById('copyPairUrlIcon');
    if (icon) icon.textContent = '✓';
    setTimeout(() => { if (icon) icon.textContent = '📋'; }, 2000);
  }
}

// 4. DECLARACIÓN LEGAL DE PATRIA POTESTAD (GATEKEEPER)
let pendingLegalDeviceId = null;

async function checkLegalTermsAccepted() {
  if (state.legalTermsAccepted) return true;
  if (typeof localStorage !== 'undefined' && localStorage.getItem('vigia_legal_accepted') === 'true') {
    state.legalTermsAccepted = true;
    return true;
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    const res = await fetch('/api/legal/status', { signal: controller.signal, credentials: 'include' });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      state.legalTermsAccepted = Boolean(data.accepted);
      if (state.legalTermsAccepted && typeof localStorage !== 'undefined') {
        localStorage.setItem('vigia_legal_accepted', 'true');
      }
      return state.legalTermsAccepted;
    }
  } catch (_) {}
  return false;
}

function openLegalGatekeeperModal(targetDev) {
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    state.legalTermsAccepted = true;
    proceedWithOpenAudioModal(targetDev);
    return;
  }
  pendingLegalDeviceId = targetDev;
  const chk = document.getElementById('acceptLegalTermsCheckbox');
  if (chk) chk.checked = false;
  const btn = document.getElementById('confirmLegalTermsBtn');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('opacity-50', 'cursor-not-allowed');
  }
  const modal = document.getElementById('legalGatekeeperModal');
  if (modal) modal.classList.remove('hidden');
}

function closeLegalGatekeeperModal() {
  const modal = document.getElementById('legalGatekeeperModal');
  if (modal) modal.classList.add('hidden');
  pendingLegalDeviceId = null;
}

function toggleConfirmLegalBtn(checked) {
  const btn = document.getElementById('confirmLegalTermsBtn');
  if (!btn) return;
  btn.disabled = !checked;
  if (checked) {
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
  } else {
    btn.classList.add('opacity-50', 'cursor-not-allowed');
  }
}

async function acceptLegalTerms() {
  const btn = document.getElementById('confirmLegalTermsBtn');
  try {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Registrando...';
    }
    const res = await fetch('/api/legal/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include'
    });
    if (!res.ok) throw new Error('Error ' + res.status);
    state.legalTermsAccepted = true;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('vigia_legal_accepted', 'true');
    }
    closeLegalGatekeeperModal();
    showToast('⚖️ Declaración legal de patria potestad registrada correctamente', 'success');
    if (pendingLegalDeviceId) {
      const dev = pendingLegalDeviceId;
      pendingLegalDeviceId = null;
      proceedWithOpenAudioModal(dev);
    }
  } catch (err) {
    alert('No se pudo registrar la declaración legal: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Aceptar y Continuar';
    }
  }
}

// 5. GESTIÓN DE USUARIOS Y ACCESOS
async function openUsersModal() {
  hapticFeedback();
  const modal = document.getElementById('usersModal');
  if (!modal) return;
  const errEl = document.getElementById('newUserError');
  if (errEl) errEl.classList.add('hidden');
  modal.classList.remove('hidden');
  await loadUsersList();
}

function closeUsersModal() {
  const modal = document.getElementById('usersModal');
  if (modal) modal.classList.add('hidden');
}

async function loadUsersList() {
  const container = document.getElementById('usersListContainer');
  if (!container) return;
  container.innerHTML = '<div class="text-center text-xs text-[#8A7B6B] py-4"><span class="animate-spin inline-block mr-1">🔄</span> Cargando cuentas...</div>';
  
  try {
    const res = await fetch('/api/users', { credentials: 'include' });
    if (!res.ok) {
      container.innerHTML = `
        <div class="p-3 bg-[#FFFDF9] rounded-2xl border border-[#E6DDD0] text-xs text-[#54483B] space-y-1.5 shadow-sm">
          <div class="font-bold text-amber-800">ℹ️ Información de Acceso</div>
          <p>Para dar de alta nuevos miembros en tu familia utiliza la opción <strong>Invitar Familiar con Código QR</strong> en el menú de Cuentas.</p>
        </div>`;
      return;
    }
    const users = await res.json();
    if (!users || users.length === 0) {
      container.innerHTML = '<div class="text-center text-xs text-[#8A7B6B] py-3">No hay otros usuarios registrados</div>';
      return;
    }
    
    container.innerHTML = '';
    users.forEach(u => {
      const div = document.createElement('div');
      div.className = 'p-2.5 bg-[#FFFDF9] rounded-2xl border border-[#E6DDD0] flex items-center justify-between gap-2 text-xs shadow-sm';
      const isMaster = u.role === 'master';
      const safeNameHtml = escapeHtml(u.username || '');
      const safeNameJs = escapeJsSingleQuote(u.username || '');
      div.innerHTML = `
        <div class="flex items-center gap-2 truncate">
          <span class="text-base">${isMaster ? '👑' : '👤'}</span>
          <div class="truncate">
            <strong class="text-[#2C251E]">${safeNameHtml}</strong>
            <span class="text-[10px] ml-1 px-2 py-0.5 rounded-full font-bold ${isMaster ? 'bg-purple-100 text-purple-800 border border-purple-200' : 'bg-blue-100 text-blue-800 border border-blue-200'}">${isMaster ? 'Master' : 'Familia'}</span>
          </div>
        </div>
        <button onclick="handleDeleteUser(${Number(u.id)}, '${safeNameJs}')" class="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded-xl text-[10px] font-bold transition active:scale-95 cursor-pointer shadow-sm">
          Eliminar
        </button>
      `;
      container.appendChild(div);
    });
  } catch (err) {
    container.innerHTML = '<div class="text-center text-xs text-rose-700 py-3">Error al cargar usuarios</div>';
  }
}

async function handleCreateUser() {
  const userInp = document.getElementById('newUsernameInput');
  const passInp = document.getElementById('newPasswordInput');
  const roleInp = document.getElementById('newUserRoleSelect');
  const errEl = document.getElementById('newUserError');
  
  const username = userInp ? userInp.value.trim() : '';
  const password = passInp ? passInp.value.trim() : '';
  const role = roleInp ? roleInp.value : 'parent';
  
  if (!username || !password) {
    if (errEl) {
      errEl.textContent = 'Completa usuario y contraseña';
      errEl.classList.remove('hidden');
    }
    return;
  }
  
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        username,
        password,
        role,
        family_id: state.familyId || 'familia_juan'
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (errEl) {
        errEl.textContent = err.detail || 'Error al crear usuario';
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (userInp) userInp.value = '';
    if (passInp) passInp.value = '';
    if (errEl) errEl.classList.add('hidden');
    showToast(`✅ Usuario '${username}' creado correctamente`, 'success');
    await loadUsersList();
  } catch (e) {
    if (errEl) {
      errEl.textContent = 'Error de conexión';
      errEl.classList.remove('hidden');
    }
  }
}

async function handleDeleteUser(userId, username) {
  if (!confirm(`¿Eliminar la cuenta '${username}'?`)) return;
  try {
    const res = await fetch(`/api/users/${userId}`, { method: 'DELETE', credentials: 'include' });
    if (res.ok) {
      showToast(`Usuario '${username}' eliminado`, 'success');
      await loadUsersList();
    } else {
      showToast('No se pudo eliminar el usuario', 'warning');
    }
  } catch (_) {
    showToast('Error de conexión al eliminar usuario', 'error');
  }
}

// 6. DIAGNÓSTICO Y SERVIDOR
function openServerSettingsModal() {
  hapticFeedback();
  const modal = document.getElementById('serverSettingsModal');
  if (!modal) return;
  const srvUrl = document.getElementById('diagServerUrl');
  if (srvUrl) srvUrl.textContent = window.location.origin;
  const famEl = document.getElementById('diagActiveFamily');
  if (famEl) famEl.textContent = state.familyId || 'familia_juan';
  const wsStatus = document.getElementById('diagWsStatus');
  if (wsStatus) {
    const isConnected = state.ws && state.ws.readyState === WebSocket.OPEN;
    wsStatus.textContent = isConnected ? '🟢 Conectado' : '🟡 Reconectando';
    wsStatus.className = isConnected ? 'font-bold text-emerald-700' : 'font-bold text-amber-700';
  }
  modal.classList.remove('hidden');
  testServerPing();
}

function closeServerSettingsModal() {
  const modal = document.getElementById('serverSettingsModal');
  if (modal) modal.classList.add('hidden');
}

async function testServerPing() {
  const disp = document.getElementById('diagPingDisplay');
  if (disp) disp.textContent = 'Calculando...';
  const t0 = performance.now();
  try {
    const res = await fetch('/api/server-info', { cache: 'no-store' });
    const ms = Math.round(performance.now() - t0);
    if (disp) disp.textContent = `${ms} ms`;
  } catch (_) {
    if (disp) disp.textContent = 'Error';
  }
}

function clearAppCache() {
  if (!confirm('¿Deseas limpiar la caché local y recargar?')) return;
  localStorage.clear();
  sessionStorage.clear();
  window.location.reload();
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.onDrawerAccountsBtnClick = onDrawerAccountsBtnClick;
window.openAccountsModal = openAccountsModal;
window.closeAccountsModal = closeAccountsModal;
window.onAccountTabClick = onAccountTabClick;
window.switchAccountTab = switchAccountTab;
window.fetchFamilyMembers = fetchFamilyMembers;
window.handleAccountPasswordSubmit = handleAccountPasswordSubmit;
window.openChildSettingsModal = openChildSettingsModal;
window.closeChildSettingsModal = closeChildSettingsModal;
window.onChildSettingsDeviceChange = onChildSettingsDeviceChange;
window.onChildSettingsNameInput = onChildSettingsNameInput;
window.applyLocalDeviceRename = applyLocalDeviceRename;
window.syncRoleSpecificSpecialMenu = syncRoleSpecificSpecialMenu;
window.loadChildSettings = loadChildSettings;
window.selectQuickAvatar = selectQuickAvatar;
window.updateChildAvatarPreview = updateChildAvatarPreview;
window.handleChildAvatarPhotoUpload = handleChildAvatarPhotoUpload;
window.clearChildAvatarPhoto = clearChildAvatarPhoto;
window.updateChildAgeBadge = updateChildAgeBadge;
window.toggleChildPinVisibility = toggleChildPinVisibility;
window.resetChildPinToDefault = resetChildPinToDefault;
window.handleChildSettingsSubmit = handleChildSettingsSubmit;
window.switchChildSettingsTab = switchChildSettingsTab;
window.loadChildHistoryForSelectedDate = loadChildHistoryForSelectedDate;
window.setChildHistoryPresetDate = setChildHistoryPresetDate;
window.showChildHistoryOn3DMap = showChildHistoryOn3DMap;
window.switchInviteSubtab = switchInviteSubtab;
window.copyChildApkDownloadLink = copyChildApkDownloadLink;
window.shareChildApkWhatsapp = shareChildApkWhatsapp;
window.copyInviteShortPairCode = copyInviteShortPairCode;
window.copyInviteFamilyCode = copyInviteFamilyCode;
window.shareFamilyInviteLink = shareFamilyInviteLink;
window.renderFamilyQrCode = renderFamilyQrCode;
window.openSubscriptionModal = openSubscriptionModal;
window.launchGooglePlaySubscription = launchGooglePlaySubscription;
window.openGooglePlaySubscriptionsManage = openGooglePlaySubscriptionsManage;
window.closeSubscriptionModal = closeSubscriptionModal;
window.openLanguageModal = openLanguageModal;
window.closeLanguageModal = closeLanguageModal;
window.selectAppLanguage = selectAppLanguage;
window.updateLanguageModalUI = updateLanguageModalUI;
window.openMasterAdminModal = openMasterAdminModal;
window.closeMasterAdminModal = closeMasterAdminModal;
window.toggleMasterCreateFamilyForm = toggleMasterCreateFamilyForm;
window.loadMasterMetricsAndFamilies = loadMasterMetricsAndFamilies;
window.filterMasterFamilies = filterMasterFamilies;
window.renderMasterFamiliesList = renderMasterFamiliesList;
window.executeMasterFamilyAction = executeMasterFamilyAction;
window.executeMasterDeleteFamily = executeMasterDeleteFamily;
window.handleMasterCreateFamilySubmit = handleMasterCreateFamilySubmit;
window.openPcModal = openPcModal;
window.closePcModal = closePcModal;
window.copyPcUrl = copyPcUrl;
window.setPairTargetRole = setPairTargetRole;
window.openPairDeviceModal = openPairDeviceModal;
window.closePairDeviceModal = closePairDeviceModal;
window.generatePairQrUrl = generatePairQrUrl;
window._executeGeneratePairQrUrl = _executeGeneratePairQrUrl;
window.copyPairShortCode = copyPairShortCode;
window.copyPairUrl = copyPairUrl;
window.checkLegalTermsAccepted = checkLegalTermsAccepted;
window.openLegalGatekeeperModal = openLegalGatekeeperModal;
window.closeLegalGatekeeperModal = closeLegalGatekeeperModal;
window.toggleConfirmLegalBtn = toggleConfirmLegalBtn;
window.acceptLegalTerms = acceptLegalTerms;
window.openUsersModal = openUsersModal;
window.closeUsersModal = closeUsersModal;
window.loadUsersList = loadUsersList;
window.handleCreateUser = handleCreateUser;
window.handleDeleteUser = handleDeleteUser;
Object.defineProperty(window, 'activeChildSettingsDevId', {
  get: () => activeChildSettingsDevId,
  set: (v) => { activeChildSettingsDevId = v; },
  configurable: true
});
window.openServerSettingsModal = openServerSettingsModal;
window.closeServerSettingsModal = closeServerSettingsModal;
window.testServerPing = testServerPing;
window.clearAppCache = clearAppCache;
