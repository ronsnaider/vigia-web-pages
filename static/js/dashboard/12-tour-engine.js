/* =========================================================================
   8. MODO PRESENTACIÓN GUIADO CON AVATAR VIGÍA (INTERACTIVO EN PANTALLA REAL)
   ========================================================================= */
const VIGIA_TOUR_STEPS = [
  {
    id: 'welcome',
    badge: 'Inicio · 1/36',
    subtitle: 'Bienvenido al modo guiado',
    message: '¡Hola! <b>Soy tu Avatar Vigía 🦅</b>, y te voy a enseñar cómo se utiliza la aplicación paso a paso sobre la pantalla real.<br><br><b>¿Quieres empezar a crear una ruta?</b>',
    targetId: null,
    pointerText: null,
    nextText: '¡Sí, vamos! 🚀',
    onEnter: () => {
      closeSettingsDrawer();
      closeRoutesPickerModal();
      closeGeofencesMenu();
      closeAccountsModal();
    }
  },
  {
    id: 'open_menu',
    badge: 'Paso 1 · 2/36',
    subtitle: 'Abrir el panel principal',
    message: 'Para empezar a crear una ruta, primero debemos abrir el panel de control.<br><br><b>Toca el botón flotante de las 3 rayas</b> que te estoy señalando arriba a la izquierda.',
    targetId: 'mobileSidebarToggle',
    pointerText: '👉 Toca las 3 rayas',
    nextText: 'Ya lo abrí ➔',
    onEnter: () => {
      closeSettingsDrawer();
      closeRoutesPickerModal();
      closeGeofencesMenu();
      closeAccountsModal();
    }
  },
  {
    id: 'routes_menu_btn',
    badge: 'Rutas · 3/36',
    subtitle: 'Sección de Rutas Seguras',
    message: '¡Muy bien! Ahora que tienes el menú abierto, <b>pincha aquí en «Rutas Seguras e Historial»</b> para empezar.',
    targetId: 'drawerRoutesBtn',
    pointerText: '👉 Pincha aquí',
    nextText: 'Siguiente ➔',
    onEnter: () => {
      openSettingsDrawer();
    }
  },
  {
    id: 'tab_create_route',
    badge: 'Rutas · 4/36',
    subtitle: 'Crear nueva ruta',
    message: '¡Perfecto! Para configurar una ruta desde cero, <b>pincha en «➕ Crear Ruta»</b> (o en el botón verde «➕ Nueva Ruta»).',
    targetId: 'tabCreateRouteBtn',
    pointerText: '👉 Pincha en Crear Ruta',
    nextText: 'Ya estoy en Crear Ruta ➔',
    onEnter: () => {
      closeSettingsDrawer();
      openRoutesPickerModal('safe');
    }
  },
  {
    id: 'route_name',
    badge: 'Rutas · 5/36',
    subtitle: '1. Nombre de la Ruta',
    message: 'Primero escribe un <b>nombre descriptivo</b> para la ruta (por ejemplo, <i>Camino al Colegio</i> o <i>Vuelta a Casa</i>) para identificarla rápidamente.',
    targetId: 'newRouteNameInput',
    pointerText: '👉 Escribe el nombre',
    nextText: 'Siguiente: Transporte ➔',
    onEnter: () => {
      closeGeofencesMenu();
      window._tempRouteOrigin = null;
      window._tempRouteDest = null;
      window._pendingTripWaypoints = null;
      clearRoutePickerPreview();
      openRoutesPickerModal('create');
      switchRouteTab('create');
      const nameInp = document.getElementById('newRouteNameInput');
      if (nameInp && !nameInp.value.trim()) {
        nameInp.value = 'Ruta Casa - Colegio';
      }
      if (nameInp) {
        try { nameInp.focus(); } catch (_) {}
        nameInp.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 4) {
              goToVigiaTourStep(5, true);
            }
          }
        };
        nameInp.onchange = () => {
          if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 4 && nameInp.value.trim()) {
            goToVigiaTourStep(5, true);
          }
        };
      }
    }
  },
  {
    id: 'route_transport_mode',
    badge: 'Rutas · 6/36',
    subtitle: '2. Modo de Transporte',
    message: 'Ahora indica cómo se desplazará el menor: <b>selecciona si la ruta es A pie 🚶‍♂️, en Autobús escolar 🚌 o En Coche 🚗</b>.',
    targetId: 'newRouteTransportModeBox',
    pointerText: '👉 Elige el transporte',
    nextText: 'Siguiente: Punto de inicio ➔',
    onEnter: () => {
      closeGeofencesMenu();
      openRoutesPickerModal('create');
      switchRouteTab('create');
    }
  },
  {
    id: 'route_origin_button',
    badge: 'Rutas · 7/36',
    subtitle: '3. Punto de Inicio (Salida)',
    message: 'Ahora vamos a marcar el punto de salida en el mapa. <b>Pincha en el botón verde «🗺️ Tocar en Mapa»</b> que te señalo.',
    targetId: 'btnPickOriginOnMap',
    pointerText: '👉 Pincha en Tocar en Mapa',
    nextText: 'Tocar en Mapa ➔',
    onEnter: () => {
      closeGeofencesMenu();
      openRoutesPickerModal('create');
      switchRouteTab('create');
    }
  },
  {
    id: 'route_origin_pick_map',
    badge: 'Rutas · 8/36',
    subtitle: '4. Marca el inicio en el mapa',
    message: 'La ventana se aparta para mostrarte el mapa 3D con claridad. <b>Toca en el mapa donde empieza la ruta</b> (o arrastra el marcador verde 🟢) y pulsa en <b>«Confirmar Salida»</b> en la barra superior.',
    targetId: 'mapPointPickerConfirmBtn',
    pointerText: '👉 Pulsa para confirmar',
    nextText: 'Origen confirmado ➔',
    onEnter: () => {
      closeGeofencesMenu();
      closeRoutesPickerModal();
      if (state.pickerMode !== 'route_origin') {
        startPickingRoutePoint('origin');
      }
    }
  },
  {
    id: 'route_dest_button',
    badge: 'Rutas · 9/36',
    subtitle: '5. Punto de Destino (Llegada)',
    message: '¡Punto de salida fijado! Ahora define la meta: <b>pincha en el botón «🗺️ Tocar en Mapa»</b> de Destino.',
    targetId: 'btnPickDestOnMap',
    pointerText: '👉 Tocar en Mapa (Llegada)',
    nextText: 'Tocar en Mapa ➔',
    onEnter: () => {
      closeGeofencesMenu();
      openRoutesPickerModal('create');
      switchRouteTab('create');
    }
  },
  {
    id: 'route_dest_pick_map',
    badge: 'Rutas · 10/36',
    subtitle: '6. Marca la llegada en el mapa',
    message: 'Ahora <b>marca en el mapa el punto final</b> donde termina el recorrido (por ejemplo, el colegio 🏁) y pulsa en <b>«Confirmar Llegada»</b> en la barra superior.',
    targetId: 'mapPointPickerConfirmBtn',
    pointerText: '👉 Pulsa para confirmar',
    nextText: 'Destino confirmado ➔',
    onEnter: () => {
      closeGeofencesMenu();
      closeRoutesPickerModal();
      if (state.pickerMode !== 'route_dest') {
        startPickingRoutePoint('dest');
      }
    }
  },
  {
    id: 'route_alerts_and_submit',
    badge: 'Rutas · 11/36',
    subtitle: '7. Alertas y Crear Ruta',
    message: 'Aquí puedes revisar las <b>alertas automáticas</b> (desvíos del pasillo, detención prolongada o vehículo no autorizado). Si lo deseas puedes cambiarlas, o simplemente pinchar en <b>«Crear y Calcular Ruta»</b> para guardarla y activar la supervisión 3D.',
    targetId: 'submitCreateRouteBtn',
    pointerText: '👉 Crear y Calcular Ruta',
    nextText: '¡Ruta lista! Zonas Seguras ➔',
    onEnter: () => {
      closeGeofencesMenu();
      openRoutesPickerModal('create');
      switchRouteTab('create');
      const nameInp = document.getElementById('newRouteNameInput');
      if (nameInp && !nameInp.value.trim()) {
        nameInp.value = 'Ruta Segura Casa - Colegio';
      }
      if (!window._tempRouteOrigin) {
        window._tempRouteOrigin = { lat: 40.28679, lng: -3.74866, name: 'Casa (Origen)' };
      }
      if (!window._tempRouteDest) {
        window._tempRouteDest = { lat: 40.29819, lng: -3.75687, name: 'Colegio (Destino)' };
      }
      if (typeof updateRouteCoordsFeedback === 'function') {
        updateRouteCoordsFeedback();
      }
    }
  },
  {
    id: 'geofences_menu_btn',
    badge: 'Geocercas · 12/36',
    subtitle: 'Zonas Seguras y Geocercas',
    message: '¡Excelente! Ahora pasamos a las <b>Zonas Seguras y Geocercas</b>.<br><br><b>Pincha aquí en «Zonas Seguras y Geocercas»</b> para abrir el panel de administración de perímetros.',
    targetId: 'drawerGeofencesBtn',
    pointerText: '👉 Zonas y Geocercas',
    nextText: 'Abrir Geocercas ➔',
    onEnter: () => {
      closeRoutesPickerModal();
      openSettingsDrawer();
    }
  },
  {
    id: 'geofences_new_button',
    badge: 'Geocercas · 13/36',
    subtitle: 'Crear Nueva Zona',
    message: 'Aquí ves tu lista de perímetros. Para añadir una nueva zona protegida, <b>pincha en el botón «➕ Nueva Zona»</b>.',
    targetId: 'btnToggleNewGeofenceForm',
    pointerText: '👉 Pincha en + Nueva Zona',
    nextText: 'Siguiente: Forma ➔',
    onEnter: () => {
      closeSettingsDrawer();
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && !box.classList.contains('hidden')) cancelGeofenceForm();
    }
  },
  {
    id: 'geofence_shape_mode',
    badge: 'Geocercas · 14/36',
    subtitle: 'Nombre y Tipo de Forma',
    message: 'Escribe un nombre arriba (ej: *Colegio, Parque, Casa*) y elige el tipo de forma:<br>• <b>🔘 Círculo (Radio)</b>: Área redonda fija.<br>• <b>📐 Polígono (Puntos)</b>: Perímetro irregular marcando varios puntos en el mapa.',
    targetId: 'geofenceShapeToggleGroup',
    pointerText: '👉 Elige Círculo o Polígono',
    nextText: 'Probar Modo Circular ➔',
    onEnter: () => {
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        const btn = document.getElementById('btnToggleNewGeofenceForm');
        if (btn) btn.classList.add('hidden');
      }
      const gfNameInp = document.getElementById('newGeofenceNameInput');
      if (gfNameInp && !gfNameInp.value.trim()) {
        gfNameInp.value = 'Zona Segura Colegio';
      }
      if (gfNameInp) {
        gfNameInp.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 13) {
              goToVigiaTourStep(14, true);
            }
          }
        };
        gfNameInp.onchange = () => {
          if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive && vigiaTourCurrentStep === 13 && gfNameInp.value.trim()) {
            goToVigiaTourStep(14, true);
          }
        };
      }
      selectGeofenceShape('circle', false);
    }
  },
  {
    id: 'geofence_circle_pick',
    badge: 'Geocercas · 15/36',
    subtitle: '1. Círculo: Fijar Centro y Radio',
    message: '<b>Modo Circular 🔘:</b> Ajusta el radio en metros con la barra (ej: 150m) y <b>pincha en «Elegir un punto del mapa»</b> para ubicar el centro.',
    targetId: 'btnPickPointOnMap',
    pointerText: '👉 Elegir punto en mapa',
    nextText: 'Marcar en el Mapa ➔',
    onEnter: () => {
      if (state.isPickingGeofencePoint && typeof cancelPickingGeofencePoint === 'function') {
        cancelPickingGeofencePoint();
      }
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        const btn = document.getElementById('btnToggleNewGeofenceForm');
        if (btn) btn.classList.add('hidden');
      }
      const gfNameInp = document.getElementById('newGeofenceNameInput');
      if (gfNameInp && !gfNameInp.value.trim()) {
        gfNameInp.value = 'Zona Segura Colegio';
      }
      selectGeofenceShape('circle', false);
    }
  },
  {
    id: 'geofence_circle_confirm',
    badge: 'Geocercas · 16/36',
    subtitle: 'Marcar centro en el mapa 3D',
    message: '<b>Toca en el mapa 3D</b> para ubicar el centro (o arrastra el marcador 🎯) y pulsa en <b>«Confirmar aquí»</b> en la barra superior para fijar la zona redonda.',
    targetId: 'mapPointPickerConfirmBtn',
    pointerText: '👉 Confirmar aquí',
    nextText: 'Centro confirmado ➔',
    onEnter: () => {
      if (!state.isPickingGeofencePoint) {
        startPickingGeofencePointOnMap();
      }
      const confirmRow = document.getElementById('mapPointPickerConfirmRow');
      if (confirmRow) confirmRow.classList.remove('hidden');
    }
  },
  {
    id: 'geofence_polygon_select',
    badge: 'Geocercas · 17/36',
    subtitle: '2. Modo Polígono Irregular',
    message: '¡Centro circular fijado! Ahora probemos el <b>Modo Polígono Irregular 📐</b> para recintos no redondos.<br><br><b>Pincha en el botón «📐 Polígono (Puntos)»</b>.',
    targetId: 'btnShapePolygon',
    pointerText: '👉 Pincha en Polígono',
    nextText: 'Trazar Polígono ➔',
    onEnter: () => {
      if (state.isPickingGeofencePoint && typeof confirmPickingGeofencePoint === 'function') {
        confirmPickingGeofencePoint();
      }
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        const btn = document.getElementById('btnToggleNewGeofenceForm');
        if (btn) btn.classList.add('hidden');
      }
      const gfNameInp = document.getElementById('newGeofenceNameInput');
      if (gfNameInp && !gfNameInp.value.trim()) {
        gfNameInp.value = 'Zona Segura Colegio';
      }
      selectGeofenceShape('circle', false);
    }
  },
  {
    id: 'geofence_polygon_draw_button',
    badge: 'Geocercas · 18/36',
    subtitle: 'Trazar Puntos en el Mapa',
    message: '¡Muy bien! Ahora <b>pincha en «🖌️ Marcar puntos en el mapa»</b> para empezar a dibujar el contorno vértice a vértice.',
    targetId: 'btnDrawGeofencePolygon',
    pointerText: '👉 Marcar puntos en el mapa',
    nextText: 'Dibujar en Mapa ➔',
    onEnter: () => {
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        const btn = document.getElementById('btnToggleNewGeofenceForm');
        if (btn) btn.classList.add('hidden');
      }
      const gfNameInp = document.getElementById('newGeofenceNameInput');
      if (gfNameInp && !gfNameInp.value.trim()) {
        gfNameInp.value = 'Zona Segura Colegio';
      }
      selectGeofenceShape('polygon', false);
    }
  },
  {
    id: 'geofence_polygon_finish',
    badge: 'Geocercas · 19/36',
    subtitle: 'Marcar vértices y cerrar',
    message: '<b>Toca varios puntos en el mapa 3D</b> contorneando la zona (mínimo 3 vértices para formar el polígono).<br><br>Cuando termines de rodear el área, pulsa en <b>«Listo»</b> en la barra superior.',
    targetId: 'btnFinishGeofencePolygon',
    pointerText: '👉 Pulsa Listo al acabar',
    nextText: 'Polígono terminado ➔',
    onEnter: () => {
      if (!state.isDrawingGeofencePolygon) {
        startDrawingGeofencePolygonOnMap();
      }
    }
  },
  {
    id: 'geofence_alerts_and_submit',
    badge: 'Geocercas · 20/36',
    subtitle: 'Alertas y Guardar Zona',
    message: '<b>Alertas de Presencia 🔔:</b> Ya están activadas las alertas al entrar 🟢 y al salir 🚪.<br><br>Ahora <b>pincha en «💾 Guardar Zona»</b> para activar la geocerca y supervisarla en 3D en tiempo real.',
    targetId: 'btnSubmitCreateGeofence',
    pointerText: '👉 Guardar Zona',
    nextText: '¡Zona lista! Cuentas y Familia ➔',
    onEnter: () => {
      openGeofencesMenu();
      const box = document.getElementById('newGeofenceFormBox');
      if (box && box.classList.contains('hidden')) {
        box.classList.remove('hidden');
        const btn = document.getElementById('btnToggleNewGeofenceForm');
        if (btn) btn.classList.add('hidden');
      }
      const gfNameInp = document.getElementById('newGeofenceNameInput');
      if (gfNameInp && !gfNameInp.value.trim()) {
        gfNameInp.value = 'Zona Segura Colegio';
      }
      if (window._tempPolygonPoints && window._tempPolygonPoints.length >= 3) {
        selectGeofenceShape('polygon', false);
        const statusEl = document.getElementById('polygonPickedStatus');
        if (statusEl) {
          statusEl.textContent = `✅ Polígono de ${window._tempPolygonPoints.length} vértices trazado en el mapa`;
          statusEl.className = 'text-[10px] text-emerald-400 font-semibold text-center leading-tight';
        }
      }
    }
  },
  {
    id: 'accounts_menu_btn',
    badge: 'Cuentas · 21/36',
    subtitle: 'Cuentas y Seguridad Familiar',
    message: '¡Excelente! Ahora veamos la gestión de accesos y familiares.<br><br><b>Pincha aquí en «Cuentas y Contraseña»</b> para ver familiares, cambiar claves y vincular dispositivos.',
    targetId: 'drawerAccountsBtn',
    pointerText: '👉 Cuentas y Familia',
    nextText: 'Abrir Cuentas ➔',
    onEnter: () => {
      closeGeofencesMenu();
      closeRoutesPickerModal();
      openSettingsDrawer();
    }
  },
  {
    id: 'accounts_members_tab',
    badge: 'Cuentas · 22/36',
    subtitle: '1. Ver Familiares Activos',
    message: 'En esta pantalla ves a tus <b>Familiares Activos</b> con sus roles (progenitor, tutor o menor) y estado de conexión en vivo.<br><br>Para ver dónde cambiar tu clave, <b>pincha en «🔑 Cambiar Mi Clave»</b> (o pulsa Siguiente).',
    targetId: 'tabAccountPasswordBtn',
    pointerText: '👉 Pincha en Cambiar Clave',
    nextText: 'Siguiente: Cambiar Clave ➔',
    onEnter: () => {
      closeSettingsDrawer();
      openAccountsModal('members');
    }
  },
  {
    id: 'accounts_password_tab',
    badge: 'Seguridad · 23/36',
    subtitle: '2. Dónde Cambiar las Contraseñas',
    message: 'En este formulario puedes <b>modificar tu contraseña</b> en cualquier momento blindando el acceso a la supervisión.<br><br>Ahora <b>pincha en «📲 Vincular Menor / Invitar»</b> (o pulsa Siguiente) para ver cómo emparejar a tus hijos.',
    targetId: 'tabAccountInviteBtn',
    pointerText: '👉 Pincha en Vincular Menor',
    nextText: 'Siguiente: Vincular Menor ➔',
    onEnter: () => {
      closeSettingsDrawer();
      openAccountsModal('password');
    }
  },
  {
    id: 'accounts_child_pairing',
    badge: 'Vincular · 24/36',
    subtitle: '3. Vincular el Móvil del Menor con QR',
    message: '<b>¡Y lo más importante! Cómo vincular el móvil del menor:</b><br>1️⃣ Descarga la app <b>Vigía Tracker (APK)</b> en su móvil.<br>2️⃣ <b>Escanea el código QR</b> mostrado aquí con su cámara (o copia el enlace/WhatsApp).<br>¡Quedará vinculado a tu familia al instante sin configuraciones complejas!',
    targetId: 'inviteChildApkQrContainer',
    pointerText: '👉 Escanear QR o Descargar APK',
    nextText: 'Siguiente: Suscripción ➔',
    onEnter: () => {
      closeSettingsDrawer();
      openAccountsModal('invite');
      switchInviteSubtab('child');
    }
  },
  {
    id: 'subscription_menu_btn',
    badge: 'Suscripción · 25/36',
    subtitle: 'Plan y Cobertura Familiar',
    message: 'Aquí puedes comprobar tu <b>Plan y Suscripción</b> en todo momento:<br>• <b>Estado actual</b>: si estás en periodo de prueba o suscripción activa.<br>• <b>Días restantes</b>: vigencia exacta de tu servicio.<br>• <b>Coberturas</b>: dispositivos supervisados y funciones familiares activas sin sorpresas.',
    targetId: 'drawerSubscriptionBtn',
    pointerText: '👉 Plan y Suscripción',
    nextText: 'Siguiente: Cambiar Idioma ➔',
    onEnter: () => {
      closeAccountsModal();
      openSettingsDrawer();
    }
  },
  {
    id: 'language_menu_btn',
    badge: 'Idioma · 26/36',
    subtitle: 'Selector de Idioma / Language',
    message: '¿Prefieres usar la app en otro idioma? <b>Pincha aquí en «Idioma / Language»</b> para alternar al instante entre Español, English, Français y más, adaptando toda la interfaz para cualquier familiar o tutor con un solo toque.',
    targetId: 'drawerLanguageBtn',
    pointerText: '👉 Cambiar Idioma',
    nextText: 'Siguiente: Ficha del Menor ➔',
    onEnter: () => {
      closeAccountsModal();
      closeSubscriptionModal();
      openSettingsDrawer();
    }
  },
  {
    id: 'child_header_chip',
    badge: 'Menor · 27/36',
    subtitle: 'Ficha Superior: Menor y Batería',
    message: 'En la esquina superior derecha tienes la <b>Ficha Rápida del Menor</b>.<br><br>Aquí ves en tiempo real su <b>nivel de batería (🔋 100%)</b>, si está cargando ⚡ y su avatar actual.<br><br><b>Toca en su ficha</b> (o pulsa Siguiente) para abrir su perfil y ajustes completos.',
    targetId: 'deviceChipsBar',
    pointerText: '👉 Toca la ficha del menor',
    nextText: 'Siguiente: Perfil y Avatar ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeSettingsDrawer();
      closeAccountsModal();
      closeLanguageModal();
      closeSubscriptionModal();
      closeChildSettingsModal(true);
      if (typeof renderDeviceChips === 'function') renderDeviceChips();
    }
  },
  {
    id: 'child_settings_modal_step',
    badge: 'Perfil · 28/36',
    subtitle: 'Foto, Avatar y Teléfono de Contacto',
    message: '¡Aquí configuras la identidad y seguridad de tu hijo/a!<br>• <b>📸 Foto y Avatar</b>: Elige un emoji o pincha en <b>«📷 Elegir Foto desde Galería / Cámara»</b> para poner la foto real de tu hijo/a en el mapa.<br>• <b>📞 Teléfono del Menor</b>: Pon su número para poder llamarle con un toque desde la app.<br>• <b>🔒 PIN Parental</b>: Código de 4 cifras para que no desactiven el rastreo en su móvil.',
    targetId: 'btnUploadChildAvatar',
    pointerText: '👉 Elegir Foto o Avatar',
    nextText: 'Siguiente: Centrar Menor ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeSettingsDrawer();
      const devId = state.activeDeviceId || (state.devices && state.devices.size > 0 ? state.devices.keys().next().value : 'Menor');
      openChildSettingsModal(devId);
      switchChildSettingsTab('profile');
    }
  },
  {
    id: 'bottom_sheet_center_child',
    badge: 'Supervisión · 29/36',
    subtitle: '1. Centrar y Enfocar al Menor',
    message: 'En la parte inferior tienes la ficha de tu hijo/a.<br><br><b>Pulsando la diana azul 🎯 («Centrar menor»)</b> la cámara 3D reorienta y viaja de inmediato a su posición exacta en tiempo real, estés donde estés en el mapa.',
    targetId: 'btnQuickCenter',
    pointerText: '👉 Centrar cámara en menor',
    nextText: 'Siguiente: Escuchar Entorno ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeSettingsDrawer();
      closeLanguageModal();
      closeSubscriptionModal();
      expandBottomSheet();
    }
  },
  {
    id: 'bottom_sheet_listen_audio',
    badge: 'Supervisión · 30/36',
    subtitle: '2. Escucha Ambiental en Vivo',
    message: 'Con el botón <b>«🎙️ Escuchar»</b> puedes abrir una conexión de audio en directo con el entorno del menor para comprobar si está bien o saber con quién se encuentra sin interrumpirle.<br><br>Y tras la escucha, dispones de opciones inmediatas para actuar con calma si percibes ruidos inusuales.',
    targetId: 'btnSheetListen',
    pointerText: '👉 Escuchar audio ambiental',
    nextText: 'Siguiente: Protocolo de Calma ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeSettingsDrawer();
      expandBottomSheet();
    }
  },
  {
    id: 'bottom_sheet_calm_protocol',
    badge: 'Calma · 31/36',
    subtitle: '3. Protocolo de Calma (Calm Down)',
    message: '<b>Especialmente pensado si tienes un hijo con discapacidad, neurodiversidad (autismo/TEA, hipersensibilidad o desorientación)</b> o ante un momento de agobio:<br><br>Pulsando <b>«🧘 Enviar Calma»</b> se le envía una notificación suave con un mensaje tranquilizador y una vibración de calma predefinida, para que sienta tu apoyo y se relaje de inmediato sin asustarle.',
    targetId: 'btnSheetSendCalm',
    pointerText: '👉 Enviar pauta de calma',
    nextText: 'Siguiente: Ver Rutas y Bocadillos ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeSettingsDrawer();
      expandBottomSheet();
    }
  },
  {
    id: 'bottom_sheet_view_routes',
    badge: 'Historial · 32/36',
    subtitle: '4. Ver Rutas de Hoy con Bocadillos 3D',
    message: 'Pulsando en <b>«📍 Ver Ruta Hoy»</b> se despliega el historial del día.<br><br>Hemos cargado <b>2 rutas de ejemplo</b> con <b>bocadillos interactivos 3D</b> en el mapa: te muestran los puntos de salida, llegada, paradas detectadas y horarios exactos (ej: Salida Colegio 14:15 y Parque 14:35).',
    targetId: 'btnViewRouteFull',
    pointerText: '👉 Ver Rutas del Día',
    nextText: 'Siguiente: Capas del Mapa ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeSettingsDrawer();
      expandBottomSheet();
      injectDemoTourTrips();
    }
  },
  {
    id: 'map_layer_toggle_control',
    badge: 'Capas 3D · 33/36',
    subtitle: 'Capas y Estilos de Visualización',
    message: 'En este botón de <b>las 3 hojas apiladas</b> puedes cambiar el estilo del mapa según tu necesidad:<br>• <b>🏢 Vector 3D</b>: Visión 3D completa con edificios volumétricos.<br>• <b>☀️ Diaria 3D</b>: Mapa claro y rápido sin edificios.<br>• <b>🛰️ Satélite 2D</b>: Fotografía aérea real de alta definición para identificar calles y parques al detalle.',
    targetId: 'mapLayerToggleBtn',
    pointerText: '👉 Alternar 3D / Satélite',
    nextText: 'Siguiente: Brújula y Controles ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      collapseBottomSheet();
      closeTripsControlPanel();
      closeSettingsDrawer();
      const p = document.getElementById('mapLayerPanel');
      if (p) p.classList.remove('hidden');
      const t = document.getElementById('mapToolsPanel');
      if (t) t.classList.add('hidden');
    }
  },
  {
    id: 'map_tools_compass_control',
    badge: 'Controles · 34/36',
    subtitle: 'Brújula y Herramientas 3D',
    message: 'El botón de la <b>Brújula 🧭</b> agrupa las herramientas de precisión:<br>• <b>🧭 Orientar al Norte</b>: Reubica el norte al instante con un toque.<br>• <b>📐 Inclinación 3D/2D</b>: Alterna entre vista oblicua 3D (55°) y cenital plana 2D (0°).<br>• <b>🏢 Edificios 3D y 🎯 Auto-seguir</b> al menor en movimiento continuo.',
    targetId: 'mapToolsToggleBtn',
    pointerText: '👉 Brújula y Ajustes 3D',
    nextText: 'Siguiente: Botón SOS Final ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      collapseBottomSheet();
      closeTripsControlPanel();
      closeSettingsDrawer();
      const p = document.getElementById('mapLayerPanel');
      if (p) p.classList.add('hidden');
      const t = document.getElementById('mapToolsPanel');
      if (t) t.classList.remove('hidden');
    }
  },
  {
    id: 'sos_telemetry',
    badge: 'Seguridad · 35/36',
    subtitle: '5. Botón SOS y Telemetría en Vivo',
    message: '¡Y por último, la máxima seguridad! El <b>Botón SOS</b>:<br>En el móvil del menor dispone de un <b>botón de emergencia SOS con cuenta atrás de 5 segundos cancelable</b> por si fue una pulsación involuntaria. Si no se cancela, emite auxilio inmediato con sirena, ubicación GPS exacta y aviso prioritario a todos los familiares.<br><br><b>¡Tu familia está 100% protegida con Vigía 3D! 🎉</b>',
    targetId: 'btnQuickSosAlert',
    pointerText: '👉 Alerta de Emergencia SOS',
    nextText: 'Siguiente: Preferencia Guía ➔',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeAccountsModal();
      closeGeofencesMenu();
      closeSettingsDrawer();
      const p = document.getElementById('mapLayerPanel');
      if (p) p.classList.add('hidden');
      const t = document.getElementById('mapToolsPanel');
      if (t) t.classList.add('hidden');
      expandBottomSheet();
    }
  },
  {
    id: 'tour_finish_preference',
    badge: 'Final · 36/36',
    subtitle: '¿Deseas mantener el botón de la Guía visible?',
    message: '¡Enhorabuena! Has completado la guía interactiva en directo de Vigía.<br><br><b>¿Quieres mantener el símbolo del Águila 🦅 visible arriba?</b><br><span class="text-xs text-[#6B5E4E]">Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral.</span><div class="mt-3 flex items-center gap-2"><button type="button" onclick="confirmEagleGuideChoice(true)" class="flex-1 py-2 px-3 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs rounded-xl shadow transition cursor-pointer text-center">Sí, mantener Águila 🦅</button><button type="button" onclick="confirmEagleGuideChoice(false)" class="py-2 px-3 bg-[#EAE0D2] hover:bg-[#DDD1C0] text-[#54483B] text-xs rounded-xl border border-[#D5C7B3] transition cursor-pointer text-center">Ocultar Águila</button></div>',
    targetId: 'headerPresentationBtn',
    pointerText: '👉 Icono del Águila 🦅',
    nextText: '¡Finalizar Guía! 🎉',
    onEnter: () => {
      closeAudioModal(true);
      closeChildSettingsModal(true);
      closeAccountsModal();
      closeGeofencesMenu();
      closeSettingsDrawer();
      collapseBottomSheet();
      updateEagleGuideVisibility();
    }
  }
];

