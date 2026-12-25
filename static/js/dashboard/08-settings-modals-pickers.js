/* =========================================================================
   CONTROLADOR DEL MENÚ DE AJUSTES LATERAL (DRAWER)
   ========================================================================= */
function openSettingsDrawer() {
  hapticFeedback();
  updateEagleGuideVisibility();
  populateDrawerFamilies();
  const drawer = document.getElementById('settingsDrawer');
  const backdrop = document.getElementById('settingsDrawerBackdrop');
  const isTour = typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive;
  if (drawer && backdrop) {
    drawer.classList.remove('-translate-x-full');
    if (isTour) {
      drawer.classList.add('z-[10025]');
      backdrop.classList.add('opacity-0', 'pointer-events-none');
      backdrop.classList.remove('z-50');
    } else {
      drawer.classList.remove('z-[10025]');
      backdrop.classList.remove('opacity-0', 'pointer-events-none');
      backdrop.classList.add('z-50');
    }
  }
  // Reacción interactiva del Modo Presentación con Avatar al abrir el menú
  if (isTour && vigiaTourCurrentStep === 1) {
    setTimeout(() => {
      goToVigiaTourStep(2);
    }, 320);
  } else if (isTour) {
    setTimeout(() => {
      if (typeof updateTourSpotlightPosition === 'function') scheduleTourSpotlightUpdate();
    }, 100);
    setTimeout(() => {
      if (typeof updateTourSpotlightPosition === 'function') scheduleTourSpotlightUpdate();
    }, 320);
  }
}

function closeSettingsDrawer() {
  const drawer = document.getElementById('settingsDrawer');
  const backdrop = document.getElementById('settingsDrawerBackdrop');
  if (drawer && backdrop) {
    drawer.classList.add('-translate-x-full');
    drawer.classList.remove('z-[10025]');
    backdrop.classList.add('opacity-0', 'pointer-events-none');
    backdrop.classList.add('z-50');
  }
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    setTimeout(() => {
      if (typeof updateTourSpotlightPosition === 'function') scheduleTourSpotlightUpdate();
    }, 300);
  }
}

function applyMasterRoleVisibility() {
  const isMaster = Boolean(state.currentUser && state.currentUser.role === 'master');
  // Privacidad estricta: el selector para cambiar de familia desde la app permanece SIEMPRE oculto (incluso para Master)
  const famSec = document.getElementById('drawerFamilySection');
  if (famSec) {
    famSec.classList.add('hidden');
    famSec.style.display = 'none';
  }
  const masterBtn = document.getElementById('drawerMasterAdminBtn');
  if (masterBtn) {
    if (isMaster) {
      masterBtn.classList.remove('hidden');
      masterBtn.style.display = 'flex';
    } else {
      masterBtn.classList.add('hidden');
      masterBtn.style.display = 'none';
    }
  }
  const cpMasterCard = document.getElementById('cpCardMaster');
  if (cpMasterCard) {
    if (isMaster) {
      cpMasterCard.classList.remove('hidden');
      cpMasterCard.style.display = 'block';
    } else {
      cpMasterCard.classList.add('hidden');
      cpMasterCard.style.display = 'none';
    }
  }
}

async function populateDrawerFamilies() {
  applyMasterRoleVisibility();
  // Aislamiento estricto: ninguna cuenta (tampoco Master) lista ni cambia a otras familias desde el panel lateral de la app
  const sel = document.getElementById('drawerFamilySelect');
  if (sel) {
    sel.innerHTML = '';
    sel.disabled = true;
  }
}

async function onDrawerFamilyChange(familyId) {
  // Bloqueado estrictamente: nunca permitir cambiar de familia desde el panel lateral
  const sel = document.getElementById('drawerFamilySelect');
  if (sel && state.familyId) {
    sel.value = state.familyId;
  }
  if (familyId && state.familyId && familyId !== state.familyId) {
    showToast('🔒 Por privacidad, no es posible cambiar a otra familia desde la app.', 'warning');
  }
}

function onDrawerRoutesBtnClick() {
  closeSettingsDrawer();
  openRoutesPickerModal('safe');
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (vigiaTourCurrentStep <= 2) {
      goToVigiaTourStep(3, true);
    }
  }
}

function onDrawerGeofencesBtnClick() {
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 11) {
    goToVigiaTourStep(12, true);
    return;
  }
  closeSettingsDrawer();
  openGeofencesMenu(true);
}

const backdropEl = document.getElementById('settingsDrawerBackdrop');
if (backdropEl) {
  backdropEl.addEventListener('click', closeSettingsDrawer);
}

/* =========================================================================
   CONTROLADORES Y LÓGICA DE LOS NUEVOS MENÚS Y MODALES
   ========================================================================= */

// 1. ZONAS SEGURAS Y GEOCERCAS
function openGeofencesMenu(forceRenderList = false) {
  const routesModal = document.getElementById('routesPickerModal');
  if (routesModal && !routesModal.classList.contains('hidden')) {
    closeRoutesPickerModal();
    routesModal.classList.add('hidden');
  }
  const drawer = document.getElementById('settingsDrawer');
  if (drawer && !drawer.classList.contains('-translate-x-full')) {
    closeSettingsDrawer();
  }
  const modal = document.getElementById('geofencesMenuModal');
  if (modal) {
    const wasHidden = modal.classList.contains('hidden');
    if (wasHidden) {
      hapticFeedback();
      modal.classList.remove('hidden');
    }
    if (wasHidden || forceRenderList) {
      try {
        renderGeofencesModalList();
      } catch (err) {
        console.warn('Error in renderGeofencesModalList:', err);
      }
    }
  }
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && typeof _vigiaTourRenderingStep !== 'undefined' && !_vigiaTourRenderingStep) {
    if (vigiaTourCurrentStep <= 11) {
      goToVigiaTourStep(12, true);
    }
  }
}

function closeGeofencesMenu() {
  const modal = document.getElementById('geofencesMenuModal');
  if (modal) modal.classList.add('hidden');
  cancelGeofenceForm();
  clearPickerPreview();
  if (typeof updateTourSpotlightPosition === 'function') scheduleTourSpotlightUpdate();
}

state.geofenceShapeType = 'circle'; // 'circle' o 'polygon'
window._tempPolygonPoints = [];

function selectGeofenceShape(shape, fromUserClick = false) {
  if (fromUserClick) hapticFeedback();
  state.geofenceShapeType = shape;
  const btnCircle = document.getElementById('btnShapeCircle');
  const btnPolygon = document.getElementById('btnShapePolygon');
  const circleControls = document.getElementById('geofenceCircleControls');
  const polygonControls = document.getElementById('geofencePolygonControls');

  if (shape === 'polygon') {
    if (btnPolygon) {
      btnPolygon.className = 'py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-purple-600 text-white border border-purple-400 shadow-sm cursor-pointer';
    }
    if (btnCircle) {
      btnCircle.className = 'py-1.5 px-2.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 bg-[#FAF7F2] text-[#6B5E4E] hover:text-[#2C251E] border border-[#D5C7B3] cursor-pointer';
    }
    if (circleControls) circleControls.classList.add('hidden');
    if (polygonControls) polygonControls.classList.remove('hidden');
    clearPickerPreview();
    updatePolygonMapPreview();
  } else {
    if (btnCircle) {
      btnCircle.className = 'py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-emerald-600 text-white border border-emerald-400 shadow-sm cursor-pointer';
    }
    if (btnPolygon) {
      btnPolygon.className = 'py-1.5 px-2.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 bg-[#FAF7F2] text-[#6B5E4E] hover:text-[#2C251E] border border-[#D5C7B3] cursor-pointer';
    }
    if (circleControls) circleControls.classList.remove('hidden');
    if (polygonControls) polygonControls.classList.add('hidden');
    clearPolygonPreviewLayer();
    if (window._tempGfCoords) {
      updatePickerCirclePreview(window._tempGfCoords);
    }
  }

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && fromUserClick) {
    const fromStep = vigiaTourCurrentStep;
    if (fromStep <= 13) {
      goToVigiaTourStep(14, true);
    } else if (shape === 'polygon' && fromStep <= 16) {
      goToVigiaTourStep(17, true);
    }
  }
}

function setGeofenceRadiusPreset(val) {
  hapticFeedback();
  const inp = document.getElementById('newGeofenceRadiusInput');
  const valEl = document.getElementById('newGeofenceRadiusVal');
  if (inp) inp.value = val;
  if (valEl) valEl.textContent = val + ' m';
  onPickerRadiusOrColorChange();
}

function cancelGeofenceForm() {
  state.editingGeofenceId = null;
  const box = document.getElementById('newGeofenceFormBox');
  if (box) box.classList.add('hidden');
  const btnNew = document.getElementById('btnToggleNewGeofenceForm');
  if (btnNew) btnNew.classList.remove('hidden');

  const titleEl = document.getElementById('newGeofenceFormTitle');
  if (titleEl) titleEl.textContent = '➕ Crear Nueva Zona Segura';
  const btnLabel = document.getElementById('btnSubmitCreateGeofenceLabel');
  if (btnLabel) btnLabel.textContent = 'Guardar Zona';

  const nameInp = document.getElementById('newGeofenceNameInput');
  if (nameInp) nameInp.value = '';
  const notifyEnterInp = document.getElementById('newGeofenceNotifyEnterInput');
  if (notifyEnterInp) notifyEnterInp.checked = true;
  const notifyExitInp = document.getElementById('newGeofenceNotifyExitInput');
  if (notifyExitInp) notifyExitInp.checked = true;

  window._tempGfCoords = null;
  window._tempPolygonPoints = [];
  clearPickerPreview();
  clearGeofencePolygonPoints();

  state.isPickingGeofencePoint = false;
  state.isDrawingGeofencePolygon = false;
  try { map.off('click', onMapClickPickPoint); } catch (_) {}
  try { map.off('click', onMapClickDrawPolygon); } catch (_) {}

  const polyBanner = document.getElementById('geofencePolygonDrawBanner');
  if (polyBanner) polyBanner.classList.add('hidden');

  // Solo limpiar el banner de punto y el cursor si NO estamos eligiendo un punto de ruta (origen/destino)
  const isRoutePicking = state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest';
  if (!isRoutePicking) {
    state.pickerMode = null;
    const gfBanner = document.getElementById('mapPointPickerBanner');
    if (gfBanner) gfBanner.classList.add('hidden');
    const confirmRow = document.getElementById('mapPointPickerConfirmRow');
    if (confirmRow) confirmRow.classList.add('hidden');
    try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}
  }

  const coordsStatus = document.getElementById('newGeofenceCoordsStatus');
  if (coordsStatus) {
    coordsStatus.textContent = 'Sin seleccionar';
    coordsStatus.className = 'text-[10px] font-mono text-[#8A7B6B] font-semibold';
  }
  const pickBtnLabel = document.getElementById('btnPickPointLabel');
  if (pickBtnLabel) pickBtnLabel.textContent = 'Elegir un punto del mapa';

  const errEl = document.getElementById('newGeofenceError');
  if (errEl) errEl.classList.add('hidden');
}

function openEditGeofence(id) {
  hapticFeedback();
  const gf = state.geofences.get(id);
  if (!gf) return;

  state.editingGeofenceId = id;

  const box = document.getElementById('newGeofenceFormBox');
  if (box) box.classList.remove('hidden');

  const titleEl = document.getElementById('newGeofenceFormTitle');
  if (titleEl) {
    titleEl.innerHTML = `✏️ Modificar Zona: <span class="text-amber-700 font-extrabold">${escapeHtml(gf.name)}</span>`;
  }

  const btnLabel = document.getElementById('btnSubmitCreateGeofenceLabel');
  if (btnLabel) btnLabel.textContent = 'Guardar Cambios';

  const nameInp = document.getElementById('newGeofenceNameInput');
  if (nameInp) nameInp.value = gf.name || '';

  const shape = gf.shape_type === 'polygon' ? 'polygon' : 'circle';
  selectGeofenceShape(shape);

  if (shape === 'circle') {
    const rad = Math.round(gf.radius_meters || 150);
    const radInp = document.getElementById('newGeofenceRadiusInput');
    const radVal = document.getElementById('newGeofenceRadiusVal');
    if (radInp) radInp.value = rad;
    if (radVal) radVal.textContent = rad + ' m';

    const colorInp = document.getElementById('newGeofenceColorInput');
    if (colorInp) {
      if (gf.color) colorInp.value = gf.color;
      else if (gf.zone_type === 'danger') colorInp.value = '#ef4444';
      else colorInp.value = '#10b981';
    }

    window._tempGfCoords = [gf.longitude, gf.latitude];
    const coordsStatus = document.getElementById('newGeofenceCoordsStatus');
    if (coordsStatus) {
      coordsStatus.textContent = `📍 ${gf.latitude.toFixed(5)}, ${gf.longitude.toFixed(5)}`;
      coordsStatus.className = 'text-[10px] font-mono text-emerald-700 font-bold';
    }
    const pickBtnLabel = document.getElementById('btnPickPointLabel');
    if (pickBtnLabel) pickBtnLabel.textContent = 'Mover sitio en el mapa';
  } else {
    const polyColorInp = document.getElementById('newGeofencePolygonColorInput');
    if (polyColorInp && gf.color) polyColorInp.value = gf.color;

    let pts = [];
    if (gf.polygon_json) {
      try {
        const raw = typeof gf.polygon_json === 'string' ? JSON.parse(gf.polygon_json) : gf.polygon_json;
        if (Array.isArray(raw)) {
          pts = raw.map(p => [Number(p[1]), Number(p[0])]);
        }
      } catch (_) {}
    }
    window._tempPolygonPoints = pts;
    const badge = document.getElementById('newGeofencePolygonBadge');
    if (badge) badge.textContent = `${pts.length} puntos cargados`;
    const btnDrawText = document.getElementById('btnDrawGeofencePolygonText');
    if (btnDrawText) btnDrawText.textContent = 'Redibujar puntos en el mapa';
    const btnClear = document.getElementById('btnClearGeofencePolygon');
    if (btnClear && pts.length > 0) btnClear.classList.remove('hidden');
  }

  const notifyEnterInp = document.getElementById('newGeofenceNotifyEnterInput');
  const notifyExitInp = document.getElementById('newGeofenceNotifyExitInput');
  if (notifyEnterInp) notifyEnterInp.checked = (gf.notify_on_enter !== false);
  if (notifyExitInp) notifyExitInp.checked = (gf.notify_on_exit !== false);

  const errEl = document.getElementById('newGeofenceError');
  if (errEl) errEl.classList.add('hidden');

  box.scrollIntoView({ behavior: 'auto', block: 'nearest' });
}

function toggleNewGeofenceForm() {
  const box = document.getElementById('newGeofenceFormBox');
  if (!box) return;
  const willShow = box.classList.contains('hidden') || state.editingGeofenceId !== null;
  if (willShow) {
    cancelGeofenceForm();
    box.classList.remove('hidden');
    const btnNew = document.getElementById('btnToggleNewGeofenceForm');
    if (btnNew) btnNew.classList.add('hidden');
    if (!window._tempGfCoords) {
      const center = map.getCenter();
      window._tempGfCoords = [center.lng, center.lat];
    }
    const coordsStatus = document.getElementById('newGeofenceCoordsStatus');
    if (coordsStatus && window._tempGfCoords) {
      coordsStatus.textContent = `📍 ${window._tempGfCoords[1].toFixed(5)}, ${window._tempGfCoords[0].toFixed(5)}`;
      coordsStatus.className = 'text-[10px] font-mono text-emerald-700 font-bold';
    }

    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
      if (vigiaTourCurrentStep <= 12) {
        goToVigiaTourStep(13, true);
      }
    }
  } else {
    cancelGeofenceForm();
  }
}

// =========================================================================
// DIBUJO INTERACTIVO DE FORMAS POLIGONALES (PUNTOS IRREGULARES)
// =========================================================================
function startDrawingGeofencePolygonOnMap() {
  hapticFeedback();
  cancelPickingGeofencePoint(false);
  state.isDrawingGeofencePolygon = true;

  // Ocultar modal para ver el mapa 3D completo
  const modal = document.getElementById('geofencesMenuModal');
  if (modal) modal.classList.add('hidden');

  const drawer = document.getElementById('settingsDrawer');
  if (drawer && !drawer.classList.contains('-translate-x-full')) {
    closeSettingsDrawer();
  }

  // Mostrar banner de instrucción
  const banner = document.getElementById('geofencePolygonDrawBanner');
  if (banner) banner.classList.remove('hidden');

  map.getCanvas().style.cursor = 'crosshair';
  try { map.off('click', onMapClickDrawPolygon); } catch (_) {}
  map.on('click', onMapClickDrawPolygon);

  window._tempPolygonPoints = window._tempPolygonPoints || [];
  updatePolygonMapPreview();
  updatePolygonDrawBannerState();

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 17) {
    goToVigiaTourStep(18, true);
  } else if (typeof scheduleTourSpotlightUpdate === 'function') {
    scheduleTourSpotlightUpdate();
  }
}

function onMapClickDrawPolygon(e) {
  if (!state.isDrawingGeofencePolygon) return;
  hapticFeedback();
  const pt = [Number(e.lngLat.lng.toFixed(6)), Number(e.lngLat.lat.toFixed(6))];
  window._tempPolygonPoints.push(pt);
  updatePolygonMapPreview();
  updatePolygonDrawBannerState();
}

function undoGeofencePolygonPoint() {
  hapticFeedback();
  if (window._tempPolygonPoints && window._tempPolygonPoints.length > 0) {
    window._tempPolygonPoints.pop();
    updatePolygonMapPreview();
    updatePolygonDrawBannerState();
  }
}

function updatePolygonDrawBannerState() {
  const count = window._tempPolygonPoints ? window._tempPolygonPoints.length : 0;
  const countEl = document.getElementById('geofencePolygonPointsCount');
  const countBtnEl = document.getElementById('btnFinishPolygonCount');
  const finishBtn = document.getElementById('btnFinishGeofencePolygon');
  const subtitle = document.getElementById('geofencePolygonDrawSubtitle');

  if (countEl) countEl.textContent = `${count} punto${count === 1 ? '' : 's'}`;
  if (countBtnEl) countBtnEl.textContent = count;

  if (subtitle) {
    if (count === 0) {
      subtitle.textContent = 'Toca el mapa para colocar el primer vértice';
    } else if (count < 3) {
      subtitle.textContent = `Faltan ${3 - count} punto${3 - count === 1 ? '' : 's'} para cerrar la zona (mínimo 3)`;
    } else {
      subtitle.textContent = '¡Área válida! Puedes añadir más puntos o pulsar Listo';
    }
  }

  if (finishBtn) {
    if (count >= 3) {
      finishBtn.disabled = false;
      finishBtn.classList.remove('opacity-50', 'cursor-not-allowed');
    } else {
      finishBtn.disabled = true;
      finishBtn.classList.add('opacity-50', 'cursor-not-allowed');
    }
  }

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && typeof scheduleTourSpotlightUpdate === 'function') {
    scheduleTourSpotlightUpdate();
  }
}

function finishDrawingGeofencePolygonOnMap() {
  if (!window._tempPolygonPoints || window._tempPolygonPoints.length < 3) {
    alert('Debes marcar al menos 3 vértices para formar una zona poligonal.');
    return;
  }
  hapticFeedback();
  state.isDrawingGeofencePolygon = false;
  map.off('click', onMapClickDrawPolygon);
  map.getCanvas().style.cursor = '';

  const banner = document.getElementById('geofencePolygonDrawBanner');
  if (banner) banner.classList.add('hidden');

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) pointer.classList.add('hidden');
  if (typeof setTourHighlight === 'function') setTourHighlight(null);

  const modal = document.getElementById('geofencesMenuModal');
  if (modal) modal.classList.remove('hidden');

  const box = document.getElementById('newGeofenceFormBox');
  if (box) box.classList.remove('hidden');

  const badge = document.getElementById('newGeofencePolygonBadge');
  if (badge) {
    badge.textContent = `✅ ${window._tempPolygonPoints.length} vértices marcados`;
    badge.className = 'text-[10px] font-mono text-purple-700 font-bold';
  }

  const btnClear = document.getElementById('btnClearGeofencePolygon');
  if (btnClear) btnClear.classList.remove('hidden');

  const btnDrawText = document.getElementById('btnDrawGeofencePolygonText');
  if (btnDrawText) btnDrawText.textContent = 'Redibujar puntos en el mapa';

  const err = document.getElementById('newGeofenceError');
  if (err) err.classList.add('hidden');

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 18) {
    goToVigiaTourStep(19, true);
  }
}

function cancelDrawingGeofencePolygonOnMap(reopenModal = true) {
  hapticFeedback();
  const wasDrawing = state.isDrawingGeofencePolygon;
  state.isDrawingGeofencePolygon = false;
  try { map.off('click', onMapClickDrawPolygon); } catch (_) {}
  try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}

  const banner = document.getElementById('geofencePolygonDrawBanner');
  if (banner) banner.classList.add('hidden');

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) pointer.classList.add('hidden');
  if (typeof setTourHighlight === 'function') setTourHighlight(null);

  if (reopenModal && wasDrawing) {
    const modal = document.getElementById('geofencesMenuModal');
    if (modal) modal.classList.remove('hidden');

    const box = document.getElementById('newGeofenceFormBox');
    if (box) box.classList.remove('hidden');
  }

  // Si no teníamos puntos confirmados, limpiamos la preview
  if (!window._tempPolygonPoints || window._tempPolygonPoints.length < 3) {
    try { clearPolygonPreviewLayer(); } catch (_) {}
  }
}

function clearGeofencePolygonPoints() {
  hapticFeedback();
  window._tempPolygonPoints = [];
  clearPolygonPreviewLayer();

  const badge = document.getElementById('newGeofencePolygonBadge');
  if (badge) {
    badge.textContent = '0 puntos marcados';
    badge.className = 'text-[10px] font-mono text-[#8A7B6B] font-semibold';
  }

  const btnClear = document.getElementById('btnClearGeofencePolygon');
  if (btnClear) btnClear.classList.add('hidden');

  const btnDrawText = document.getElementById('btnDrawGeofencePolygonText');
  if (btnDrawText) btnDrawText.textContent = 'Marcar puntos en el mapa';
}

function renderPolygonScreenSvgOverlay() {
  if (!map) return;
  const pts = window._tempPolygonPoints || [];
  const container = typeof map.getContainer === 'function' ? map.getContainer() : null;
  if (!container) return;

  let svg = document.getElementById('polygonPreviewSvgOverlay');
  if (pts.length < 2) {
    if (svg) svg.innerHTML = '';
    return;
  }

  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'polygonPreviewSvgOverlay';
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5';
    container.appendChild(svg);
  }

  const colorInp = document.getElementById('newGeofencePolygonColorInput');
  const color = colorInp ? colorInp.value : '#8b5cf6';
  const isDanger = color === '#ef4444';
  const strokeColor = isDanger ? '#f87171' : color;
  const fillOpacity = isDanger ? '0.32' : '0.24';

  const screenPts = pts.map(p => {
    try {
      const sp = map.project([p[0], p[1]]);
      return `${sp.x.toFixed(1)},${sp.y.toFixed(1)}`;
    } catch (_) {
      return null;
    }
  }).filter(Boolean);

  if (screenPts.length < 2) {
    svg.innerHTML = '';
    return;
  }

  const pointsAttr = screenPts.join(' ');
  if (screenPts.length >= 3) {
    svg.innerHTML = `
      <polygon points="${pointsAttr}" fill="${color}" fill-opacity="${fillOpacity}" stroke="${strokeColor}" stroke-width="3" stroke-dasharray="8,5" stroke-linejoin="round" />
    `;
  } else {
    svg.innerHTML = `
      <polyline points="${pointsAttr}" fill="none" stroke="${strokeColor}" stroke-width="3" stroke-dasharray="8,5" stroke-linecap="round" />
    `;
  }
}