let isVigiaTourActive = false;
let vigiaTourCurrentStep = 0;
let isTourBubbleCollapsed = false;
let _vigiaTourRenderingStep = false;
let _vigiaTourAutoAdvanceLockUntil = 0;

// Sustituye la batería de ejemplo por la batería real del menor activo de la familia
function personalizeVigiaTourText(text) {
  if (!text || typeof text !== 'string') return text || '';
  try {
    const dev = (state && state.devices && state.activeDeviceId) ? state.devices.get(state.activeDeviceId) : null;
    if (dev && typeof dev.battery_level === 'number') {
      text = text.replace(/🔋\s*100\s*%/g, `🔋 ${Math.round(dev.battery_level)}%`);
    }
  } catch (_) {}
  return text;
}

function toggleTourBubbleCollapse() {
  hapticFeedback();
  const bubble = document.getElementById('tourSpeechBubble');
  const badge = document.getElementById('tourCollapsedBadge');
  const btn = document.getElementById('tourCollapseBtn');
  if (!bubble) return;
  isTourBubbleCollapsed = !isTourBubbleCollapsed;
  if (isTourBubbleCollapsed) {
    bubble.classList.add('hidden');
    if (badge) badge.classList.remove('hidden');
    if (btn) btn.innerHTML = '▲';
  } else {
    bubble.classList.remove('hidden');
    if (badge) badge.classList.add('hidden');
    if (btn) btn.innerHTML = '▼';
  }
}

function _markVigiaGuideSeen() {
  try {
    localStorage.setItem('vigia_seen_presentation', 'true');
    localStorage.setItem('vigia_seen_guide', 'true');
    document.cookie = 'vigia_seen_guide=true; path=/; max-age=31536000; SameSite=Lax';
  } catch (_) {}
}

function startVigiaInteractiveTour() {
  hapticFeedback();
  if (window._firstTimeAutoGuideTimer) {
    clearTimeout(window._firstTimeAutoGuideTimer);
    window._firstTimeAutoGuideTimer = null;
  }
  if (typeof closeNoDevicesLinkedModal === 'function') {
    closeNoDevicesLinkedModal();
  }
  isVigiaTourActive = true;
  vigiaTourCurrentStep = 0;
  isTourBubbleCollapsed = false;
  _markVigiaGuideSeen();

  const tourCard = document.getElementById('vigiaInteractiveTourCard');
  if (tourCard) {
    tourCard.classList.remove('hidden');
  }
  const bubble = document.getElementById('tourSpeechBubble');
  if (bubble) bubble.classList.remove('hidden');
  const badge = document.getElementById('tourCollapsedBadge');
  if (badge) badge.classList.add('hidden');
  const btn = document.getElementById('tourCollapseBtn');
  if (btn) btn.innerHTML = '▼';

  renderVigiaTourStep(0);

  window.removeEventListener('resize', scheduleTourSpotlightUpdate);
  window.addEventListener('resize', scheduleTourSpotlightUpdate);
  window.removeEventListener('scroll', scheduleTourSpotlightUpdate, true);
  window.addEventListener('scroll', scheduleTourSpotlightUpdate, { capture: true, passive: true });
}