function updatePolygonMapPreview() {
  if (!map) return;

  const pts = window._tempPolygonPoints || [];
  const colorInp = document.getElementById('newGeofencePolygonColorInput');
  const color = colorInp ? colorInp.value : '#8b5cf6';
  const isDanger = color === '#ef4444';

  const sourceId = 'source-gf-polygon-preview';
  const fillLayerId = 'layer-gf-polygon-fill';
  const lineLayerId = 'layer-gf-polygon-line';
  const pointsLayerId = 'layer-gf-polygon-pts';

  if (pts.length === 0) {
    clearPolygonPreviewLayer();
    return;
  }

  // 1. Marcadores DOM numerados (siempre visibles al instante sobre los edificios 3D)
  if (state.polygonPreviewMarkers && state.polygonPreviewMarkers.length) {
    state.polygonPreviewMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
  }
  state.polygonPreviewMarkers = [];

  pts.forEach((p, idx) => {
    const pinEl = document.createElement('div');
    pinEl.className = 'pointer-events-none select-none flex flex-col items-center';
    pinEl.innerHTML = `
      <div style="width:26px;height:26px;border-radius:9999px;background:#ffffff;border:3px solid ${isDanger ? '#ef4444' : color};box-shadow:0 4px 12px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:${isDanger ? '#b91c1c' : '#4c1d95'};font-family:monospace;">
        ${idx + 1}
      </div>
    `;
    try {
      const m = new maplibregl.Marker({
        element: pinEl,
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport'
      })
      .setLngLat(p)
      .addTo(map);
      state.polygonPreviewMarkers.push(m);
    } catch (_) {}
  });

  // 2. Superposición SVG instantánea sincronizada con la cámara
  renderPolygonScreenSvgOverlay();
  if (!window._polygonSvgMoveBound) {
    window._polygonSvgMoveBound = true;
    map.on('move', renderPolygonScreenSvgOverlay);
  }

  // 3. Capas GeoJSON de MapLibre (con respaldo por si el estilo 3D aún está cargando tiles)
  try {
    const features = [];
    if (pts.length >= 3) {
      const closed = [...pts, pts[0]];
      features.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [closed] },
        properties: {}
      });
    } else if (pts.length === 2) {
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: pts },
        properties: {}
      });
    }

    pts.forEach((p, idx) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: p },
        properties: { index: idx + 1 }
      });
    });

    const geoJson = { type: 'FeatureCollection', features: features };

    if (map.getSource(sourceId)) {
      map.getSource(sourceId).setData(geoJson);
    } else {
      map.addSource(sourceId, { type: 'geojson', data: geoJson });
    }

    if (!map.getLayer(fillLayerId)) {
      map.addLayer({
        id: fillLayerId,
        type: 'fill',
        source: sourceId,
        filter: ['==', '$type', 'Polygon'],
        paint: {
          'fill-color': color,
          'fill-opacity': isDanger ? 0.35 : 0.25
        }
      });
    } else {
      try { map.setPaintProperty(fillLayerId, 'fill-color', color); } catch (_) {}
    }

    if (!map.getLayer(lineLayerId)) {
      map.addLayer({
        id: lineLayerId,
        type: 'line',
        source: sourceId,
        filter: ['in', '$type', 'Polygon', 'LineString'],
        paint: {
          'line-color': isDanger ? '#f87171' : color,
          'line-width': 3,
          'line-dasharray': [2, 1]
        }
      });
    } else {
      try { map.setPaintProperty(lineLayerId, 'line-color', isDanger ? '#f87171' : color); } catch (_) {}
    }

    if (!map.getLayer(pointsLayerId)) {
      map.addLayer({
        id: pointsLayerId,
        type: 'circle',
        source: sourceId,
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 6,
          'circle-color': '#ffffff',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': isDanger ? '#ef4444' : color
        }
      });
    } else {
      try { map.setPaintProperty(pointsLayerId, 'circle-stroke-color', isDanger ? '#ef4444' : color); } catch (_) {}
    }
  } catch (_) {}
}

function onPolygonColorChange() {
  updatePolygonMapPreview();
}

function clearPolygonPreviewLayer() {
  if (window._polygonSvgMoveBound) {
    try { if (map && map.off) map.off('move', renderPolygonScreenSvgOverlay); } catch (_) {}
    window._polygonSvgMoveBound = false;
  }
  if (state.polygonPreviewMarkers && state.polygonPreviewMarkers.length) {
    state.polygonPreviewMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
    state.polygonPreviewMarkers = [];
  }
  const svg = document.getElementById('polygonPreviewSvgOverlay');
  if (svg) svg.innerHTML = '';

  const sourceId = 'source-gf-polygon-preview';
  const fillLayerId = 'layer-gf-polygon-fill';
  const lineLayerId = 'layer-gf-polygon-line';
  const pointsLayerId = 'layer-gf-polygon-pts';
  try {
    if (map && map.getLayer && map.getLayer(pointsLayerId)) map.removeLayer(pointsLayerId);
    if (map && map.getLayer && map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
    if (map && map.getLayer && map.getLayer(fillLayerId)) map.removeLayer(fillLayerId);
    if (map && map.getSource && map.getSource(sourceId)) map.removeSource(sourceId);
  } catch (_) {}
}

function computeCircleEdgeLngLat(centerLngLat, radiusMeters, bearingRad) {
  const lng = centerLngLat[0];
  const lat = centerLngLat[1];
  const b = typeof bearingRad === 'number' && !isNaN(bearingRad) ? bearingRad : (Math.PI / 2);
  const dLat = (radiusMeters * Math.cos(b)) / 111320;
  const cosLat = Math.max(0.15, Math.cos(lat * Math.PI / 180));
  const dLng = (radiusMeters * Math.sin(b)) / (111320 * cosLat);
  return [lng + dLng, lat + dLat];
}

function applyLiveGeofencePickerRadius(newRadiusMeters, skipHandleReposition = false) {
  const clamped = Math.max(20, Math.min(2000, Math.round(Number(newRadiusMeters) || 150)));
  const radiusInp = document.getElementById('newGeofenceRadiusInput');
  if (radiusInp) radiusInp.value = String(clamped);
  const radiusVal = document.getElementById('newGeofenceRadiusVal');
  if (radiusVal) radiusVal.textContent = `${clamped} m`;
  const handleLbl = document.getElementById('pickerRadiusHandleLabel');
  if (handleLbl) handleLbl.textContent = `${clamped} m`;
  const bannerBadge = document.getElementById('mapPointPickerRadiusBadge');
  if (bannerBadge) {
    bannerBadge.textContent = `↔️ ${clamped} m`;
    if (state.isPickingGeofencePoint) bannerBadge.classList.remove('hidden');
  }
  if (window._tempGfCoords) {
    updatePickerCirclePreview(window._tempGfCoords, skipHandleReposition);
  }
}

function createOrMovePickerRadiusHandle(centerLngLat, radiusMeters, skipPosition = false) {
  if (!map || !centerLngLat || !state.isPickingGeofencePoint) return;
  if (typeof window._gfPickerRadiusBearingRad !== 'number' || isNaN(window._gfPickerRadiusBearingRad)) {
    window._gfPickerRadiusBearingRad = Math.PI / 2;
  }
  const edgeLngLat = computeCircleEdgeLngLat(centerLngLat, radiusMeters, window._gfPickerRadiusBearingRad);
  const roundedRadius = Math.round(radiusMeters);

  if (!state.pickerRadiusHandleMarker) {
    const el = document.createElement('div');
    el.className = 'picker-radius-handle flex flex-col items-center select-none cursor-ew-resize';
    el.style.touchAction = 'none';
    el.innerHTML = `
      <div class="px-2.5 py-1 rounded-full bg-emerald-600 text-white border-2 border-white shadow-2xl flex items-center gap-1 text-[11px] font-extrabold font-mono active:scale-110 transition-transform" style="box-shadow: 0 4px 14px rgba(0,0,0,0.45);">
        <span>↔️</span>
        <span id="pickerRadiusHandleLabel">${roundedRadius} m</span>
      </div>
      <div class="px-1.5 py-0.5 mt-0.5 rounded-full bg-[#FAF7F2]/95 border border-emerald-500 text-[9px] font-black text-emerald-900 shadow whitespace-nowrap">
        Arrastra el borde
      </div>
    `;

    state.pickerRadiusHandleMarker = new maplibregl.Marker({
      element: el,
      draggable: true,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat(edgeLngLat)
    .addTo(map);

    state.pickerRadiusHandleMarker.on('dragstart', () => {
      window._gfPickerPointLockedByTap = true;
      window._isDraggingRadiusEdge = true;
      hapticFeedback();
    });

    state.pickerRadiusHandleMarker.on('drag', () => {
      if (!window._tempGfCoords || !state.pickerRadiusHandleMarker) return;
      const p = state.pickerRadiusHandleMarker.getLngLat();
      const c = window._tempGfCoords;
      const dLatM = (p.lat - c[1]) * 111320;
      const dLngM = (p.lng - c[0]) * 111320 * Math.max(0.15, Math.cos(c[1] * Math.PI / 180));
      if (Math.hypot(dLatM, dLngM) > 2) {
        window._gfPickerRadiusBearingRad = Math.atan2(dLngM, dLatM);
      }
      const dist = calculateHaversineDistance(c[1], c[0], p.lat, p.lng);
      applyLiveGeofencePickerRadius(dist, true);
    });

    state.pickerRadiusHandleMarker.on('dragend', () => {
      window._isDraggingRadiusEdge = false;
      window._suppressNextGeofenceMapClickUntil = Date.now() + 350;
      const radiusInp = document.getElementById('newGeofenceRadiusInput');
      const curRadius = parseFloat(radiusInp ? radiusInp.value : 150) || 150;
      if (window._tempGfCoords) {
        createOrMovePickerRadiusHandle(window._tempGfCoords, curRadius, false);
        renderCirclePickerScreenSvgOverlay();
      }
    });
  } else {
    const lbl = document.getElementById('pickerRadiusHandleLabel');
    if (lbl) lbl.textContent = `${roundedRadius} m`;
    if (!skipPosition && !window._isDraggingRadiusEdge) {
      state.pickerRadiusHandleMarker.setLngLat(edgeLngLat);
    }
  }
}

function bindGeofenceCirclePerimeterTouchResize() {
  unbindGeofenceCirclePerimeterTouchResize();
  if (!map || typeof map.getContainer !== 'function') return;
  const container = map.getContainer();
  if (!container) return;

  const getClientXY = (ev) => {
    if (ev.touches && ev.touches.length > 0) {
      return { x: ev.touches[0].clientX, y: ev.touches[0].clientY, count: ev.touches.length };
    }
    if (ev.changedTouches && ev.changedTouches.length > 0) {
      return { x: ev.changedTouches[0].clientX, y: ev.changedTouches[0].clientY, count: ev.changedTouches.length };
    }
    return { x: ev.clientX, y: ev.clientY, count: 1 };
  };

  const onStart = (ev) => {
    if (!state.isPickingGeofencePoint || !window._tempGfCoords || window._isDraggingRadiusEdge) return;
    if (ev.touches && ev.touches.length > 1) return;
    const targetEl = ev.target;
    if (targetEl && typeof targetEl.closest === 'function') {
      if (targetEl.closest('.picker-pin') || targetEl.closest('.picker-radius-handle')) return;
    }

    const pt = getClientXY(ev);
    const rect = container.getBoundingClientRect();
    const sx = pt.x - rect.left;
    const sy = pt.y - rect.top;

    try {
      const centerSp = map.project(window._tempGfCoords);
      const pixelDistToCenter = Math.hypot(sx - centerSp.x, sy - centerSp.y);
      if (pixelDistToCenter < 26) return;

      const touchLngLat = map.unproject([sx, sy]);
      const c = window._tempGfCoords;
      const dLatM = (touchLngLat.lat - c[1]) * 111320;
      const dLngM = (touchLngLat.lng - c[0]) * 111320 * Math.max(0.15, Math.cos(c[1] * Math.PI / 180));
      const bearingRad = Math.atan2(dLngM, dLatM);

      const radiusInp = document.getElementById('newGeofenceRadiusInput');
      const curRadius = parseFloat(radiusInp ? radiusInp.value : 150) || 150;
      const borderLngLat = computeCircleEdgeLngLat(c, curRadius, bearingRad);
      const borderSp = map.project(borderLngLat);
      const pixelDistToBorder = Math.hypot(sx - borderSp.x, sy - borderSp.y);

      if (pixelDistToBorder <= 28) {
        if (ev.cancelable) ev.preventDefault();
        ev.stopPropagation();
        window._gfPickerPointLockedByTap = true;
        window._isDraggingRadiusPerimeter = true;
        window._gfPickerRadiusBearingRad = bearingRad;
        try { map.dragPan.disable(); } catch (_) {}
        hapticFeedback();
        const dist = calculateHaversineDistance(c[1], c[0], touchLngLat.lat, touchLngLat.lng);
        applyLiveGeofencePickerRadius(dist, false);
      }
    } catch (_) {}
  };

  const onMove = (ev) => {
    if (!window._isDraggingRadiusPerimeter || !state.isPickingGeofencePoint || !window._tempGfCoords) return;
    if (ev.cancelable) ev.preventDefault();
    const pt = getClientXY(ev);
    const rect = container.getBoundingClientRect();
    const sx = pt.x - rect.left;
    const sy = pt.y - rect.top;
    try {
      const touchLngLat = map.unproject([sx, sy]);
      const c = window._tempGfCoords;
      const dLatM = (touchLngLat.lat - c[1]) * 111320;
      const dLngM = (touchLngLat.lng - c[0]) * 111320 * Math.max(0.15, Math.cos(c[1] * Math.PI / 180));
      if (Math.hypot(dLatM, dLngM) > 2) {
        window._gfPickerRadiusBearingRad = Math.atan2(dLngM, dLatM);
      }
      const dist = calculateHaversineDistance(c[1], c[0], touchLngLat.lat, touchLngLat.lng);
      applyLiveGeofencePickerRadius(dist, false);
    } catch (_) {}
  };

  const onEnd = () => {
    if (!window._isDraggingRadiusPerimeter) return;
    window._isDraggingRadiusPerimeter = false;
    window._suppressNextGeofenceMapClickUntil = Date.now() + 350;
    try { if (map && map.dragPan) map.dragPan.enable(); } catch (_) {}
  };

  window._gfPerimeterResizeHandlers = { container, onStart, onMove, onEnd };
  container.addEventListener('touchstart', onStart, { passive: false, capture: true });
  container.addEventListener('mousedown', onStart, { capture: true });
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchend', onEnd);
  window.addEventListener('touchcancel', onEnd);
  window.addEventListener('mouseup', onEnd);
}

function unbindGeofenceCirclePerimeterTouchResize() {
  const h = window._gfPerimeterResizeHandlers;
  if (h) {
    try { h.container.removeEventListener('touchstart', h.onStart, { capture: true }); } catch (_) {}
    try { h.container.removeEventListener('mousedown', h.onStart, { capture: true }); } catch (_) {}
    try { window.removeEventListener('touchmove', h.onMove); } catch (_) {}
    try { window.removeEventListener('mousemove', h.onMove); } catch (_) {}
    try { window.removeEventListener('touchend', h.onEnd); } catch (_) {}
    try { window.removeEventListener('touchcancel', h.onEnd); } catch (_) {}
    try { window.removeEventListener('mouseup', h.onEnd); } catch (_) {}
    window._gfPerimeterResizeHandlers = null;
  }
  window._isDraggingRadiusPerimeter = false;
  window._isDraggingRadiusEdge = false;
  try { if (map && map.dragPan) map.dragPan.enable(); } catch (_) {}
}

function startPickingGeofencePointOnMap() {
  hapticFeedback();
  cancelDrawingGeofencePolygonOnMap(false);
  state.pickerMode = 'geofence';
  state.isPickingGeofencePoint = true;

  // Ocultar modal para ver el mapa 3D completo
  const modal = document.getElementById('geofencesMenuModal');
  if (modal) modal.classList.add('hidden');

  const drawer = document.getElementById('settingsDrawer');
  if (drawer && !drawer.classList.contains('-translate-x-full')) {
    closeSettingsDrawer();
  }

  // Mostrar banner de instrucción
  const banner = document.getElementById('mapPointPickerBanner');
  if (banner) {
    banner.classList.remove('hidden');
    const icon = document.getElementById('mapPointPickerIcon');
    if (icon) {
      icon.textContent = state.editingGeofenceId ? '✏️' : '📍';
      icon.className = 'w-8 h-8 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center text-base border border-sky-300 shrink-0';
    }
    const title = document.getElementById('mapPointPickerTitle');
    if (title) title.textContent = state.editingGeofenceId ? 'Mueve el sitio o su radio' : 'Elige el punto y estira el círculo';
    const hint = document.getElementById('mapPointPickerHint');
    if (hint) hint.textContent = 'Toca el mapa para situar el centro y arrastra el borde ↔️ para ampliar el radio';
    const confirmLabel = document.getElementById('mapPointPickerConfirmLabel');
    if (confirmLabel) confirmLabel.textContent = 'Confirmar aquí';
    const confirmSub = document.getElementById('mapPointPickerConfirmSub');
    if (confirmSub) confirmSub.textContent = 'Punto y radio seleccionados';
  }

  window._gfPickerPointLockedByTap = Boolean(state.editingGeofenceId);
  if (typeof window._gfPickerRadiusBearingRad !== 'number' || isNaN(window._gfPickerRadiusBearingRad)) {
    window._gfPickerRadiusBearingRad = Math.PI / 2;
  }

  map.getCanvas().style.cursor = 'crosshair';
  try { map.off('click', onMapClickPickPoint); } catch (_) {}
  try { map.off('move', onGeofencePickerMapMove); } catch (_) {}
  map.on('click', onMapClickPickPoint);
  map.on('move', onGeofencePickerMapMove);
  bindGeofenceCirclePerimeterTouchResize();

  // Si no hay coordenadas o quedan ocultas fuera del área libre entre banner y tour, ubicamos en el centro visible
  if (!window._tempGfCoords) {
    const center = map.getCenter();
    window._tempGfCoords = [center.lng, center.lat];
  } else if (state.editingGeofenceId) {
    try { map.flyTo({ center: window._tempGfCoords, zoom: 16, duration: 800 }); } catch (_) {}
  } else {
    try {
      const sp = map.project(window._tempGfCoords);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (sp.x < 60 || sp.x > vw - 60 || sp.y < 140 || sp.y > vh - 220) {
        const safeCenter = map.unproject([vw * 0.45, vh * 0.45]);
        window._tempGfCoords = [safeCenter.lng, safeCenter.lat];
      }
    } catch (_) {}
  }

  createOrMovePickerMarker(window._tempGfCoords);
  updatePickerCirclePreview(window._tempGfCoords);
  updatePickerBannerCoords(window._tempGfCoords);

  const confirmRow = document.getElementById('mapPointPickerConfirmRow');
  if (confirmRow) confirmRow.classList.remove('hidden');

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 14) {
    goToVigiaTourStep(15, true);
  } else if (typeof updateTourSpotlightPosition === 'function') {
    scheduleTourSpotlightUpdate();
  }
}

function onGeofencePickerMapMove() {
  if (!map || !state.isPickingGeofencePoint || !window._tempGfCoords || !state.pickerPreviewMarker) return;
  if (window._isDraggingRadiusEdge || window._isDraggingRadiusPerimeter || window._gfPickerPointLockedByTap) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const sp = map.project(window._tempGfCoords);
  const isVisible = sp && sp.x >= 55 && sp.x <= vw - 55 && sp.y >= 125 && sp.y <= vh - 135;
  if (!isVisible) {
    const safeCenter = map.unproject([vw * 0.5, vh * 0.5]);
    const newCoords = [Number(safeCenter.lng.toFixed(6)), Number(safeCenter.lat.toFixed(6))];
    window._tempGfCoords = newCoords;
    createOrMovePickerMarker(newCoords);
    updatePickerCirclePreview(newCoords);
    updatePickerBannerCoords(newCoords);
  }
}

function onMapClickPickPoint(e) {
  if (!state.isPickingGeofencePoint) return;
  if (window._isDraggingRadiusEdge || window._isDraggingRadiusPerimeter) return;
  if (window._suppressNextGeofenceMapClickUntil && Date.now() < window._suppressNextGeofenceMapClickUntil) return;
  hapticFeedback();
  window._gfPickerPointLockedByTap = true;
  const lngLat = [e.lngLat.lng, e.lngLat.lat];
  window._tempGfCoords = lngLat;

  createOrMovePickerMarker(lngLat);
  updatePickerCirclePreview(lngLat);
  updatePickerBannerCoords(lngLat);
}

function createOrMovePickerMarker(lngLat) {
  if (!state.pickerPreviewMarker) {
    const el = document.createElement('div');
    el.className = 'picker-pin relative flex flex-col items-center cursor-grab select-none active:cursor-grabbing';
    el.innerHTML = `
      <div class="relative flex items-center justify-center">
        <div class="absolute w-12 h-12 rounded-full bg-emerald-400/40 animate-ping"></div>
        <div class="w-10 h-10 rounded-full bg-[#FFFDF9] border-2 border-emerald-500 shadow-2xl flex items-center justify-center text-lg z-10">
          🎯
        </div>
      </div>
      <div class="px-2 py-0.5 mt-1 rounded-full bg-[#FAF7F2]/95 border border-emerald-400 text-[10px] font-black text-emerald-800 shadow font-mono">
        Centro
      </div>
    `;

    state.pickerPreviewMarker = new maplibregl.Marker({
      element: el,
      draggable: true,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat(lngLat)
    .addTo(map);

    state.pickerPreviewMarker.on('drag', () => {
      window._gfPickerPointLockedByTap = true;
      const p = state.pickerPreviewMarker.getLngLat();
      window._tempGfCoords = [p.lng, p.lat];
      updatePickerCirclePreview([p.lng, p.lat]);
      updatePickerBannerCoords([p.lng, p.lat]);
    });
  } else {
    state.pickerPreviewMarker.setLngLat(lngLat);
  }
}

function renderCirclePickerScreenSvgOverlay() {
  if (!map) return;
  const container = typeof map.getContainer === 'function' ? map.getContainer() : null;
  if (!container) return;

  let svg = document.getElementById('circlePickerSvgOverlay');
  if (!state.isPickingGeofencePoint || !window._tempGfCoords) {
    if (svg) svg.innerHTML = '';
    return;
  }

  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'circlePickerSvgOverlay';
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5';
    container.appendChild(svg);
  }

  const radiusInp = document.getElementById('newGeofenceRadiusInput');
  const colorInp = document.getElementById('newGeofenceColorInput');
  const radius = parseFloat(radiusInp ? radiusInp.value : 150) || 150;
  const color = colorInp ? colorInp.value : '#10b981';
  const isDanger = color === '#ef4444';
  const strokeColor = isDanger ? '#f87171' : '#10b981';
  const fillOpacity = isDanger ? '0.30' : '0.22';

  try {
    const circleGeoJson = createGeoJsonCircle(window._tempGfCoords, radius, 64);
    const ring = circleGeoJson && circleGeoJson.geometry && circleGeoJson.geometry.coordinates && circleGeoJson.geometry.coordinates[0];
    if (!ring || ring.length < 3) {
      svg.innerHTML = '';
      return;
    }
    const screenPts = ring.map(pt => {
      const sp = map.project([pt[0], pt[1]]);
      return `${sp.x.toFixed(1)},${sp.y.toFixed(1)}`;
    }).join(' ');
    const centerSp = map.project(window._tempGfCoords);
    const edgeLngLat = computeCircleEdgeLngLat(window._tempGfCoords, radius, window._gfPickerRadiusBearingRad);
    const edgeSp = map.project(edgeLngLat);
    svg.innerHTML = `
      <polygon points="${screenPts}" fill="${color}" fill-opacity="${fillOpacity}" stroke="${strokeColor}" stroke-width="3.5" stroke-dasharray="8,5" stroke-linejoin="round" />
      <line x1="${centerSp.x.toFixed(1)}" y1="${centerSp.y.toFixed(1)}" x2="${edgeSp.x.toFixed(1)}" y2="${edgeSp.y.toFixed(1)}" stroke="${strokeColor}" stroke-width="2" stroke-dasharray="4,4" opacity="0.85" />
    `;
  } catch (_) {}
}

function updatePickerCirclePreview(lngLat, skipHandleReposition = false) {
  if (!map || !lngLat) return;

  const radiusInp = document.getElementById('newGeofenceRadiusInput');
  const colorInp = document.getElementById('newGeofenceColorInput');
  const radius = parseFloat(radiusInp ? radiusInp.value : 150) || 150;
  const color = colorInp ? colorInp.value : '#10b981';
  const isDanger = color === '#ef4444';

  createOrMovePickerRadiusHandle(lngLat, radius, skipHandleReposition);

  renderCirclePickerScreenSvgOverlay();
  if (!window._circleSvgMoveBound) {
    window._circleSvgMoveBound = true;
    map.on('move', renderCirclePickerScreenSvgOverlay);
  }

  const sourceId = 'source-gf-picker-preview';
  const fillLayerId = 'layer-gf-picker-fill';
  const lineLayerId = 'layer-gf-picker-line';

  try {
    const circleGeoJson = createGeoJsonCircle(lngLat, radius);

    if (map.getSource(sourceId)) {
      map.getSource(sourceId).setData(circleGeoJson);
    } else {
      map.addSource(sourceId, {
        type: 'geojson',
        data: circleGeoJson
      });
    }

    if (!map.getLayer(fillLayerId)) {
      map.addLayer({
        id: fillLayerId,
        type: 'fill',
        source: sourceId,
        paint: {
          'fill-color': color,
          'fill-opacity': isDanger ? 0.35 : 0.25
        }
      });
    } else {
      try { map.setPaintProperty(fillLayerId, 'fill-color', color); } catch (_) {}
    }

    if (!map.getLayer(lineLayerId)) {
      map.addLayer({
        id: lineLayerId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': isDanger ? '#f87171' : '#34d399',
          'line-width': 3,
          'line-dasharray': [2, 1]
        }
      });
    } else {
      try { map.setPaintProperty(lineLayerId, 'line-color', isDanger ? '#f87171' : '#34d399'); } catch (_) {}
    }
  } catch (_) {}
}

function onPickerRadiusOrColorChange() {
  if (window._tempGfCoords && state.pickerPreviewMarker) {
    updatePickerCirclePreview(window._tempGfCoords);
  }
}

function updatePickerBannerCoords(lngLat) {
  const confirmRow = document.getElementById('mapPointPickerConfirmRow');
  const coordsEl = document.getElementById('mapPointPickerCoords');
  const hintEl = document.getElementById('mapPointPickerHint');
  const radiusBadge = document.getElementById('mapPointPickerRadiusBadge');

  if (confirmRow) confirmRow.classList.remove('hidden');
  if (coordsEl) coordsEl.textContent = `${lngLat[1].toFixed(5)}, ${lngLat[0].toFixed(5)}`;
  if (state.isPickingGeofencePoint) {
    const radiusInp = document.getElementById('newGeofenceRadiusInput');
    const curRadius = Math.round(parseFloat(radiusInp ? radiusInp.value : 150) || 150);
    if (radiusBadge) {
      radiusBadge.textContent = `↔️ ${curRadius} m`;
      radiusBadge.classList.remove('hidden');
    }
    if (hintEl) hintEl.textContent = '📍 Arrastra el borde ↔️ del círculo con el dedo para ampliar o reducir su tamaño.';
  } else {
    if (radiusBadge) radiusBadge.classList.add('hidden');
    if (hintEl) hintEl.textContent = '📍 Punto seleccionado. Puedes tocar otro lugar o confirmar.';
  }
}

function handleMapPointPickerConfirm() {
  hapticFeedback();
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (vigiaTourCurrentStep === 7 || state.pickerMode === 'route_origin') {
      state.pickerMode = 'route_origin';
      confirmPickingRoutePoint();
      return;
    }
    if (vigiaTourCurrentStep === 9 || state.pickerMode === 'route_dest') {
      state.pickerMode = 'route_dest';
      confirmPickingRoutePoint();
      return;
    }
    if (vigiaTourCurrentStep === 14 || vigiaTourCurrentStep === 15 || state.pickerMode === 'geofence') {
      state.pickerMode = 'geofence';
      confirmPickingGeofencePoint();
      return;
    }
  }
  if (state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest' || state.routePickerActiveMarker || state.routePickerPassiveMarker) {
    confirmPickingRoutePoint();
  } else {
    confirmPickingGeofencePoint();
  }
}

function handleMapPointPickerCancel() {
  hapticFeedback();
  if (state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest' || state.routePickerActiveMarker || state.routePickerPassiveMarker) {
    cancelPickingRoutePoint();
  } else {
    cancelPickingGeofencePoint();
  }
}

function confirmPickingGeofencePoint() {
  hapticFeedback();
  state.isPickingGeofencePoint = false;
  window._gfPickerPointLockedByTap = false;
  state.pickerMode = null;
  unbindGeofenceCirclePerimeterTouchResize();
  try { map.off('click', onMapClickPickPoint); } catch (_) {}
  try { map.off('move', onGeofencePickerMapMove); } catch (_) {}
  try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}

  const banner = document.getElementById('mapPointPickerBanner');
  if (banner) banner.classList.add('hidden');
  const radiusBadge = document.getElementById('mapPointPickerRadiusBadge');
  if (radiusBadge) radiusBadge.classList.add('hidden');

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) pointer.classList.add('hidden');
  if (typeof setTourHighlight === 'function') setTourHighlight(null);

  const modal = document.getElementById('geofencesMenuModal');
  if (modal) modal.classList.remove('hidden');

  const box = document.getElementById('newGeofenceFormBox');
  if (box) box.classList.remove('hidden');

  if (window._tempGfCoords) {
    const radiusInp = document.getElementById('newGeofenceRadiusInput');
    const curRadius = Math.round(parseFloat(radiusInp ? radiusInp.value : 150) || 150);
    const coordsStatus = document.getElementById('newGeofenceCoordsStatus');
    if (coordsStatus) {
      coordsStatus.textContent = `📍 ${window._tempGfCoords[1].toFixed(5)}, ${window._tempGfCoords[0].toFixed(5)} · ↔️ ${curRadius} m`;
      coordsStatus.className = 'text-[10px] font-mono text-emerald-700 font-bold';
    }
    const btnLabel = document.getElementById('btnPickPointLabel');
    if (btnLabel) btnLabel.textContent = 'Cambiar punto o tamaño en el mapa';

    const err = document.getElementById('newGeofenceError');
    if (err) err.classList.add('hidden');
  }

  clearPickerPreview();

  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 15) {
    goToVigiaTourStep(16, true);
  }
}