function cleanupTourPickerStates(nextStepIndex) {
  const nextStep = (typeof nextStepIndex === 'number' && nextStepIndex >= 0 && nextStepIndex < VIGIA_TOUR_STEPS.length)
    ? VIGIA_TOUR_STEPS[nextStepIndex] : null;
  const isNextRoutePicker = nextStep && (nextStep.id === 'route_origin_pick_map' || nextStep.id === 'route_dest_pick_map');
  const isNextGfPointPicker = nextStep && nextStep.id === 'geofence_circle_confirm';
  const isNextGfPolyPicker = nextStep && (nextStep.id === 'geofence_polygon_finish' || nextStep.id === 'geofence_polygon_draw_button');
  const keepPolyPreview = isNextGfPolyPicker || (nextStep && nextStep.id === 'geofence_alerts_and_submit');

  // 1. Selector de punto de geocerca circular
  if (!isNextGfPointPicker) {
    state.isPickingGeofencePoint = false;
    try { map.off('click', onMapClickPickPoint); } catch (_) {}
  }

  // 2. Trazado de geocerca poligonal
  if (!isNextGfPolyPicker) {
    state.isDrawingGeofencePolygon = false;
    try { map.off('click', onMapClickDrawPolygon); } catch (_) {}
    const polyBanner = document.getElementById('geofencePolygonDrawBanner');
    if (polyBanner) polyBanner.classList.add('hidden');
  }
  if (!keepPolyPreview) {
    try { clearPolygonPreviewLayer(); } catch (_) {}
  }

  // 3. Selector de puntos de ruta (origen / destino)
  if (!isNextRoutePicker) {
    try { cleanupRoutePicker(); } catch (_) {}
    try { map.off('click', onMapClickPickRoutePoint); } catch (_) {}
  }

  // 4. Modo genérico de picker y cursor
  if (!isNextRoutePicker && !isNextGfPointPicker && !isNextGfPolyPicker) {
    state.pickerMode = null;
    try { if (map && map.getCanvas()) map.getCanvas().style.cursor = ''; } catch (_) {}
    const mapBanner = document.getElementById('mapPointPickerBanner');
    if (mapBanner) mapBanner.classList.add('hidden');
    const confirmRow = document.getElementById('mapPointPickerConfirmRow');
    if (confirmRow) confirmRow.classList.add('hidden');
    try { clearPickerPreview(); } catch (_) {}
  }

  // 5. Cerrar modales superpuestos de pasos anteriores para que no tapen los controles del nuevo paso
  try {
    const audModal = document.getElementById('audioModal');
    if (audModal && !audModal.classList.contains('hidden') && typeof closeAudioModal === 'function') {
      closeAudioModal(true);
    }
    const csModal = document.getElementById('childSettingsModal');
    if (csModal && !csModal.classList.contains('hidden') && nextStep && nextStep.id !== 'child_settings_modal_step' && typeof closeChildSettingsModal === 'function') {
      closeChildSettingsModal(true);
    }
    const legModal = document.getElementById('legalGatekeeperModal');
    if (legModal && !legModal.classList.contains('hidden') && typeof closeLegalGatekeeperModal === 'function') {
      closeLegalGatekeeperModal();
    }
    const noDevModal = document.getElementById('noDevicesLinkedModal');
    if (noDevModal && !noDevModal.classList.contains('hidden') && typeof closeNoDevicesLinkedModal === 'function') {
      closeNoDevicesLinkedModal();
    }
  } catch (_) {}
}

let _tourSpotlightSettleTimer = null;

function endVigiaInteractiveTour() {
  hapticFeedback();
  if (window._firstTimeAutoGuideTimer) {
    clearTimeout(window._firstTimeAutoGuideTimer);
    window._firstTimeAutoGuideTimer = null;
  }
  if (window._tourStepSpotlightTimer1) {
    clearTimeout(window._tourStepSpotlightTimer1);
    window._tourStepSpotlightTimer1 = null;
  }
  if (window._tourStepSpotlightTimer2) {
    clearTimeout(window._tourStepSpotlightTimer2);
    window._tourStepSpotlightTimer2 = null;
  }
  if (_tourSpotlightSettleTimer) {
    clearTimeout(_tourSpotlightSettleTimer);
    _tourSpotlightSettleTimer = null;
  }
  if (_tourSpotlightRaf) {
    cancelAnimationFrame(_tourSpotlightRaf);
    _tourSpotlightRaf = 0;
  }
  const nameInp = document.getElementById('newRouteNameInput');
  if (nameInp) {
    nameInp.onkeydown = null;
    nameInp.onchange = null;
  }
  const gfNameInp = document.getElementById('newGeofenceNameInput');
  if (gfNameInp) {
    gfNameInp.onkeydown = null;
    gfNameInp.onchange = null;
  }
  _markVigiaGuideSeen();
  isVigiaTourActive = false;
  isTourBubbleCollapsed = false;

  cleanupTourPickerStates();

  const tourCard = document.getElementById('vigiaInteractiveTourCard');
  if (tourCard) {
    tourCard.classList.add('hidden');
    tourCard.style.top = 'auto';
    tourCard.style.bottom = 'calc(var(--sab, 0px) + 10px)';
  }

  const bubble = document.getElementById('tourSpeechBubble');
  if (bubble) bubble.classList.remove('hidden');
  const badge = document.getElementById('tourCollapsedBadge');
  if (badge) badge.classList.add('hidden');
  const btn = document.getElementById('tourCollapseBtn');
  if (btn) btn.innerHTML = '▼';

  const pointer = document.getElementById('tourSpotlightPointer');
  if (pointer) {
    pointer.classList.add('hidden');
    pointer.classList.remove('tour-bounce-up', 'tour-bounce-down');
  }

  document.querySelectorAll('.tour-active-highlight').forEach(el => {
    el.classList.remove('tour-active-highlight');
  });

  closeSettingsDrawer();
  closeRoutesPickerModal();
  closeGeofencesMenu();
  closeAudioModal(true);
  closeChildSettingsModal(true);

  const p = document.getElementById('mapLayerPanel');
  if (p) p.classList.add('hidden');
  const t = document.getElementById('mapToolsPanel');
  if (t) t.classList.add('hidden');
  closeTripsControlPanel();

  window.removeEventListener('resize', scheduleTourSpotlightUpdate);
  window.removeEventListener('scroll', scheduleTourSpotlightUpdate, true);
  _tourHighlightedEl = null;
  _tourScrollKey = '';
}