function cancelPickingGeofencePoint(reopenModal = true) {
  hapticFeedback();
  const wasPicking = state.isPickingGeofencePoint;
  state.isPickingGeofencePoint = false;
  window._gfPickerPointLockedByTap = false;
  unbindGeofenceCirclePerimeterTouchResize();
  const isRoutePicking = state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest';
  if (!isRoutePicking) {
    state.pickerMode = null;
    try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}
    const banner = document.getElementById('mapPointPickerBanner');
    if (banner) banner.classList.add('hidden');
    const radiusBadge = document.getElementById('mapPointPickerRadiusBadge');
    if (radiusBadge) radiusBadge.classList.add('hidden');
  }
  try { map.off('click', onMapClickPickPoint); } catch (_) {}
  try { map.off('move', onGeofencePickerMapMove); } catch (_) {}

  if (reopenModal && wasPicking) {
    const modal = document.getElementById('geofencesMenuModal');
    if (modal) modal.classList.remove('hidden');
  }

  clearPickerPreview();
}

function clearPickerPreview() {
  unbindGeofenceCirclePerimeterTouchResize();
  if (window._circleSvgMoveBound) {
    try { if (map && map.off) map.off('move', renderCirclePickerScreenSvgOverlay); } catch (_) {}
    window._circleSvgMoveBound = false;
  }
  if (state.pickerPreviewMarker) {
    state.pickerPreviewMarker.remove();
    state.pickerPreviewMarker = null;
  }
  if (state.pickerRadiusHandleMarker) {
    state.pickerRadiusHandleMarker.remove();
    state.pickerRadiusHandleMarker = null;
  }
  const circleSvg = document.getElementById('circlePickerSvgOverlay');
  if (circleSvg) circleSvg.innerHTML = '';
  const sourceId = 'source-gf-picker-preview';
  const fillLayerId = 'layer-gf-picker-fill';
  const lineLayerId = 'layer-gf-picker-line';
  try {
    if (map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
    if (map.getLayer(fillLayerId)) map.removeLayer(fillLayerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
  } catch (_) {}
  clearPolygonPreviewLayer();
}

async function submitCreateGeofence() {
  const nameInp = document.getElementById('newGeofenceNameInput');
  const errEl = document.getElementById('newGeofenceError');
  const isPolygon = state.geofenceShapeType === 'polygon';
  const inTour = (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive);

  let name = nameInp ? nameInp.value.trim() : '';
  if (!name && inTour) {
    name = 'Zona Segura Colegio';
    if (nameInp) nameInp.value = name;
  }
  if (!name) {
    if (errEl) {
      errEl.className = 'text-[11px] font-semibold text-rose-800 bg-rose-50 p-2 rounded-lg border border-rose-300';
      errEl.textContent = 'Indica un nombre para la zona (ej: Colegio, Casa, Parque...).';
      errEl.classList.remove('hidden');
    }
    return;
  }

  const notifyEnterInp = document.getElementById('newGeofenceNotifyEnterInput');
  const notifyExitInp = document.getElementById('newGeofenceNotifyExitInput');
  const notifyOnEnter = notifyEnterInp ? notifyEnterInp.checked : true;
  const notifyOnExit = notifyExitInp ? notifyExitInp.checked : true;

  const isEditing = state.editingGeofenceId !== null;

  let payload = {
    name: name,
    notify_on_enter: notifyOnEnter,
    notify_on_exit: notifyOnExit
  };
  if (!isEditing) {
    payload.family_id = state.familyId;
  }

  if (isPolygon) {
    let pts = window._tempPolygonPoints;
    if ((!pts || pts.length < 3) && inTour) {
      const c = map.getCenter();
      const d = 0.0006;
      pts = [
        [c.lng - d, c.lat - d], [c.lng + d, c.lat - d],
        [c.lng + d, c.lat + d], [c.lng - d, c.lat + d]
      ];
      window._tempPolygonPoints = pts;
    }
    if (!pts || pts.length < 3) {
      if (errEl) {
        errEl.className = 'text-[11px] font-semibold text-rose-800 bg-rose-50 p-2 rounded-lg border border-rose-300';
        errEl.textContent = 'Debes marcar al menos 3 vértices en el mapa para formar la zona poligonal.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    const colorInp = document.getElementById('newGeofencePolygonColorInput');
    const color = colorInp ? colorInp.value : '#8b5cf6';
    const isDangerZone = color === '#ef4444';

    // Backend espera lista de [lat, lng]
    const polygonLatLngs = pts.map(p => [Number(p[1].toFixed(6)), Number(p[0].toFixed(6))]);
    const latSum = polygonLatLngs.reduce((acc, p) => acc + p[0], 0);
    const lngSum = polygonLatLngs.reduce((acc, p) => acc + p[1], 0);
    const centroidLat = latSum / polygonLatLngs.length;
    const centroidLng = lngSum / polygonLatLngs.length;

    payload.shape_type = 'polygon';
    payload.polygon_json = JSON.stringify(polygonLatLngs);
    payload.latitude = centroidLat;
    payload.longitude = centroidLng;
    payload.radius_meters = 150;
    payload.color = color;
    payload.zone_type = isDangerZone ? 'danger' : 'safe';
    payload.is_danger = isDangerZone;
    payload.icon = isDangerZone ? '⛔' : '📐';
  } else {
    let coords = window._tempGfCoords;
    if (!coords) {
      const center = map.getCenter();
      coords = [center.lng, center.lat];
    }

    const radiusInp = document.getElementById('newGeofenceRadiusInput');
    const colorInp = document.getElementById('newGeofenceColorInput');
    const radius = parseFloat(radiusInp ? radiusInp.value : 150) || 150;
    const color = colorInp ? colorInp.value : '#10b981';
    const isDangerZone = color === '#ef4444';

    payload.shape_type = 'circle';
    payload.latitude = coords[1];
    payload.longitude = coords[0];
    payload.radius_meters = radius;
    payload.color = color;
    payload.zone_type = isDangerZone ? 'danger' : 'safe';
    payload.is_danger = isDangerZone;
    payload.icon = isDangerZone ? '🚫' : getGeofenceIcon(name, false);
  }

  const url = isEditing
    ? `/api/geofences/${state.editingGeofenceId}?family_id=${encodeURIComponent(state.familyId)}`
    : '/api/geofences';
  const method = isEditing ? 'PUT' : 'POST';

  // Si estamos en la guía interactiva, avanzamos de inmediato sin bloquear al usuario
  if (inTour && !isEditing && vigiaTourCurrentStep <= 19) {
    cancelGeofenceForm();
    showToast(`¡Zona '${name}' guardada con éxito!`, 'success');
    goToVigiaTourStep(20, true);
    fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    }).then(() => fetchGeofences()).then(() => {
      renderGeofencesModalList();
      renderGeofencesOnMap();
      updateBottomSheetUI();
    }).catch(err => console.warn('Error guardando geocerca en tour:', err));
    return;
  }

  try {
    const res = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || (isEditing ? 'Error al modificar la zona' : 'Error al guardar la zona'));
    }

    cancelGeofenceForm();

    fetchGeofences().then(() => {
      renderGeofencesModalList();
      renderGeofencesOnMap();
      updateBottomSheetUI();
    }).catch(err => console.warn('Error fetching geofences:', err));
  } catch (err) {
    if (errEl) {
      errEl.className = 'text-[11px] font-semibold text-rose-800 bg-rose-50 p-2 rounded-lg border border-rose-300';
      errEl.textContent = err.message || (isEditing ? 'Error al modificar zona segura' : 'Error al crear zona segura');
      errEl.classList.remove('hidden');
    }
  }
}