function renderVigiaTourStep(index) {
  if (index < 0 || index >= VIGIA_TOUR_STEPS.length) return;
  vigiaTourCurrentStep = index;
  cleanupTourPickerStates(index);
  const step = VIGIA_TOUR_STEPS[index];

  // Auto-expandir el bocadillo si estaba colapsado para mostrar el nuevo paso
  if (isTourBubbleCollapsed) {
    isTourBubbleCollapsed = false;
    const bubble = document.getElementById('tourSpeechBubble');
    const badge = document.getElementById('tourCollapsedBadge');
    const btn = document.getElementById('tourCollapseBtn');
    if (bubble) bubble.classList.remove('hidden');
    if (badge) badge.classList.add('hidden');
    if (btn) btn.innerHTML = '▼';
  }

  const currentLang = localStorage.getItem('vigia_lang') || 'es';
  const stepI18n = (typeof getVigiaTourStepTranslation === 'function') ? getVigiaTourStepTranslation(step.id, currentLang) : null;

  const getTourFieldRaw = (val, fieldName) => {
    if (stepI18n && fieldName && stepI18n[fieldName]) return stepI18n[fieldName];
    if (!val) return '';
    if (typeof val === 'object' && val !== null) {
      return val[currentLang] || val.es || Object.values(val)[0] || '';
    }
    if (typeof translateVigiaTourString === 'function') {
      return translateVigiaTourString(val, currentLang);
    }
    return val;
  };
  const getTourField = (val, fieldName) => personalizeVigiaTourText(getTourFieldRaw(val, fieldName));

  const badge = document.getElementById('tourStepBadge');
  if (badge) badge.textContent = getTourField(step.badge, 'badge');

  const sub = document.getElementById('tourStepSubheading');
  if (sub) sub.textContent = getTourField(step.subtitle, 'subtitle');

  const msg = document.getElementById('tourAvatarMessage');
  if (msg) msg.innerHTML = getTourField(step.message, 'message');

  const nextBtnText = document.getElementById('tourNextBtnText');
  if (nextBtnText) {
    const rawNext = getTourField(step.nextText, 'nextText');
    nextBtnText.textContent = rawNext.replace(/[🚀➔🎉]/g, '').trim() || (currentLang === 'en' ? 'Next' : currentLang === 'fr' ? 'Suivant' : currentLang === 'de' ? 'Weiter' : currentLang === 'pt' ? 'Seguinte' : currentLang === 'it' ? 'Successivo' : 'Siguiente');
  }

  const prevBtn = document.getElementById('tourPrevBtn');
  if (prevBtn) prevBtn.disabled = (index === 0);

  // Progreso compacto (Paso X de 22 + porcentaje + barra)
  const totalSteps = VIGIA_TOUR_STEPS.length;
  const pct = Math.round(((index + 1) / totalSteps) * 100);

  const stepWordMap = { es: 'Paso', en: 'Step', fr: 'Étape', de: 'Schritt', pt: 'Passo', it: 'Passo' };
  const ofWordMap = { es: 'de', en: 'of', fr: 'sur', de: 'von', pt: 'de', it: 'di' };
  const curStepWord = stepWordMap[currentLang] || 'Paso';
  const curOfWord = ofWordMap[currentLang] || 'de';

  const progText = document.getElementById('tourProgressStepText');
  if (progText) progText.textContent = `${curStepWord} ${index + 1} ${curOfWord} ${totalSteps}`;

  const progPct = document.getElementById('tourProgressPercent');
  if (progPct) progPct.textContent = `${pct}%`;

  const progFill = document.getElementById('tourProgressBarFill');
  if (progFill) progFill.style.width = `${pct}%`;

  // Mini-píldora colapsada
  const colStepNum = document.getElementById('tourCollapsedStepNumber');
  if (colStepNum) colStepNum.textContent = `${curStepWord} ${index + 1}/${totalSteps}:`;

  const colStepTitle = document.getElementById('tourCollapsedStepTitle');
  if (colStepTitle) {
    const cleanTitle = (getTourField(step.subtitle, 'subtitle') || '').replace(/^\d+\.\s*/, '');
    colStepTitle.textContent = cleanTitle || 'Guía Vigía';
  }

  if (typeof step.onEnter === 'function') {
    // Mientras se prepara la pantalla del paso, las funciones de la app que
    // llama onEnter NO deben auto-avanzar el tour (provocaba saltos de paso
    // y que el botón «Atrás» rebotase hacia delante).
    _vigiaTourRenderingStep = true;
    try {
      step.onEnter();
    } catch (err) {
      console.warn('VigiaTour onEnter error at step', index, err);
    } finally {
      _vigiaTourRenderingStep = false;
      // Pequeño margen para descarte de ecos inmediatos generados por onEnter
      _vigiaTourAutoAdvanceLockUntil = Date.now() + 150;
    }
  }

  try { updateTourSpotlightPosition(); } catch (_) {}
  if (window._tourStepSpotlightTimer1) clearTimeout(window._tourStepSpotlightTimer1);
  if (window._tourStepSpotlightTimer2) clearTimeout(window._tourStepSpotlightTimer2);
  window._tourStepSpotlightTimer1 = setTimeout(() => {
    try { updateTourSpotlightPosition(); } catch (_) {}
  }, 60);
  window._tourStepSpotlightTimer2 = setTimeout(() => {
    try { updateTourSpotlightPosition(); } catch (_) {}
  }, 180);
}

function nextVigiaTourStep() {
  hapticFeedback();
  const curStepDef = VIGIA_TOUR_STEPS[vigiaTourCurrentStep];
  if (curStepDef && curStepDef.id === 'route_origin_pick_map') {
    try {
      if (!window._tempRouteOrigin && window._tempRoutePickerCoords) {
        confirmPickingRoutePoint();
        return;
      }
    } catch (e) { console.warn('[Tour] Error confirmando origen:', e); }
  } else if (curStepDef && curStepDef.id === 'route_dest_pick_map') {
    try {
      if (!window._tempRouteDest && window._tempRoutePickerCoords) {
        confirmPickingRoutePoint();
        return;
      }
    } catch (e) { console.warn('[Tour] Error confirmando destino:', e); }
  } else if (curStepDef && curStepDef.id === 'route_alerts_and_submit') {
    try {
      if (typeof handleCreateSafeRoute === 'function') {
        handleCreateSafeRoute(new Event('submit'));
        return;
      }
    } catch (e) { console.warn('[Tour] Error enviando ruta segura:', e); }
  } else if (curStepDef && curStepDef.id === 'geofence_circle_confirm') {
    try {
      if (state.isPickingGeofencePoint) {
        confirmPickingGeofencePoint();
        return;
      }
    } catch (e) { console.warn('[Tour] Error confirmando centro geocerca:', e); }
  } else if (curStepDef && curStepDef.id === 'geofence_polygon_finish') {
    try {
      if (!window._tempPolygonPoints) window._tempPolygonPoints = [];
      if (window._tempPolygonPoints.length < 3) {
        const c = map.getCenter();
        const d = 0.0006;
        window._tempPolygonPoints = [
          [c.lng - d, c.lat - d], [c.lng + d, c.lat - d],
          [c.lng + d, c.lat + d], [c.lng - d, c.lat + d]
        ];
      }
      if (state.isDrawingGeofencePolygon) {
        finishDrawingGeofencePolygonOnMap();
        return;
      }
    } catch (e) { console.warn('[Tour] Error cerrando polígono:', e); }
  } else if (curStepDef && curStepDef.id === 'geofence_alerts_and_submit') {
    try {
      if (typeof submitCreateGeofence === 'function') {
        submitCreateGeofence();
        return;
      }
    } catch (e) { console.warn('[Tour] Error guardando geocerca:', e); }
  }
  if (vigiaTourCurrentStep + 1 < VIGIA_TOUR_STEPS.length) {
    renderVigiaTourStep(vigiaTourCurrentStep + 1);
  } else {
    endVigiaInteractiveTour();
    showToast('🦅 ¡Presentación completada con éxito!', 'success');
  }
}

function prevVigiaTourStep() {
  hapticFeedback();
  if (vigiaTourCurrentStep > 0) {
    cleanupTourPickerStates();
    renderVigiaTourStep(vigiaTourCurrentStep - 1);
  }
}

// Usada por los «auto-avances» de la app (cuando el usuario toca el botón real señalado).
function goToVigiaTourStep(index, force = false) {
  if (!isVigiaTourActive) return;
  // Ignorar auto-avances provocados por el propio onEnter del paso o temporizadores antiguos si no es acción directa
  if (!force && (_vigiaTourRenderingStep || Date.now() < _vigiaTourAutoAdvanceLockUntil)) return;
  // Solo se avanza hacia delante (evita retrocesos por temporizadores obsoletos)
  if (index <= vigiaTourCurrentStep) return;
  _vigiaTourAutoAdvanceLockUntil = 0;
  hapticFeedback();
  renderVigiaTourStep(index);
}

// Cambia una clase SOLO si hace falta (cada mutación de class obliga a Tailwind CDN a recompilar estilos)
function tourSetClass(el, cls, on) {
  if (!el) return;
  if (on && !el.classList.contains(cls)) el.classList.add(cls);
  else if (!on && el.classList.contains(cls)) el.classList.remove(cls);
}

let _tourHighlightedEl = null;
function setTourHighlight(el) {
  if (_tourHighlightedEl === el && (!el || el.classList.contains('tour-active-highlight'))) return;
  document.querySelectorAll('.tour-active-highlight').forEach(other => {
    if (other !== el) other.classList.remove('tour-active-highlight');
  });
  if (el) tourSetClass(el, 'tour-active-highlight', true);
  _tourHighlightedEl = el;
}

// Agrupa las actualizaciones del puntero en un único cálculo por fotograma (scroll/resize disparan cientos de eventos)
let _tourSpotlightRaf = 0;
function scheduleTourSpotlightUpdate() {
  if (_tourSpotlightRaf) return;
  _tourSpotlightRaf = requestAnimationFrame(() => {
    _tourSpotlightRaf = 0;
    try { updateTourSpotlightPosition(); } catch (_) {}
  });
}

let _tourScrollKey = '';
let _tourLastScrollAt = 0;

function updateTourSpotlightPosition() {
  if (!isVigiaTourActive) return;
  const step = VIGIA_TOUR_STEPS[vigiaTourCurrentStep];
  const tourCard = document.getElementById('vigiaInteractiveTourCard');
  const pointer = document.getElementById('tourSpotlightPointer');
  const label = document.getElementById('tourPointerLabel');
  const arrow = document.getElementById('tourPointerArrow');

  const isMobile = window.innerWidth < 768;
  const viewportHeight = window.innerHeight;

  // Mientras se dibujan los primeros 3 vértices del polígono, mantenemos el mapa despejado sin puntero flotante
  const isWaitingPolygonVertices = step && step.id === 'geofence_polygon_finish' &&
    (!window._tempPolygonPoints || window._tempPolygonPoints.length < 3);

  if (!step || !step.targetId || isWaitingPolygonVertices) {
    setTourHighlight(null);
    tourSetClass(pointer, 'hidden', true);
    if (tourCard) {
      tourCard.style.top = 'auto';
      tourCard.style.bottom = 'calc(var(--sab, 0px) + 10px)';
      if (isMobile) {
        tourCard.style.left = '10px';
        tourCard.style.right = '10px';
        tourCard.style.maxWidth = 'calc(100vw - 20px)';
      } else {
        tourCard.style.left = 'auto';
        tourCard.style.right = '24px';
        tourCard.style.maxWidth = '390px';
      }
    }
    return;
  }

  const targetEl = document.getElementById(step.targetId);
  if (!targetEl || targetEl.offsetParent === null) {
    setTourHighlight(null);
    tourSetClass(pointer, 'hidden', true);
    return;
  }

  const drawerEl = document.getElementById('settingsDrawer');
  const gfModalEl = document.getElementById('geofencesMenuModal');
  const rtModalEl = document.getElementById('routesPickerModal');
  const gfModalOpen = gfModalEl && !gfModalEl.classList.contains('hidden');
  const rtModalOpen = rtModalEl && !rtModalEl.classList.contains('hidden');

  const isDrawerItem = (targetEl.id === 'drawerRoutesBtn' || targetEl.id === 'drawerGeofencesBtn' || (drawerEl && drawerEl.contains(targetEl))) &&
    (step.id === 'routes_menu_btn' || step.id === 'geofences_menu_btn' || step.id === 'accounts_menu_btn' || step.id === 'subscription_menu_btn' || step.id === 'language_menu_btn') &&
    !gfModalOpen && !rtModalOpen;
  if (isDrawerItem && drawerEl) tourSetClass(drawerEl, '-translate-x-full', false);

  // Para el paso de la ficha del menor o barras de chips, el objetivo interactivo y visual es el botón del chip interno
  const effectiveTarget = (targetEl.id === 'deviceChipsBar')
    ? (targetEl.querySelector('button') || targetEl)
    : targetEl;

  setTourHighlight(effectiveTarget);
  const curL = localStorage.getItem('vigia_lang') || 'es';
  const pointerTextRaw = (typeof step.pointerText === 'object' && step.pointerText !== null) 
    ? (step.pointerText[curL] || step.pointerText.es || Object.values(step.pointerText)[0]) 
    : (typeof translateVigiaTourString === 'function' ? translateVigiaTourString(step.pointerText, curL) : step.pointerText);
  const defaultPointerText = { es: '👉 ¡Toca aquí!', en: '👉 Tap here!', fr: '👉 Touchez ici !', de: '👉 Hier tippen!', pt: '👉 Toca aqui!', it: '👉 Tocca qui!' };
  const labelText = personalizeVigiaTourText(pointerTextRaw) || defaultPointerText[curL] || '👉 ¡Toca aquí!';
  if (label && label.textContent !== labelText) label.textContent = labelText;

  // Centrar el elemento en pantalla UNA sola vez por paso (sin bucles de scroll ni animaciones suaves bloqueantes)
  let rect = effectiveTarget.getBoundingClientRect();
  try {
    const isUserTyping = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA');
    const scrollKey = `${vigiaTourCurrentStep}:${step.targetId}`;
    if (!isUserTyping && typeof effectiveTarget.scrollIntoView === 'function' && rect.height > 0 && scrollKey !== _tourScrollKey) {
      _tourScrollKey = scrollKey;
      effectiveTarget.scrollIntoView({ block: isDrawerItem ? 'nearest' : 'center', inline: 'nearest', behavior: 'auto' });
      rect = effectiveTarget.getBoundingClientRect();
    }
  } catch (_) {}

  if (rect.width === 0 || rect.height === 0 || rect.right <= 10 || rect.bottom <= 10 || rect.left >= window.innerWidth) {
    tourSetClass(pointer, 'hidden', true);
    return;
  }

  // SISTEMA ANTI-COLISIÓN INTELIGENTE:
  // El Avatar se ancla en el lado (arriba/abajo) con MÁS espacio libre respecto al objetivo,
  // y el puntero se coloca encima, debajo o dentro del objetivo evitando siempre la tarjeta.
  const spaceAbove = rect.top;
  const spaceBelow = viewportHeight - rect.bottom;
  const isTargetInBottomHalf = (rect.top > viewportHeight * 0.42 && rect.height < viewportHeight * 0.35) || spaceAbove > spaceBelow;

  if (tourCard) {
    if (isTargetInBottomHalf) {
      tourCard.style.top = 'calc(var(--sat, 0px) + 10px)';
      tourCard.style.bottom = 'auto';
    } else {
      tourCard.style.top = 'auto';
      tourCard.style.bottom = 'calc(var(--sab, 0px) + 10px)';
    }
    if (isMobile) {
      tourCard.style.left = '10px';
      tourCard.style.right = '10px';
      tourCard.style.maxWidth = 'calc(100vw - 20px)';
    } else {
      tourCard.style.left = 'auto';
      tourCard.style.right = '24px';
      tourCard.style.maxWidth = '390px';
    }
  }

  if (!pointer) return;
  tourSetClass(pointer, 'hidden', false);
  pointer.style.zIndex = '10050';
  pointer.style.pointerEvents = 'auto';
  pointer.style.cursor = 'pointer';
  const triggerEffectiveClick = (e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    try {
      const clickEl = effectiveTarget.matches('button, a, input, select')
        ? effectiveTarget
        : (effectiveTarget.querySelector('button, a, input, select') || effectiveTarget);
      if (clickEl && typeof clickEl.click === 'function') {
        clickEl.click();
      }
    } catch (_) {}
  };
  pointer.onclick = triggerEffectiveClick;
  pointer.ontouchend = triggerEffectiveClick;

  const targetCenterX = rect.left + rect.width / 2;
  const pointerWidth = Math.max(160, label ? label.offsetWidth : 170);
  const clampedX = Math.max(12, Math.min(window.innerWidth - pointerWidth - 12, targetCenterX - pointerWidth / 2));

  pointer.style.left = `${clampedX}px`;
  pointer.style.right = 'auto';

  if (arrow) {
    const arrowOffset = Math.max(12, Math.min(pointerWidth - 40, targetCenterX - clampedX - 16));
    arrow.style.marginLeft = `${arrowOffset}px`;
    arrow.style.alignSelf = 'flex-start';
  }

  // Cajas previstas (posición final, sin depender de las transiciones CSS en curso)
  const pointerH = pointer.offsetHeight || 64;
  const cardH = tourCard ? tourCard.offsetHeight : 0;
  const cardW = tourCard ? tourCard.offsetWidth : 0;
  const cardLeft = isMobile ? 10 : (window.innerWidth - 24 - cardW);
  const cardTop = isTargetInBottomHalf ? 10 : (viewportHeight - 10 - cardH);
  const cardBottom = cardTop + cardH;
  const hitsCard = (top) => cardH > 0 && top < cardBottom && (top + pointerH) > cardTop &&
    clampedX < (cardLeft + cardW) && (clampedX + pointerWidth) > cardLeft;
  const fitsScreen = (top) => top >= 4 && (top + pointerH) <= viewportHeight - 4;
  const topFor = (mode) => mode === 'above' ? (rect.top - 8 - pointerH) : (rect.bottom + 8);

  let pointerMode = isTargetInBottomHalf ? 'above' : 'below';
  if (hitsCard(topFor(pointerMode)) || !fitsScreen(topFor(pointerMode))) {
    const alt = pointerMode === 'above' ? 'below' : 'above';
    pointerMode = (!hitsCard(topFor(alt)) && fitsScreen(topFor(alt))) ? alt : 'inside';
  }

  let pointerTop;
  if (pointerMode === 'inside') {
    // Objetivo muy grande: el puntero se coloca dentro de su borde visible, fuera de la tarjeta
    const visTop = Math.max(rect.top, isTargetInBottomHalf ? cardBottom : 0, 0) + 6;
    const visBottom = Math.min(rect.bottom, isTargetInBottomHalf ? viewportHeight : cardTop, viewportHeight) - 6;
    pointerTop = Math.max(4, Math.min(visTop, visBottom - pointerH));
  } else {
    pointerTop = topFor(pointerMode);
  }
  pointer.style.top = `${Math.round(pointerTop)}px`;
  pointer.style.bottom = 'auto';

  if (pointerMode === 'above') {
    // Puntero ENCIMA del objetivo: flecha abajo apuntando hacia él
    tourSetClass(pointer, 'tour-bounce-up', false);
    tourSetClass(pointer, 'tour-bounce-down', true);
    if (arrow) {
      arrow.style.transform = 'rotate(180deg)';
      arrow.style.order = '1';
    }
  } else {
    // Puntero DEBAJO (o dentro) del objetivo: flecha arriba apuntando hacia él
    tourSetClass(pointer, 'tour-bounce-down', false);
    tourSetClass(pointer, 'tour-bounce-up', true);
    if (arrow) {
      arrow.style.transform = 'rotate(0deg)';
      arrow.style.order = '-1';
    }
  }

  // Re-comprobar tras finalizar la animación de desplazamiento del cajón lateral
  if (isDrawerItem) {
    if (_tourSpotlightSettleTimer) {
      clearTimeout(_tourSpotlightSettleTimer);
    }
    _tourSpotlightSettleTimer = setTimeout(() => {
      _tourSpotlightSettleTimer = null;
      try {
        if (!isVigiaTourActive) return;
        const freshRect = targetEl.getBoundingClientRect();
        if (freshRect.width > 0 && freshRect.height > 0) {
          const freshCenterX = freshRect.left + freshRect.width / 2;
          const pW = Math.max(160, label ? label.offsetWidth : 170);
          const freshClampedX = Math.max(12, Math.min(window.innerWidth - pW - 12, freshCenterX - pW / 2));
          pointer.style.left = `${freshClampedX}px`;
          if (arrow) {
            const freshArrowOffset = Math.max(12, Math.min(pW - 40, freshCenterX - freshClampedX - 16));
            arrow.style.marginLeft = `${freshArrowOffset}px`;
          }
        }
      } catch (_) {}
    }, 320);
  }
}