async function deleteGeofence(id) {
  if (!confirm('¿Deseas eliminar esta zona segura?')) return;
  try {
    const res = await fetch(`/api/geofences/${encodeURIComponent(id)}?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      state.geofences.delete(id);
      renderGeofencesOnMap();
      renderGeofencesModalList();
      updateBottomSheetUI();
      showToast('🗑️ Zona segura eliminada', 'info');
    } else {
      showToast('No se pudo eliminar la zona segura', 'error');
    }
  } catch (err) {
    console.error('Error eliminando geocerca:', err);
    showToast('Error de red al eliminar la zona segura', 'error');
  }
}

function renderGeofencesModalList() {
  const container = document.getElementById('geofencesModalListContainer');
  const badge = document.getElementById('drawerGeofencesCountBadge');
  if (badge) badge.textContent = state.geofences.size;
  if (!container) return;
  container.innerHTML = '';

  if (state.geofences.size === 0) {
    container.innerHTML = `
      <div class="text-center py-6 text-[#8A7B6B] text-xs bg-[#FFFDF9] rounded-2xl border border-dashed border-[#D5C7B3] p-4 shadow-sm">
        <span class="text-2xl block mb-1">📍</span>
        <p class="font-bold text-[#2C251E]">${window.t('gf_empty_title', 'No hay zonas seguras todavía')}</p>
        <p class="text-[11px] text-[#6B5E4E] mt-1">${window.t('gf_empty_desc', 'Crea zonas como "Casa" o "Colegio" para recibir avisos de llegada y salida.')}</p>
      </div>
    `;
    return;
  }

  state.geofences.forEach(gf => {
    const item = document.createElement('div');
    item.className = 'p-3.5 bg-[#FFFDF9] hover:bg-[#F2EAE0] border border-[#E6DDD0] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition shadow-sm text-[#2C251E]';
    const isDanger = gf.zone_type === 'danger' || gf.is_danger || gf.color === '#ef4444';
    const isPolygon = gf.shape_type === 'polygon';
    const icon = isPolygon ? (isDanger ? '⛔' : '📐') : getGeofenceIcon(gf.name, isDanger);
    const notifyEnter = gf.notify_on_enter !== false;
    const notifyExit = gf.notify_on_exit !== false;

    let pointsCount = 0;
    if (isPolygon && gf.polygon_json) {
      try {
        const raw = typeof gf.polygon_json === 'string' ? JSON.parse(gf.polygon_json) : gf.polygon_json;
        if (Array.isArray(raw)) pointsCount = raw.length;
      } catch (_) {}
    }
    const safeBadgeStr = isDanger ? window.t('gf_badge_danger', '🚫 Peligro / Prohibido') : window.t('gf_badge_safe', '🛡️ Segura');
    const shapeDesc = isPolygon
      ? `📐 ${window.t('gf_shape_polygon', 'Polígono')} (${pointsCount || 'varios'} ${window.t('gf_poly_pts', 'vértices')}) · ${safeBadgeStr}`
      : `🔘 ${window.t('gf_radius_lbl', 'Radio:')} ${Math.round(gf.radius_meters || 100)}m · ${safeBadgeStr}`;

    item.innerHTML = `
      <div class="flex items-start gap-2.5 min-w-0 flex-1">
        <span class="text-xl p-1.5 rounded-xl ${isDanger ? 'bg-rose-100 text-rose-800 border-rose-200' : (isPolygon ? 'bg-purple-100 text-purple-800 border-purple-200' : 'bg-emerald-100 text-emerald-800 border-emerald-200')} border flex-shrink-0 mt-0.5 shadow-sm">${icon}</span>
        <div class="min-w-0 flex-1">
          <div class="font-bold text-[#2C251E] text-xs sm:text-sm leading-snug break-words">${escapeHtml(gf.name)}</div>
          <div class="text-[11px] ${isDanger ? 'text-rose-700 font-bold' : (isPolygon ? 'text-purple-700 font-medium' : 'text-[#6B5E4E]')} mt-0.5">${shapeDesc}</div>
          <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${notifyEnter ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-[#F2EAE0] text-[#8A7B6B] border border-[#D5C7B3]'}">
              ${notifyEnter ? window.t('gf_enter_notify', '🟢 Avisa al entrar') : window.t('gf_no_enter_notify', '⚪ Sin aviso entrada')}
            </span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${notifyExit ? 'bg-teal-100 text-teal-800 border border-teal-300' : 'bg-[#F2EAE0] text-[#8A7B6B] border border-[#D5C7B3]'}">
              ${notifyExit ? window.t('gf_exit_notify', '🚪 Avisa al salir') : window.t('gf_no_exit_notify', '⚪ Sin aviso salida')}
            </span>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 pt-2 sm:pt-0 border-t sm:border-0 border-[#E6DDD0] justify-end flex-wrap sm:flex-nowrap flex-shrink-0 w-full sm:w-auto">
        <button onclick="openEditGeofence(${gf.id})" class="flex-1 sm:flex-initial px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap" title="Modificar zona o radio">
          <span>✏️</span> ${window.t('gf_btn_modify', 'Modificar')}
        </button>
        <button onclick="flyToGeofence(${gf.id})" class="flex-1 sm:flex-initial px-2.5 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap">
          <span>🚀</span> ${window.t('gf_btn_fly', 'Volar')}
        </button>
        <button onclick="deleteGeofence(${gf.id})" class="p-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 rounded-xl text-xs transition active:scale-95 cursor-pointer flex-shrink-0" title="Eliminar zona">
          🗑️
        </button>
      </div>
    `;
    container.appendChild(item);
  });
}

function flyToGeofence(id) {
  const gf = state.geofences.get(id);
  if (!gf) return;
  closeGeofencesMenu();
  collapseBottomSheet();
  map.flyTo({
    center: [gf.longitude, gf.latitude],
    zoom: 17,
    pitch: 60,
    bearing: 25,
    duration: 1800
  });
}

// 2. PANEL DE CONTROL COMPLETO
function openControlPanelModal() {
  hapticFeedback();
  applyMasterRoleVisibility();
  const modal = document.getElementById('controlPanelModal');
  if (modal) modal.classList.remove('hidden');
}

function closeControlPanelModal() {
  const modal = document.getElementById('controlPanelModal');
  if (modal) modal.classList.add('hidden');
}

// 3. DESPLEGABLE DE RUTAS E HISTORIAL
function openRoutesPickerModal(defaultTab = 'safe') {
  hapticFeedback();
  closeGeofencesMenu();
  const gfModal = document.getElementById('geofencesMenuModal');
  if (gfModal) gfModal.classList.add('hidden');
  const drawer = document.getElementById('settingsDrawer');
  if (drawer && !drawer.classList.contains('-translate-x-full')) closeSettingsDrawer();
  const modal = document.getElementById('routesPickerModal');
  if (!modal) return;
  modal.classList.remove('hidden');

  const dateInp = document.getElementById('routeModalDateInput');
  if (dateInp) {
    const todayStr = getLocalDateStr();
    if (state.lastKnownTodayStr !== todayStr) {
      state.lastKnownTodayStr = todayStr;
      state.currentRouteDate = todayStr;
    }
    dateInp.value = state.currentRouteDate || todayStr;
    dateInp.onchange = (e) => {
      loadRouteByDate(e.target.value);
    };
  }
  if (defaultTab !== 'create' && state.editingSafeRouteId) {
    cancelEditingSafeRoute(false);
  }
  updateRouteModalStats();
  fetchSafeRoutesList();
  switchRouteTab(defaultTab);
}

function closeRoutesPickerModal() {
  const modal = document.getElementById('routesPickerModal');
  if (modal) modal.classList.add('hidden');
  const isRoutePicking = state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest';
  if (!isRoutePicking) {
    cleanupRoutePicker();
    if (state.editingSafeRouteId !== null && (!state.routeEditor3d || !state.routeEditor3d.active)) {
      cancelEditingSafeRoute(false);
    }
  }
  if (typeof updateTourSpotlightPosition === 'function') scheduleTourSpotlightUpdate();
}

function switchRouteTab(tab) {
  const btnHist = document.getElementById('tabRouteHistoryBtn');
  const btnSafe = document.getElementById('tabSafeRoutesBtn');
  const btnCreate = document.getElementById('tabCreateRouteBtn');
  const contHist = document.getElementById('routeTabHistoryContent');
  const contSafe = document.getElementById('routeTabSafeContent');
  const contCreate = document.getElementById('routeTabCreateContent');

  // Reset pestañas
  if (btnHist) btnHist.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition flex items-center gap-1 cursor-pointer';
  if (btnSafe) btnSafe.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition flex items-center gap-1 cursor-pointer';
  if (btnCreate) btnCreate.className = 'py-2 px-3 text-[#6B5E4E] hover:text-[#2C251E] transition flex items-center gap-1 cursor-pointer';

  if (contHist) contHist.classList.add('hidden');
  if (contSafe) contSafe.classList.add('hidden');
  if (contCreate) contCreate.classList.add('hidden');

  if (tab === 'history') {
    if (btnHist) btnHist.className = 'py-2 px-3 text-sky-700 border-b-2 border-sky-600 font-bold transition flex items-center gap-1 cursor-pointer';
    if (contHist) contHist.classList.remove('hidden');
  } else if (tab === 'safe') {
    if (btnSafe) btnSafe.className = 'py-2 px-3 text-sky-700 border-b-2 border-sky-600 font-bold transition flex items-center gap-1 cursor-pointer';
    if (contSafe) contSafe.classList.remove('hidden');
    fetchSafeRoutesList();
  } else if (tab === 'create') {
    if (btnCreate) btnCreate.className = 'py-2 px-3 text-emerald-700 border-b-2 border-emerald-600 font-bold transition flex items-center gap-1 cursor-pointer';
    if (contCreate) contCreate.classList.remove('hidden');
    populateRouteFormOptions();
    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 3) {
      goToVigiaTourStep(4, true);
    }
  }
}

function setRouteDateToday() {
  const todayStr = getLocalDateStr();
  const dateInp = document.getElementById('routeModalDateInput');
  if (dateInp) dateInp.value = todayStr;
  loadRouteByDate(todayStr);
}

function setRouteDateYesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const yestStr = getLocalDateStr(d);
  const dateInp = document.getElementById('routeModalDateInput');
  if (dateInp) dateInp.value = yestStr;
  loadRouteByDate(yestStr);
}

async function loadRouteByDate(dateStr) {
  const badge = document.getElementById('routeModalStatusBadge');
  if (badge) {
    badge.textContent = 'Cargando...';
    badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-mono font-bold';
  }
  await fetchHistory(state.activeDeviceId, dateStr);
  updateRouteModalStats();
}

function updateRouteModalStats() {
  const countEl = document.getElementById('routeModalPointsCount');
  const distEl = document.getElementById('routeModalDistance');
  const badge = document.getElementById('routeModalStatusBadge');
  const drawerBadge = document.getElementById('drawerRouteCountBadge');

  const count = state.historyPoints.length;
  if (countEl) countEl.textContent = `${count} puntos`;
  if (drawerBadge) drawerBadge.textContent = `${count} pts`;

  let totalMeters = 0;
  for (let i = 1; i < count; i++) {
    const p1 = state.historyPoints[i - 1];
    const p2 = state.historyPoints[i];
    totalMeters += calculateHaversineDistance(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
  }
  const distKm = (totalMeters / 1000).toFixed(2);
  if (distEl) distEl.textContent = `${distKm} km`;

  if (badge) {
    if (count > 0) {
      badge.textContent = `${count} pts cargados`;
      badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-mono font-bold';
    } else {
      badge.textContent = 'Sin recorrido';
      badge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-[#EAE0D2] text-[#54483B] border border-[#D5C7B3] font-mono font-bold';
    }
  }
}

function applyAndFlyToRoute() {
  closeRoutesPickerModal();
  openTripsControlPanel(state.currentRouteDate);
}

function hideRouteFromMap() {
  state.isRouteVisible = false;
  const sourceId = 'source-device-route';
  if (map.getSource(sourceId)) {
    map.getSource(sourceId).setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: [] }
    });
  }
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
  closeRoutesPickerModal();
}

// GESTIÓN DE RUTAS SEGURAS (CREAR, LISTAR, ELIMINAR Y VOLAR EN 3D)

function populateRouteFormOptions() {
  // 1. Selector de dispositivos
  const devSelect = document.getElementById('newRouteDeviceSelect');
  if (devSelect) {
    devSelect.innerHTML = '';
    state.devices.forEach((dev, devId) => {
      const opt = document.createElement('option');
      opt.value = devId;
      opt.textContent = `${dev.device_id}${devId === state.activeDeviceId ? ' (Activo)' : ''}`;
      if (devId === state.activeDeviceId) opt.selected = true;
      devSelect.appendChild(opt);
    });
  }

  // 2. Selector de zonas de origen y destino
  const origSelect = document.getElementById('newRouteOriginGfSelect');
  const destSelect = document.getElementById('newRouteDestGfSelect');

  if (origSelect) {
    origSelect.innerHTML = '<option value="">-- Seleccionar Zona Segura (ej: Casa) --</option>';
  }
  if (destSelect) {
    destSelect.innerHTML = '<option value="">-- Seleccionar Zona Segura (ej: Colegio) --</option>';
  }

  state.geofences.forEach(gf => {
    const isDanger = gf.zone_type === 'danger' || gf.is_danger || gf.color === '#ef4444';
    const icon = getGeofenceIcon(gf.name, isDanger);

    if (origSelect) {
      const opt = document.createElement('option');
      opt.value = gf.id;
      opt.textContent = `${icon} ${gf.name} (${Math.round(gf.radius_meters || 100)}m)`;
      origSelect.appendChild(opt);
    }
    if (destSelect) {
      const opt = document.createElement('option');
      opt.value = gf.id;
      opt.textContent = `${icon} ${gf.name} (${Math.round(gf.radius_meters || 100)}m)`;
      destSelect.appendChild(opt);
    }
  });

  // 3. Inicializar modo de transporte seleccionado
  if (typeof selectNewRouteMode === 'function') {
    selectNewRouteMode(window._selectedRouteMode || 'pedestrian', false);
  }

  updateRouteCoordsFeedback();
}

function resetCustomAndTripRouteDrafts() {
  clearTripImportForRoute();
  window._pendingCustomWaypoints = null;
  const badge = document.getElementById('newRouteCustomWaypointsBadge');
  if (badge) badge.classList.add('hidden');
}

function onRouteOriginGfChange(gfId) {
  resetCustomAndTripRouteDrafts();
  if (!gfId) {
    window._tempRouteOrigin = null;
  } else {
    const gf = state.geofences.get(Number(gfId)) || state.geofences.get(String(gfId));
    if (gf) {
      window._tempRouteOrigin = { lat: gf.latitude, lng: gf.longitude, name: gf.name };
    }
  }
  updateRouteCoordsFeedback();
}

function onRouteDestGfChange(gfId) {
  resetCustomAndTripRouteDrafts();
  if (!gfId) {
    window._tempRouteDest = null;
  } else {
    const gf = state.geofences.get(Number(gfId)) || state.geofences.get(String(gfId));
    if (gf) {
      window._tempRouteDest = { lat: gf.latitude, lng: gf.longitude, name: gf.name };
    }
  }
  updateRouteCoordsFeedback();
}

function setRouteOriginFromMapCenter() {
  resetCustomAndTripRouteDrafts();
  const center = map.getCenter();
  window._tempRouteOrigin = { lat: center.lat, lng: center.lng, name: 'Centro del Mapa' };
  const sel = document.getElementById('newRouteOriginGfSelect');
  if (sel) sel.value = '';
  updateRouteCoordsFeedback();
}

function setRouteDestFromMapCenter() {
  resetCustomAndTripRouteDrafts();
  const center = map.getCenter();
  window._tempRouteDest = { lat: center.lat, lng: center.lng, name: 'Centro del Mapa' };
  const sel = document.getElementById('newRouteDestGfSelect');
  if (sel) sel.value = '';
  updateRouteCoordsFeedback();
}

function updateRouteCoordsFeedback() {
  const origEl = document.getElementById('routeOriginCoordsBadge');
  const destEl = document.getElementById('routeDestCoordsBadge');
  if (origEl) {
    if (window._tempRouteOrigin) {
      origEl.className = 'text-[10px] text-emerald-800 font-mono bg-emerald-50 p-1.5 rounded-lg border border-emerald-300 font-semibold';
      origEl.textContent = `🟢 ${window._tempRouteOrigin.name}: ${window._tempRouteOrigin.lat.toFixed(5)}, ${window._tempRouteOrigin.lng.toFixed(5)}`;
    } else {
      origEl.className = 'text-[10px] text-[#8A7B6B] font-mono bg-[#FAF7F2] p-1.5 rounded-lg border border-[#E6DDD0]';
      origEl.textContent = 'Coordenadas: No seleccionadas aún';
    }
  }
  if (destEl) {
    if (window._tempRouteDest) {
      destEl.className = 'text-[10px] text-rose-800 font-mono bg-rose-50 p-1.5 rounded-lg border border-rose-300 font-semibold';
      destEl.textContent = `🏁 ${window._tempRouteDest.name}: ${window._tempRouteDest.lat.toFixed(5)}, ${window._tempRouteDest.lng.toFixed(5)}`;
    } else {
      destEl.className = 'text-[10px] text-[#8A7B6B] font-mono bg-[#FAF7F2] p-1.5 rounded-lg border border-[#E6DDD0]';
      destEl.textContent = 'Coordenadas: No seleccionadas aún';
    }
  }
}

/* =========================================================================
   SELECTOR INTERACTIVO DE PUNTOS DE RUTA EN EL MAPA 3D (ORIGEN Y DESTINO)
   ========================================================================= */

function getVisibleRoutePickerBounds() {
  const minX = 65;
  const maxX = Math.max(minX + 80, window.innerWidth - 65);
  const minY = 128;
  const tourCard = document.getElementById('vigiaInteractiveTourCard');
  const tourVisible = tourCard && !tourCard.classList.contains('hidden');
  const maxY = tourVisible
    ? Math.max(minY + 80, window.innerHeight - 235)
    : Math.max(minY + 80, window.innerHeight - 135);
  return {
    minX,
    maxX,
    minY,
    maxY,
    visCenterX: (minX + maxX) / 2,
    visCenterY: (minY + maxY) / 2
  };
}

function getVisibleRoutePickerInitialCoords(target) {
  const center = map.getCenter();
  if (!map || typeof map.project !== 'function' || typeof map.unproject !== 'function') {
    return [center.lng, center.lat];
  }

  const { minX, maxX, minY, maxY, visCenterX, visCenterY } = getVisibleRoutePickerBounds();

  const isScreenPtVisible = (pt) => {
    return pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;
  };

  if (target === 'origin') {
    if (window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number' && typeof window._tempRouteOrigin.lng === 'number') {
      const origPt = map.project([window._tempRouteOrigin.lng, window._tempRouteOrigin.lat]);
      if (isScreenPtVisible(origPt)) {
        return [window._tempRouteOrigin.lng, window._tempRouteOrigin.lat];
      }
    }
    const targetX = Math.max(minX + 20, Math.min(maxX - 20, visCenterX));
    const targetY = Math.max(minY + 20, Math.min(maxY - 20, visCenterY));
    const unproj = map.unproject([targetX, targetY]);
    return [Number(unproj.lng.toFixed(6)), Number(unproj.lat.toFixed(6))];
  } else {
    let origScreenPt = null;
    if (window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number' && typeof window._tempRouteOrigin.lng === 'number') {
      origScreenPt = map.project([window._tempRouteOrigin.lng, window._tempRouteOrigin.lat]);
    }

    if (window._tempRouteDest && typeof window._tempRouteDest.lat === 'number' && typeof window._tempRouteDest.lng === 'number') {
      const destPt = map.project([window._tempRouteDest.lng, window._tempRouteDest.lat]);
      const farEnoughFromOrigin = !origScreenPt || Math.hypot(destPt.x - origScreenPt.x, destPt.y - origScreenPt.y) >= 42;
      if (isScreenPtVisible(destPt) && farEnoughFromOrigin) {
        return [window._tempRouteDest.lng, window._tempRouteDest.lat];
      }
    }

    // Colocar el marcador de llegada siempre dentro del área visible de la pantalla y separado del origen
    let baseX = (origScreenPt && isScreenPtVisible(origScreenPt)) ? origScreenPt.x : (visCenterX - 45);
    let baseY = (origScreenPt && isScreenPtVisible(origScreenPt)) ? origScreenPt.y : visCenterY;
    let destX = baseX + 115;
    if (destX > maxX - 25) {
      destX = Math.max(minX + 25, baseX - 115);
    }
    let destY = Math.max(minY + 25, Math.min(maxY - 25, baseY - 35));
    const unproj = map.unproject([destX, destY]);
    return [Number(unproj.lng.toFixed(6)), Number(unproj.lat.toFixed(6))];
  }
}

function onRoutePickerMapMove() {
  if (!map || (state.pickerMode !== 'route_origin' && state.pickerMode !== 'route_dest')) return;
  if (!window._tempRoutePickerCoords || !state.routePickerActiveMarker) return;

  const { minX, maxX, minY, maxY, visCenterX, visCenterY } = getVisibleRoutePickerBounds();
  const pt = map.project(window._tempRoutePickerCoords);
  const isVisible = pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;

  // Si el usuario desplaza el mapa hacia otra zona fuera de la pantalla (o aún no ha tocado un punto fijo),
  // mantener el marcador en el centro visible para que no se quede atrás junto al hijo.
  if (!window._routePickerPointLockedByTap || !isVisible) {
    const unproj = map.unproject([visCenterX, visCenterY]);
    const newCoords = [Number(unproj.lng.toFixed(6)), Number(unproj.lat.toFixed(6))];
    window._tempRoutePickerCoords = newCoords;
    state.routePickerActiveMarker.setLngLat(newCoords);
    updatePickerBannerCoords(newCoords);
    updateRoutePickerLinePreview();
  }
}

function startPickingRoutePoint(target) {
  hapticFeedback();
  cancelPickingGeofencePoint(false);
  cancelDrawingGeofencePolygonOnMap(false);

  // Ocultar modal de rutas y cualquier otro modal ANTES de asignar state.pickerMode
  // (ya que closeGeofencesMenu / cancelGeofenceForm limpia el estado previo)
  closeGeofencesMenu();
  closeRoutesPickerModal();
  closeSettingsDrawer();
  closeAccountsModal();
  closeControlPanelModal();
  closeChildSettingsModal();
  const modal = document.getElementById('routesPickerModal');
  if (modal) modal.classList.add('hidden');
  const gfModal = document.getElementById('geofencesMenuModal');
  if (gfModal) gfModal.classList.add('hidden');
  const gfBox = document.getElementById('newGeofenceFormBox');
  if (gfBox) gfBox.classList.add('hidden');
  const drawer = document.getElementById('settingsDrawer');
  if (drawer && !drawer.classList.contains('-translate-x-full')) {
    closeSettingsDrawer();
  }

  state.pickerMode = target === 'origin' ? 'route_origin' : 'route_dest';
  window._routePickerPointLockedByTap = false;

  // Si ya había un origen o destino seleccionado fuera de la vista actual, centrar cámara allí
  if (target === 'origin' && window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number') {
    try {
      const { minX, maxX, minY, maxY } = getVisibleRoutePickerBounds();
      const p = map.project([window._tempRouteOrigin.lng, window._tempRouteOrigin.lat]);
      if (!p || p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) {
        map.jumpTo({ center: [window._tempRouteOrigin.lng, window._tempRouteOrigin.lat] });
      }
      window._routePickerPointLockedByTap = true;
    } catch (_) {}
  } else if (target === 'dest') {
    const refPt = (window._tempRouteDest && typeof window._tempRouteDest.lat === 'number')
      ? window._tempRouteDest
      : ((window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number') ? window._tempRouteOrigin : null);
    if (refPt) {
      try {
        const { minX, maxX, minY, maxY } = getVisibleRoutePickerBounds();
        const p = map.project([refPt.lng, refPt.lat]);
        if (!p || p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) {
          map.jumpTo({ center: [refPt.lng, refPt.lat] });
        }
        if (window._tempRouteDest && typeof window._tempRouteDest.lat === 'number') {
          window._routePickerPointLockedByTap = true;
        }
      } catch (_) {}
    }
  }

  // Configurar banner interactivo superior
  const banner = document.getElementById('mapPointPickerBanner');
  if (banner) {
    banner.classList.remove('hidden');
    const icon = document.getElementById('mapPointPickerIcon');
    const title = document.getElementById('mapPointPickerTitle');
    const hint = document.getElementById('mapPointPickerHint');
    const confirmLabel = document.getElementById('mapPointPickerConfirmLabel');
    const confirmSub = document.getElementById('mapPointPickerConfirmSub');

    if (target === 'origin') {
      if (icon) {
        icon.textContent = '🟢';
        icon.className = 'w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-base border border-emerald-300 shrink-0';
      }
      if (title) title.textContent = 'Punto de Origen (Salida)';
      if (hint) hint.textContent = 'Mueve el mapa, toca el punto exacto o arrastra el marcador verde para fijar la salida';
      if (confirmLabel) confirmLabel.textContent = 'Confirmar Salida';
      if (confirmSub) confirmSub.textContent = 'Origen seleccionado';
    } else {
      if (icon) {
        icon.textContent = '🏁';
        icon.className = 'w-8 h-8 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center text-base border border-rose-300 shrink-0';
      }
      if (title) title.textContent = 'Punto de Destino (Llegada)';
      if (hint) hint.textContent = 'Mueve el mapa, toca el punto exacto o arrastra el marcador de meta para fijar la llegada';
      if (confirmLabel) confirmLabel.textContent = 'Confirmar Llegada';
      if (confirmSub) confirmSub.textContent = 'Destino seleccionado';
    }
  }

  try { if (map && map.getCanvas()) map.getCanvas().style.cursor = 'crosshair'; } catch (_) {}
  try { map.off('click', onMapClickPickRoutePoint); } catch (_) {}
  try { map.off('move', onRoutePickerMapMove); } catch (_) {}
  map.on('click', onMapClickPickRoutePoint);
  map.on('move', onRoutePickerMapMove);

  // Determinar coordenadas iniciales garantizando que estén dentro del área visible de la pantalla
  const currentCoords = getVisibleRoutePickerInitialCoords(target);
  window._tempRoutePickerCoords = currentCoords;

  setupRoutePickerMarkers(target, currentCoords);
  updatePickerBannerCoords(currentCoords);

  // Tour reactivo: si estamos en el paso de elegir origen o destino
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (target === 'origin' && vigiaTourCurrentStep <= 6) {
      goToVigiaTourStep(7, true);
    } else if (target === 'dest' && vigiaTourCurrentStep <= 8) {
      goToVigiaTourStep(9, true);
    }
  }
}

function setupRoutePickerMarkers(target, activeCoords) {
  clearRoutePickerPreview();

  const isOrigin = target === 'origin';
  const el = document.createElement('div');
  el.className = 'picker-pin relative flex flex-col items-center cursor-grab select-none active:cursor-grabbing';
  if (isOrigin) {
    el.innerHTML = `
      <div class="relative flex items-center justify-center">
        <div class="absolute w-12 h-12 rounded-full bg-emerald-400/40 animate-ping"></div>
        <div class="w-10 h-10 rounded-full bg-[#FFFDF9] border-2 border-emerald-500 shadow-2xl flex items-center justify-center text-lg z-10">
          🟢
        </div>
      </div>
      <div class="px-2.5 py-0.5 mt-1 rounded-full bg-[#FAF7F2]/95 border border-emerald-400 text-[10px] font-black text-emerald-800 shadow font-mono">
        Salida (Toca mapa o arrastra)
      </div>
    `;
  } else {
    el.innerHTML = `
      <div class="relative flex items-center justify-center">
        <div class="absolute w-12 h-12 rounded-full bg-rose-400/40 animate-ping"></div>
        <div class="w-10 h-10 rounded-full bg-[#FFFDF9] border-2 border-rose-500 shadow-2xl flex items-center justify-center text-lg z-10">
          🏁
        </div>
      </div>
      <div class="px-2.5 py-0.5 mt-1 rounded-full bg-[#FAF7F2]/95 border border-rose-400 text-[10px] font-black text-rose-800 shadow font-mono">
        Llegada (Toca mapa o arrastra)
      </div>
    `;
  }

  state.routePickerActiveMarker = new maplibregl.Marker({
    element: el,
    draggable: true,
    pitchAlignment: 'viewport',
    rotationAlignment: 'viewport'
  })
  .setLngLat(activeCoords)
  .addTo(map);

  state.routePickerActiveMarker.on('drag', () => {
    window._routePickerPointLockedByTap = true;
    const p = state.routePickerActiveMarker.getLngLat();
    window._tempRoutePickerCoords = [p.lng, p.lat];
    updatePickerBannerCoords([p.lng, p.lat]);
    updateRoutePickerLinePreview();
  });

  // Si el otro punto ya estaba fijado, mostrarlo de referencia
  const otherPoint = isOrigin ? window._tempRouteDest : window._tempRouteOrigin;
  if (otherPoint && typeof otherPoint.lat === 'number' && typeof otherPoint.lng === 'number') {
    const otherEl = document.createElement('div');
    otherEl.className = 'relative flex flex-col items-center select-none pointer-events-none opacity-90';
    if (isOrigin) {
      otherEl.innerHTML = `
        <div class="w-9 h-9 rounded-full bg-[#FFFDF9]/95 border-2 border-rose-500 shadow-xl flex items-center justify-center text-base">
          🏁
        </div>
        <div class="px-2 py-0.5 mt-0.5 rounded-full bg-[#FAF7F2]/95 border border-rose-400 text-[9px] font-bold text-rose-800">
          ${escapeHtml(otherPoint.name || 'Destino')}
        </div>
      `;
    } else {
      otherEl.innerHTML = `
        <div class="w-9 h-9 rounded-full bg-[#FFFDF9]/95 border-2 border-emerald-500 shadow-xl flex items-center justify-center text-base">
          🟢
        </div>
        <div class="px-2 py-0.5 mt-0.5 rounded-full bg-[#FAF7F2]/95 border border-emerald-400 text-[9px] font-bold text-emerald-800">
          ${escapeHtml(otherPoint.name || 'Origen')}
        </div>
      `;
    }

    state.routePickerPassiveMarker = new maplibregl.Marker({
      element: otherEl,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat([otherPoint.lng, otherPoint.lat])
    .addTo(map);
  }

  updateRoutePickerLinePreview();
}

function onMapClickPickRoutePoint(e) {
  if (!state.pickerMode || (state.pickerMode !== 'route_origin' && state.pickerMode !== 'route_dest')) return;
  if (!e || !e.lngLat) return;
  hapticFeedback();
  window._routePickerPointLockedByTap = true;
  const lngLat = [e.lngLat.lng, e.lngLat.lat];
  window._tempRoutePickerCoords = lngLat;

  if (state.routePickerActiveMarker) {
    state.routePickerActiveMarker.setLngLat(lngLat);
  }
  updatePickerBannerCoords(lngLat);
  updateRoutePickerLinePreview();
  if (typeof scheduleTourSpotlightUpdate === 'function') {
    scheduleTourSpotlightUpdate();
  }
}

function renderRoutePickerScreenSvgLine() {
  if (!map) return;
  const container = typeof map.getContainer === 'function' ? map.getContainer() : null;
  if (!container) return;
  let svg = document.getElementById('routePickerSvgOverlay');
  if (!window._tempRoutePickerCoords || (state.pickerMode !== 'route_origin' && state.pickerMode !== 'route_dest')) {
    if (svg) svg.innerHTML = '';
    return;
  }

  const isOrigin = state.pickerMode === 'route_origin';
  let origLngLat = null;
  let destLngLat = null;

  if (isOrigin) {
    origLngLat = window._tempRoutePickerCoords;
    if (window._tempRouteDest && typeof window._tempRouteDest.lat === 'number') {
      destLngLat = [window._tempRouteDest.lng, window._tempRouteDest.lat];
    }
  } else {
    destLngLat = window._tempRoutePickerCoords;
    if (window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number') {
      origLngLat = [window._tempRouteOrigin.lng, window._tempRouteOrigin.lat];
    }
  }

  if (!origLngLat || !destLngLat) {
    if (svg) svg.innerHTML = '';
    return;
  }

  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'routePickerSvgOverlay';
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5';
    container.appendChild(svg);
  }

  try {
    const p1 = map.project(origLngLat);
    const p2 = map.project(destLngLat);
    svg.innerHTML = `
      <line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="#0ea5e9" stroke-width="4" stroke-dasharray="8,6" stroke-linecap="round" />
    `;
  } catch (_) {}
}

function updateRoutePickerLinePreview() {
  if (!map || !window._tempRoutePickerCoords) return;

  renderRoutePickerScreenSvgLine();
  if (!window._routePickerSvgMoveBound) {
    window._routePickerSvgMoveBound = true;
    map.on('move', renderRoutePickerScreenSvgLine);
  }

  const isOrigin = state.pickerMode === 'route_origin';
  let origLngLat = null;
  let destLngLat = null;

  if (isOrigin) {
    origLngLat = window._tempRoutePickerCoords;
    if (window._tempRouteDest && typeof window._tempRouteDest.lat === 'number') {
      destLngLat = [window._tempRouteDest.lng, window._tempRouteDest.lat];
    }
  } else {
    destLngLat = window._tempRoutePickerCoords;
    if (window._tempRouteOrigin && typeof window._tempRouteOrigin.lat === 'number') {
      origLngLat = [window._tempRouteOrigin.lng, window._tempRouteOrigin.lat];
    }
  }

  const sourceId = 'source-route-picker-line';
  const layerId = 'layer-route-picker-line';

  try {
    if (!origLngLat || !destLngLat) {
      if (map.getSource(sourceId)) {
        map.getSource(sourceId).setData({ type: 'FeatureCollection', features: [] });
      }
      return;
    }

    const lineGeoJson = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [origLngLat, destLngLat]
      }
    };

    if (map.getSource(sourceId)) {
      map.getSource(sourceId).setData(lineGeoJson);
    } else {
      map.addSource(sourceId, {
        type: 'geojson',
        data: lineGeoJson
      });
    }

    if (!map.getLayer(layerId)) {
      map.addLayer({
        id: layerId,
        type: 'line',
        source: sourceId,
        paint: {
          'line-color': '#0ea5e9',
          'line-width': 4,
          'line-dasharray': [2, 2]
        }
      });
    }
  } catch (_) {}
}

function confirmPickingRoutePoint() {
  hapticFeedback();
  const target = state.pickerMode;
  const coords = window._tempRoutePickerCoords;

  if (coords && coords.length === 2) {
    resetCustomAndTripRouteDrafts();
    if (target === 'route_origin') {
      window._tempRouteOrigin = { lat: coords[1], lng: coords[0], name: 'Punto en el mapa' };
      const sel = document.getElementById('newRouteOriginGfSelect');
      if (sel) sel.value = '';
    } else if (target === 'route_dest') {
      window._tempRouteDest = { lat: coords[1], lng: coords[0], name: 'Punto en el mapa' };
      const sel = document.getElementById('newRouteDestGfSelect');
      if (sel) sel.value = '';
    }
  }

  cleanupRoutePicker();

  const banner = document.getElementById('mapPointPickerBanner');
  if (banner) banner.classList.add('hidden');

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) pointer.classList.add('hidden');
  if (typeof setTourHighlight === 'function') setTourHighlight(null);

  const modal = document.getElementById('routesPickerModal');
  if (modal) modal.classList.remove('hidden');
  switchRouteTab('create');
  updateRouteCoordsFeedback();

  if (window._tempRouteOrigin && window._tempRouteDest) {
    showToast('¡Origen y Destino listos! Configura el pasillo y guarda la ruta.', 'success');
  } else if (target === 'route_origin') {
    showToast('Punto de Salida fijado. Ahora puedes marcar el Punto de Llegada.', 'info');
  } else if (target === 'route_dest') {
    showToast('Punto de Llegada fijado.', 'info');
  }

  const gfModal = document.getElementById('geofencesMenuModal');
  if (gfModal) gfModal.classList.add('hidden');

  // Tour reactivo: cuando confirma origen avanza a destino, cuando confirma destino avanza a alertas y guardar
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (target === 'route_origin' || vigiaTourCurrentStep <= 7) {
      goToVigiaTourStep(8, true);
    } else if (target === 'route_dest' || vigiaTourCurrentStep <= 9) {
      goToVigiaTourStep(10, true);
    }
  }
}

function cancelPickingRoutePoint() {
  hapticFeedback();
  const wasEditingRoute = state.editingSafeRouteId !== null;
  cleanupRoutePicker();

  const banner = document.getElementById('mapPointPickerBanner');
  if (banner) banner.classList.add('hidden');
  const confirmRow = document.getElementById('mapPointPickerConfirmRow');
  if (confirmRow) confirmRow.classList.add('hidden');

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) pointer.classList.add('hidden');
  if (typeof setTourHighlight === 'function') setTourHighlight(null);

  if (wasEditingRoute) {
    cancelEditingSafeRoute(true);
    showToast('Modificación de ruta cancelada', 'info');
    return;
  }

  const modal = document.getElementById('routesPickerModal');
  if (modal) modal.classList.remove('hidden');
  switchRouteTab('create');
}

function cleanupRoutePicker() {
  state.pickerMode = null;
  window._routePickerPointLockedByTap = false;
  try { map.off('click', onMapClickPickRoutePoint); } catch (_) {}
  try { map.off('move', onRoutePickerMapMove); } catch (_) {}
  try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}
  clearRoutePickerPreview();
}

function clearRoutePickerPreview() {
  if (window._routePickerSvgMoveBound) {
    try { if (map && map.off) map.off('move', renderRoutePickerScreenSvgLine); } catch (_) {}
    window._routePickerSvgMoveBound = false;
  }
  if (state.routePickerActiveMarker) {
    try { state.routePickerActiveMarker.remove(); } catch (_) {}
    state.routePickerActiveMarker = null;
  }
  if (state.routePickerPassiveMarker) {
    try { state.routePickerPassiveMarker.remove(); } catch (_) {}
    state.routePickerPassiveMarker = null;
  }
  const svg = document.getElementById('routePickerSvgOverlay');
  if (svg) svg.innerHTML = '';
  const sourceId = 'source-route-picker-line';
  if (map && map.getSource && map.getSource(sourceId)) {
    try {
      map.getSource(sourceId).setData({ type: 'FeatureCollection', features: [] });
    } catch (_) {}
  }
}

function prepareSafeRouteFromTrip() {
  if (!state.historyPoints || state.historyPoints.length < 2) {
    showToast('No hay suficientes puntos GPS en la fecha seleccionada para generar una ruta.', 'warning');
    return;
  }

  const waypoints = state.snappedHistoryCoords
    ? state.snappedHistoryCoords.map(p => [p[1], p[0]])
    : state.historyPoints.map(p => [p.latitude, p.longitude]);
  window._pendingTripWaypoints = waypoints;

  const firstPt = waypoints[0];
  const lastPt = waypoints[waypoints.length - 1];

  window._tempRouteOrigin = { lat: firstPt[0], lng: firstPt[1], name: 'Inicio del recorrido' };
  window._tempRouteDest = { lat: lastPt[0], lng: lastPt[1], name: 'Fin del recorrido' };

  closeRoutesPickerModal();
  openSaveRouteFromMapModal();
}

function clearTripImportForRoute() {
  window._pendingTripWaypoints = null;
  const banner = document.getElementById('routeTripImportBanner');
  if (banner) banner.classList.add('hidden');
}

/* =========================================================================
   SELECCIÓN Y GUARDADO DIRECTO DE RUTA DESDE EL MAPA 3D
   ========================================================================= */

let currentSaveRouteType = 'school'; // 'school' | 'pedestrian' | 'car'

function handleRouteClickOnMap(e) {
  if (state.pickerMode === 'route_origin' || state.pickerMode === 'route_dest') {
    if (e && e.lngLat) onMapClickPickRoutePoint(e);
    return;
  }
  if (state.isPickingGeofencePoint) {
    if (e && e.lngLat) onMapClickPickPoint(e);
    return;
  }
  if (state.isDrawingGeofencePolygon) {
    if (e && e.lngLat) onMapClickDrawPolygon(e);
    return;
  }
  hapticFeedback();

  // 1. Resalte y activación visual de la línea de ruta en el mapa
  if (map.getLayer('layer-route-glow')) {
    map.setPaintProperty('layer-route-glow', 'line-width', 18);
    map.setPaintProperty('layer-route-glow', 'line-color', '#38bdf8');
    map.setPaintProperty('layer-route-glow', 'line-opacity', 0.9);
    setTimeout(() => {
      if (map.getLayer('layer-route-glow')) {
        map.setPaintProperty('layer-route-glow', 'line-width', 8);
        map.setPaintProperty('layer-route-glow', 'line-color', '#0284c7');
        map.setPaintProperty('layer-route-glow', 'line-opacity', 0.4);
      }
    }, 1600);
  }

  // 2. Extraer waypoints del recorrido activo (sin contaminar _pendingTripWaypoints hasta confirmar en el modal de guardado)
  const coords = state.snappedHistoryCoords || (state.historyPoints && state.historyPoints.length >= 2 ? state.historyPoints.map(p => [p.longitude, p.latitude]) : null);
  if (!coords || coords.length < 2) return;

  const waypoints = coords.map(c => [c[1], c[0]]); // [lat, lng]
  window._viewedTripWaypoints = waypoints;

  // Calcular distancia total aproximada
  let totalMeters = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalMeters += calculateHaversineDistance(
      waypoints[i][0], waypoints[i][1],
      waypoints[i+1][0], waypoints[i+1][1]
    );
  }
  window._pendingTripDistanceMeters = totalMeters;
  const distText = totalMeters >= 1000
    ? `${(totalMeters / 1000).toFixed(2)} km`
    : `${Math.round(totalMeters)} m`;
  window._viewedTripDistanceText = distText;

  const clickLngLat = e && e.lngLat ? e.lngLat : { lng: coords[Math.floor(coords.length / 2)][0], lat: coords[Math.floor(coords.length / 2)][1] };

  if (state.routeClickPopup) {
    state.routeClickPopup.remove();
    state.routeClickPopup = null;
  }

  const activeDevName = state.activeDeviceId || 'el menor';

  state.routeClickPopup = new maplibregl.Popup({
    closeButton: true,
    closeOnClick: false,
    maxWidth: '300px',
    className: 'vigia-custom-route-popup'
  })
  .setLngLat(clickLngLat)
  .setHTML(`
    <div style="font-family: inherit; color: #2C251E; padding: 12px; background: #FAF7F2; border-radius: 16px; border: 1px solid #D5C7B3; box-shadow: 0 12px 24px -5px rgba(44, 37, 30, 0.2);">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px solid #E6DDD0;">
        <div style="width: 32px; height: 32px; border-radius: 10px; background: #e0f2fe; border: 1px solid #7dd3fc; display: flex; align-items: center; justify-content: center; font-size: 16px;">
          🗺️
        </div>
        <div>
          <div style="font-weight: 800; font-size: 13px; color: #2C251E;">Recorrido de ${escapeHtml(activeDevName)}</div>
          <div style="font-size: 10px; color: #0284c7; font-family: monospace; font-weight: 600;">${escapeHtml(distText)} • ${waypoints.length} puntos</div>
        </div>
      </div>
      <p style="font-size: 11px; color: #54483B; line-height: 1.4; margin-bottom: 12px;">
        ¿Quieres guardar este trazado como una <strong>Ruta Segura supervisada</strong>?
      </p>
      <button onclick="openSaveRouteFromMapModal()" style="width: 100%; padding: 9px 12px; background: linear-gradient(to right, #0284c7, #4f46e5); color: #ffffff; font-weight: 700; font-size: 11px; border-radius: 12px; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 6px -1px rgba(14, 165, 233, 0.3);">
        <span>💾</span> <span>Guardar como Ruta Segura</span>
      </button>
    </div>
  `)
  .addTo(map);
}

function openSaveRouteFromMapModal() {
  hapticFeedback();

  if (state.routeClickPopup) {
    state.routeClickPopup.remove();
    state.routeClickPopup = null;
  }

  // Asegurar waypoints
  if (!window._pendingTripWaypoints || window._pendingTripWaypoints.length < 2) {
    if (window._viewedTripWaypoints && window._viewedTripWaypoints.length >= 2) {
      window._pendingTripWaypoints = window._viewedTripWaypoints;
      window._pendingTripDistanceText = window._viewedTripDistanceText || null;
    } else {
      const coords = state.snappedHistoryCoords || (state.historyPoints && state.historyPoints.length >= 2 ? state.historyPoints.map(p => [p.longitude, p.latitude]) : null);
      if (!coords || coords.length < 2) {
        showToast('No hay una ruta trazada en el mapa para guardar.', 'warning');
        return;
      }
      window._pendingTripWaypoints = coords.map(c => [c[1], c[0]]);
    }
  }

  const waypoints = window._pendingTripWaypoints;
  const firstPt = waypoints[0];
  const lastPt = waypoints[waypoints.length - 1];
  window._tempRouteOrigin = { lat: firstPt[0], lng: firstPt[1], name: 'Inicio del recorrido' };
  window._tempRouteDest = { lat: lastPt[0], lng: lastPt[1], name: 'Fin del recorrido' };

  // Distancia formateada
  if (!window._pendingTripDistanceText) {
    let totalM = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      totalM += calculateHaversineDistance(waypoints[i][0], waypoints[i][1], waypoints[i+1][0], waypoints[i+1][1]);
    }
    window._pendingTripDistanceText = totalM >= 1000 ? `${(totalM / 1000).toFixed(2)} km` : `${Math.round(totalM)} m`;
  }

  const summaryEl = document.getElementById('saveRouteSummaryText');
  if (summaryEl) {
    summaryEl.textContent = `${window._pendingTripDistanceText} • ${waypoints.length} puntos GPS trazados`;
  }

  const activeDevName = state.activeDeviceId || 'Menor';
  const nameInp = document.getElementById('saveRouteFromMapName');
  if (nameInp) {
    nameInp.value = `Ruta Escolar - ${activeDevName}`;
  }

  // Seleccionar Ruta Escolar por defecto
  selectSaveRouteType('school');

  // Limpiar feedback
  const fb = document.getElementById('saveRouteFromMapFeedback');
  if (fb) {
    fb.className = 'hidden';
    fb.textContent = '';
  }

  const modal = document.getElementById('saveRouteFromMapModal');
  if (modal) {
    modal.classList.remove('hidden');
  }
}

function closeSaveRouteFromMapModal() {
  hapticFeedback();
  window._pendingTripWaypoints = null;
  window._tempRouteOrigin = null;
  window._tempRouteDest = null;
  const modal = document.getElementById('saveRouteFromMapModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function selectSaveRouteType(type) {
  currentSaveRouteType = type;
  hapticFeedback();

  const btnSchool = document.getElementById('typeBtnSchool');
  const btnImserso = document.getElementById('typeBtnImserso');
  const btnPed = document.getElementById('typeBtnPedestrian');
  const btnCar = document.getElementById('typeBtnCar');

  const headerIcon = document.getElementById('saveRouteModalHeaderIcon');
  const headerSub = document.getElementById('saveRouteModalHeaderSubtitle');
  const startDesc = document.getElementById('saveRouteAlertStartDesc');
  const arrDesc = document.getElementById('saveRouteAlertArrivalDesc');
  const corridorSelect = document.getElementById('saveRouteCorridorSelect');
  const corridorBadge = document.getElementById('saveRouteCorridorBadge');
  const vehicleRow = document.getElementById('saveRouteAlertVehicleRow');
  const vehicleInp = document.getElementById('saveRouteAlertVehicle');
  const nameInp = document.getElementById('saveRouteFromMapName');

  const activeDevName = state.activeDeviceId || 'el menor';

  const activeClassSchool = 'border-sky-500 bg-sky-50 text-sky-950 shadow-sm';
  const activeClassImserso = 'border-teal-600 bg-teal-50 text-teal-950 shadow-sm';
  const activeClassPed = 'border-emerald-500 bg-emerald-50 text-emerald-950 shadow-sm';
  const activeClassCar = 'border-amber-500 bg-amber-50 text-amber-950 shadow-sm';
  const inactiveClass = 'border-[#D5C7B3] bg-[#FAF7F2] text-[#6B5E4E] hover:border-[#8A7B6B]';

  if (btnSchool) btnSchool.className = `p-3 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer ${type === 'school' ? activeClassSchool : inactiveClass}`;
  if (btnImserso) btnImserso.className = `p-3 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer ${type === 'imserso' ? activeClassImserso : inactiveClass}`;
  if (btnPed) btnPed.className = `p-3 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer ${type === 'pedestrian' ? activeClassPed : inactiveClass}`;
  if (btnCar) btnCar.className = `p-3 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer ${type === 'car' ? activeClassCar : inactiveClass}`;

  if (type === 'school') {
    if (headerIcon) headerIcon.textContent = '🚌';
    if (headerSub) headerSub.textContent = 'Supervisión de ruta en autobús escolar (colegio o instituto)';
    if (startDesc) startDesc.textContent = `Recibirás: "🚌 ${activeDevName} se ha subido al autobús escolar"`;
    if (arrDesc) arrDesc.textContent = `Recibirás: "🏫 Llegada al Colegio: ${activeDevName} ha llegado a destino"`;
    if (corridorSelect) corridorSelect.value = '80';
    if (corridorBadge) corridorBadge.textContent = 'Margen: 80m';
    if (vehicleRow) vehicleRow.classList.add('opacity-40', 'pointer-events-none');
    if (vehicleInp) vehicleInp.checked = false;
    if (nameInp && (nameInp.value.startsWith('Ruta ') || !nameInp.value)) {
      nameInp.value = `Ruta Escolar - ${activeDevName}`;
    }
  } else if (type === 'imserso') {
    if (headerIcon) headerIcon.textContent = '🚐';
    if (headerSub) headerSub.textContent = 'Supervisión de ruta en autobús del IMSERSO hacia el Centro de Día';
    if (startDesc) startDesc.textContent = `Recibirás: "🚐 ${activeDevName} se ha subido al autobús IMSERSO"`;
    if (arrDesc) arrDesc.textContent = `Recibirás: "🏥 Llegada al Centro de Día: ${activeDevName} ha llegado a destino"`;
    if (corridorSelect) corridorSelect.value = '80';
    if (corridorBadge) corridorBadge.textContent = 'Margen: 80m';
    if (vehicleRow) vehicleRow.classList.add('opacity-40', 'pointer-events-none');
    if (vehicleInp) vehicleInp.checked = false;
    if (nameInp && (nameInp.value.startsWith('Ruta ') || !nameInp.value)) {
      nameInp.value = `Ruta Centro de Día - ${activeDevName}`;
    }
  } else if (type === 'pedestrian') {
    if (headerIcon) headerIcon.textContent = '🚶';
    if (headerSub) headerSub.textContent = 'Supervisión de trayecto habitual a pie';
    if (startDesc) startDesc.textContent = `Recibirás: "🚶 ${activeDevName} ha iniciado la ruta a pie"`;
    if (arrDesc) arrDesc.textContent = `Recibirás: "✅ Llegada segura: ${activeDevName} ha llegado a destino"`;
    if (corridorSelect) corridorSelect.value = '50';
    if (corridorBadge) corridorBadge.textContent = 'Margen: 50m';
    if (vehicleRow) vehicleRow.classList.remove('opacity-40', 'pointer-events-none');
    if (vehicleInp) vehicleInp.checked = true;
    if (nameInp && (nameInp.value.startsWith('Ruta ') || !nameInp.value)) {
      nameInp.value = `Ruta a Pie - ${activeDevName}`;
    }
  } else if (type === 'car') {
    if (headerIcon) headerIcon.textContent = '🚗';
    if (headerSub) headerSub.textContent = 'Supervisión de trayecto en coche';
    if (startDesc) startDesc.textContent = `Recibirás: "🚗 ${activeDevName} se ha subido al coche e iniciado el trayecto"`;
    if (arrDesc) arrDesc.textContent = `Recibirás: "🚗 Llegada en Coche: ${activeDevName} ha completado el trayecto"`;
    if (corridorSelect) corridorSelect.value = '120';
    if (corridorBadge) corridorBadge.textContent = 'Margen: 120m';
    if (vehicleRow) vehicleRow.classList.add('opacity-40', 'pointer-events-none');
    if (vehicleInp) vehicleInp.checked = false;
    if (nameInp && (nameInp.value.startsWith('Ruta ') || !nameInp.value)) {
      nameInp.value = `Ruta en Coche - ${activeDevName}`;
    }
  }
}

function onSaveRouteCorridorChanged() {
  const sel = document.getElementById('saveRouteCorridorSelect');
  const badge = document.getElementById('saveRouteCorridorBadge');
  if (sel && badge) {
    badge.textContent = `Margen: ${sel.value}m`;
  }
}

async function submitSaveRouteFromMap() {
  hapticFeedback();

  const nameInp = document.getElementById('saveRouteFromMapName');
  const name = nameInp ? nameInp.value.trim() : '';
  const fb = document.getElementById('saveRouteFromMapFeedback');

  if (!name) {
    if (fb) {
      fb.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-300';
      fb.textContent = 'Por favor, escribe un nombre para la ruta (ej. Camino al Colegio).';
    }
    return;
  }

  if (!window._pendingTripWaypoints || window._pendingTripWaypoints.length < 2) {
    if (fb) {
      fb.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-300';
      fb.textContent = 'No hay coordenadas suficientes en el trazado seleccionado.';
    }
    return;
  }

  const targetDev = state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : '');
  if (!targetDev) {
    closeSaveRouteFromMapModal();
    openNoDevicesLinkedModal();
    return;
  }

  const btn = document.getElementById('btnSubmitSaveRouteFromMap');
  const btnTxt = document.getElementById('btnSubmitSaveRouteText');
  const btnIcon = document.getElementById('btnSubmitSaveRouteIcon');

  if (btn) btn.disabled = true;
  if (btnTxt) btnTxt.textContent = 'Guardando ruta...';
  if (btnIcon) btnIcon.textContent = '⏳';

  const alertStart = document.getElementById('saveRouteAlertStart')?.checked ?? true;
  const alertArrival = document.getElementById('saveRouteAlertArrival')?.checked ?? true;
  const alertDeviation = document.getElementById('saveRouteAlertDeviation')?.checked ?? true;
  const alertVehicle = (currentSaveRouteType === 'car' || currentSaveRouteType === 'imserso' || currentSaveRouteType === 'school') ? false : (document.getElementById('saveRouteAlertVehicle')?.checked ?? true);
  const corridorRadius = parseFloat(document.getElementById('saveRouteCorridorSelect')?.value || (currentSaveRouteType === 'car' ? 120 : (currentSaveRouteType === 'imserso' || currentSaveRouteType === 'school' ? 80 : 50)));

  let routeColor = '#0284c7';
  let maxSpeed = 25.0;
  if (currentSaveRouteType === 'school') {
    routeColor = '#0284c7';
    maxSpeed = 90.0;
  } else if (currentSaveRouteType === 'imserso') {
    routeColor = '#0d9488';
    maxSpeed = 120.0;
  } else if (currentSaveRouteType === 'pedestrian') {
    routeColor = '#10b981';
    maxSpeed = 25.0;
  } else if (currentSaveRouteType === 'car') {
    routeColor = '#f59e0b';
    maxSpeed = 120.0;
  }

  const payload = {
    device_id: targetDev,
    name: name,
    origin_name: window._tempRouteOrigin?.name || 'Origen',
    destination_name: window._tempRouteDest?.name || 'Destino',
    waypoints: window._pendingTripWaypoints,
    corridor_radius_meters: corridorRadius,
    max_speed_kmh: maxSpeed,
    color: routeColor,
    route_mode: currentSaveRouteType,
    alert_start: alertStart,
    alert_arrival: alertArrival,
    alert_deviation: alertDeviation,
    alert_immobility: true,
    alert_vehicle: alertVehicle
  };

  try {
    const res = await fetch('/api/safe-routes/from-trip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Error al guardar la ruta');
    }

    const savedRoute = await res.json();

    closeSaveRouteFromMapModal();

    const typeLabels = { school: 'Ruta Escolar (Autobús)', imserso: 'Ruta Centro de Día (IMSERSO)', pedestrian: 'Ruta a Pie', car: 'Ruta en Coche' };
    showToast(`✅ ${typeLabels[currentSaveRouteType] || 'Ruta'} '${savedRoute.name}' guardada y activada con éxito`, 'success');

    if (typeof fetchSafeRoutesList === 'function') {
      await fetchSafeRoutesList();
    }

    setTimeout(() => {
      if (typeof flyToSafeRoute === 'function') {
        flyToSafeRoute(savedRoute.id, savedRoute);
      }
    }, 500);

  } catch (err) {
    console.error('Error guardando ruta desde el mapa:', err);
    if (fb) {
      fb.className = 'p-3 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-300';
      fb.textContent = err.message || 'Error al guardar la ruta. Inténtalo de nuevo.';
    }
  } finally {
    if (btn) btn.disabled = false;
    if (btnTxt) btnTxt.textContent = 'Guardar Ruta Segura';
    if (btnIcon) btnIcon.textContent = '💾';
  }
}

window._selectedRouteMode = 'pedestrian';

function selectNewRouteMode(mode, triggerHaptic = true) {
  if (triggerHaptic) hapticFeedback();
  const selected = mode || 'pedestrian';
  window._selectedRouteMode = selected;

  const modeInp = document.getElementById('newRouteModeInput');
  const badge = document.getElementById('newRouteModeBadge');
  const btnPed = document.getElementById('newRouteModeBtnPedestrian');
  const btnSch = document.getElementById('newRouteModeBtnSchool');
  const btnIms = document.getElementById('newRouteModeBtnImserso');
  const btnCar = document.getElementById('newRouteModeBtnCar');
  const submitBtn = document.getElementById('submitCreateRouteBtn');
  const submitBtnTxt = document.getElementById('submitCreateRouteBtnText');
  const submitBtnIcon = document.getElementById('submitCreateRouteBtnIcon');
  const corridorSelect = document.getElementById('newRouteCorridorSelect');
  const colorSelect = document.getElementById('newRouteColorSelect');
  const alertVehInp = document.getElementById('newRouteAlertVehicle');
  const alertVehDesc = document.getElementById('newRouteAlertVehicleDesc');

  if (modeInp) modeInp.value = selected;

  const baseInactive = 'p-2.5 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer border-[#D5C7B3] bg-[#FAF7F2] text-[#6B5E4E] hover:border-[#8A7B6B] active:scale-95';

  if (btnPed) btnPed.className = selected === 'pedestrian'
    ? 'p-2.5 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer border-emerald-500 bg-emerald-50 text-emerald-950 shadow-sm active:scale-95'
    : baseInactive;

  if (btnSch) btnSch.className = selected === 'school'
    ? 'p-2.5 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer border-sky-500 bg-sky-50 text-sky-950 shadow-sm active:scale-95'
    : baseInactive;

  if (btnIms) btnIms.className = selected === 'imserso'
    ? 'p-2.5 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer border-teal-600 bg-teal-50 text-teal-950 shadow-sm active:scale-95'
    : baseInactive;

  if (btnCar) btnCar.className = selected === 'car'
    ? 'p-2.5 rounded-2xl border-2 transition flex flex-col items-center text-center gap-1 cursor-pointer border-amber-500 bg-amber-50 text-amber-950 shadow-sm active:scale-95'
    : baseInactive;

  if (selected === 'pedestrian') {
    if (badge) {
      badge.textContent = '🚶‍♂️ A pie (Peatonal)';
      badge.className = 'text-[10px] text-emerald-700 font-mono font-bold';
    }
    if (submitBtnIcon) submitBtnIcon.textContent = '🚶‍♂️';
    if (submitBtnTxt) submitBtnTxt.textContent = 'Crear y Calcular Ruta a Pie';
    if (submitBtn) {
      submitBtn.className = 'w-full py-2.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
    }
    if (corridorSelect) corridorSelect.value = '50';
    if (colorSelect) colorSelect.value = '#10b981';
    if (alertVehInp) {
      alertVehInp.checked = true;
      alertVehInp.disabled = false;
    }
    if (alertVehDesc) alertVehDesc.textContent = 'Avisa si la velocidad supera el ritmo a pie (> 25 km/h) sin compañía';
  } else if (selected === 'school') {
    if (badge) {
      badge.textContent = '🚌 Autobús Escolar';
      badge.className = 'text-[10px] text-sky-700 font-mono font-bold';
    }
    if (submitBtnIcon) submitBtnIcon.textContent = '🚌';
    if (submitBtnTxt) submitBtnTxt.textContent = 'Crear y Calcular Ruta en Bus Escolar';
    if (submitBtn) {
      submitBtn.className = 'w-full py-2.5 bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 hover:from-sky-500 hover:to-blue-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
    }
    if (corridorSelect) corridorSelect.value = '80';
    if (colorSelect) colorSelect.value = '#0ea5e9';
    if (alertVehInp) {
      alertVehInp.checked = false;
      alertVehInp.disabled = false;
    }
    if (alertVehDesc) alertVehDesc.textContent = 'Avisa al subir al autobús escolar y muestra 🚌 recorriendo la ruta';
  } else if (selected === 'imserso') {
    if (badge) {
      badge.textContent = '🚐 Autobús IMSERSO (Centro de Día)';
      badge.className = 'text-[10px] text-teal-800 font-mono font-bold';
    }
    if (submitBtnIcon) submitBtnIcon.textContent = '🚐';
    if (submitBtnTxt) submitBtnTxt.textContent = 'Crear y Calcular Ruta Centro de Día';
    if (submitBtn) {
      submitBtn.className = 'w-full py-2.5 bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 hover:from-teal-500 hover:to-emerald-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
    }
    if (corridorSelect) corridorSelect.value = '80';
    if (colorSelect) colorSelect.value = '#0d9488';
    if (alertVehInp) {
      alertVehInp.checked = false;
      alertVehInp.disabled = false;
    }
    if (alertVehDesc) alertVehDesc.textContent = 'Avisa al subir al autobús del IMSERSO y muestra 🚐 hacia el Centro de Día';
  } else if (selected === 'car') {
    if (badge) {
      badge.textContent = '🚗 En Vehículo / Coche';
      badge.className = 'text-[10px] text-amber-700 font-mono font-bold';
    }
    if (submitBtnIcon) submitBtnIcon.textContent = '🚗';
    if (submitBtnTxt) submitBtnTxt.textContent = 'Crear y Calcular Ruta en Coche';
    if (submitBtn) {
      submitBtn.className = 'w-full py-2.5 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 hover:from-amber-500 hover:to-orange-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
    }
    if (corridorSelect) corridorSelect.value = '120';
    if (colorSelect) colorSelect.value = '#f59e0b';
    if (alertVehInp) {
      alertVehInp.checked = false;
      alertVehInp.disabled = false;
    }
    if (alertVehDesc) alertVehDesc.textContent = 'Avisa al iniciar en coche y muestra 🚗 recorriendo el trayecto';
  }

  if (state.editingSafeRouteId) {
    if (submitBtnIcon) submitBtnIcon.textContent = '💾';
    if (submitBtnTxt) submitBtnTxt.textContent = 'Guardar Cambios de la Ruta';
    if (submitBtn) {
      submitBtn.className = 'w-full py-2.5 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 hover:from-amber-500 hover:to-orange-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
    }
  }

  // Tour reactivo: solo cuando el usuario elige modo de transporte (no durante populateRouteFormOptions) avanza al botón de origen
  if (triggerHaptic && typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (vigiaTourCurrentStep === 4 || vigiaTourCurrentStep === 5) {
      goToVigiaTourStep(6, true);
    }
  }
}

async function handleCreateSafeRoute(e) {
  e.preventDefault();
  hapticFeedback();

  const nameInp = document.getElementById('newRouteNameInput');
  const devSelect = document.getElementById('newRouteDeviceSelect');
  const corridorSelect = document.getElementById('newRouteCorridorSelect');
  const colorSelect = document.getElementById('newRouteColorSelect');
  const alertDevInp = document.getElementById('newRouteAlertDeviation');
  const alertEnterInp = document.getElementById('newRouteAlertEnter');
  const alertArrInp = document.getElementById('newRouteAlertArrival');
  const alertImmInp = document.getElementById('newRouteAlertImmobility');
  const alertVehInp = document.getElementById('newRouteAlertVehicle');
  const submitBtn = document.getElementById('submitCreateRouteBtn');
  const submitBtnTxt = document.getElementById('submitCreateRouteBtnText');
  const modeInp = document.getElementById('newRouteModeInput');

  const routeMode = (modeInp ? modeInp.value : null) || window._selectedRouteMode || 'pedestrian';

  const inTour = typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 10 && !state.editingSafeRouteId;

  let name = nameInp ? nameInp.value.trim() : '';
  if (!name && inTour) {
    name = 'Ruta Segura Casa - Colegio';
    if (nameInp) nameInp.value = name;
  }
  if (!name) {
    showRouteFormMsg('Indica un nombre para la ruta (ej: Camino al Colegio)', 'error');
    return;
  }

  const deviceId = devSelect ? devSelect.value : state.activeDeviceId;
  if (!deviceId && !inTour) {
    showRouteFormMsg('Selecciona un menor o dispositivo para la ruta', 'error');
    return;
  }

  if (inTour) {
    if (!window._tempRouteOrigin) {
      const c = (typeof map !== 'undefined' && map && map.getCenter) ? map.getCenter() : { lat: 40.28679, lng: -3.74866 };
      window._tempRouteOrigin = { lat: c.lat, lng: c.lng, name: 'Casa (Origen)' };
    }
    if (!window._tempRouteDest) {
      window._tempRouteDest = { lat: window._tempRouteOrigin.lat + 0.008, lng: window._tempRouteOrigin.lng - 0.006, name: 'Colegio (Destino)' };
    }
  }
  if (!window._tempRouteOrigin || !window._tempRouteDest) {
    showRouteFormMsg('Debes definir el Punto de Origen y de Destino (escoge una zona o usa Tocar en Mapa / Centro)', 'error');
    return;
  }

  const corridorRadius = parseFloat(corridorSelect ? corridorSelect.value : 50) || 50;
  const color = colorSelect ? colorSelect.value : (routeMode === 'car' ? '#f59e0b' : (routeMode === 'imserso' ? '#0d9488' : (routeMode === 'school' ? '#0ea5e9' : '#10b981')));
  const alertDeviation = alertDevInp ? alertDevInp.checked : true;
  const alertStart = alertEnterInp ? alertEnterInp.checked : true;
  const alertArrival = alertArrInp ? alertArrInp.checked : true;
  const alertImmobility = alertImmInp ? alertImmInp.checked : true;
  const alertVehicle = alertVehInp ? alertVehInp.checked : false;

  if (inTour) {
    const tourPayload = {
      family_id: state.familyId,
      device_id: deviceId,
      name: name,
      origin_lat: window._tempRouteOrigin.lat,
      origin_lng: window._tempRouteOrigin.lng,
      destination_lat: window._tempRouteDest.lat,
      destination_lng: window._tempRouteDest.lng,
      origin_name: window._tempRouteOrigin.name || 'Origen',
      destination_name: window._tempRouteDest.name || 'Destino',
      corridor_radius_meters: corridorRadius,
      color: color,
      route_mode: routeMode,
      alert_deviation: alertDeviation,
      alert_immobility: alertImmobility,
      alert_vehicle: alertVehicle,
      alert_start: alertStart,
      alert_arrival: alertArrival,
      is_active: true
    };
    const tourCustomWps = (window._pendingCustomWaypoints && window._pendingCustomWaypoints.length >= 2)
      ? window._pendingCustomWaypoints.slice()
      : ((window._pendingTripWaypoints && window._pendingTripWaypoints.length >= 2) ? window._pendingTripWaypoints.slice() : null);

    if (nameInp) nameInp.value = '';
    window._tempRouteOrigin = null;
    window._tempRouteDest = null;
    window._pendingTripWaypoints = null;
    window._pendingCustomWaypoints = null;
    const customBadge = document.getElementById('newRouteCustomWaypointsBadge');
    if (customBadge) customBadge.classList.add('hidden');
    clearTripImportForRoute();
    updateRouteCoordsFeedback();
    if (submitBtn) submitBtn.disabled = false;
    selectNewRouteMode(routeMode, false);

    if (deviceId) {
      showToast(`¡Ruta '${name}' creada con éxito!`, 'success');
      Promise.resolve().then(async () => {
        if (tourCustomWps) {
          tourPayload.waypoints = tourCustomWps;
        } else if (typeof window.calculateRouteDirectOnMobile === 'function') {
          const directCalc = await window.calculateRouteDirectOnMobile(
            tourPayload.origin_lat,
            tourPayload.origin_lng,
            tourPayload.destination_lat,
            tourPayload.destination_lng,
            routeMode
          );
          if (directCalc && Array.isArray(directCalc.waypoints) && directCalc.waypoints.length >= 2) {
            tourPayload.waypoints = directCalc.waypoints;
          }
        }
        const res = await fetch('/api/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(tourPayload)
        });
        if (res && res.ok) fetchSafeRoutesList();
      }).catch(err => console.warn('Error guardando ruta en tour:', err));
    } else {
      showToast(`¡Ruta de ejemplo '${name}' lista! Enlaza un móvil del menor para guardarla.`, 'success');
    }

    goToVigiaTourStep(11, true);
    return;
  }

  // Si estamos modificando una ruta existente
  if (state.editingSafeRouteId) {
    const routeId = state.editingSafeRouteId;
    if (submitBtn) submitBtn.disabled = true;
    if (submitBtnTxt) submitBtnTxt.textContent = 'Guardando cambios...';
    showRouteFormMsg('Guardando cambios de la ruta y actualizando pasillo...', 'info');

    try {
      const updatePayload = {
        name: name,
        device_id: deviceId,
        origin_lat: window._tempRouteOrigin.lat,
        origin_lng: window._tempRouteOrigin.lng,
        destination_lat: window._tempRouteDest.lat,
        destination_lng: window._tempRouteDest.lng,
        origin_name: window._tempRouteOrigin.name || 'Origen',
        destination_name: window._tempRouteDest.name || 'Destino',
        corridor_radius_meters: corridorRadius,
        color: color,
        route_mode: routeMode,
        alert_deviation: alertDeviation,
        alert_immobility: alertImmobility,
        alert_vehicle: alertVehicle,
        alert_start: alertStart,
        alert_arrival: alertArrival
      };

      if (window._pendingCustomWaypoints && window._pendingCustomWaypoints.length >= 2) {
        updatePayload.waypoints = window._pendingCustomWaypoints;
      }

      const res = await fetch(`/api/routes/${routeId}?family_id=${encodeURIComponent(state.familyId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updatePayload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Error al actualizar la ruta');
      }

      const updatedRoute = await res.json();
      state.safeRoutes.set(updatedRoute.id, updatedRoute);

      cancelEditingSafeRoute();
      showToast(`¡Ruta '${updatedRoute.name}' actualizada con éxito!`, 'success');

      await fetchSafeRoutesList();
      switchRouteTab('safe');

      setTimeout(() => {
        flyToSafeRoute(updatedRoute.id, updatedRoute);
      }, 400);

    } catch (err) {
      console.error('Error actualizando ruta segura:', err);
      showRouteFormMsg(err.message || 'Error al actualizar la ruta segura', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
    return;
  }

  const modeNameLabel = routeMode === 'car' ? 'en coche' : (routeMode === 'school' ? 'en autobús' : 'a pie');

  if (submitBtn) submitBtn.disabled = true;
  if (submitBtnTxt) submitBtnTxt.textContent = `Calculando trazado ${modeNameLabel}...`;
  showRouteFormMsg(`Trazando ruta ${modeNameLabel} con OSRM y configurando pasillo...`, 'info');

  try {
    let savedRoute = null;

    if (window._pendingTripWaypoints && window._pendingTripWaypoints.length >= 2) {
      const payload = {
        device_id: deviceId,
        name: name,
        origin_name: window._tempRouteOrigin.name || 'Origen',
        destination_name: window._tempRouteDest.name || 'Destino',
        waypoints: window._pendingTripWaypoints,
        corridor_radius_meters: corridorRadius,
        color: color,
        route_mode: routeMode,
        alert_deviation: alertDeviation,
        alert_immobility: alertImmobility,
        alert_vehicle: alertVehicle,
        alert_start: alertStart,
        alert_arrival: alertArrival
      };

      const res = await fetch('/api/safe-routes/from-trip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Error al guardar ruta desde el recorrido');
      }
      savedRoute = await res.json();
    } else {
      const payload = {
        family_id: state.familyId,
        device_id: deviceId,
        name: name,
        origin_lat: window._tempRouteOrigin.lat,
        origin_lng: window._tempRouteOrigin.lng,
        destination_lat: window._tempRouteDest.lat,
        destination_lng: window._tempRouteDest.lng,
        origin_name: window._tempRouteOrigin.name || 'Origen',
        destination_name: window._tempRouteDest.name || 'Destino',
        corridor_radius_meters: corridorRadius,
        color: color,
        route_mode: routeMode,
        alert_deviation: alertDeviation,
        alert_immobility: alertImmobility,
        alert_vehicle: alertVehicle,
        alert_start: alertStart,
        alert_arrival: alertArrival,
        is_active: true
      };

      if (window._pendingCustomWaypoints && window._pendingCustomWaypoints.length >= 2) {
        payload.waypoints = window._pendingCustomWaypoints;
      } else if (typeof window.calculateRouteDirectOnMobile === 'function') {
        const directCalc = await window.calculateRouteDirectOnMobile(
          window._tempRouteOrigin.lat,
          window._tempRouteOrigin.lng,
          window._tempRouteDest.lat,
          window._tempRouteDest.lng,
          routeMode
        );
        if (directCalc && Array.isArray(directCalc.waypoints) && directCalc.waypoints.length >= 2) {
          payload.waypoints = directCalc.waypoints;
        }
      }

      let res;
      try {
        res = await fetch('/api/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload)
        });
      } catch (netErr) {
        await new Promise(r => setTimeout(r, 1500));
        res = await fetch('/api/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Error al crear la ruta segura');
      }
      savedRoute = await res.json();
    }

    if (nameInp) nameInp.value = '';
    window._tempRouteOrigin = null;
    window._tempRouteDest = null;
    window._pendingTripWaypoints = null;
    window._pendingCustomWaypoints = null;
    const customBadge = document.getElementById('newRouteCustomWaypointsBadge');
    if (customBadge) customBadge.classList.add('hidden');
    clearTripImportForRoute();
    updateRouteCoordsFeedback();

    showRouteFormMsg('¡Ruta creada con éxito! Volando al trazado 3D...', 'success');

    await fetchSafeRoutesList();

    setTimeout(() => {
      flyToSafeRoute(savedRoute.id, savedRoute);
    }, 700);

    if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep <= 10) {
      goToVigiaTourStep(11, true);
    }

  } catch (err) {
    const rawMsg = (err && err.message) ? String(err.message) : '';
    const friendlyMsg = (rawMsg.includes('Failed to fetch') || rawMsg.includes('NetworkError') || rawMsg.includes('Load failed'))
      ? '⚠️ Sin conexión temporal con el servidor (se estaba reiniciando o hubo un corte de red). Vuelve a pulsar el botón ahora.'
      : (rawMsg || 'Error al guardar la ruta segura');
    showRouteFormMsg(friendlyMsg, 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    selectNewRouteMode(routeMode, false);
  }
}

function showRouteFormMsg(msg, type = 'info') {
  const el = document.getElementById('newRouteFormMsg');
  if (!el) return;
  el.classList.remove('hidden', 'bg-rose-50', 'text-rose-800', 'border-rose-300', 'bg-emerald-50', 'text-emerald-800', 'border-emerald-300', 'bg-sky-50', 'text-sky-800', 'border-sky-300', 'bg-rose-500/20', 'text-rose-300', 'border-rose-500/40', 'bg-emerald-500/20', 'text-emerald-300', 'border-emerald-500/40', 'bg-sky-500/20', 'text-sky-300', 'border-sky-500/40');
  el.classList.add('border');

  if (type === 'error') {
    el.classList.add('bg-rose-50', 'text-rose-800', 'border-rose-300');
  } else if (type === 'success') {
    el.classList.add('bg-emerald-50', 'text-emerald-800', 'border-emerald-300');
  } else {
    el.classList.add('bg-sky-50', 'text-sky-800', 'border-sky-300');
  }
  el.textContent = msg;
}

async function fetchSafeRoutesList() {
  const container = document.getElementById('safeRoutesListContainer');
  const countBadge = document.getElementById('routesSafeCountBadge');
  const drawerBadge = document.getElementById('drawerSafeRoutesCountBadge');

  try {
    const res = await fetch(`/api/routes?family_id=${encodeURIComponent(state.familyId)}`, { credentials: 'include' });
    if (!res.ok) return;
    const routes = await res.json();

    state.safeRoutes.clear();
    if (Array.isArray(routes)) {
      routes.forEach(r => state.safeRoutes.set(r.id, r));
    }

    const count = state.safeRoutes.size;
    if (countBadge) countBadge.textContent = count;
    if (drawerBadge) drawerBadge.textContent = count;

    renderSafeRoutesOnMap();

    if (!container) return;

    if (count === 0) {
      container.innerHTML = `
        <div class="text-center py-6 text-[#6B5E4E] text-xs bg-[#FAF7F2] rounded-xl border border-dashed border-[#D5C7B3] p-4">
          <span class="text-2xl block mb-1">🛣️</span>
          <p class="font-bold text-[#2C251E]">${window.t('rt_empty_title', 'No hay rutas seguras configuradas')}</p>
          <p class="text-[11px] text-[#6B5E4E] mt-1 mb-3">${window.t('rt_empty_desc', 'Configura caminos peatonales autorizados como "Camino al Colegio".')}</p>
          <button onclick="switchRouteTab('create')" class="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow active:scale-95 cursor-pointer">
            ${window.t('rt_empty_btn', '➕ Crear Primera Ruta Segura')}
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = '';
    state.safeRoutes.forEach(r => {
      let waypointsCount = 2;
      if (r.waypoints) {
        try {
          const wp = typeof r.waypoints === 'string' ? JSON.parse(r.waypoints) : r.waypoints;
          if (Array.isArray(wp)) waypointsCount = wp.length;
        } catch (_) {}
      } else if (r.waypoints_json) {
        try {
          const wp = JSON.parse(r.waypoints_json);
          if (Array.isArray(wp)) waypointsCount = wp.length;
        } catch (_) {}
      }

      const color = r.color || '#10b981';
      const item = document.createElement('div');
      item.className = 'p-3.5 bg-[#FFFDF9] hover:bg-[#FAF7F2] border border-[#E6DDD0] rounded-xl flex flex-col gap-2.5 transition shadow-sm';
      const hasDevAlert = r.alert_deviation !== false;
      const hasImmAlert = r.alert_immobility !== false;
      const hasVehAlert = r.alert_vehicle !== false;

      const rMode = (r.route_mode || 'pedestrian').toLowerCase();
      let modeBadge = window.t('rt_badge_walk', '🚶‍♂️ A pie');
      let modeBadgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      if (rMode === 'imserso' || rMode === 'day_center' || rMode === 'centro_dia') {
        modeBadge = window.t('rt_badge_imserso', '🚐 Bus IMSERSO · Centro de Día');
        modeBadgeClass = 'bg-teal-100 text-teal-800 border-teal-300';
      } else if (rMode === 'school' || rMode === 'bus') {
        modeBadge = window.t('rt_badge_bus', '🚌 Autobús Escolar');
        modeBadgeClass = 'bg-sky-100 text-sky-800 border-sky-300';
      } else if (rMode === 'car' || rMode === 'driving') {
        modeBadge = window.t('rt_badge_car', '🚗 En Coche');
        modeBadgeClass = 'bg-amber-100 text-amber-800 border-amber-300';
      }

      item.innerHTML = `
        <!-- Encabezado con color, nombre y tramo de origen/destino -->
        <div class="flex items-start gap-2.5 min-w-0 w-full">
          <span class="w-3.5 h-3.5 rounded-full flex-shrink-0 mt-0.5 shadow" style="background-color: ${color};"></span>
          <div class="min-w-0 flex-1">
            <div class="font-bold text-[#2C251E] text-xs sm:text-sm leading-snug break-words">${escapeHtml(r.name || 'Ruta Segura')}</div>
            <div class="text-[11px] text-[#6B5E4E] mt-1 flex items-center gap-1.5 flex-wrap">
              <span class="font-medium text-[#54483B]">${escapeHtml(r.origin_name || 'Origen')}</span>
              <span class="text-sky-600">➔</span>
              <span class="font-medium text-[#54483B]">${escapeHtml(r.destination_name || 'Destino')}</span>
              <span class="text-[#8A7B6B]">·</span>
              <span class="text-[#6B5E4E]">Pasillo: <strong class="text-[#2C251E]">${Math.round(r.corridor_radius_meters || 50)}m</strong></span>
              <span class="text-[#8A7B6B]">·</span>
              <span class="text-[#8A7B6B] font-mono text-[10px]">${waypointsCount} tramos</span>
            </div>
          </div>
        </div>

        <!-- Badges y alertas sin desbordamiento ni saltos extraños -->
        <div class="flex items-center gap-1.5 flex-wrap pt-0.5 w-full">
          <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold border ${modeBadgeClass} whitespace-nowrap">
            ${modeBadge}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${hasDevAlert ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-[#FAF7F2] text-[#8A7B6B] border border-[#E6DDD0]'}">
            ${hasDevAlert ? window.t('rt_alert_dev', '🚪 Avisa al salir / desvío') : window.t('rt_no_alert_dev', '⚪ Sin alerta desvío')}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${hasImmAlert ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-[#FAF7F2] text-[#8A7B6B] border border-[#E6DDD0]'}">
            ${hasImmAlert ? window.t('rt_alert_imm', '⏱️ Inmovilidad') : '⚪ Inmovilidad off'}
          </span>
          <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${hasVehAlert ? 'bg-purple-100 text-purple-800 border border-purple-300' : 'bg-[#FAF7F2] text-[#8A7B6B] border border-[#E6DDD0]'}">
            ${hasVehAlert ? window.t('rt_alert_veh', '🚗 Vehículo') : '⚪ Vehículo off'}
          </span>
        </div>

        <!-- Botones de acción alineados en fila independiente adaptable -->
        <div class="flex items-center gap-1.5 pt-2 border-t border-[#E6DDD0] justify-end flex-wrap sm:flex-nowrap w-full">
          <button onclick="openEditSafeRoute(${r.id})" class="flex-1 sm:flex-initial px-2.5 py-1.5 bg-amber-100 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-300 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap" title="Modificar parámetros, alertas y radio del pasillo">
            <span>✏️</span> ${window.t('gf_btn_modify', 'Modificar')}
          </button>
          <button onclick="flyToSafeRoute(${r.id})" class="flex-1 sm:flex-initial px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-300 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap" title="Volar a la ruta en 3D">
            <span>🚀</span> Volar
          </button>
          <button onclick="startRoute3dEditorForExistingRoute(${r.id})" class="flex-1 sm:flex-initial px-2.5 py-1.5 bg-purple-100 hover:bg-purple-600 text-purple-800 hover:text-white border border-purple-300 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap" title="Ajustar y modificar trazado con puntos en el mapa 3D">
            <span>📍</span> Puntos
          </button>
          <button onclick="deleteSafeRoute(${r.id})" class="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs transition active:scale-95 cursor-pointer flex-shrink-0" title="Eliminar ruta">
            🗑️
          </button>
        </div>
      `;
      container.appendChild(item);
    });
  } catch (err) {
    console.error('Error cargando rutas seguras:', err);
  }
}

async function deleteSafeRoute(routeId) {
  if (!confirm('¿Deseas eliminar esta ruta segura?')) return;
  try {
    const res = await fetch(`/api/routes/${routeId}?family_id=${encodeURIComponent(state.familyId)}`, {
      method: 'DELETE',
      credentials: 'include'
    });
    if (res.ok) {
      if (state.editingSafeRouteId && Number(state.editingSafeRouteId) === Number(routeId)) {
        cancelEditingSafeRoute();
      }
      state.safeRoutes.delete(Number(routeId));
      state.safeRoutes.delete(String(routeId));
      if (state.activeSafeRoute && String(state.activeSafeRoute.id) === String(routeId)) {
        clearSafeRouteFromMap();
      }
      removeSafeRouteFromMap(routeId);
      renderSafeRoutesOnMap();
      await fetchSafeRoutesList();
    }
  } catch (err) {
    console.error('Error eliminando ruta:', err);
  }
}

function openEditSafeRoute(routeId) {
  hapticFeedback();
  const r = state.safeRoutes.get(Number(routeId)) || state.safeRoutes.get(String(routeId));
  if (!r) {
    showToast('No se encontró la ruta seleccionada', 'error');
    return;
  }

  if (state.safeRoutePopup) {
    try { state.safeRoutePopup.remove(); } catch (_) {}
    state.safeRoutePopup = null;
  }

  state.editingSafeRouteId = Number(r.id);

  const modal = document.getElementById('routesPickerModal');
  if (modal) modal.classList.remove('hidden');

  // Cambiar a la pestaña de creación/edición
  switchRouteTab('create');

  // Mostrar banner de modo edición y botón de cancelar
  const editBanner = document.getElementById('routeEditModeBanner');
  const editBannerText = document.getElementById('routeEditModeBannerText');
  if (editBanner) editBanner.classList.remove('hidden');
  if (editBannerText) {
    editBannerText.innerHTML = `Modificando ruta: <span class="font-extrabold text-amber-950">${escapeHtml(r.name || 'Ruta Segura')}</span>`;
  }
  const cancelEditBtn = document.getElementById('cancelEditSafeRouteBtn');
  if (cancelEditBtn) cancelEditBtn.classList.remove('hidden');

  // Rellenar campos del formulario
  const nameInp = document.getElementById('newRouteNameInput');
  if (nameInp) nameInp.value = r.name || '';

  const devSelect = document.getElementById('newRouteDeviceSelect');
  if (devSelect && r.device_id) devSelect.value = r.device_id;

  // Modo de transporte (pedestrian, school, car)
  const rMode = r.route_mode || 'pedestrian';
  selectNewRouteMode(rMode, false);

  // Pasillo de seguridad (radio en metros)
  const corridorSelect = document.getElementById('newRouteCorridorSelect');
  if (corridorSelect) {
    const radStr = String(Math.round(r.corridor_radius_meters || 50));
    let match = false;
    for (let opt of corridorSelect.options) {
      if (opt.value === radStr) {
        corridorSelect.value = radStr;
        match = true;
        break;
      }
    }
    if (!match) {
      const opt = document.createElement('option');
      opt.value = radStr;
      opt.textContent = `${radStr}m (Guardado)`;
      opt.selected = true;
      corridorSelect.appendChild(opt);
    }
  }

  // Color de la ruta
  const colorSelect = document.getElementById('newRouteColorSelect');
  if (colorSelect && r.color) {
    colorSelect.value = r.color;
  }

  // Alertas
  const alertDevInp = document.getElementById('newRouteAlertDeviation');
  const alertEnterInp = document.getElementById('newRouteAlertEnter');
  const alertArrInp = document.getElementById('newRouteAlertArrival');
  const alertImmInp = document.getElementById('newRouteAlertImmobility');
  const alertVehInp = document.getElementById('newRouteAlertVehicle');

  if (alertDevInp) alertDevInp.checked = (r.alert_deviation !== false);
  if (alertEnterInp) alertEnterInp.checked = (r.alert_start !== false);
  if (alertArrInp) alertArrInp.checked = (r.alert_arrival !== false);
  if (alertImmInp) alertImmInp.checked = (r.alert_immobility !== false);
  if (alertVehInp) alertVehInp.checked = (r.alert_vehicle === true);

  // Origen y Destino
  window._tempRouteOrigin = {
    lat: r.origin_lat,
    lng: r.origin_lng,
    name: r.origin_name || 'Origen'
  };
  window._tempRouteDest = {
    lat: r.destination_lat,
    lng: r.destination_lng,
    name: r.destination_name || 'Destino'
  };

  // Si origen/destino coinciden con geofences existentes, marcarlas en los selects
  const origSelect = document.getElementById('newRouteOriginGfSelect');
  const destSelect = document.getElementById('newRouteDestGfSelect');
  if (origSelect) origSelect.value = '';
  if (destSelect) destSelect.value = '';

  state.geofences.forEach(gf => {
    if (origSelect && Math.abs(gf.latitude - r.origin_lat) < 0.0001 && Math.abs(gf.longitude - r.origin_lng) < 0.0001) {
      origSelect.value = gf.id;
    }
    if (destSelect && Math.abs(gf.latitude - r.destination_lat) < 0.0001 && Math.abs(gf.longitude - r.destination_lng) < 0.0001) {
      destSelect.value = gf.id;
    }
  });

  updateRouteCoordsFeedback();

  // Cargar waypoints existentes
  let waypoints = [];
  if (Array.isArray(r.waypoints) && r.waypoints.length > 0) {
    waypoints = JSON.parse(JSON.stringify(r.waypoints));
  } else if (r.waypoints_json) {
    try { waypoints = JSON.parse(r.waypoints_json); } catch (_) {}
  } else if (typeof r.waypoints === 'string') {
    try { waypoints = JSON.parse(r.waypoints); } catch (_) {}
  }

  if (waypoints && waypoints.length >= 2) {
    window._pendingCustomWaypoints = waypoints;
    const badge = document.getElementById('newRouteCustomWaypointsBadge');
    const countTxt = document.getElementById('newRouteCustomWaypointsCount');
    if (badge) badge.classList.remove('hidden');
    if (countTxt) countTxt.textContent = `Trazado personalizado (${waypoints.length} puntos)`;
  } else {
    window._pendingCustomWaypoints = null;
    const badge = document.getElementById('newRouteCustomWaypointsBadge');
    if (badge) badge.classList.add('hidden');
  }

  // Actualizar botón de envío a Guardar Cambios
  const submitBtnTxt = document.getElementById('submitCreateRouteBtnText');
  const submitBtnIcon = document.getElementById('submitCreateRouteBtnIcon');
  const submitBtn = document.getElementById('submitCreateRouteBtn');
  if (submitBtnTxt) submitBtnTxt.textContent = 'Guardar Cambios de la Ruta';
  if (submitBtnIcon) submitBtnIcon.textContent = '💾';
  if (submitBtn) {
    submitBtn.className = 'flex-[2] w-full py-2.5 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-600 hover:from-amber-500 hover:to-orange-500 text-white font-extrabold rounded-xl text-xs shadow-lg transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer';
  }

  showToast(`Modificando parámetros de '${r.name || 'Ruta'}'`, 'info');
}

function cancelEditingSafeRoute(switchToSafeTab = true) {
  state.editingSafeRouteId = null;
  cleanupRoutePicker();
  if (state.routeEditor3d && state.routeEditor3d.active) {
    try { clearRoute3dEditorLayer(); } catch (_) {}
  }

  const editBanner = document.getElementById('routeEditModeBanner');
  if (editBanner) editBanner.classList.add('hidden');
  const cancelEditBtn = document.getElementById('cancelEditSafeRouteBtn');
  if (cancelEditBtn) cancelEditBtn.classList.add('hidden');
  const formMsg = document.getElementById('newRouteFormMsg');
  if (formMsg) formMsg.classList.add('hidden');
  const pickerBanner = document.getElementById('mapPointPickerBanner');
  if (pickerBanner) pickerBanner.classList.add('hidden');
  const confirmRow = document.getElementById('mapPointPickerConfirmRow');
  if (confirmRow) confirmRow.classList.add('hidden');

  const nameInp = document.getElementById('newRouteNameInput');
  if (nameInp) nameInp.value = '';

  const origSelect = document.getElementById('newRouteOriginGfSelect');
  const destSelect = document.getElementById('newRouteDestGfSelect');
  if (origSelect) origSelect.value = '';
  if (destSelect) destSelect.value = '';

  window._tempRouteOrigin = null;
  window._tempRouteDest = null;
  window._pendingTripWaypoints = null;
  window._pendingCustomWaypoints = null;

  const customBadge = document.getElementById('newRouteCustomWaypointsBadge');
  if (customBadge) customBadge.classList.add('hidden');

  updateRouteCoordsFeedback();
  selectNewRouteMode(window._selectedRouteMode || 'pedestrian', false);

  if (switchToSafeTab) {
    const modal = document.getElementById('routesPickerModal');
    if (modal && !modal.classList.contains('hidden')) {
      switchRouteTab('safe');
    }
  }
}

function flyToSafeRoute(routeId, routeData) {
  const r = routeData || state.safeRoutes.get(Number(routeId)) || state.safeRoutes.get(String(routeId));
  if (!r) return;

  closeRoutesPickerModal();
  collapseBottomSheet();

  let waypoints = [];
  if (Array.isArray(r.waypoints) && r.waypoints.length > 0) {
    waypoints = r.waypoints;
  } else if (r.waypoints_json) {
    try { waypoints = JSON.parse(r.waypoints_json); } catch (_) {}
  } else if (typeof r.waypoints === 'string') {
    try { waypoints = JSON.parse(r.waypoints); } catch (_) {}
  }

  if (!waypoints || waypoints.length < 2) {
    if (r.origin_lat && r.destination_lat) {
      waypoints = [
        [r.origin_lat, r.origin_lng],
        [r.destination_lat, r.destination_lng]
      ];
    }
  }

  if (waypoints && waypoints.length >= 2) {
    state.activeSafeRoute = {
      id: r.id,
      name: r.name,
      color: r.color || '#10b981',
      corridorRadius: r.corridor_radius_meters || 50,
      waypoints: waypoints
    };

    renderSafeRoutesOnMap();
    renderSafeRouteOnMap(waypoints, r.color || '#10b981', r.corridor_radius_meters || 50, r.name);

    const coords = waypoints.map(p => Array.isArray(p) ? [p[1], p[0]] : [p.lng || p.longitude, p.lat || p.latitude]);
    const bounds = coords.reduce((b, coord) => {
      return b.extend(coord);
    }, new maplibregl.LngLatBounds(coords[0], coords[0]));

    map.fitBounds(bounds, {
      padding: { top: 90, bottom: 200, left: 60, right: 60 },
      pitch: state.currentStyleKey === 'liberty' ? 45 : 0,
      bearing: state.currentStyleKey === 'liberty' ? 20 : 0,
      duration: 1800
    });

    // Mostrar popup interactivo con información de la ruta tras el vuelo
    const midIdx = Math.floor(coords.length / 2);
    setTimeout(() => {
      showSafeRoutePopup(r, coords[midIdx]);
    }, 1900);
  }
}

function renderSafeRouteOnMap(waypoints, color = '#10b981', corridorRadius = 50, routeName = 'Ruta Segura') {
  if (!map || !waypoints || waypoints.length < 2) return;

  const sourceId = 'source-safe-route-active';
  const corridorLayerId = 'layer-safe-route-corridor';
  const coreLayerId = 'layer-safe-route-core';

  // waypoints son [lat, lng] -> MapLibre usa [lng, lat]
  const lineCoords = waypoints.map(p => [p[1], p[0]]);

  try {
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

    const corridorWidth = Math.max(16, Math.min(corridorRadius * 0.45, 30));

    if (!map.getLayer(corridorLayerId)) {
      map.addLayer({
        id: corridorLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'visible'
        },
        paint: {
          'line-color': color,
          'line-width': corridorWidth,
          'line-opacity': 0.32,
          'line-blur': 2.5
        }
      });
    } else {
      map.setPaintProperty(corridorLayerId, 'line-color', color);
      map.setPaintProperty(corridorLayerId, 'line-width', corridorWidth);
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
          'line-color': color,
          'line-width': 5,
          'line-opacity': 0.95
        }
      });
    } else {
      map.setPaintProperty(coreLayerId, 'line-color', color);
    }
  } catch (_) {}

  // Marcadores de Inicio y Fin de Ruta
  if (state.safeRouteMarkers && state.safeRouteMarkers.length) {
    state.safeRouteMarkers.forEach(m => m.remove());
    state.safeRouteMarkers = [];
  }

  const startEl = document.createElement('div');
  startEl.className = 'glass-hud px-2 py-0.5 rounded-full text-[9px] font-bold text-emerald-800 border border-emerald-500/50 shadow flex items-center gap-1';
  startEl.innerHTML = `<span>🟢</span> <span>${escapeHtml(routeName || 'Inicio')}</span>`;
  const mStart = new maplibregl.Marker({ element: startEl, pitchAlignment: 'viewport' })
    .setLngLat(lineCoords[0])
    .addTo(map);
  state.safeRouteMarkers.push(mStart);

  const endEl = document.createElement('div');
  endEl.className = 'glass-hud px-2 py-0.5 rounded-full text-[9px] font-bold text-rose-800 border border-rose-500/50 shadow flex items-center gap-1';
  endEl.innerHTML = `<span>🏁</span> <span>Destino</span>`;
  const mEnd = new maplibregl.Marker({ element: endEl, pitchAlignment: 'viewport' })
    .setLngLat(lineCoords[lineCoords.length - 1])
    .addTo(map);
  state.safeRouteMarkers.push(mEnd);
}

function clearSafeRouteFromMap() {
  state.activeSafeRoute = null;
  renderSafeRoutesOnMap();
  const sourceId = 'source-safe-route-active';
  if (map && map.getSource && map.getSource(sourceId)) {
    map.getSource(sourceId).setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: [] }
    });
  }
}

/* =========================================================================
   EDITOR DE RUTAS 3D (NODOS ARRASTRABLES Y PUNTOS INTERMEDIOS EN MAPLIBRE)
   ========================================================================= */

function simplifyWaypoints(points, toleranceMeters = 2.5) {
  if (!points || points.length <= 2) return points;

  function perpendicularDist(pt, lineA, lineB) {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const lat = (lineA[0] + lineB[0]) / 2;
    const cosLat = Math.cos(toRad(lat));

    const ax = lineA[1] * cosLat, ay = lineA[0];
    const bx = lineB[1] * cosLat, by = lineB[0];
    const px = pt[1] * cosLat, py = pt[0];

    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) {
      const ddx = px - ax, ddy = py - ay;
      return Math.sqrt(ddx * ddx + ddy * ddy) * R * (Math.PI / 180);
    }
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx, qy = ay + t * dy;
    const ex = (px - qx) * cosLat * R * (Math.PI / 180);
    const ey = (py - qy) * R * (Math.PI / 180);
    return Math.sqrt(ex * ex + ey * ey);
  }

  function rdp(pts, tol) {
    if (pts.length <= 2) return pts;
    let maxDist = 0, maxIdx = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = perpendicularDist(pts[i], pts[0], pts[pts.length - 1]);
      if (d > maxDist) { maxDist = d; maxIdx = i; }
    }
    if (maxDist > tol) {
      const left = rdp(pts.slice(0, maxIdx + 1), tol);
      const right = rdp(pts.slice(maxIdx), tol);
      return [...left.slice(0, -1), ...right];
    }
    return [pts[0], pts[pts.length - 1]];
  }

  return rdp(points, toleranceMeters);
}

function clearCustomWaypointsDraft() {
  window._pendingCustomWaypoints = null;
  const badge = document.getElementById('newRouteCustomWaypointsBadge');
  if (badge) badge.classList.add('hidden');
  showToast('Trazado restablecido al cálculo automático', 'info');
}

async function startRoute3dEditorFromForm() {
  hapticFeedback();
  if (!window._tempRouteOrigin || !window._tempRouteDest) {
    showRouteFormMsg('Debes definir el Punto de Origen y de Destino antes de ajustar el trazado', 'error');
    return;
  }

  const nameInp = document.getElementById('newRouteNameInput');
  const corridorSelect = document.getElementById('newRouteCorridorSelect');
  const colorSelect = document.getElementById('newRouteColorSelect');
  const modeInp = document.getElementById('newRouteModeInput');

  const routeName = (nameInp && nameInp.value.trim()) ? nameInp.value.trim() : 'Nueva Ruta';
  const corridorRadius = parseFloat(corridorSelect ? corridorSelect.value : 50) || 50;
  const color = colorSelect ? colorSelect.value : '#10b981';
  const routeMode = (modeInp ? modeInp.value : null) || window._selectedRouteMode || 'pedestrian';

  let waypoints = [];

  if (window._pendingCustomWaypoints && window._pendingCustomWaypoints.length >= 2) {
    waypoints = JSON.parse(JSON.stringify(window._pendingCustomWaypoints));
  } else if (window._pendingTripWaypoints && window._pendingTripWaypoints.length >= 2) {
    waypoints = simplifyWaypoints(window._pendingTripWaypoints, 2.5);
  } else {
    showRouteFormMsg('Calculando trazado inicial con OSRM para editar...', 'info');
    try {
      const calcMode = (routeMode === 'car' || routeMode === 'school' || routeMode === 'imserso' || routeMode === 'day_center' || routeMode === 'centro_dia' || routeMode === 'driving') ? 'driving' : 'pedestrian';
      const directRes = (typeof window.calculateRouteDirectOnMobile === 'function')
        ? await window.calculateRouteDirectOnMobile(
            window._tempRouteOrigin.lat,
            window._tempRouteOrigin.lng,
            window._tempRouteDest.lat,
            window._tempRouteDest.lng,
            calcMode
          )
        : null;
      const res = (directRes && Array.isArray(directRes.waypoints) && directRes.waypoints.length >= 2)
        ? { ok: true, json: async () => ({ waypoints: directRes.waypoints }) }
        : await fetch('/api/routes/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          origin_lat: window._tempRouteOrigin.lat,
          origin_lng: window._tempRouteOrigin.lng,
          destination_lat: window._tempRouteDest.lat,
          destination_lng: window._tempRouteDest.lng,
          mode: calcMode
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.waypoints && data.waypoints.length >= 2) {
          waypoints = simplifyWaypoints(data.waypoints, 2.5);
        }
      }
    } catch (err) {
      console.warn('Error calculando ruta para editor 3D:', err);
    }

    if (!waypoints || waypoints.length < 2) {
      waypoints = [
        [window._tempRouteOrigin.lat, window._tempRouteOrigin.lng],
        [window._tempRouteDest.lat, window._tempRouteDest.lng]
      ];
    }
  }

  if (waypoints.length > 35) {
    waypoints = simplifyWaypoints(waypoints, 5.0);
  }

  closeRoutesPickerModal();
  collapseBottomSheet();

  state.routeEditor3d = {
    active: true,
    mode: state.editingSafeRouteId ? 'existing' : 'draft',
    routeId: state.editingSafeRouteId || null,
    routeName: routeName,
    color: color,
    corridorRadius: corridorRadius,
    waypoints: JSON.parse(JSON.stringify(waypoints)),
    history: [JSON.parse(JSON.stringify(waypoints))],
    markers: [],
    midMarkers: []
  };

  openRoute3dEditor();
}

function startRoute3dEditorForExistingRoute(routeId) {
  hapticFeedback();
  const r = state.safeRoutes.get(Number(routeId)) || state.safeRoutes.get(String(routeId));
  if (!r) {
    showToast('No se encontró la ruta seleccionada', 'error');
    return;
  }

  if (state.safeRoutePopup) {
    try { state.safeRoutePopup.remove(); } catch (_) {}
    state.safeRoutePopup = null;
  }

  let waypoints = [];
  if (Array.isArray(r.waypoints) && r.waypoints.length > 0) {
    waypoints = JSON.parse(JSON.stringify(r.waypoints));
  } else if (r.waypoints_json) {
    try { waypoints = JSON.parse(r.waypoints_json); } catch (_) {}
  } else if (typeof r.waypoints === 'string') {
    try { waypoints = JSON.parse(r.waypoints); } catch (_) {}
  }

  if (!waypoints || waypoints.length < 2) {
    if (r.origin_lat && r.destination_lat) {
      waypoints = [
        [r.origin_lat, r.origin_lng],
        [r.destination_lat, r.destination_lng]
      ];
    }
  }

  if (!waypoints || waypoints.length < 2) {
    showToast('La ruta no contiene coordenadas válidas para editar', 'error');
    return;
  }

  if (waypoints.length > 35) {
    waypoints = simplifyWaypoints(waypoints, 2.5);
    if (waypoints.length > 35) {
      waypoints = simplifyWaypoints(waypoints, 4.5);
    }
  }

  closeRoutesPickerModal();
  collapseBottomSheet();

  state.routeEditor3d = {
    active: true,
    mode: 'existing',
    routeId: r.id,
    routeName: r.name || 'Ruta Segura',
    color: r.color || '#10b981',
    corridorRadius: r.corridor_radius_meters || 50,
    waypoints: JSON.parse(JSON.stringify(waypoints)),
    history: [JSON.parse(JSON.stringify(waypoints))],
    markers: [],
    midMarkers: []
  };

  openRoute3dEditor();
}

function openRoute3dEditor() {
  if (!state.routeEditor3d) return;

  if (typeof cleanupTourPickerStates === 'function') cleanupTourPickerStates();

  // Limpiar ruta activa normal temporalmente
  const safeSource = map.getSource('source-safe-route-active');
  if (safeSource) {
    safeSource.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } });
  }
  if (state.routeEditor3d.routeId) {
    removeSafeRouteFromMap(state.routeEditor3d.routeId);
  }
  if (state.safeRouteMarkers && state.safeRouteMarkers.length) {
    state.safeRouteMarkers.forEach(m => m.remove());
    state.safeRouteMarkers = [];
  }

  const banner = document.getElementById('routeEditor3dBanner');
  if (banner) banner.classList.remove('hidden');

  const titleEl = document.getElementById('routeEditor3dTitle');
  const subEl = document.getElementById('routeEditor3dSubtitle');
  if (titleEl) {
    titleEl.textContent = state.routeEditor3d.mode === 'existing'
      ? `Editando '${state.routeEditor3d.routeName}'`
      : 'Modo Editor de Ruta 3D';
  }
  if (subEl) {
    subEl.textContent = 'Arrastra los puntos o pulsa "+" para curvar el trazado';
  }

  // Enfocar cámara 3D sobre el trazado
  const wpts = state.routeEditor3d.waypoints;
  if (wpts && wpts.length >= 2) {
    const coords = wpts.map(p => [p[1], p[0]]);
    const bounds = coords.reduce((b, coord) => b.extend(coord), new maplibregl.LngLatBounds(coords[0], coords[0]));
    map.fitBounds(bounds, {
      padding: { top: 110, bottom: 180, left: 60, right: 60 },
      pitch: state.currentStyleKey === 'liberty' ? 45 : 0,
      bearing: state.currentStyleKey === 'liberty' ? 15 : 0,
      duration: 1200
    });
  }

  renderRoute3dEditorMap();
  updateRoute3dRadiusUI(state.routeEditor3d.corridorRadius || 50);
}

function updateRoute3dRadiusUI(radius) {
  const rad = Math.round(Number(radius) || 50);
  const badge = document.getElementById('routeEditor3dRadiusBadge');
  if (badge) badge.textContent = `${rad}m`;

  const pills = document.querySelectorAll('.route-3d-radius-pill');
  pills.forEach(pill => {
    const pRad = Number(pill.getAttribute('data-radius'));
    if (pRad === rad) {
      pill.className = 'route-3d-radius-pill px-2 py-0.5 rounded-lg text-[10px] font-bold transition active:scale-95 bg-purple-600 text-white border border-purple-500 cursor-pointer shadow';
    } else {
      pill.className = 'route-3d-radius-pill px-2 py-0.5 rounded-lg text-[10px] font-bold transition active:scale-95 bg-[#FFFDF9] text-[#54483B] hover:bg-[#F2EAE0] border border-[#D5C7B3] cursor-pointer';
    }
  });
}

function setRoute3dCorridorRadius(radius) {
  hapticFeedback();
  if (!state.routeEditor3d) return;
  const rad = Number(radius) || 50;
  state.routeEditor3d.corridorRadius = rad;
  updateRoute3dRadiusUI(rad);

  // Actualizar ancho visual del pasillo en el mapa MapLibre en vivo
  const corridorLayerId = 'layer-route-editor-3d-corridor';
  if (map && map.getLayer && map.getLayer(corridorLayerId)) {
    const corridorWidth = Math.max(16, Math.min(rad * 0.45, 30));
    map.setPaintProperty(corridorLayerId, 'line-width', corridorWidth);
  }
  showToast(`Radio pasillo en vivo: ${rad}m`, 'info');
}

function renderRoute3dEditorMap() {
  if (!map || !state.routeEditor3d || !state.routeEditor3d.waypoints || state.routeEditor3d.waypoints.length < 2) return;

  const sourceId = 'source-route-editor-3d';
  const corridorLayerId = 'layer-route-editor-3d-corridor';
  const coreLayerId = 'layer-route-editor-3d-core';
  const color = state.routeEditor3d.color || '#7c3aed';
  const corridorRadius = state.routeEditor3d.corridorRadius || 50;
  const corridorWidth = Math.max(16, Math.min(corridorRadius * 0.45, 30));

  const lineCoords = state.routeEditor3d.waypoints.map(p => [p[1], p[0]]);
  try {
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

    // Pasillo de seguridad
    if (!map.getLayer(corridorLayerId)) {
      map.addLayer({
        id: corridorLayerId,
        type: 'line',
        source: sourceId,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'visible'
        },
        paint: {
          'line-color': color,
          'line-width': corridorWidth,
          'line-opacity': 0.35,
          'line-blur': 2.5
        }
      });
    } else {
      map.setPaintProperty(corridorLayerId, 'line-color', color);
      map.setPaintProperty(corridorLayerId, 'line-width', corridorWidth);
    }

    // Línea central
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
          'line-color': color,
          'line-width': 5,
          'line-opacity': 0.95
        }
      });
    } else {
      map.setPaintProperty(coreLayerId, 'line-color', color);
    }
  } catch (_) {}

  rebuildRoute3dEditorHandles();
}

function updateRoute3dEditorSourceData() {
  if (!map || !state.routeEditor3d || !state.routeEditor3d.waypoints) return;
  const lineCoords = state.routeEditor3d.waypoints.map(p => [p[1], p[0]]);
  const source = map.getSource('source-route-editor-3d');
  if (source) {
    source.setData({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: lineCoords
      }
    });
  }
}

function rebuildRoute3dEditorHandles() {
  if (!state.routeEditor3d) return;

  if (state.routeEditor3d.markers && state.routeEditor3d.markers.length) {
    state.routeEditor3d.markers.forEach(m => m.remove());
    state.routeEditor3d.markers = [];
  }
  if (state.routeEditor3d.midMarkers && state.routeEditor3d.midMarkers.length) {
    state.routeEditor3d.midMarkers.forEach(m => m.remove());
    state.routeEditor3d.midMarkers = [];
  }

  const wpts = state.routeEditor3d.waypoints;
  if (!wpts || wpts.length < 2) return;

  const countEl = document.getElementById('routeEditor3dPointsCount');
  if (countEl) countEl.textContent = `${wpts.length} puntos`;

  const undoBtn = document.getElementById('btnRouteEditor3dUndo');
  const canUndo = state.routeEditor3d.history && state.routeEditor3d.history.length > 1;
  if (undoBtn) {
    undoBtn.disabled = !canUndo;
    undoBtn.classList.toggle('opacity-50', !canUndo);
  }

  wpts.forEach((pt, idx) => {
    const isEndpoint = (idx === 0 || idx === wpts.length - 1);
    const el = document.createElement('div');

    if (idx === 0) {
      el.className = 'w-7 h-7 rounded-full bg-emerald-500 border-2 border-white shadow-2xl flex items-center justify-center text-xs font-black text-white cursor-grab active:cursor-grabbing hover:scale-125 transition-transform select-none';
      el.style.boxShadow = '0 3px 10px rgba(0,0,0,0.6)';
      el.textContent = 'A';
      el.title = 'Origen (Arrastra para mover)';
    } else if (idx === wpts.length - 1) {
      el.className = 'w-7 h-7 rounded-full bg-rose-500 border-2 border-white shadow-2xl flex items-center justify-center text-xs font-black text-white cursor-grab active:cursor-grabbing hover:scale-125 transition-transform select-none';
      el.style.boxShadow = '0 3px 10px rgba(0,0,0,0.6)';
      el.textContent = 'B';
      el.title = 'Destino (Arrastra para mover)';
    } else {
      el.className = 'w-4 h-4 rounded-full bg-purple-600 border-2 border-white shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-125 transition-transform select-none';
      el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.5)';
      el.title = `Punto intermedio #${idx} (Arrastra para doblar curva • Clica para borrar)`;
    }

    const marker = new maplibregl.Marker({
      element: el,
      draggable: true,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat([pt[1], pt[0]])
    .addTo(map);

    marker.on('drag', () => {
      const { lng, lat } = marker.getLngLat();
      state.routeEditor3d.waypoints[idx] = [
        Math.round(lat * 1000000) / 1000000,
        Math.round(lng * 1000000) / 1000000
      ];
      updateRoute3dEditorSourceData();
    });

    marker.on('dragend', () => {
      pushRoute3dHistory();
      rebuildRoute3dEditorHandles();
    });

    if (!isEndpoint && wpts.length > 2) {
      const popup = new maplibregl.Popup({ offset: 12, closeButton: false })
        .setHTML(`
          <div style="text-align:center; padding: 4px; min-width: 130px; font-family: system-ui, sans-serif;">
            <div style="font-size:11px; font-weight:bold; color:#1e293b; margin-bottom: 3px;">Punto #${idx}</div>
            <p style="font-size:10px; color:#64748b; margin: 0 0 6px 0;">¿Deseas quitar este nodo?</p>
            <button onclick="window.deleteRoute3dWaypoint(${idx})" style="background:#ef4444; color:white; border:none; border-radius:6px; padding:4px 8px; font-size:10px; font-weight:bold; cursor:pointer; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 3px rgba(0,0,0,0.3);">
              <span>🗑️</span> Quitar punto
            </button>
          </div>
        `);
      marker.setPopup(popup);
    }

    state.routeEditor3d.markers.push(marker);
  });

  for (let i = 0; i < wpts.length - 1; i++) {
    const midLat = (wpts[i][0] + wpts[i + 1][0]) / 2;
    const midLng = (wpts[i][1] + wpts[i + 1][1]) / 2;
    const segIdx = i;

    const midEl = document.createElement('div');
    midEl.className = 'w-4 h-4 rounded-full bg-white text-purple-700 font-extrabold border-2 border-purple-600 shadow-md cursor-pointer hover:scale-130 hover:bg-purple-50 transition-transform flex items-center justify-center text-xs leading-none select-none';
    midEl.textContent = '+';
    midEl.title = 'Insertar punto intermedio aquí';

    const midMarker = new maplibregl.Marker({
      element: midEl,
      pitchAlignment: 'viewport',
      rotationAlignment: 'viewport'
    })
    .setLngLat([midLng, midLat])
    .addTo(map);

    midEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const newPt = [
        Math.round(midLat * 1000000) / 1000000,
        Math.round(midLng * 1000000) / 1000000
      ];
      state.routeEditor3d.waypoints.splice(segIdx + 1, 0, newPt);
      pushRoute3dHistory();
      updateRoute3dEditorSourceData();
      rebuildRoute3dEditorHandles();
    });

    state.routeEditor3d.midMarkers.push(midMarker);
  }
}

window.deleteRoute3dWaypoint = function(idx) {
  hapticFeedback();
  if (!state.routeEditor3d || !state.routeEditor3d.waypoints) return;
  if (state.routeEditor3d.waypoints.length <= 2) {
    showToast('La ruta debe tener al menos origen y destino', 'warning');
    return;
  }
  if (idx <= 0 || idx >= state.routeEditor3d.waypoints.length - 1) {
    showToast('No se puede eliminar el origen ni el destino', 'warning');
    return;
  }
  state.routeEditor3d.waypoints.splice(idx, 1);
  pushRoute3dHistory();
  updateRoute3dEditorSourceData();
  rebuildRoute3dEditorHandles();
  showToast('Punto eliminado del trazado', 'info');
};

function pushRoute3dHistory() {
  if (!state.routeEditor3d) return;
  const clone = JSON.parse(JSON.stringify(state.routeEditor3d.waypoints));
  state.routeEditor3d.history.push(clone);
  if (state.routeEditor3d.history.length > 30) {
    state.routeEditor3d.history.shift();
  }
  const undoBtn = document.getElementById('btnRouteEditor3dUndo');
  if (undoBtn) {
    undoBtn.disabled = false;
    undoBtn.classList.remove('opacity-50');
  }
}

function undoRoute3dAction() {
  hapticFeedback();
  if (!state.routeEditor3d || !state.routeEditor3d.history || state.routeEditor3d.history.length <= 1) return;
  state.routeEditor3d.history.pop();
  const previous = state.routeEditor3d.history[state.routeEditor3d.history.length - 1];
  state.routeEditor3d.waypoints = JSON.parse(JSON.stringify(previous));
  updateRoute3dEditorSourceData();
  rebuildRoute3dEditorHandles();
  showToast('Último cambio deshecho', 'info');
}

async function saveRoute3dEditorChanges() {
  hapticFeedback();
  if (!state.routeEditor3d || !state.routeEditor3d.waypoints || state.routeEditor3d.waypoints.length < 2) return;

  const saveBtn = document.getElementById('btnRouteEditor3dSave');

  if (state.routeEditor3d.mode === 'draft') {
    window._pendingCustomWaypoints = JSON.parse(JSON.stringify(state.routeEditor3d.waypoints));

    if (!window._tempRouteOrigin) window._tempRouteOrigin = {};
    window._tempRouteOrigin.lat = state.routeEditor3d.waypoints[0][0];
    window._tempRouteOrigin.lng = state.routeEditor3d.waypoints[0][1];

    if (!window._tempRouteDest) window._tempRouteDest = {};
    window._tempRouteDest.lat = state.routeEditor3d.waypoints[state.routeEditor3d.waypoints.length - 1][0];
    window._tempRouteDest.lng = state.routeEditor3d.waypoints[state.routeEditor3d.waypoints.length - 1][1];

    // Sincronizar radio del pasillo en vivo con el formulario
    if (state.routeEditor3d.corridorRadius) {
      const corridorSelect = document.getElementById('newRouteCorridorSelect');
      if (corridorSelect) {
        const radStr = String(Math.round(state.routeEditor3d.corridorRadius));
        let match = false;
        for (let opt of corridorSelect.options) {
          if (opt.value === radStr) {
            corridorSelect.value = radStr;
            match = true;
            break;
          }
        }
        if (!match) {
          const opt = document.createElement('option');
          opt.value = radStr;
          opt.textContent = `${radStr}m (Personalizado)`;
          opt.selected = true;
          corridorSelect.appendChild(opt);
        }
      }
    }

    updateRouteCoordsFeedback();

    const badge = document.getElementById('newRouteCustomWaypointsBadge');
    const countTxt = document.getElementById('newRouteCustomWaypointsCount');
    if (badge) badge.classList.remove('hidden');
    if (countTxt) countTxt.textContent = `Trazado personalizado (${state.routeEditor3d.waypoints.length} puntos)`;

    clearRoute3dEditorLayer();
    openRoutesPickerModal('create');
    showToast('Trazado y radio del pasillo guardados para esta ruta', 'success');

  } else if (state.routeEditor3d.mode === 'existing') {
    const routeId = state.routeEditor3d.routeId;
    const wpts = state.routeEditor3d.waypoints;
    const corridorRadius = Math.round(state.routeEditor3d.corridorRadius || 50);

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span>⏳</span> Guardando...';
    }

    try {
      const payload = {
        waypoints: wpts,
        corridor_radius_meters: corridorRadius,
        origin_lat: wpts[0][0],
        origin_lng: wpts[0][1],
        destination_lat: wpts[wpts.length - 1][0],
        destination_lng: wpts[wpts.length - 1][1]
      };

      const res = await fetch(`/api/routes/${routeId}?family_id=${encodeURIComponent(state.familyId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Error al guardar la ruta en el servidor');
      }

      const updated = await res.json();
      state.safeRoutes.set(updated.id, updated);

      if (state.editingSafeRouteId && Number(state.editingSafeRouteId) === Number(routeId)) {
        cancelEditingSafeRoute();
      }

      clearRoute3dEditorLayer();

      await fetchSafeRoutesList();

      setTimeout(() => {
        flyToSafeRoute(updated.id, updated);
      }, 300);

      showToast(`¡Ruta '${updated.name}' y pasillo de ${corridorRadius}m actualizados con éxito!`, 'success');

    } catch (err) {
      console.error('Error guardando cambios de ruta 3D:', err);
      showToast(err.message || 'Error al guardar los cambios de la ruta', 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<span>✅</span> Guardar';
      }
    }
  }
}

function cancelRoute3dEditor() {
  hapticFeedback();
  const mode = state.routeEditor3d ? state.routeEditor3d.mode : 'draft';
  const isEditing = state.editingSafeRouteId !== null;
  clearRoute3dEditorLayer();

  if (state.activeSafeRoute && state.activeSafeRoute.waypoints) {
    renderSafeRouteOnMap(state.activeSafeRoute.waypoints, state.activeSafeRoute.color, state.activeSafeRoute.corridorRadius, state.activeSafeRoute.name);
  }

  if (mode === 'draft' || isEditing) {
    openRoutesPickerModal('create');
  } else {
    openRoutesPickerModal('safe');
  }
}

function clearRoute3dEditorLayer() {
  if (state.routeEditor3d) {
    if (state.routeEditor3d.markers && state.routeEditor3d.markers.length) {
      state.routeEditor3d.markers.forEach(m => m.remove());
      state.routeEditor3d.markers = [];
    }
    if (state.routeEditor3d.midMarkers && state.routeEditor3d.midMarkers.length) {
      state.routeEditor3d.midMarkers.forEach(m => m.remove());
      state.routeEditor3d.midMarkers = [];
    }
    state.routeEditor3d.active = false;
    state.routeEditor3d = null;
  }

  const banner = document.getElementById('routeEditor3dBanner');
  if (banner) banner.classList.add('hidden');

  const sourceId = 'source-route-editor-3d';
  if (map && map.getSource && map.getSource(sourceId)) {
    map.getSource(sourceId).setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: [] }
    });
  }

  renderSafeRoutesOnMap();
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.openSettingsDrawer = openSettingsDrawer;
window.closeSettingsDrawer = closeSettingsDrawer;
window.applyMasterRoleVisibility = applyMasterRoleVisibility;
window.populateDrawerFamilies = populateDrawerFamilies;
window.onDrawerFamilyChange = onDrawerFamilyChange;
window.onDrawerRoutesBtnClick = onDrawerRoutesBtnClick;
window.onDrawerGeofencesBtnClick = onDrawerGeofencesBtnClick;
window.openGeofencesMenu = openGeofencesMenu;
window.closeGeofencesMenu = closeGeofencesMenu;
window.selectGeofenceShape = selectGeofenceShape;
window.setGeofenceRadiusPreset = setGeofenceRadiusPreset;
window.cancelGeofenceForm = cancelGeofenceForm;
window.openEditGeofence = openEditGeofence;
window.toggleNewGeofenceForm = toggleNewGeofenceForm;
window.startDrawingGeofencePolygonOnMap = startDrawingGeofencePolygonOnMap;
window.onMapClickDrawPolygon = onMapClickDrawPolygon;
window.undoGeofencePolygonPoint = undoGeofencePolygonPoint;
window.updatePolygonDrawBannerState = updatePolygonDrawBannerState;
window.finishDrawingGeofencePolygonOnMap = finishDrawingGeofencePolygonOnMap;
window.cancelDrawingGeofencePolygonOnMap = cancelDrawingGeofencePolygonOnMap;
window.clearGeofencePolygonPoints = clearGeofencePolygonPoints;
window.renderPolygonScreenSvgOverlay = renderPolygonScreenSvgOverlay;
window.updatePolygonMapPreview = updatePolygonMapPreview;
window.onPolygonColorChange = onPolygonColorChange;
window.clearPolygonPreviewLayer = clearPolygonPreviewLayer;
window.startPickingGeofencePointOnMap = startPickingGeofencePointOnMap;
window.onGeofencePickerMapMove = onGeofencePickerMapMove;
window.onMapClickPickPoint = onMapClickPickPoint;
window.createOrMovePickerMarker = createOrMovePickerMarker;
window.renderCirclePickerScreenSvgOverlay = renderCirclePickerScreenSvgOverlay;
window.updatePickerCirclePreview = updatePickerCirclePreview;
window.onPickerRadiusOrColorChange = onPickerRadiusOrColorChange;
window.updatePickerBannerCoords = updatePickerBannerCoords;
window.handleMapPointPickerConfirm = handleMapPointPickerConfirm;
window.handleMapPointPickerCancel = handleMapPointPickerCancel;
window.confirmPickingGeofencePoint = confirmPickingGeofencePoint;
window.cancelPickingGeofencePoint = cancelPickingGeofencePoint;
window.clearPickerPreview = clearPickerPreview;
window.submitCreateGeofence = submitCreateGeofence;
window.deleteGeofence = deleteGeofence;
window.renderGeofencesModalList = renderGeofencesModalList;
window.flyToGeofence = flyToGeofence;
window.openControlPanelModal = openControlPanelModal;
window.closeControlPanelModal = closeControlPanelModal;
window.openRoutesPickerModal = openRoutesPickerModal;
window.closeRoutesPickerModal = closeRoutesPickerModal;
window.switchRouteTab = switchRouteTab;
window.setRouteDateToday = setRouteDateToday;
window.setRouteDateYesterday = setRouteDateYesterday;
window.loadRouteByDate = loadRouteByDate;
window.updateRouteModalStats = updateRouteModalStats;
window.applyAndFlyToRoute = applyAndFlyToRoute;
window.hideRouteFromMap = hideRouteFromMap;
window.populateRouteFormOptions = populateRouteFormOptions;
window.resetCustomAndTripRouteDrafts = resetCustomAndTripRouteDrafts;
window.onRouteOriginGfChange = onRouteOriginGfChange;
window.onRouteDestGfChange = onRouteDestGfChange;
window.setRouteOriginFromMapCenter = setRouteOriginFromMapCenter;
window.setRouteDestFromMapCenter = setRouteDestFromMapCenter;
window.updateRouteCoordsFeedback = updateRouteCoordsFeedback;
window.getVisibleRoutePickerBounds = getVisibleRoutePickerBounds;
window.getVisibleRoutePickerInitialCoords = getVisibleRoutePickerInitialCoords;
window.onRoutePickerMapMove = onRoutePickerMapMove;
window.startPickingRoutePoint = startPickingRoutePoint;
window.setupRoutePickerMarkers = setupRoutePickerMarkers;
window.onMapClickPickRoutePoint = onMapClickPickRoutePoint;
window.renderRoutePickerScreenSvgLine = renderRoutePickerScreenSvgLine;
window.updateRoutePickerLinePreview = updateRoutePickerLinePreview;
window.confirmPickingRoutePoint = confirmPickingRoutePoint;
window.cancelPickingRoutePoint = cancelPickingRoutePoint;
window.cleanupRoutePicker = cleanupRoutePicker;
window.clearRoutePickerPreview = clearRoutePickerPreview;
window.prepareSafeRouteFromTrip = prepareSafeRouteFromTrip;
window.clearTripImportForRoute = clearTripImportForRoute;
window.handleRouteClickOnMap = handleRouteClickOnMap;
window.openSaveRouteFromMapModal = openSaveRouteFromMapModal;
window.closeSaveRouteFromMapModal = closeSaveRouteFromMapModal;
window.selectSaveRouteType = selectSaveRouteType;
window.onSaveRouteCorridorChanged = onSaveRouteCorridorChanged;
window.submitSaveRouteFromMap = submitSaveRouteFromMap;
window.selectNewRouteMode = selectNewRouteMode;
window.handleCreateSafeRoute = handleCreateSafeRoute;
window.showRouteFormMsg = showRouteFormMsg;
window.fetchSafeRoutesList = fetchSafeRoutesList;
window.deleteSafeRoute = deleteSafeRoute;
window.openEditSafeRoute = openEditSafeRoute;
window.cancelEditingSafeRoute = cancelEditingSafeRoute;
window.flyToSafeRoute = flyToSafeRoute;
window.renderSafeRouteOnMap = renderSafeRouteOnMap;
window.clearSafeRouteFromMap = clearSafeRouteFromMap;
window.simplifyWaypoints = simplifyWaypoints;
window.clearCustomWaypointsDraft = clearCustomWaypointsDraft;
window.startRoute3dEditorFromForm = startRoute3dEditorFromForm;
window.startRoute3dEditorForExistingRoute = startRoute3dEditorForExistingRoute;
window.openRoute3dEditor = openRoute3dEditor;
window.updateRoute3dRadiusUI = updateRoute3dRadiusUI;
window.setRoute3dCorridorRadius = setRoute3dCorridorRadius;
window.renderRoute3dEditorMap = renderRoute3dEditorMap;
window.updateRoute3dEditorSourceData = updateRoute3dEditorSourceData;
window.rebuildRoute3dEditorHandles = rebuildRoute3dEditorHandles;
window.pushRoute3dHistory = pushRoute3dHistory;
window.undoRoute3dAction = undoRoute3dAction;
window.saveRoute3dEditorChanges = saveRoute3dEditorChanges;
window.cancelRoute3dEditor = cancelRoute3dEditor;
window.clearRoute3dEditorLayer = clearRoute3dEditorLayer;

/* =========================================================================
   PRIVACIDAD RGPD (ART. 17 / ART. 20) Y VALORACIÓN 5 ESTRELLAS GOOGLE PLAY
   ========================================================================= */
let _selectedPlayReviewStars = 5;

function toggleRgpdDeleteConfirm(show) {
  const box = document.getElementById('rgpdDeleteConfirmBox');
  if (!box) return;
  if (show) {
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
}

async function handleExportMyDataRgpd() {
  const btn = document.getElementById('btnRgpdExportData');
  const feedback = document.getElementById('rgpdActionFeedback');
  if (btn) btn.disabled = true;
  try {
    const res = await fetch('/api/auth/export-my-data', { credentials: 'include' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'No se pudo exportar la información.');
    }
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vigia_datos_rgpd_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    if (feedback) {
      feedback.className = 'text-xs font-medium p-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-300';
      feedback.textContent = '✅ Archivo JSON con tus datos personales descargado correctamente.';
      feedback.classList.remove('hidden');
    }
  } catch (err) {
    if (feedback) {
      feedback.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      feedback.textContent = err.message || 'Error al exportar tus datos.';
      feedback.classList.remove('hidden');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleDeleteMyAccountRgpd() {
  const btn = document.getElementById('btnRgpdConfirmFinalDelete');
  const feedback = document.getElementById('rgpdActionFeedback');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Destruyendo datos...';
  }
  try {
    const res = await fetch('/api/auth/delete-account', {
      method: 'DELETE',
      credentials: 'include'
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || 'No se pudo eliminar la cuenta.');
    }
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) {}
    window.location.href = '/login';
  } catch (err) {
    if (feedback) {
      feedback.className = 'text-xs font-medium p-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-300';
      feedback.textContent = err.message || 'Error al eliminar la cuenta.';
      feedback.classList.remove('hidden');
    }
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sí, Destruir Mi Cuenta y Datos Ahora';
    }
  }
}

function _getPlayReviewLocaleDict() {
  const lang = (localStorage.getItem('vigia_lang') || 'es').slice(0, 2).toLowerCase();
  const dicts = {
    es: {
      badgeTrialEnding: 'Últimos días de tu periodo de prueba',
      badgePostTrial: 'Periodo de prueba finalizado',
      badgeManual: 'Tu opinión nos ayuda a crecer',
      title: '¿Vigía te da tranquilidad familiar?',
      subTrialEnding: (d) => `Quedan <strong>${d} día(s)</strong> de tu prueba gratuita. Si Vigía te ayuda a cuidar de los tuyos, ¿nos dejas <strong>5 estrellas en Google Play</strong>?`,
      subPostTrial: '¡Gracias por confiar en Vigía durante tu periodo de prueba! Dejarnos <strong>5 estrellas en Google Play</strong> nos ayuda a llegar a más familias.',
      hint5: '¡Excelente! 5 de 5 estrellas ⭐⭐⭐⭐⭐',
      hint4: '¡Genial! 4 de 5 estrellas ⭐⭐⭐⭐',
      hintLow: (s) => `${s} de 5 estrellas — Cuéntanos qué podemos mejorar`,
      btnPlayStore: 'Dejar 5 estrellas en Google Play',
      btnFeedback: '💬 Enviar sugerencia al equipo Vigía',
      btnLater: 'Más tarde',
      btnDone: 'Ya la he valorado',
      toastThanks: '💛 ¡Muchísimas gracias por valorar Vigía en Google Play!'
    },
    en: {
      badgeTrialEnding: 'Final days of your free trial',
      badgePostTrial: 'Free trial completed',
      badgeManual: 'Your feedback helps us grow',
      title: 'Does Vigía give your family peace of mind?',
      subTrialEnding: (d) => `You have <strong>${d} day(s)</strong> left in your free trial. If Vigía is helping you keep your loved ones safe, would you mind leaving us <strong>5 stars on Google Play</strong>?`,
      subPostTrial: 'Thank you for trusting Vigía during your trial period! Leaving us <strong>5 stars on Google Play</strong> helps more families stay safe.',
      hint5: 'Excellent! 5 out of 5 stars ⭐⭐⭐⭐⭐',
      hint4: 'Great! 4 out of 5 stars ⭐⭐⭐⭐',
      hintLow: (s) => `${s} out of 5 stars — Tell us how we can improve`,
      btnPlayStore: 'Leave 5 stars on Google Play',
      btnFeedback: '💬 Send feedback to the Vigía team',
      btnLater: 'Remind me later',
      btnDone: 'Already rated',
      toastThanks: '💛 Thank you so much for rating Vigía on Google Play!'
    }
  };
  return dicts[lang] || dicts.es;
}

function schedulePlayStoreReviewCheck() {
  setTimeout(async () => {
    try {
      const famKey = state.familyId || 'default';
      if (localStorage.getItem(`vigia_play_review_done_${famKey}`) === '1') return;
      const snoozeUntil = Number(localStorage.getItem(`vigia_play_review_snooze_${famKey}`) || '0');
      if (snoozeUntil > Date.now()) return;

      const res = await fetch('/api/subscription/status', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();

      const drawerBadge = document.getElementById('drawerSubscriptionBadge');
      if (drawerBadge && data.status === 'trial' && typeof data.days_remaining === 'number') {
        drawerBadge.textContent = `${data.days_remaining}d prueba`;
      }

      if (!data.should_prompt_review) return;

      const legalModal = document.getElementById('legalTermsModal');
      if (legalModal && !legalModal.classList.contains('hidden')) return;
      if (window.activeSosDeviceId) return;

      openPlayReviewPromptModal(data.review_prompt_reason || 'post_trial', data.days_remaining);
    } catch (err) {
      console.warn('No se pudo verificar estado de reseña Google Play:', err);
    }
  }, 6500);
}

function openPlayReviewPromptModal(reason = 'post_trial', daysRemaining = null) {
  const modal = document.getElementById('playReviewPromptModal');
  if (!modal) return;
  const d = _getPlayReviewLocaleDict();

  const badgeEl = document.getElementById('playReviewBadge');
  const titleEl = document.getElementById('playReviewTitle');
  const subEl = document.getElementById('playReviewSubtitle');
  const laterBtn = document.getElementById('btnPlayReviewLater');
  const doneBtn = document.getElementById('btnPlayReviewDone');

  if (badgeEl) {
    badgeEl.textContent = reason === 'trial_ending'
      ? d.badgeTrialEnding
      : (reason === 'manual' ? d.badgeManual : d.badgePostTrial);
  }
  if (titleEl) titleEl.textContent = d.title;
  if (subEl) {
    if (reason === 'trial_ending' && daysRemaining !== null && daysRemaining > 0) {
      subEl.innerHTML = d.subTrialEnding(daysRemaining);
    } else {
      subEl.innerHTML = d.subPostTrial;
    }
  }
  if (laterBtn) laterBtn.textContent = d.btnLater;
  if (doneBtn) doneBtn.textContent = d.btnDone;

  selectPlayReviewStars(5);
  modal.classList.remove('hidden');
}

function closePlayReviewPromptModal() {
  const modal = document.getElementById('playReviewPromptModal');
  if (modal) modal.classList.add('hidden');
}

function selectPlayReviewStars(stars) {
  hapticFeedback();
  _selectedPlayReviewStars = Math.max(1, Math.min(5, Number(stars) || 5));
  const d = _getPlayReviewLocaleDict();
  const btns = document.querySelectorAll('#playReviewStarsContainer .play-star-btn');
  btns.forEach(btn => {
    const val = Number(btn.getAttribute('data-star') || '0');
    if (val <= _selectedPlayReviewStars) {
      btn.classList.remove('text-[#D5C7B3]');
      btn.classList.add('text-amber-400');
    } else {
      btn.classList.remove('text-amber-400');
      btn.classList.add('text-[#D5C7B3]');
    }
  });

  const hintEl = document.getElementById('playReviewStarsHint');
  const primaryTxt = document.getElementById('btnPlayReviewPrimaryTxt');
  if (hintEl) {
    if (_selectedPlayReviewStars === 5) hintEl.textContent = d.hint5;
    else if (_selectedPlayReviewStars === 4) hintEl.textContent = d.hint4;
    else hintEl.textContent = d.hintLow(_selectedPlayReviewStars);
  }
  if (primaryTxt) {
    primaryTxt.textContent = _selectedPlayReviewStars >= 4 ? d.btnPlayStore : d.btnFeedback;
  }
}

async function submitPlayReviewAction(actionType = 'primary') {
  hapticFeedback();
  const famKey = state.familyId || 'default';
  const d = _getPlayReviewLocaleDict();
  closePlayReviewPromptModal();

  let backendAction = actionType;
  if (actionType === 'primary') {
    backendAction = _selectedPlayReviewStars >= 4 ? 'rated' : 'feedback';
  }

  if (backendAction === 'rated' || backendAction === 'dismissed' || backendAction === 'feedback') {
    localStorage.setItem(`vigia_play_review_done_${famKey}`, '1');
  } else if (backendAction === 'later') {
    localStorage.setItem(`vigia_play_review_snooze_${famKey}`, String(Date.now() + 48 * 3600 * 1000));
  }

  fetch('/api/subscription/review-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      action: backendAction,
      stars: _selectedPlayReviewStars
    })
  }).catch(() => {});

  if (backendAction === 'rated') {
    showToast(d.toastThanks, 'success');
    const isNativeWebView = Boolean(window.VigiaNative) || /VigiaMobile/i.test(navigator.userAgent || '');
    if (isNativeWebView) {
      window.location.href = 'market://details?id=com.vigia.tracker';
    } else {
      window.open('https://play.google.com/store/apps/details?id=com.vigia.tracker', '_blank', 'noopener');
    }
  } else if (backendAction === 'feedback') {
    if (typeof window.openSupportModal === 'function') {
      window.openSupportModal();
      if (typeof window.setSupportReportType === 'function') {
        window.setSupportReportType('suggestion');
      }
    }
  }
}

function bindRgpdAndReviewEventListeners() {
  const btnExp = document.getElementById('btnRgpdExportData');
  if (btnExp) btnExp.addEventListener('click', handleExportMyDataRgpd);

  const btnDel = document.getElementById('btnRgpdDeleteAccount');
  if (btnDel) btnDel.addEventListener('click', () => toggleRgpdDeleteConfirm(true));

  const btnCancelDel = document.getElementById('btnRgpdCancelDelete');
  if (btnCancelDel) btnCancelDel.addEventListener('click', () => toggleRgpdDeleteConfirm(false));

  const btnConfirmDel = document.getElementById('btnRgpdConfirmFinalDelete');
  if (btnConfirmDel) btnConfirmDel.addEventListener('click', handleDeleteMyAccountRgpd);

  const btnRevClose = document.getElementById('btnPlayReviewClose');
  if (btnRevClose) btnRevClose.addEventListener('click', () => submitPlayReviewAction('later'));

  const btnRevLater = document.getElementById('btnPlayReviewLater');
  if (btnRevLater) btnRevLater.addEventListener('click', () => submitPlayReviewAction('later'));

  const btnRevDone = document.getElementById('btnPlayReviewDone');
  if (btnRevDone) btnRevDone.addEventListener('click', () => submitPlayReviewAction('dismissed'));

  const btnRevPrimary = document.getElementById('btnPlayReviewPrimary');
  if (btnRevPrimary) btnRevPrimary.addEventListener('click', () => submitPlayReviewAction('primary'));

  document.querySelectorAll('#playReviewStarsContainer .play-star-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = Number(btn.getAttribute('data-star') || '5');
      selectPlayReviewStars(val);
    });
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindRgpdAndReviewEventListeners);
  } else {
    bindRgpdAndReviewEventListeners();
  }
}

window.computeCircleEdgeLngLat = computeCircleEdgeLngLat;
window.applyLiveGeofencePickerRadius = applyLiveGeofencePickerRadius;
window.createOrMovePickerRadiusHandle = createOrMovePickerRadiusHandle;
window.bindGeofenceCirclePerimeterTouchResize = bindGeofenceCirclePerimeterTouchResize;
window.unbindGeofenceCirclePerimeterTouchResize = unbindGeofenceCirclePerimeterTouchResize;
window.toggleRgpdDeleteConfirm = toggleRgpdDeleteConfirm;
window.handleExportMyDataRgpd = handleExportMyDataRgpd;
window.handleDeleteMyAccountRgpd = handleDeleteMyAccountRgpd;
window.schedulePlayStoreReviewCheck = schedulePlayStoreReviewCheck;
window.openPlayReviewPromptModal = openPlayReviewPromptModal;
window.closePlayReviewPromptModal = closePlayReviewPromptModal;
window.selectPlayReviewStars = selectPlayReviewStars;
window.submitPlayReviewAction = submitPlayReviewAction;
schedulePlayStoreReviewCheck();