// Al pulsar la tecla Escape, cerramos el tour si está abierto
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isVigiaTourActive) {
    endVigiaInteractiveTour();
  }
});

// 8.1 APERTURA DE LA PRESENTACIÓN (GUÍA INTERACTIVA DE 37 PASOS EN DIRECTO)
function openVigiaPresentationModal() {
  hapticFeedback();
  closeSettingsDrawer();
  startVigiaInteractiveTour();
}

function confirmEagleGuideChoice(keepVisible) {
  hapticFeedback();
  _markVigiaGuideSeen();
  const val = keepVisible ? 'true' : 'false';
  localStorage.setItem('vigia_eagle_guide_enabled', val);
  try {
    document.cookie = `vigia_eagle_guide_enabled=${val}; path=/; max-age=31536000; SameSite=Lax`;
  } catch (_) {}
  updateEagleGuideVisibility();
  endVigiaInteractiveTour();
  showToast(keepVisible ? '🦅 ¡Presentación completada! Águila activada arriba' : '🛡️ ¡Presentación completada! Podrás reactivar el Águila en el menú', 'success');
}

// 8.2 CONTROL DE VISIBILIDAD DEL ÁGUILA EN LA CABECERA (ACTIVADO / DESACTIVADO)
function _isEagleGuideExplicitlyDisabled() {
  try {
    if (localStorage.getItem('vigia_eagle_guide_enabled') === 'false') return true;
    if (/(?:^|;\s*)vigia_eagle_guide_enabled=false/.test(document.cookie || '')) {
      localStorage.setItem('vigia_eagle_guide_enabled', 'false');
      return true;
    }
  } catch (_) {}
  return false;
}

function updateEagleGuideVisibility() {
  // Por defecto está activado ('true') a menos que el usuario lo desactive explícitamente ('false')
  const isEnabled = !_isEagleGuideExplicitlyDisabled();
  const headerBtn = document.getElementById('headerPresentationBtn');
  if (headerBtn) {
    if (isEnabled) {
      headerBtn.classList.remove('hidden');
    } else {
      headerBtn.classList.add('hidden');
    }
  }
  const chk = document.getElementById('toggleEagleGuideCheckbox');
  if (chk) {
    chk.checked = isEnabled;
  }
}

function handleEagleGuideToggle(checked) {
  hapticFeedback();
  const val = checked ? 'true' : 'false';
  localStorage.setItem('vigia_eagle_guide_enabled', val);
  try {
    document.cookie = `vigia_eagle_guide_enabled=${val}; path=/; max-age=31536000; SameSite=Lax`;
  } catch (_) {}
  _markVigiaGuideSeen();
  if (!checked) {
    if (window._firstTimeAutoGuideTimer) {
      clearTimeout(window._firstTimeAutoGuideTimer);
      window._firstTimeAutoGuideTimer = null;
    }
    if (isVigiaTourActive) {
      endVigiaInteractiveTour();
    }
  }
  updateEagleGuideVisibility();
  showToast(checked ? 'Símbolo del Águila activado' : 'Símbolo del Águila desactivado', 'info');
}

// 8.3 SALTO AUTOMÁTICO DE LA GUÍA EN LA PRIMERA INSTALACIÓN / NUEVO DISPOSITIVO
function checkFirstTimeAutoGuide() {
  updateEagleGuideVisibility();
  try {
    const eagleDisabled = _isEagleGuideExplicitlyDisabled();
    const seenInStorage = localStorage.getItem('vigia_seen_guide') === 'true' ||
                          localStorage.getItem('vigia_seen_presentation') === 'true' ||
                          /(?:^|;\s*)vigia_seen_guide=true/.test(document.cookie || '');
    if (eagleDisabled || seenInStorage) {
      _markVigiaGuideSeen();
      return;
    }
    // Primera vez en este dispositivo / navegador y con la guía habilitada
    window._firstTimeAutoGuideTimer = setTimeout(() => {
      window._firstTimeAutoGuideTimer = null;
      if (_isEagleGuideExplicitlyDisabled()) return;
      startVigiaInteractiveTour();
    }, 900);
  } catch (_) {}
}


// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.personalizeVigiaTourText = personalizeVigiaTourText;
window.toggleTourBubbleCollapse = toggleTourBubbleCollapse;
window._markVigiaGuideSeen = _markVigiaGuideSeen;
window.startVigiaInteractiveTour = startVigiaInteractiveTour;
window.cleanupTourPickerStates = cleanupTourPickerStates;
window.endVigiaInteractiveTour = endVigiaInteractiveTour;
window.renderVigiaTourStep = renderVigiaTourStep;
window.nextVigiaTourStep = nextVigiaTourStep;
window.prevVigiaTourStep = prevVigiaTourStep;
window.goToVigiaTourStep = goToVigiaTourStep;
window.tourSetClass = tourSetClass;
window.setTourHighlight = setTourHighlight;
window.scheduleTourSpotlightUpdate = scheduleTourSpotlightUpdate;
window.updateTourSpotlightPosition = updateTourSpotlightPosition;
window.openVigiaPresentationModal = openVigiaPresentationModal;
window.confirmEagleGuideChoice = confirmEagleGuideChoice;
window._isEagleGuideExplicitlyDisabled = _isEagleGuideExplicitlyDisabled;
Object.defineProperty(window, 'isVigiaTourActive', {
  get: () => isVigiaTourActive,
  set: (v) => { isVigiaTourActive = Boolean(v); },
  configurable: true
});
Object.defineProperty(window, 'vigiaTourCurrentStep', {
  get: () => vigiaTourCurrentStep,
  set: (v) => { vigiaTourCurrentStep = Number(v) || 0; },
  configurable: true
});
window.VIGIA_TOUR_STEPS = VIGIA_TOUR_STEPS;
window.updateEagleGuideVisibility = updateEagleGuideVisibility;
window.handleEagleGuideToggle = handleEagleGuideToggle;
window.checkFirstTimeAutoGuide = checkFirstTimeAutoGuide;
