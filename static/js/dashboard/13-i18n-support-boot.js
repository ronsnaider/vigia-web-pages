// =========================================================================
// 9. MOTOR GLOBAL MULTI-IDIOMA DE VIGÍA (TOUR + APLICACIÓN)
function translateVigiaTourString(text, lang) {
  if (!text || lang === 'es') return text;

  // Diccionario de traducción de frases clave del Tour Interactivo
  const TOUR_LEXICON = {
    en: [
      [/^Inicio ·/i, 'Start ·'],
      [/^Paso (\d+) ·/i, 'Step $1 ·'],
      [/^Rutas ·/i, 'Routes ·'],
      [/^Zonas ·/i, 'Zones ·'],
      [/^Audio ·/i, 'Audio ·'],
      [/^Cuentas ·/i, 'Accounts ·'],
      [/^Seguridad ·/i, 'Security ·'],
      [/Bienvenido al modo guiado/gi, 'Welcome to guided walkthrough'],
      [/Abrir el panel principal/gi, 'Open the main panel'],
      [/Sección de Rutas Seguras/gi, 'Safe Routes & History section'],
      [/Crear nueva ruta/gi, 'Create new safe route'],
      [/Modo de Transporte/gi, 'Transport Mode'],
      [/Punto de Inicio \(Origen\)/gi, 'Start Point (Origin)'],
      [/Punto de Destino/gi, 'Destination Point'],
      [/Nombre de la Ruta/gi, 'Route Name'],
      [/Radio de Tolerancia de Desvío/gi, 'Deviation Tolerance Radius'],
      [/Guardar y Activar Ruta Segura/gi, 'Save and Activate Safe Route'],
      [/Historial de Desplazamientos/gi, 'Movement History'],
      [/Ajustes de Perfil del Menor/gi, 'Child Profile Settings'],
      [/PIN de Seguridad de 4 Dígitos/gi, '4-Digit Security PIN'],
      [/Fecha de Nacimiento y Mayoría de Edad/gi, 'Birth Date & Majority Age'],
      [/Avatar del Menor y Foto/gi, 'Child Avatar & Photo'],
      [/Guardar Ajustes del Menor/gi, 'Save Child Settings'],
      [/Zonas Seguras y Geocercas/gi, 'Safe Zones & Geofences'],
      [/Crear Nueva Zona Segura/gi, 'Create New Safe Zone'],
      [/Cuentas Familiares y Accesos/gi, 'Family Accounts & Access'],
      [/Invitar a un Familiar \(QR\)/gi, 'Invite Family Member (QR)'],
      [/Escucha Ambiental y Modo Calma/gi, 'Ambient Audio & Calm Mode'],
      [/Panel de Capas Cartográficas/gi, 'Map Layers Panel'],
      [/Brújula y Herramientas 3D/gi, 'Compass & 3D Tools'],
      [/Botón SOS y Telemetría en Vivo/gi, 'SOS Button & Live Telemetry'],
      [/¡Sí, vamos! 🚀/gi, 'Yes, let\'s go! 🚀'],
      [/Ya lo abrí ➔/gi, 'I opened it ➔'],
      [/Siguiente ➔/gi, 'Next ➔'],
      [/¡Finalizar Tour! 🎉/gi, 'Finish Tour! 🎉'],
      [/👉 Toca las 3 rayas/gi, '👉 Tap 3 bars'],
      [/👉 Pincha aquí/gi, '👉 Click here'],
      [/👉 Pincha en Crear Ruta/gi, '👉 Click Create Route'],
      [/👉 Elige el transporte/gi, '👉 Choose transport'],
      [/👉 Tocar en Mapa/gi, '👉 Tap on Map'],
      [/👉 Escribe el nombre/gi, '👉 Enter name'],
      [/👉 Ajusta los metros/gi, '👉 Adjust meters'],
      [/👉 Guardar Ruta/gi, '👉 Save Route'],
      [/👉 Ver Historial/gi, '👉 View History'],
      [/👉 Ajustes Menor/gi, '👉 Child Settings'],
      [/👉 Cambiar PIN/gi, '👉 Change PIN'],
      [/👉 Salvar Cambios/gi, '👉 Save Changes'],
      [/👉 Zonas Seguras/gi, '👉 Safe Zones'],
      [/👉 Nueva Geocerca/gi, '👉 New Geofence'],
      [/👉 Cuentas y Familia/gi, '👉 Accounts & Family'],
      [/👉 Escucha en Vivo/gi, '👉 Live Audio'],
      [/👉 Selector de Capas/gi, '👉 Layer Selector'],
      [/👉 Brújula y Ajustes 3D/gi, '👉 Compass & 3D Tools'],
      [/👉 Alerta de Emergencia SOS/gi, '👉 SOS Emergency Alert'],
      [/👉 Icono del Águila 🦅/gi, '👉 Eagle Icon 🦅'],
      [/¿Deseas mantener el botón de la Guía visible\?/gi, 'Do you want to keep the Guide button visible?'],
      [/¡Enhorabuena! Has completado la guía interactiva en directo de Vigía\./gi, 'Congratulations! You have completed the live interactive Vigia guide.'],
      [/¿Quieres mantener el símbolo del Águila 🦅 visible arriba\?/gi, 'Do you want to keep the Eagle symbol 🦅 visible at the top?'],
      [/Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral\./gi, 'You can always enable or disable it anytime from the side menu.'],
      [/Sí, mantener Águila 🦅/gi, 'Yes, keep Eagle 🦅'],
      [/Ocultar Águila/gi, 'Hide Eagle'],
      [/¡Finalizar Guía! 🎉/gi, 'Finish Guide! 🎉'],
      [/¡Hola! <b>Soy tu Avatar Vigía 🦅<\/b>/gi, 'Hello! <b>I am your Vigia Avatar 🦅</b>'],
      [/¿Quieres empezar a crear una ruta\?/gi, 'Would you like to start creating a route?'],
      [/Para empezar a crear una ruta, primero debemos abrir el panel de control./gi, 'To start creating a route, first we need to open the control panel.'],
      [/Toca el botón flotante de las 3 rayas/gi, 'Tap the floating 3-bars button'],
      [/¡Muy bien! Ahora que tienes el menú abierto/gi, 'Great! Now that you opened the menu'],
      [/¡Tu familia está 100% protegida con Vigía 3D! 🎉/gi, 'Your family is 100% protected with Vigia 3D! 🎉']
    ],
    fr: [
      [/^Inicio ·/i, 'Début ·'],
      [/^Paso (\d+) ·/i, 'Étape $1 ·'],
      [/^Rutas ·/i, 'Itinéraires ·'],
      [/^Zonas ·/i, 'Zones ·'],
      [/^Audio ·/i, 'Audio ·'],
      [/^Cuentas ·/i, 'Comptes ·'],
      [/^Seguridad ·/i, 'Sécurité ·'],
      [/^Final ·/i, 'Fin ·'],
      [/Bienvenido al modo guiado/gi, 'Bienvenue dans la visite guidée'],
      [/Abrir el panel principal/gi, 'Ouvrir le panneau principal'],
      [/Sección de Rutas Seguras/gi, 'Section Itinéraires Sécurisés'],
      [/Crear nueva ruta/gi, 'Créer un nouvel itinéraire'],
      [/¡Sí, vamos! 🚀/gi, 'Oui, c\'est parti ! 🚀'],
      [/Ya lo abrí ➔/gi, 'C\'est ouvert ➔'],
      [/Siguiente ➔/gi, 'Suivant ➔'],
      [/¡Finalizar Tour! 🎉/gi, 'Terminer le Tour ! 🎉'],
      [/¡Finalizar Guía! 🎉/gi, 'Terminer le Guide ! 🎉'],
      [/👉 Toca las 3 rayas/gi, '👉 Touchez les 3 barres'],
      [/👉 Pincha aquí/gi, '👉 Cliquez ici'],
      [/👉 Icono del Águila 🦅/gi, '👉 Icône de l\'Aigle 🦅'],
      [/¿Deseas mantener el botón de la Guía visible\?/gi, 'Souhaitez-vous garder le bouton du Guide visible ?'],
      [/¡Enhorabuena! Has completado la guía interactiva en directo de Vigía\./gi, 'Félicitations ! Vous avez terminé le guide interactif en direct de Vigía.'],
      [/¿Quieres mantener el símbolo del Águila 🦅 visible arriba\?/gi, 'Voulez-vous garder le symbole de l\'Aigle 🦅 visible en haut ?'],
      [/Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral\./gi, 'Vous pouvez toujours le réactiver ou le désactiver depuis le menu latéral.'],
      [/Sí, mantener Águila 🦅/gi, 'Oui, garder l\'Aigle 🦅'],
      [/Ocultar Águila/gi, 'Masquer l\'Aigle'],
      [/¡Hola! <b>Soy tu Avatar Vigía 🦅<\/b>/gi, 'Bonjour ! <b>Je suis votre Avatar Vigía 🦅</b>'],
      [/¡Tu familia está 100% protegida con Vigía 3D! 🎉/gi, 'Votre famille est protégée à 100% avec Vigía 3D ! 🎉']
    ],
    de: [
      [/^Inicio ·/i, 'Start ·'],
      [/^Paso (\d+) ·/i, 'Schritt $1 ·'],
      [/^Rutas ·/i, 'Routen ·'],
      [/^Zonas ·/i, 'Zonen ·'],
      [/^Audio ·/i, 'Audio ·'],
      [/^Cuentas ·/i, 'Konten ·'],
      [/^Seguridad ·/i, 'Sicherheit ·'],
      [/^Final ·/i, 'Ende ·'],
      [/Bienvenido al modo guiado/gi, 'Willkommen zum geführten Modus'],
      [/Abrir el panel principal/gi, 'Hauptmenü öffnen'],
      [/Sección de Rutas Seguras/gi, 'Bereich Sichere Routen'],
      [/Crear nueva ruta/gi, 'Neue Route erstellen'],
      [/¡Sí, vamos! 🚀/gi, 'Ja, los geht\'s! 🚀'],
      [/Ya lo abrí ➔/gi, 'Bereits geöffnet ➔'],
      [/Siguiente ➔/gi, 'Weiter ➔'],
      [/¡Finalizar Tour! 🎉/gi, 'Tour beenden! 🎉'],
      [/¡Finalizar Guía! 🎉/gi, 'Anleitung beenden! 🎉'],
      [/👉 Toca las 3 rayas/gi, '👉 3 Balken antippen'],
      [/👉 Pincha aquí/gi, '👉 Hier tippen'],
      [/👉 Icono del Águila 🦅/gi, '👉 Adler-Symbol 🦅'],
      [/¿Deseas mantener el botón de la Guía visible\?/gi, 'Möchten Sie das Anleitung-Symbol sichtbar halten?'],
      [/¡Enhorabuena! Has completado la guía interactiva en directo de Vigía\./gi, 'Glückwunsch! Sie haben die interaktive Vigía-Live-Anleitung abgeschlossen.'],
      [/¿Quieres mantener el símbolo del Águila 🦅 visible arriba\?/gi, 'Möchten Sie das Adler-Symbol 🦅 oben sichtbar halten?'],
      [/Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral\./gi, 'Sie können es jederzeit über das Seitenmenü wieder ein- oder ausschalten.'],
      [/Sí, mantener Águila 🦅/gi, 'Ja, Adler behalten 🦅'],
      [/Ocultar Águila/gi, 'Adler ausblenden'],
      [/¡Hola! <b>Soy tu Avatar Vigía 🦅<\/b>/gi, 'Hallo! <b>Ich bin Ihr Vigía Avatar 🦅</b>'],
      [/¡Tu familia está 100% protegida con Vigía 3D! 🎉/gi, 'Ihre Familie ist mit Vigía 3D 100% geschützt! 🎉']
    ],
    pt: [
      [/^Inicio ·/i, 'Início ·'],
      [/^Paso (\d+) ·/i, 'Passo $1 ·'],
      [/^Rutas ·/i, 'Rotas ·'],
      [/^Zonas ·/i, 'Zonas ·'],
      [/^Audio ·/i, 'Áudio ·'],
      [/^Cuentas ·/i, 'Contas ·'],
      [/^Seguridad ·/i, 'Segurança ·'],
      [/^Final ·/i, 'Final ·'],
      [/Bienvenido al modo guiado/gi, 'Bem-vindo ao modo guiado'],
      [/Abrir el panel principal/gi, 'Abrir o painel principal'],
      [/Sección de Rutas Seguras/gi, 'Secção de Rotas Seguras'],
      [/Crear nueva rota/gi, 'Criar nova rota'],
      [/¡Sí, vamos! 🚀/gi, 'Sim, vamos! 🚀'],
      [/Ya lo abrí ➔/gi, 'Já abri ➔'],
      [/Siguiente ➔/gi, 'Seguinte ➔'],
      [/¡Finalizar Tour! 🎉/gi, 'Terminar Tour! 🎉'],
      [/¡Finalizar Guía! 🎉/gi, 'Concluir Guia! 🎉'],
      [/👉 Toca las 3 rayas/gi, '👉 Toca nas 3 barras'],
      [/👉 Pincha aquí/gi, '👉 Carrega aqui'],
      [/👉 Icono del Águila 🦅/gi, '👉 Ícone da Águia 🦅'],
      [/¿Deseas mantener el botón de la Guía visible\?/gi, 'Deseja manter o botão do Guia visível?'],
      [/¡Enhorabuena! Has completado la guía interactiva en directo de Vigía\./gi, 'Parabéns! Completou o guia interativo ao vivo do Vigía.'],
      [/¿Quieres mantener el símbolo del Águila 🦅 visible arriba\?/gi, 'Quer manter o símbolo da Águia 🦅 visível no topo?'],
      [/Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral\./gi, 'Poderá sempre reativá-lo ou desativá-lo a qualquer momento no menu lateral.'],
      [/Sí, mantener Águila 🦅/gi, 'Sim, manter Águia 🦅'],
      [/Ocultar Águila/gi, 'Ocultar Águia'],
      [/¡Hola! <b>Soy tu Avatar Vigía 🦅<\/b>/gi, 'Olá! <b>Sou o teu Avatar Vigía 🦅</b>'],
      [/¡Tu familia está 100% protegida con Vigía 3D! 🎉/gi, 'A sua família está 100% protegida com o Vigía 3D! 🎉']
    ],
    it: [
      [/^Inicio ·/i, 'Inizio ·'],
      [/^Paso (\d+) ·/i, 'Passo $1 ·'],
      [/^Rutas ·/i, 'Rotte ·'],
      [/^Zonas ·/i, 'Zone ·'],
      [/^Audio ·/i, 'Audio ·'],
      [/^Cuentas ·/i, 'Account ·'],
      [/^Seguridad ·/i, 'Sicurezza ·'],
      [/^Final ·/i, 'Fine ·'],
      [/Bienvenido al modo guiado/gi, 'Benvenuto alla modalità guidata'],
      [/Abrir el panel principal/gi, 'Apri il pannello principale'],
      [/Sección de Rutas Seguras/gi, 'Sezione Rotte Sicure'],
      [/Crear nueva ruta/gi, 'Crea nuova rotta'],
      [/¡Sí, vamos! 🚀/gi, 'Sì, andiamo! 🚀'],
      [/Ya lo abrí ➔/gi, 'Già aperto ➔'],
      [/Siguiente ➔/gi, 'Successivo ➔'],
      [/¡Finalizar Tour! 🎉/gi, 'Concludi Tour! 🎉'],
      [/¡Finalizar Guía! 🎉/gi, 'Termina Guida! 🎉'],
      [/👉 Toca las 3 rayas/gi, '👉 Tocca le 3 barre'],
      [/👉 Pincha aquí/gi, '👉 Clicca qui'],
      [/👉 Icono del Águila 🦅/gi, '👉 Icona dell\'Aquila 🦅'],
      [/¿Deseas mantener el botón de la Guía visible\?/gi, 'Desideri mantenere visibile il pulsante della Guida?'],
      [/¡Enhorabuena! Has completado la guía interactiva en directo de Vigía\./gi, 'Congratulazioni! Hai completato la guida interattiva dal vivo di Vigía.'],
      [/¿Quieres mantener el símbolo del Águila 🦅 visible arriba\?/gi, 'Vuoi mantenere visibile in alto il simbolo dell\'Aquila 🦅?'],
      [/Siempre podrás volver a activarlo o desactivarlo en cualquier momento desde el menú lateral\./gi, 'Potrai sempre riattivarlo o disattivarlo in qualsiasi momento dal menu laterale.'],
      [/Sí, mantener Águila 🦅/gi, 'Sì, mantieni Aquila 🦅'],
      [/Ocultar Águila/gi, 'Nascondi Aquila'],
      [/¡Hola! <b>Soy tu Avatar Vigía 🦅<\/b>/gi, 'Ciao! <b>Sono il tuo Avatar Vigía 🦅</b>'],
      [/¡Tu familia está 100% protegida con Vigía 3D! 🎉/gi, 'La tua famiglia è protetta al 100% con Vigía 3D! 🎉']
    ]
  };

  const rules = TOUR_LEXICON[lang] || [];
  let res = text;
  for (const [pattern, replacement] of rules) {
    res = res.replace(pattern, replacement);
  }
  return res;
}

function applyAppLanguage(langCode) {
  const lang = langCode || localStorage.getItem('vigia_lang') || 'es';
  const dict = (typeof VIGIA_APP_I18N !== 'undefined' && VIGIA_APP_I18N[lang]) ? VIGIA_APP_I18N[lang] : (typeof VIGIA_APP_I18N !== 'undefined' ? VIGIA_APP_I18N.es : null);
  if (!dict) return;

  const stripEmoji = (str) => {
    if (!str) return '';
    return str.replace(/^([\p{Extended_Pictographic}\u2600-\u27bf\ufe0f]|\u200d|\s)+/u, '').trim();
  };

  // 1. Barra superior y botones globales
  const presBtn = document.querySelector('button[onclick="openVigiaPresentationModal()"] span.hidden.sm\\:inline');
  if (presBtn) presBtn.textContent = dict.presentation_btn;

  const sosDeact = document.querySelector('#alertDeactivateSosBtn span');
  if (sosDeact) sosDeact.textContent = dict.sos_stop_alarm;
  const sosLoc = document.querySelector('#alertLocateBtn span');
  if (sosLoc) sosLoc.textContent = dict.sos_locate_3d;

  const bVec = document.querySelector('#btnStyleVector span:last-child');
  if (bVec) bVec.textContent = dict.layer_vector;
  const bDay = document.querySelector('#btnStyleDay span:last-child');
  if (bDay) bDay.textContent = dict.layer_day;
  const bSat = document.querySelector('#btnStyleSatellite span:last-child');
  if (bSat) bSat.textContent = dict.layer_satellite;

  // 2. Settings Drawer lateral (#settingsDrawer)
  const dTitle = document.querySelector('#settingsDrawer span.bg-emerald-500\\/20');
  if (dTitle) dTitle.textContent = dict.drawer_title;

  const dSections = document.querySelectorAll('#settingsDrawer div.uppercase.tracking-wider.px-2');
  if (dSections.length >= 2) {
    dSections[0].textContent = dict.drawer_sec_supervision;
    dSections[1].textContent = dict.drawer_sec_settings;
  }

  const dFullTitle = document.getElementById('drawerFullPanelTitle');
  if (dFullTitle) dFullTitle.textContent = dict.drawer_full_panel;
  const dFullBadge = document.getElementById('drawerFullPanelBadge');
  if (dFullBadge) dFullBadge.textContent = dict.drawer_full_panel_badge;
  const dFullDesc = document.getElementById('drawerFullPanelDesc');
  if (dFullDesc) dFullDesc.textContent = dict.drawer_full_panel_desc;

  const dAudioTitle = document.getElementById('drawerAudioLiveTitle');
  if (dAudioTitle) dAudioTitle.textContent = dict.drawer_audio_live;
  const dAudioBadge = document.getElementById('drawerAudioLiveBadge');
  if (dAudioBadge) dAudioBadge.textContent = dict.drawer_audio_badge;
  const dAudioDesc = document.getElementById('drawerAudioLiveDesc');
  if (dAudioDesc) dAudioDesc.textContent = dict.drawer_audio_desc;

  const dChildName = document.getElementById('drawerChildSettingsName');
  if (dChildName) {
    const activeDev = state && state.devices ? state.devices.get(state.activeDeviceId) : null;
    if (activeDev && activeDev.device_id) {
      dChildName.textContent = `${dict.drawer_child_settings_prefix}${activeDev.device_id}`;
    } else {
      dChildName.textContent = dict.drawer_child_settings_default;
    }
  }
  const dChildBadge = document.getElementById('drawerChildSettingsBadge');
  if (dChildBadge) dChildBadge.textContent = dict.drawer_child_badge;
  const dChildDesc = document.getElementById('drawerChildSettingsDesc');
  if (dChildDesc) dChildDesc.textContent = dict.drawer_child_desc;

  const dRoutesBtn = document.getElementById('drawerRoutesTitle') || document.querySelector('#drawerRoutesBtn .font-bold') || document.querySelector('#drawerRoutesBtn .text-white.font-semibold span');
  if (dRoutesBtn) dRoutesBtn.textContent = dict.drawer_routes;
  const dRoutesDesc = document.getElementById('drawerRoutesDesc') || document.querySelector('#drawerRoutesBtn .text-\\[10px\\]');
  if (dRoutesDesc) dRoutesDesc.textContent = dict.drawer_routes_desc;

  const dGeofencesBtn = document.getElementById('drawerGeofencesTitle') || document.querySelector('#drawerGeofencesBtn .font-bold') || document.querySelector('#drawerGeofencesBtn .text-white.font-semibold span');
  if (dGeofencesBtn) dGeofencesBtn.textContent = dict.drawer_geofences;
  const dGeofencesDesc = document.getElementById('drawerGeofencesDesc') || document.querySelector('#drawerGeofencesBtn .text-\\[10px\\]');
  if (dGeofencesDesc) dGeofencesDesc.textContent = dict.drawer_geofences_desc;

  const dAccountsBtn = document.getElementById('drawerAccountsTitle') || document.querySelector('#drawerAccountsBtn .font-bold');
  if (dAccountsBtn) dAccountsBtn.textContent = dict.drawer_accounts;
  const dAccountsDesc = document.getElementById('drawerAccountsDesc') || document.querySelector('#drawerAccountsBtn .text-\\[10px\\]');
  if (dAccountsDesc) dAccountsDesc.textContent = dict.drawer_accounts_desc;

  const dSubBtn = document.getElementById('drawerSubscriptionTitle') || document.querySelector('#drawerSubscriptionBtn .font-bold');
  if (dSubBtn) dSubBtn.textContent = dict.drawer_subscription;
  const dSubBadge = document.getElementById('drawerSubscriptionBadge');
  if (dSubBadge) dSubBadge.textContent = dict.drawer_subscription_badge;
  const dSubDesc = document.getElementById('drawerSubscriptionDesc') || document.querySelector('#drawerSubscriptionBtn .text-\\[10px\\]');
  if (dSubDesc) dSubDesc.textContent = dict.drawer_subscription_desc;

  const dLangBtn = document.getElementById('drawerLanguageTitle') || document.querySelector('#drawerLanguageBtn .font-bold');
  if (dLangBtn) dLangBtn.textContent = dict.drawer_language;
  const dLangDesc = document.getElementById('drawerLanguageDesc') || document.querySelector('#drawerLanguageBtn .text-\\[10px\\]');
  if (dLangDesc) dLangDesc.textContent = dict.drawer_language_desc;

  const dMasterIcon = document.getElementById('drawerMasterIcon');
  if (dMasterIcon) dMasterIcon.textContent = '👑';
  const dMasterTitle = document.getElementById('drawerMasterTitle');
  if (dMasterTitle) dMasterTitle.textContent = dict.drawer_master;
  const dMasterBadge = document.getElementById('drawerMasterBadge');
  if (dMasterBadge) dMasterBadge.textContent = dict.drawer_master_badge;
  const dMasterDesc = document.getElementById('drawerMasterDesc');
  if (dMasterDesc) dMasterDesc.textContent = dict.drawer_master_desc;

  const dPresTitle = document.getElementById('drawerPresTitle');
  if (dPresTitle) dPresTitle.textContent = dict.drawer_presentation;
  const dPresBadge = document.getElementById('drawerPresBadge');
  if (dPresBadge) dPresBadge.textContent = dict.drawer_presentation_badge;
  const dPresDesc = document.getElementById('drawerPresDesc');
  if (dPresDesc) dPresDesc.textContent = dict.drawer_presentation_desc;
  const dPresIcon = document.getElementById('drawerPresIcon');
  if (dPresIcon) dPresIcon.textContent = '🦅';

  const dClassicBtn = document.getElementById('drawerClassicTitle');
  if (dClassicBtn) dClassicBtn.textContent = dict.drawer_classic;
  const dClassicDesc = document.getElementById('drawerClassicDesc');
  if (dClassicDesc) dClassicDesc.textContent = dict.drawer_classic_desc;

  const dLogout = document.querySelector('#settingsDrawer a[href="/login"] span:last-child');
  if (dLogout) dLogout.textContent = dict.drawer_logout;

  // 3. Floating Bottom Sheet (#bottomSheet)
  const btnQuickListen = document.getElementById('btnQuickListen');
  if (btnQuickListen) btnQuickListen.title = dict.aud_live_title;
  const btnQuickCenter = document.getElementById('btnQuickCenter');
  if (btnQuickCenter) btnQuickCenter.title = dict.btn_center_device;

  const bListen = document.querySelector('#btnSheetListen span.text-\\[11px\\]');
  if (bListen) bListen.textContent = dict.sheet_quick_listen;
  const bListenSub = document.querySelector('#btnSheetListen span.text-\\[9px\\]');
  if (bListenSub) bListenSub.textContent = dict.sheet_quick_listen_sub;

  const bDir = document.querySelector('#btnDirections span.text-\\[11px\\]');
  if (bDir) bDir.textContent = dict.sheet_directions;
  const bDirSub = document.querySelector('#btnDirections span.text-\\[9px\\]');
  if (bDirSub) bDirSub.textContent = dict.sheet_directions_sub;

  const bRouteFull = document.querySelector('#btnViewRouteFull span.text-\\[11px\\]');
  if (bRouteFull) bRouteFull.textContent = dict.sheet_view_route_today;

  const bSos = document.querySelector('#btnQuickSosAlert span.text-\\[11px\\]');
  if (bSos) bSos.textContent = dict.sheet_sos_alert;
  const bSosSub = document.querySelector('#btnQuickSosAlert span.text-\\[9px\\]');
  if (bSosSub) bSosSub.textContent = dict.sheet_sos_normal;

  const calmTitle = document.querySelector('#sheetCalmDownBox .text-xs.font-bold');
  if (calmTitle) calmTitle.textContent = dict.sheet_calm_title;
  const calmSub = document.querySelector('#sheetCalmDownBox .text-\\[10px\\]');
  if (calmSub) calmSub.textContent = dict.sheet_calm_sub;
  const btnSendCalm = document.querySelector('#btnSheetSendCalm span:last-child');
  if (btnSendCalm) btnSendCalm.textContent = stripEmoji(dict.sheet_calm_btn);

  const telemHeader = document.getElementById('sheetTelemetryTitle') || document.querySelector('#sheetExpandedContent div.glass-hud:nth-of-type(3) div.flex span:first-child');
  if (telemHeader) telemHeader.textContent = dict.sheet_telemetry_title;
  const telemGps = document.getElementById('sheetTelemetryGpsPill') || document.querySelector('#sheetExpandedContent div.glass-hud:nth-of-type(3) span.text-emerald-400');
  if (telemGps) telemGps.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> ${dict.sheet_gps_high_precision}`;

  const telemLabels = document.querySelectorAll('#sheetTelemetryCard [data-telem-lbl], #sheetExpandedContent div.glass-hud:nth-of-type(3) .text-\\[10px\\]');
  if (telemLabels.length >= 4) {
    telemLabels[0].textContent = dict.sheet_accuracy_lbl;
    telemLabels[1].textContent = dict.sheet_speed_lbl;
    telemLabels[2].textContent = dict.sheet_battery_lbl;
    telemLabels[3].textContent = dict.sheet_last_sync_lbl;
  }

  const geofHeader = document.getElementById('sheetGeofencesTitle') || document.querySelector('#sheetExpandedContent div.glass-hud:nth-of-type(4) div.flex span:first-child');
  if (geofHeader) geofHeader.textContent = dict.sheet_geofences_title;

  // 4. Panel de Control Modal (#controlPanelModal)
  const cpTitle = document.getElementById('cpModalTitle') || document.querySelector('#controlPanelModal h3');
  if (cpTitle) cpTitle.textContent = dict.panel_title;
  const cpSub = document.getElementById('cpModalSub') || document.querySelector('#controlPanelModal p');
  if (cpSub) cpSub.textContent = dict.panel_sub;
  const cpFooter = document.getElementById('cpModalFooter') || document.querySelector('#controlPanelModal .border-t span.text-\\[11px\\]');
  if (cpFooter) cpFooter.textContent = dict.panel_footer;
  const cpClose = document.getElementById('cpModalCloseBtn') || document.querySelector('#controlPanelModal .border-t button');
  if (cpClose) cpClose.textContent = dict.panel_close;

  const cpCardMapping = [
    { id: 'cpCardGeofences', badge: 'cp_gf_badge', title: 'cp_gf_title', desc: 'cp_gf_desc' },
    { id: 'cpCardRoutes', badge: 'cp_routes_badge', title: 'cp_routes_title', desc: 'cp_routes_desc' },
    { id: 'cpCardAccounts', badge: 'cp_accounts_badge', title: 'cp_accounts_title', desc: 'cp_accounts_desc' },
    { id: 'cpCardDevices', badge: 'cp_dev_badge', title: 'cp_dev_title', desc: 'cp_dev_desc' },
    { id: 'cpCardAudio', badge: 'cp_audio_badge', title: 'cp_audio_title', desc: 'cp_audio_desc' },
    { id: 'cpCardSubscription', badge: 'cp_sub_badge', title: 'cp_sub_title', desc: 'cp_sub_desc' },
    { id: 'cpCardLanguage', badge: 'cp_lang_badge', title: 'cp_lang_title', desc: 'cp_lang_desc' },
    { id: 'cpCardClassic', badge: 'cp_classic_badge', title: 'cp_classic_title', desc: 'cp_classic_desc' },
    { id: 'cpCardPc', badge: 'cp_pc_badge', title: 'cp_pc_title', desc: 'cp_pc_desc' },
    { id: 'cpCardPair', badge: 'cp_pair_badge', title: 'cp_pair_title', desc: 'cp_pair_desc' },
    { id: 'cpCardUsers', badge: 'cp_users_badge', title: 'cp_users_title', desc: 'cp_users_desc' },
    { id: 'cpCardServer', badge: 'cp_server_badge', title: 'cp_server_title', desc: 'cp_server_desc' },
    { id: 'cpCardMaster', badge: 'cp_master_badge', title: 'cp_master_title', desc: 'cp_master_desc' }
  ];

  cpCardMapping.forEach(m => {
    const cardEl = document.getElementById(m.id);
    if (cardEl) {
      const badgeEl = cardEl.querySelector('span.rounded-full');
      if (badgeEl && dict[m.badge]) badgeEl.textContent = dict[m.badge];
      const titleEl = cardEl.querySelector('.font-bold');
      if (titleEl && dict[m.title]) titleEl.textContent = dict[m.title];
      const descEl = cardEl.querySelector('.text-\\[10px\\]');
      if (descEl && dict[m.desc]) descEl.textContent = dict[m.desc];
    }
  });

  // Fallback selector for control panel grid
  const cpCards = document.querySelectorAll('#controlPanelModal .grid > div, #controlPanelModal .grid > a');
  const cpKeyMap = [
    ['cp_gf_badge', 'cp_gf_title', 'cp_gf_desc'],
    ['cp_routes_badge', 'cp_routes_title', 'cp_routes_desc'],
    ['cp_accounts_badge', 'cp_accounts_title', 'cp_accounts_desc'],
    ['cp_dev_badge', 'cp_dev_title', 'cp_dev_desc'],
    ['cp_audio_badge', 'cp_audio_title', 'cp_audio_desc'],
    ['cp_sub_badge', 'cp_sub_title', 'cp_sub_desc'],
    ['cp_lang_badge', 'cp_lang_title', 'cp_lang_desc'],
    ['cp_classic_badge', 'cp_classic_title', 'cp_classic_desc'],
    ['cp_pc_badge', 'cp_pc_title', 'cp_pc_desc'],
    ['cp_pair_badge', 'cp_pair_title', 'cp_pair_desc'],
    ['cp_users_badge', 'cp_users_title', 'cp_users_desc'],
    ['cp_server_badge', 'cp_server_title', 'cp_server_desc'],
    ['cp_master_badge', 'cp_master_title', 'cp_master_desc']
  ];
  cpCards.forEach((card, i) => {
    if (cpKeyMap[i]) {
      const badgeEl = card.querySelector('span.rounded-full');
      if (badgeEl && dict[cpKeyMap[i][0]]) badgeEl.textContent = dict[cpKeyMap[i][0]];
      const titleEl = card.querySelector('.font-bold');
      if (titleEl && dict[cpKeyMap[i][1]]) titleEl.textContent = dict[cpKeyMap[i][1]];
      const descEl = card.querySelector('.text-\\[10px\\]');
      if (descEl && dict[cpKeyMap[i][2]]) descEl.textContent = dict[cpKeyMap[i][2]];
    }
  });

  // 5. Geofences Modal (#geofencesMenuModal)
  const gfTitle = document.querySelector('#geofencesMenuModal h3');
  if (gfTitle) gfTitle.textContent = dict.gf_modal_title;
  const gfSub = document.querySelector('#geofencesMenuModal p');
  if (gfSub) gfSub.textContent = dict.gf_modal_sub;
  const gfSubtitle = document.getElementById('geofencesModalSubtitle');
  if (gfSubtitle) gfSubtitle.textContent = dict.gf_subtitle;
  const btnNewGf = document.querySelector('#btnToggleNewGeofenceForm span:last-child');
  if (btnNewGf) btnNewGf.textContent = stripEmoji(dict.gf_btn_new);

  const gfFormTitle = document.getElementById('newGeofenceFormTitle');
  if (gfFormTitle) gfFormTitle.textContent = dict.gf_create_title;
  const gfNameInp = document.getElementById('newGeofenceNameInput');
  if (gfNameInp) gfNameInp.placeholder = dict.gf_name_ph;

  const gfTypeCircle = document.getElementById('geofenceTypeCircleText');
  if (gfTypeCircle) gfTypeCircle.textContent = stripEmoji(dict.gf_shape_circle);
  const gfTypePoly = document.getElementById('geofenceTypePolygonText');
  if (gfTypePoly) gfTypePoly.textContent = stripEmoji(dict.gf_shape_polygon);

  const gfPickBtn = document.querySelector('button[onclick="startPickingGeofencePointOnMap()"] span:last-child');
  if (gfPickBtn) gfPickBtn.textContent = stripEmoji(dict.gf_pick_btn);
  const gfDrawBtn = document.getElementById('btnDrawGeofencePolygonText');
  if (gfDrawBtn) gfDrawBtn.textContent = stripEmoji(dict.gf_poly_draw_btn);
  const gfSubmitLabel = document.getElementById('btnSubmitCreateGeofenceLabel');
  if (gfSubmitLabel) gfSubmitLabel.textContent = stripEmoji(dict.gf_btn_save);

  // 6. Child Settings Modal (#childSettingsModal)
  const csTitle = document.getElementById('childModalTitle');
  if (csTitle && activeChildSettingsDevId) {
    csTitle.textContent = `${dict.cs_title_prefix || 'Ajustes de'} ${activeChildSettingsDevId}`;
  }
  const csSub = document.getElementById('childModalSubtitle') || document.querySelector('#childSettingsModal p');
  if (csSub) csSub.textContent = dict.cs_subtitle;

  const csTabProf = document.getElementById('childSettingsTabProfile') || document.querySelector('#childSettingsModal button[onclick*="profile"]');
  if (csTabProf) csTabProf.textContent = stripEmoji(dict.cs_tab_profile);
  const csTabHist = document.getElementById('childSettingsTabHistory') || document.querySelector('#childSettingsModal button[onclick*="history"]');
  if (csTabHist) csTabHist.textContent = stripEmoji(dict.cs_tab_history);

  const csDevLbl = document.getElementById('childSettingsDeviceLabel');
  if (csDevLbl) csDevLbl.textContent = stripEmoji(dict.cs_child_label);

  const csNameTitle = document.getElementById('childSettingsNameTitle');
  if (csNameTitle && dict.cs_name_title) csNameTitle.textContent = stripEmoji(dict.cs_name_title);
  const csNameHint = document.getElementById('childSettingsNameHint');
  if (csNameHint && dict.cs_name_hint) csNameHint.textContent = dict.cs_name_hint;
  const csNameInp = document.getElementById('childSettingsNameInput');
  if (csNameInp && dict.cs_name_ph) csNameInp.placeholder = dict.cs_name_ph;
  const csNameDesc = document.getElementById('childSettingsNameDesc');
  if (csNameDesc && dict.cs_name_desc) csNameDesc.textContent = dict.cs_name_desc;

  const csAvatarTitle = document.getElementById('childSettingsAvatarTitle');
  if (csAvatarTitle) csAvatarTitle.textContent = stripEmoji(dict.cs_avatar_title);
  const csAvatarHint = document.getElementById('childSettingsAvatarHint');
  if (csAvatarHint) csAvatarHint.textContent = dict.cs_avatar_hint;
  const csAvatarBtn = document.getElementById('btnUploadAvatarFileText');
  if (csAvatarBtn) csAvatarBtn.textContent = stripEmoji(dict.cs_avatar_btn);
  const csAvatarInp = document.getElementById('childSettingsCustomAvatar') || document.getElementById('childSettingsAvatarInput');
  if (csAvatarInp) csAvatarInp.placeholder = dict.cs_avatar_ph;

  const csPinTitle = document.getElementById('childSettingsPinTitle');
  if (csPinTitle) csPinTitle.textContent = stripEmoji(dict.cs_pin_title);
  const csPinResetBtn = document.getElementById('childSettingsPinResetBtn');
  if (csPinResetBtn) csPinResetBtn.textContent = dict.cs_pin_reset;
  const csPinDesc = document.getElementById('childSettingsPinDesc');
  if (csPinDesc) csPinDesc.textContent = dict.cs_pin_desc;
  const csPinInp = document.getElementById('childSettingsPinInput');
  if (csPinInp) csPinInp.placeholder = dict.cs_pin_ph;

  const csBirthTitle = document.getElementById('childSettingsBirthTitle');
  if (csBirthTitle) csBirthTitle.textContent = stripEmoji(dict.cs_birth_title);
  const csBirthDesc = document.getElementById('childSettingsBirthDesc');
  if (csBirthDesc) csBirthDesc.textContent = dict.cs_birth_desc;

  const csPhoneTitle = document.getElementById('childSettingsPhoneTitle');
  if (csPhoneTitle) csPhoneTitle.textContent = stripEmoji(dict.cs_phone_title);
  const csPhoneDesc = document.getElementById('childSettingsPhoneDesc');
  if (csPhoneDesc) csPhoneDesc.textContent = dict.cs_phone_sub;
  const csPhoneInp = document.getElementById('childSettingsEmergencyPhone');
  if (csPhoneInp) csPhoneInp.placeholder = dict.cs_phone_ph;

  const csSupTitle = document.getElementById('childSettingsSupTitle');
  if (csSupTitle) csSupTitle.textContent = stripEmoji(dict.cs_sup_title);
  const csSupDesc = document.getElementById('childSettingsSupDesc');
  if (csSupDesc) csSupDesc.textContent = dict.cs_sup_sub;

  const csProfileOpt = document.querySelectorAll('#childSettingsProfileType option');
  if (csProfileOpt.length >= 3) {
    csProfileOpt[0].textContent = dict.cs_opt_child;
    csProfileOpt[1].textContent = dict.cs_opt_teen;
    csProfileOpt[2].textContent = dict.cs_opt_elderly;
  }

  const csSpecialTitle = document.getElementById('childSettingsSpecialTitle');
  if (csSpecialTitle) csSpecialTitle.textContent = dict.cs_assist_title;
  const csSpecialDesc = document.getElementById('childSettingsSpecialDesc');
  if (csSpecialDesc) csSpecialDesc.textContent = dict.cs_assist_desc;

  const csFallTitle = document.getElementById('childSettingsFallTitle');
  if (csFallTitle) csFallTitle.textContent = dict.cs_fall_title;
  const csFallDesc = document.getElementById('childSettingsFallDesc');
  if (csFallDesc) csFallDesc.textContent = dict.cs_fall_desc;

  const csCalmTitle = document.getElementById('childSettingsCalmTitle');
  if (csCalmTitle) csCalmTitle.textContent = stripEmoji(dict.cs_calm_title);
  const csCalmTest = document.getElementById('btnTestChildCalmText') || document.querySelector('button[onclick*="triggerQuickCalmDown"] span:last-child');
  if (csCalmTest) csCalmTest.textContent = stripEmoji(dict.cs_calm_test);
  const csCalmText = document.getElementById('childSettingsEmergencyInstructions');
  if (csCalmText) csCalmText.placeholder = dict.cs_calm_ph;
  const csCalmDesc = document.getElementById('childSettingsCalmDesc');
  if (csCalmDesc) csCalmDesc.textContent = dict.cs_calm_desc;

  const csPresetBtns = document.querySelectorAll('button[onclick*="setQuickCalmPreset"]');
  if (csPresetBtns.length >= 3) {
    csPresetBtns[0].textContent = dict.cs_preset_calm;
    csPresetBtns[1].textContent = dict.cs_preset_lost;
    csPresetBtns[2].textContent = dict.cs_preset_sensory;
  }

  const csCancelBtn = document.getElementById('childSettingsCancelBtn') || document.querySelector('#childSettingsForm button[onclick="closeChildSettingsModal()"]');
  if (csCancelBtn) csCancelBtn.textContent = dict.cs_btn_cancel;
  const csSaveBtn = document.getElementById('childSettingsSaveBtnText') || document.querySelector('#childSettingsSaveBtn span:last-child');
  if (csSaveBtn) csSaveBtn.textContent = stripEmoji(dict.cs_btn_save);

  // Child Settings Tab 2 (History)
  const csHistDateLbl = document.getElementById('childHistoryDateLabel');
  if (csHistDateLbl) csHistDateLbl.textContent = stripEmoji(dict.cs_hist_date);
  const csHistLoad = document.getElementById('btnLoadChildHistory');
  if (csHistLoad) csHistLoad.textContent = dict.cs_hist_load;
  const csHistToday = document.getElementById('btnChildHistToday');
  if (csHistToday) csHistToday.textContent = dict.cs_hist_today;
  const csHistYest = document.getElementById('btnChildHistYesterday');
  if (csHistYest) csHistYest.textContent = dict.cs_hist_yesterday;
  const csHist2Days = document.getElementById('btnChildHist2Days');
  if (csHist2Days) csHist2Days.textContent = dict.cs_hist_preset_2days;

  const csHistDistStat = document.getElementById('childHistDistStatLabel');
  if (csHistDistStat) csHistDistStat.textContent = dict.cs_hist_dist_total;
  const csHistPtsStat = document.getElementById('childHistPointsStatLabel');
  if (csHistPtsStat) csHistPtsStat.textContent = dict.cs_hist_pts_reg;

  const csHistView3D = document.getElementById('btnChildHistView3DText');
  if (csHistView3D) csHistView3D.textContent = stripEmoji(dict.cs_hist_view_map);
  const csHistSaveRt = document.getElementById('btnChildHistSaveRouteText');
  if (csHistSaveRt) csHistSaveRt.textContent = stripEmoji(dict.cs_hist_save_rt);

  const csHistLocHeader = document.getElementById('childHistLocDetailLabel');
  if (csHistLocHeader) csHistLocHeader.textContent = stripEmoji(dict.cs_hist_loc_detail);
  const csHistPingsGps = document.getElementById('childHistPingsGpsLabel');
  if (csHistPingsGps) csHistPingsGps.textContent = dict.cs_hist_pings_gps;

  const csHistPrompt = document.getElementById('childHistoryEmptyPrompt');
  if (csHistPrompt) csHistPrompt.textContent = dict.cs_hist_empty_prompt;

  // 7. Routes Picker Modal (#routesPickerModal) & Save Route Modal (#saveRouteFromMapModal)
  const rpTitle = document.getElementById('routesPickerModalTitle') || document.querySelector('#routesPickerModal h3');
  if (rpTitle) rpTitle.textContent = dict.rt_modal_title;
  const rpSub = document.getElementById('routesPickerModalSubtitle') || document.querySelector('#routesPickerModal p');
  if (rpSub) rpSub.textContent = dict.rt_modal_sub;

  const rpTabHist = document.getElementById('tabRouteHistoryBtnText') || document.querySelector('#tabRouteHistoryBtn span:last-child');
  if (rpTabHist) rpTabHist.textContent = stripEmoji(dict.rt_tab_history);
  const rpTabSafe = document.getElementById('tabSafeRoutesBtnText') || document.querySelector('#tabSafeRoutesBtn span:nth-child(2)');
  if (rpTabSafe) rpTabSafe.textContent = stripEmoji(dict.rt_tab_saved);
  const rpTabCreate = document.getElementById('tabCreateRouteBtnText') || document.querySelector('#tabCreateRouteBtn span:last-child');
  if (rpTabCreate) rpTabCreate.textContent = stripEmoji(dict.rt_tab_create);

  const btnRtToday = document.querySelector('button[onclick="setRouteDateToday()"]');
  if (btnRtToday) btnRtToday.textContent = dict.btn_today;
  const btnRtYesterday = document.querySelector('button[onclick="setRouteDateYesterday()"]');
  if (btnRtYesterday) btnRtYesterday.textContent = dict.btn_yesterday;
  const btnFlyRoute = document.querySelector('button[onclick="applyAndFlyToRoute()"] span:last-child');
  if (btnFlyRoute) btnFlyRoute.textContent = stripEmoji(dict.rt_fly_btn);
  const btnHideRoute = document.querySelector('button[onclick="hideRouteFromMap()"]');
  if (btnHideRoute) btnHideRoute.textContent = dict.rt_hide_btn;
  const btnPrepSafe = document.querySelector('button[onclick="prepareSafeRouteFromTrip()"] span:last-child');
  if (btnPrepSafe) btnPrepSafe.textContent = stripEmoji(dict.rt_save_trip);

  const rtAuthTitleEl = document.getElementById('rtAuthTitle');
  if (rtAuthTitleEl) rtAuthTitleEl.textContent = dict.rt_auth_title;
  const rtAuthSubEl = document.getElementById('rtAuthSub');
  if (rtAuthSubEl) rtAuthSubEl.textContent = dict.rt_auth_sub;

  const btnNewRtFromList = document.getElementById('btnNewRouteFromListText') || document.querySelector('#btnNewRouteFromList span:last-child');
  if (btnNewRtFromList) btnNewRtFromList.textContent = stripEmoji(dict.rt_btn_new);

  const rtImportText = document.getElementById('routeTripImportText');
  if (rtImportText) rtImportText.textContent = dict.rt_banner_imported;
  const rtImportDiscard = document.getElementById('routeTripImportDiscardBtn') || document.querySelector('#routeTripImportBanner button');
  if (rtImportDiscard) rtImportDiscard.textContent = dict.rt_banner_discard;

  const newRtNameLbl = document.getElementById('newRouteNameLabel');
  if (newRtNameLbl) newRtNameLbl.textContent = dict.rt_create_name_lbl;
  const newRtNameInp = document.getElementById('newRouteNameInput');
  if (newRtNameInp) newRtNameInp.placeholder = dict.rt_create_name_ph;
  const newRtDevLbl = document.getElementById('newRouteDeviceLabel');
  if (newRtDevLbl) newRtDevLbl.textContent = dict.rt_assign_lbl;

  const newRtModeLbl = document.getElementById('newRouteTransportModeLabel');
  if (newRtModeLbl) newRtModeLbl.textContent = dict.rt_mode_title;

  const rtWalkBtnTitle = document.querySelector('#newRouteModeBtnPedestrian .font-bold');
  if (rtWalkBtnTitle) rtWalkBtnTitle.textContent = dict.rt_mode_walk;
  const rtWalkBtnSub = document.querySelector('#newRouteModeBtnPedestrian .text-\\[9px\\]');
  if (rtWalkBtnSub) rtWalkBtnSub.textContent = dict.rt_mode_walk_sub;

  const rtSchoolBtnTitle = document.querySelector('#newRouteModeBtnSchool .font-bold');
  if (rtSchoolBtnTitle) rtSchoolBtnTitle.textContent = dict.rt_mode_school;
  const rtSchoolBtnSub = document.querySelector('#newRouteModeBtnSchool .text-\\[9px\\]');
  if (rtSchoolBtnSub) rtSchoolBtnSub.textContent = dict.rt_mode_school_sub;

  const rtCarBtnTitle = document.querySelector('#newRouteModeBtnCar .font-bold');
  if (rtCarBtnTitle) rtCarBtnTitle.textContent = dict.rt_mode_car;
  const rtCarBtnSub = document.querySelector('#newRouteModeBtnCar .text-\\[9px\\]');
  if (rtCarBtnSub) rtCarBtnSub.textContent = dict.rt_mode_car_sub;

  const rtOrigLbl = document.getElementById('newRouteOriginLabel');
  if (rtOrigLbl) rtOrigLbl.textContent = dict.rt_origin_title;
  const rtDestLbl = document.getElementById('newRouteDestLabel');
  if (rtDestLbl) rtDestLbl.textContent = dict.rt_dest_title;

  const rtCorridorLbl = document.getElementById('newRouteCorridorLabel');
  if (rtCorridorLbl) rtCorridorLbl.textContent = dict.rt_corridor_label;
  const rtSupervLbl = document.getElementById('newRouteSupervisionLabel');
  if (rtSupervLbl) rtSupervLbl.textContent = dict.rt_supervision_label;

  const rtBtnCancel = document.getElementById('btnCancelNewRoute') || document.querySelector('#newSafeRouteForm button[type="button"][onclick*="switchRouteTab"]');
  if (rtBtnCancel) rtBtnCancel.textContent = dict.rt_btn_cancel;
  const rtBtnSubmit = document.getElementById('btnSubmitNewRouteText') || document.querySelector('#newSafeRouteForm button[type="submit"] span:last-child');
  if (rtBtnSubmit) rtBtnSubmit.textContent = stripEmoji(dict.rt_btn_save_route);

  // Save Route From Map Modal
  const srfmTitle = document.querySelector('#saveRouteFromMapModal h3');
  if (srfmTitle) srfmTitle.textContent = dict.srfm_title;
  const srfmSub = document.querySelector('#saveRouteFromMapModal p');
  if (srfmSub) srfmSub.textContent = dict.srfm_sub;
  const srfmNameInp = document.getElementById('srfmRouteName');
  if (srfmNameInp) srfmNameInp.placeholder = dict.srfm_name_ph;
  const srfmCancel = document.querySelector('#saveRouteFromMapModal button[onclick="closeSaveRouteFromMapModal()"]');
  if (srfmCancel) srfmCancel.textContent = dict.srfm_btn_cancel;
  const srfmSave = document.getElementById('srfmSubmitBtn');
  if (srfmSave) srfmSave.textContent = stripEmoji(dict.srfm_btn_save);

  // 8. Accounts Modal (#accountsModal)
  const accTitle = document.querySelector('#accountsModal h3');
  if (accTitle) accTitle.textContent = dict.acc_title;
  const accSub = document.querySelector('#accountsModal p');
  if (accSub) accSub.textContent = dict.acc_sub;
  const tabAccMem = document.getElementById('tabAccountMembersBtnText') || document.getElementById('tabAccountMembersBtn');
  if (tabAccMem) tabAccMem.textContent = stripEmoji(dict.acc_tab_members);
  const tabAccPass = document.getElementById('tabAccountPasswordBtnText') || document.getElementById('tabAccountPasswordBtn');
  if (tabAccPass) tabAccPass.textContent = stripEmoji(dict.acc_tab_pass);
  const tabAccInv = document.getElementById('tabAccountInviteBtnText') || document.getElementById('tabAccountInviteBtn');
  if (tabAccInv) tabAccInv.textContent = stripEmoji(dict.acc_tab_invite);

  const accCurPass = document.getElementById('accCurrentPassword');
  if (accCurPass) accCurPass.placeholder = dict.acc_cur_pass_ph;
  const accNewPass = document.getElementById('accNewPassword');
  if (accNewPass) accNewPass.placeholder = dict.acc_new_pass_ph;
  const accConfPass = document.getElementById('accConfirmPassword');
  if (accConfPass) accConfPass.placeholder = dict.acc_conf_pass_ph;
  const accSavePassBtn = document.getElementById('accSavePasswordBtn');
  if (accSavePassBtn) accSavePassBtn.textContent = dict.acc_save_pass_btn;

  const subtabChild = document.querySelector('#inviteSubtabChildBtn span:last-child');
  if (subtabChild) subtabChild.textContent = stripEmoji(dict.acc_subtab_child);
  const subtabParent = document.querySelector('#inviteSubtabParentBtn span:last-child');
  if (subtabParent) subtabParent.textContent = stripEmoji(dict.acc_subtab_parent);

  // Subtab 1: Móvil del Menor (APK)
  const invChildTitle = document.getElementById('inviteChildTitle');
  if (invChildTitle) invChildTitle.textContent = dict.acc_invite_child_title;
  const invChildSub = document.getElementById('inviteChildSub');
  if (invChildSub) invChildSub.textContent = dict.acc_invite_child_sub;
  const invOpt1Hdr = document.getElementById('inviteOpt1Header');
  if (invOpt1Hdr) invOpt1Hdr.innerHTML = `<span>⚡</span> <span>${dict.acc_opt1_header.replace(/^⚡\s*/, '')}</span>`;
  const btnDlChildApk = document.getElementById('btnDownloadChildApkText');
  if (btnDlChildApk) btnDlChildApk.textContent = dict.acc_btn_download_apk;
  const specAndroid = document.getElementById('specAndroidVer');
  if (specAndroid) specAndroid.textContent = dict.acc_spec_android;
  const specSize = document.getElementById('specApkSize');
  if (specSize) specSize.textContent = dict.acc_spec_size;
  const specVerif = document.getElementById('specVerified');
  if (specVerif) specVerif.textContent = dict.acc_spec_verified;
  const invOpt2Hdr = document.getElementById('inviteOpt2Header');
  if (invOpt2Hdr) invOpt2Hdr.innerHTML = `<span>📸</span> <span>${dict.acc_opt2_header.replace(/^📸\s*/, '')}</span>`;
  const invOpt2Desc = document.getElementById('inviteOpt2Desc');
  if (invOpt2Desc) invOpt2Desc.textContent = dict.acc_qr_desc;
  const btnShareChildWa = document.getElementById('btnShareChildWhatsappText');
  if (btnShareChildWa) btnShareChildWa.textContent = dict.acc_btn_share_wa;
  const btnCopyChildLink = document.getElementById('btnCopyChildLinkText');
  if (btnCopyChildLink) btnCopyChildLink.textContent = dict.acc_btn_copy_link;

  // Subtab 2: Segundo Progenitor
  const invParentTitle = document.getElementById('inviteParentTitle');
  if (invParentTitle) invParentTitle.textContent = dict.acc_invite_parent_title;
  const invParentSub = document.getElementById('inviteParentSub');
  if (invParentSub) invParentSub.textContent = dict.acc_invite_parent_sub;
  const invFamCodeLbl = document.getElementById('inviteFamilyCodeLabel');
  if (invFamCodeLbl) invFamCodeLbl.textContent = dict.acc_parent_code_label;
  const btnCopyFamCode = document.getElementById('btnCopyFamilyCodeText');
  if (btnCopyFamCode) btnCopyFamCode.textContent = dict.acc_btn_copy;
  const invParentQrDesc = document.getElementById('inviteParentQrDesc');
  if (invParentQrDesc) invParentQrDesc.innerHTML = dict.acc_parent_qr_desc.replace('Vigía', '<span class="font-bold text-sky-700">Vigía</span>');
  const btnShareFamInv = document.getElementById('btnShareFamilyInviteText');
  if (btnShareFamInv) btnShareFamInv.textContent = dict.acc_btn_share_invite;

  // Pie del modal
  const accFootLbl = document.getElementById('accountsModalFooterLabel');
  if (accFootLbl) accFootLbl.textContent = dict.acc_footer_label;
  const accCloseBtn = document.getElementById('accountsModalCloseBtn');
  if (accCloseBtn) accCloseBtn.textContent = dict.panel_close;

  // 9. Ambient Audio Modal (#audioModal)
  const audHeaderPrefix = document.getElementById('audioModalHeaderPrefix') || document.querySelector('#audioModal h3 span:first-child');
  if (audHeaderPrefix) audHeaderPrefix.textContent = dict.aud_title;
  const audSub = document.getElementById('audioModalSubtitle') || document.querySelector('#audioModal p');
  if (audSub) audSub.textContent = dict.aud_sub;

  const audTranspTitle = document.getElementById('audioAuditTitle');
  if (audTranspTitle) audTranspTitle.textContent = dict.aud_transp_title;
  const audTodayLbl = document.getElementById('audioTodayLabel');
  if (audTodayLbl) audTodayLbl.textContent = dict.aud_today;
  const audTotalLbl = document.getElementById('audioTotalLabel');
  if (audTotalLbl) audTotalLbl.textContent = dict.aud_total;
  const audLastLbl = document.getElementById('audioLastLabel');
  if (audLastLbl) audLastLbl.textContent = dict.aud_last;

  const audSchoolTitle = document.getElementById('audioSchoolPrivacyTitle') || document.querySelector('#schoolPrivacyShieldNotice span.font-bold');
  if (audSchoolTitle) audSchoolTitle.textContent = dict.aud_school_title;
  const audSchoolDesc = document.getElementById('schoolPrivacyNoticeText');
  if (audSchoolDesc) audSchoolDesc.textContent = dict.aud_school_desc;

  const audReasonLbl = document.getElementById('audioListenReasonLabel');
  if (audReasonLbl) audReasonLbl.textContent = dict.aud_reason_label;

  const audReasonSelect = document.getElementById('audioListenReasonSelect');
  if (audReasonSelect && audReasonSelect.options && audReasonSelect.options.length >= 4) {
    audReasonSelect.options[0].textContent = dict.aud_reason_opt1;
    audReasonSelect.options[1].textContent = dict.aud_reason_opt2;
    audReasonSelect.options[2].textContent = dict.aud_reason_opt3;
    audReasonSelect.options[3].textContent = dict.aud_reason_opt4;
  }

  const audLiveTitle = document.getElementById('audioLiveCardTitle');
  if (audLiveTitle) audLiveTitle.textContent = dict.aud_live_title;

  const audStatusMsg = document.getElementById('liveAudioStatusMessage');
  if (audStatusMsg && !isLiveListening) audStatusMsg.textContent = dict.aud_status_msg;

  const audVisualizerText = document.getElementById('liveAudioVisualizerText');
  if (audVisualizerText) audVisualizerText.textContent = dict.aud_live_active_text;

  const audStartBtn = document.getElementById('startLiveAudioBtn');
  if (audStartBtn) audStartBtn.innerHTML = `<span>🎙️</span> ${stripEmoji(dict.aud_start_btn)}`;
  const audStopBtn = document.getElementById('stopLiveAudioBtn');
  if (audStopBtn) audStopBtn.innerHTML = `<span>⏹️</span> ${stripEmoji(dict.aud_stop_btn)}`;

  const audCalmTitle = document.getElementById('audioCalmTitle');
  if (audCalmTitle) audCalmTitle.textContent = dict.aud_calm_title;
  const audCalmSub = document.getElementById('audioCalmSub');
  if (audCalmSub) audCalmSub.textContent = dict.aud_calm_sub;
  const audCalmBadge = document.getElementById('audioCalmBadge');
  if (audCalmBadge) audCalmBadge.textContent = dict.aud_calm_badge;
  const audCalmDesc = document.getElementById('audioCalmDesc');
  if (audCalmDesc) audCalmDesc.textContent = dict.aud_calm_desc;
  const audCalmCustomMsg = document.getElementById('audioModalCalmCustomMsg');
  if (audCalmCustomMsg) audCalmCustomMsg.placeholder = dict.aud_calm_custom_ph;
  const audCalmSendBtn = document.getElementById('btnSendCalmFromModalText') || document.querySelector('#audioModal button[onclick="sendCalmDownFromModal()"] span:last-child');
  if (audCalmSendBtn) audCalmSendBtn.textContent = stripEmoji(dict.aud_calm_btn);

  const audSosTitle = document.getElementById('audioSosTitle');
  if (audSosTitle) audSosTitle.textContent = dict.aud_sos_title;
  const audSosSub = document.getElementById('audioSosSub');
  if (audSosSub) audSosSub.textContent = dict.aud_sos_sub;
  const audSosRefresh = document.getElementById('btnRefreshAudioSos');
  if (audSosRefresh) audSosRefresh.textContent = dict.aud_sos_refresh;

  const audAuditRecentHeader = document.getElementById('audioAuditRecentHeader');
  if (audAuditRecentHeader) audAuditRecentHeader.textContent = dict.aud_audit_recent;

  const audCloseBtn = document.getElementById('btnCloseAudioModal') || document.querySelector('#audioModal .border-t button');
  if (audCloseBtn) audCloseBtn.textContent = dict.panel_close;

  // 10. Subscription Modal (#subscriptionModal)
  const subTitle = document.getElementById('subModalTitle') || document.querySelector('#subscriptionModal h3');
  if (subTitle) subTitle.textContent = dict.sub_title;
  const subSub = document.getElementById('subModalSubtitle') || document.querySelector('#subscriptionModal p');
  if (subSub) subSub.textContent = dict.sub_sub;
  const subCurPlan = document.getElementById('subModalCurPlanLabel') || document.querySelector('#subscriptionModal .uppercase.font-bold');
  if (subCurPlan) subCurPlan.textContent = dict.sub_cur_plan;
  const subStatus = document.getElementById('subModalStatusBadge');
  if (subStatus) subStatus.textContent = dict.drawer_subscription_badge || '100% Gratis';
  const subPlanName = document.getElementById('subModalPlanName');
  if (subPlanName) subPlanName.textContent = dict.sub_free_open_name || dict.sub_vip_name || 'App en periodo de prueba (Gratis)';
  const subDaysRemVal = document.getElementById('subModalDaysRemaining');
  if (subDaysRemVal) subDaysRemVal.textContent = dict.sub_lifetime || 'Gratis · Sin restricciones';
  const subDaysRem = document.getElementById('subModalDaysRemainingLabel');
  if (subDaysRem) subDaysRem.textContent = dict.sub_days_remaining_lbl;
  const subBenTitle = document.getElementById('subModalBenefitsTitle') || document.querySelector('#subscriptionModal div.text-xs.font-bold');
  if (subBenTitle) subBenTitle.textContent = dict.sub_benefits_title;

  const subBen1 = document.getElementById('subBenefitItem1');
  if (subBen1) subBen1.textContent = dict.sub_ben1.replace(/^✓\s*/, '');
  const subBen2 = document.getElementById('subBenefitItem2');
  if (subBen2) subBen2.textContent = dict.sub_ben2.replace(/^✓\s*/, '');
  const subBen3 = document.getElementById('subBenefitItem3');
  if (subBen3) subBen3.textContent = dict.sub_ben3.replace(/^✓\s*/, '');
  const subBen4 = document.getElementById('subBenefitItem4');
  if (subBen4) subBen4.textContent = dict.sub_ben4.replace(/^✓\s*/, '');
  const subBen5 = document.getElementById('subBenefitItem5');
  if (subBen5) subBen5.textContent = dict.sub_ben5.replace(/^✓\s*/, '');

  const subHelpTitle = document.getElementById('subModalHelpTitle');
  if (subHelpTitle) subHelpTitle.textContent = dict.sub_help_title;
  const subHelpDesc = document.getElementById('subModalHelpDesc');
  if (subHelpDesc) subHelpDesc.textContent = dict.sub_help_desc;
  const subCloseBtn = document.getElementById('subModalCloseBtn') || document.querySelector('#subscriptionModal .border-t button');
  if (subCloseBtn) subCloseBtn.textContent = dict.panel_close;

  // 11. Language Modal (#languageModal)
  const langTitle = document.querySelector('#languageModal h3');
  if (langTitle) langTitle.textContent = dict.lang_title;
  const langSub = document.querySelector('#languageModal p');
  if (langSub) langSub.textContent = dict.lang_sub;
  const langCloseBtn = document.querySelector('#languageModal .border-t button');
  if (langCloseBtn) langCloseBtn.textContent = dict.panel_close;

  // 12. Modales secundarios (PC Companion, Pair Device, School Privacy, Fall Alert, Legal, Users, Server, Master)
  const pcTitle = document.querySelector('#pcModal h3');
  if (pcTitle) pcTitle.textContent = dict.pc_title;
  const pcDesc = document.querySelector('#pcModal p');
  if (pcDesc) pcDesc.textContent = dict.pc_desc;
  const pcWaSpan = document.querySelector('#sharePcWhatsAppBtn [data-i18n], #sharePcWhatsAppBtn span:last-child');
  if (pcWaSpan) pcWaSpan.textContent = stripEmoji(dict.pc_share_wa || 'Compartir por WhatsApp');
  const pcCopySpan = document.querySelector('#copyPcUrlBtn [data-i18n], #copyPcUrlBtn span:last-child');
  if (pcCopySpan) pcCopySpan.textContent = stripEmoji(dict.pc_copy_btn || 'Copiar');
  const pcCloseBtn = document.querySelector('#pcModal button[onclick="closePcModal()"]');
  if (pcCloseBtn) pcCloseBtn.textContent = dict.panel_close;

  const pairTitle = document.querySelector('#pairDeviceModal h3');
  if (pairTitle) pairTitle.textContent = dict.pair_title;
  const pairDesc = document.querySelector('#pairDeviceModal p');
  if (pairDesc) pairDesc.textContent = dict.pair_desc;
  const pairWaSpan = document.querySelector('#sharePairWhatsAppBtn [data-i18n], #sharePairWhatsAppBtn span:last-child');
  if (pairWaSpan) pairWaSpan.textContent = stripEmoji(dict.pair_share_wa || 'Enviar por WhatsApp');
  const pairApkBtn = document.querySelector('#pairDeviceModal a[href*="vigiatracker"] span:last-child, #pairDeviceModal a[href*="/download/tracker"] span:last-child');
  if (pairApkBtn) pairApkBtn.textContent = stripEmoji(dict.pair_download_apk);
  const pairCopySpan = document.querySelector('#copyPairUrlBtn [data-i18n], #copyPairUrlBtn span:last-child');
  if (pairCopySpan) pairCopySpan.textContent = stripEmoji(dict.pair_copy_btn || dict.pc_copy_btn || 'Copiar');
  const pairCloseBtn = document.querySelector('#pairDeviceModal button[onclick="closePairDeviceModal()"]');
  if (pairCloseBtn) pairCloseBtn.textContent = dict.panel_close;

  const schoolOk = document.querySelector('#schoolPrivacyModal button[onclick="closeSchoolPrivacyModal()"]:last-child');
  if (schoolOk) schoolOk.textContent = dict.school_ok;

  const fallTitle = document.querySelector('#fallAlertModal h3');
  if (fallTitle) fallTitle.textContent = dict.fall_title;

  const legalTitle = document.querySelector('#legalGatekeeperModal h3');
  if (legalTitle) legalTitle.textContent = dict.legal_title;
  const legalCheck = document.querySelector('#legalGatekeeperModal label span:last-child');
  if (legalCheck) legalCheck.textContent = dict.legal_check;
  const legalCancel = document.getElementById('btnCancelLegalTerms') || document.querySelector('#legalGatekeeperModal button[onclick*="closeLegalGatekeeperModal"]');
  if (legalCancel) legalCancel.textContent = dict.legal_btn_cancel;
  const legalBtn = document.getElementById('confirmLegalTermsBtn');
  if (legalBtn) legalBtn.textContent = dict.legal_btn;

  const usersTitle = document.querySelector('#usersModal h3');
  if (usersTitle) usersTitle.textContent = dict.users_title;
  const usersDesc = document.querySelector('#usersModal p');
  if (usersDesc) usersDesc.textContent = dict.users_desc;
  const usersNewTitle = document.querySelector('#usersModal .p-3 span.font-bold');
  if (usersNewTitle) usersNewTitle.textContent = dict.users_new_title;
  const usersCreateBtn = document.querySelector('#usersModal button[type="submit"] span:last-child');
  if (usersCreateBtn) usersCreateBtn.textContent = stripEmoji(dict.users_btn_create);
  const usersCloseBtn = document.querySelector('#usersModal .border-t button');
  if (usersCloseBtn) usersCloseBtn.textContent = dict.panel_close;

  const serverTitle = document.querySelector('#serverSettingsModal h3');
  if (serverTitle) serverTitle.textContent = dict.server_title;
  const serverDesc = document.querySelector('#serverSettingsModal p');
  if (serverDesc) serverDesc.textContent = dict.server_desc;
  const serverTestBtn = document.querySelector('#serverSettingsModal button[onclick="testServerPing()"] span:last-child');
  if (serverTestBtn) serverTestBtn.textContent = stripEmoji(dict.server_test_btn);
  const serverClearBtn = document.querySelector('#serverSettingsModal button[onclick="clearAppCache()"]');
  if (serverClearBtn) serverClearBtn.textContent = dict.server_clear_btn;
  const serverCloseBtn = document.querySelector('#serverSettingsModal .border-t button');
  if (serverCloseBtn) serverCloseBtn.textContent = dict.panel_close;

  const masterTitle = document.querySelector('#masterAdminModal h3');
  if (masterTitle) masterTitle.textContent = dict.master_title;
  const masterDesc = document.querySelector('#masterAdminModal p');
  if (masterDesc) masterDesc.textContent = dict.master_desc;
  const masterNewTitle = document.querySelector('#masterAdminModal button[onclick="toggleMasterCreateFamilyForm()"] span:last-child');
  if (masterNewTitle) masterNewTitle.textContent = stripEmoji(dict.master_new_acc);
  const masterCreateBtn = document.querySelector('#masterCreateFamilyBox button[type="submit"] span:last-child, #mCreateSubmitBtn');
  if (masterCreateBtn) masterCreateBtn.textContent = stripEmoji(dict.master_btn_create);
  const masterCloseBtn = document.querySelector('#masterAdminModal .border-t button');
  if (masterCloseBtn) masterCloseBtn.textContent = dict.panel_close;

  // 13. Trips Panel (#tripsControlPanel) & Details Card (#tripDetailsCard)
  const tripsHdrPrefix = document.getElementById('tripsPanelHeaderPrefix');
  if (tripsHdrPrefix) tripsHdrPrefix.textContent = dict.trips_header_prefix;
  const tripsGpxBtn = document.getElementById('tripsExportGpxBtn');
  if (tripsGpxBtn) tripsGpxBtn.innerHTML = `<span>📥</span> ${stripEmoji(dict.trips_export_gpx)}`;
  const tripsPlayBtn = document.getElementById('tripsPlayAllBtn');
  if (tripsPlayBtn) tripsPlayBtn.innerHTML = `<span>▶️</span> ${stripEmoji(dict.trips_play_all)}`;
  const tripsDropTitle = document.getElementById('tripsDropdownCurrentTitle');
  if (tripsDropTitle) tripsDropTitle.textContent = dict.trips_dropdown_title;
  const tripsDropSub = document.getElementById('tripsDropdownCurrentSubtitle');
  if (tripsDropSub) tripsDropSub.textContent = dict.trips_dropdown_sub;
  const tripsHeader = document.querySelector('#tripsCardsListContainer span.flex.items-center');
  if (tripsHeader) tripsHeader.innerHTML = `<span>🕒</span> ${stripEmoji(dict.trips_today_header)}`;

  const tSnap = document.getElementById('tripSnappedBadge');
  if (tSnap) tSnap.textContent = dict.trip_snapped;
  const tLive = document.getElementById('tripLiveBadge');
  if (tLive) tLive.textContent = dict.trip_in_progress;
  const tSaveWalk = document.querySelector('#saveTripAsWalkRouteBtn span:last-child');
  if (tSaveWalk) tSaveWalk.textContent = stripEmoji(dict.trip_save_walk);
  const tSaveBus = document.querySelector('#saveTripAsBusRouteBtn span:last-child');
  if (tSaveBus) tSaveBus.textContent = stripEmoji(dict.trip_save_bus);

  const tModeCar = document.getElementById('tripModeCarBtn');
  if (tModeCar) tModeCar.textContent = `🚗 ${dict.trip_mode_car}`;
  const tModeBus = document.getElementById('tripModeBusBtn');
  if (tModeBus) tModeBus.textContent = `🚌 ${dict.trip_mode_bus}`;
  const tModeWalk = document.getElementById('tripModeWalkBtn');
  if (tModeWalk) tModeWalk.textContent = `🚶 ${dict.trip_mode_walk}`;

  const tVehLbl = document.getElementById('tripVehicleLabel');
  if (tVehLbl) tVehLbl.textContent = dict.trip_vehicle_lbl;
  const tStopsHdr = document.getElementById('tripStopsDetectedTitle');
  if (tStopsHdr) tStopsHdr.innerHTML = `<span>⏱️</span> <span>${dict.trip_stops_detected}</span>`;

  const tSchedLbl = document.querySelector('#tripDetailsCard div.grid span:nth-child(1)');
  if (tSchedLbl) tSchedLbl.textContent = dict.trip_detail_schedule;
  const tDistLbl = document.querySelector('#tripDetailsCard div.grid div:nth-child(2) span');
  if (tDistLbl) tDistLbl.textContent = dict.trip_detail_distance;
  const tDurLbl = document.querySelector('#tripDetailsCard div.grid div:nth-child(3) span');
  if (tDurLbl) tDurLbl.textContent = dict.trip_detail_duration;

  // 14. Procesar atributos data-i18n, data-i18n-ph, data-i18n-title
  
  // -- Global Navigation & Map Tools Localizations --
  const alertBannerEl = document.getElementById('alertBanner');
  const isAlertBannerHidden = !alertBannerEl || alertBannerEl.classList.contains('hidden');
  if (isAlertBannerHidden) {
    const alertPopTitle = document.getElementById('alertPopupTitle');
    if (alertPopTitle) alertPopTitle.textContent = dict.sos_alert_title || '¡ALERTA SOS!';
    const alertPopSub = document.getElementById('alertPopupSubtitle');
    if (alertPopSub) alertPopSub.textContent = dict.sos_alert_sub || 'Botón de auxilio activado';
  }
  const alertDismissBtn = document.getElementById('alertDismissBtn');
  if (alertDismissBtn) alertDismissBtn.title = dict.alert_dismiss_btn || 'Cerrar aviso';
  const mobSidebarToggle = document.getElementById('mobileSidebarToggle');
  if (mobSidebarToggle) {
    mobSidebarToggle.title = dict.nav_open_menu || 'Abrir Menú';
    mobSidebarToggle.setAttribute('aria-label', dict.nav_open_menu || 'Abrir Menú');
  }
  const hdrPresBtn = document.getElementById('headerPresentationBtn');
  if (hdrPresBtn) hdrPresBtn.title = dict.nav_presentation_tip || 'Presentación Interactiva de Vigía';
  const mapLyrBtn = document.getElementById('mapLayerToggleBtn');
  if (mapLyrBtn) {
    mapLyrBtn.title = dict.map_layer_tip || 'Cambiar tipo de mapa';
    mapLyrBtn.setAttribute('aria-label', dict.map_layer_tip || 'Cambiar capas de mapa');
  }
  const mapTlsBtn = document.getElementById('mapToolsToggleBtn');
  if (mapTlsBtn) {
    mapTlsBtn.title = dict.map_tools_tip || 'Herramientas de mapa';
    mapTlsBtn.setAttribute('aria-label', dict.map_tools_tip || 'Herramientas de mapa');
  }
  const mapDayBtn = document.querySelector('#btnStyleDay3D > span:last-child');
  if (mapDayBtn) mapDayBtn.textContent = dict.layer_day || 'Diaria 3D (Sin Edificios)';
  const toolRstN = document.querySelector('#toolResetNorth > span.flex.items-center > span:last-child');
  if (toolRstN) toolRstN.textContent = dict.tool_compass_north || 'Orientar al Norte';
  const toolTglP = document.querySelector('#toolTogglePitch > span.flex.items-center > span:last-child');
  if (toolTglP) toolTglP.textContent = dict.tool_toggle_3d || 'Inclinación 3D/2D';
  const toolTglB = document.querySelector('#toolToggleBuildings > span.flex.items-center > span:last-child');
  if (toolTglB) toolTglB.textContent = dict.tool_buildings || 'Edificios 3D';
  const toolTglF = document.querySelector('#toolToggleFollow > span.flex.items-center > span:last-child');
  if (toolTglF) toolTglF.textContent = dict.tool_follow || 'Auto-Seguir menor';
  const toolTglR = document.querySelector('#toolToggleRoute > span.flex.items-center > span:last-child');
  if (toolTglR) toolTglR.textContent = dict.tool_route_today || 'Ruta de hoy';
  const toolFitR = document.querySelector('#toolFitRoute > span.flex.items-center > span:last-child');
  if (toolFitR) toolFitR.textContent = dict.tool_fit_route || 'Zoom a la ruta';
  const tripsMobPill = document.getElementById('tripsMobilePillText');
  if (tripsMobPill) tripsMobPill.textContent = dict.trips_mobile_pill || '🗺️ Recorridos del día';

  const mapPickTitle = document.getElementById('mapPointPickerTitle');
  if (mapPickTitle) mapPickTitle.textContent = dict.picker_title || 'Elige un punto en el mapa';
  const mapPickHint = document.getElementById('mapPointPickerHint');
  if (mapPickHint) mapPickHint.textContent = dict.picker_hint || 'Toca cualquier lugar del mapa para ubicar la zona';
  const mapPickCancel = document.getElementById('mapPointPickerCancelBtn');
  if (mapPickCancel) mapPickCancel.textContent = dict.cs_btn_cancel || 'Cancelar';
  const mapPickConfirm = document.getElementById('mapPointPickerConfirmLabel');
  if (mapPickConfirm) mapPickConfirm.textContent = dict.picker_confirm || 'Confirmar aquí';

  const polyDrawHdr = document.querySelector('#geofencePolygonDrawBanner div.text-xs.font-extrabold');
  if (polyDrawHdr) polyDrawHdr.textContent = dict.poly_drawing_title || 'Trazando Zona Poligonal';
  const polyDrawSub = document.getElementById('geofencePolygonDrawSubtitle');
  if (polyDrawSub) polyDrawSub.textContent = dict.poly_drawing_sub || 'Toca el mapa para añadir vértices (mínimo 3)';
  const polyDrawCancel = document.querySelector('#geofencePolygonDrawBanner button.px-2\\.5.py-1');
  if (polyDrawCancel) polyDrawCancel.textContent = dict.cs_btn_cancel || 'Cancelar';
  const polyDrawVMark = document.querySelector('#geofencePolygonDrawBanner div.uppercase');
  if (polyDrawVMark) polyDrawVMark.textContent = dict.poly_vertices_marked || 'Vértices marcados';
  const polyDrawUndo = document.querySelector('#geofencePolygonDrawBanner button.px-2\\.5.py-1\\.5');
  if (polyDrawUndo) polyDrawUndo.title = dict.poly_undo_vertex || 'Deshacer último vértice';
  if (typeof isVigiaTourActive !== 'undefined' && isVigiaTourActive) {
    if (typeof updateTourSpotlightPosition === 'function') {
      scheduleTourSpotlightUpdate();
    }
  } else {
    const tourPtr = document.getElementById('tourPointerLabel');
    if (tourPtr) tourPtr.textContent = dict.tour_pointer_tap || '👉 ¡Toca aquí!';
  }

  // -- Safe Routes Picker Modal Selects & Alerts --
  const rtOriginSel = document.getElementById('newRouteOriginGfSelect');
  if (rtOriginSel && rtOriginSel.options && rtOriginSel.options.length > 0) {
    rtOriginSel.options[0].textContent = dict.rt_opt_origin_placeholder || '-- Seleccionar Zona Segura (ej: Casa) --';
  }
  const rtDestSel = document.getElementById('newRouteDestGfSelect');
  if (rtDestSel && rtDestSel.options && rtDestSel.options.length > 0) {
    rtDestSel.options[0].textContent = dict.rt_opt_dest_placeholder || '-- Seleccionar Zona Segura (ej: Colegio) --';
  }
  const rtOrigCoords = document.getElementById('routeOriginCoordsBadge');
  if (rtOrigCoords && rtOrigCoords.textContent.includes('No seleccionadas')) {
    rtOrigCoords.textContent = dict.rt_coords_unset || 'Coordenadas: No seleccionadas aún';
  }
  const rtDestCoords = document.getElementById('routeDestCoordsBadge');
  if (rtDestCoords && rtDestCoords.textContent.includes('No seleccionadas')) {
    rtDestCoords.textContent = dict.rt_coords_unset || 'Coordenadas: No seleccionadas aún';
  }
  const rtColorSel = document.getElementById('newRouteColorSelect');
  if (rtColorSel && rtColorSel.options && rtColorSel.options.length >= 2) {
    rtColorSel.options[0].textContent = dict.rt_opt_amber || '🟠 Ámbar';
    rtColorSel.options[1].textContent = dict.rt_opt_crimson || '🔴 Carmesí';
  }
  const rtAlertsHdr = document.querySelector('#newRouteAlertsBox > span.font-bold span:last-child');
  if (rtAlertsHdr) rtAlertsHdr.textContent = dict.rt_alerts_header || 'Alertas de Entrada, Salida y Supervisión:';
  const rtAlertDevT = document.querySelector('#newRouteAlertsBox > div > label:nth-child(1) span.font-bold');
  if (rtAlertDevT) rtAlertDevT.textContent = dict.rt_alert_dev_title || '🚪 Avisar al salir o desviarse de la ruta segura';
  const rtAlertDevD = document.querySelector('#newRouteAlertsBox > div > label:nth-child(1) span.block:last-child');
  if (rtAlertDevD) rtAlertDevD.textContent = dict.rt_alert_dev_desc || 'Notifica de inmediato si se aparta más del pasillo';
  const rtAlertEntT = document.querySelector('#newRouteAlertsBox > div > label:nth-child(2) span.font-bold');
  if (rtAlertEntT) rtAlertEntT.textContent = dict.rt_alert_entry_title || '🟢 Avisar al entrar o iniciar la ruta segura';
  const rtAlertEntD = document.querySelector('#newRouteAlertsBox > div > label:nth-child(2) span.block:last-child');
  if (rtAlertEntD) rtAlertEntD.textContent = dict.rt_alert_entry_desc || 'Notifica cuando el menor inicia el recorrido';
  const rtAlertArrT = document.querySelector('#newRouteAlertsBox > div > label:nth-child(3) span.font-bold');
  if (rtAlertArrT) rtAlertArrT.textContent = dict.rt_alert_arrival_title || '🏁 Avisar al llegar a destino';
  const rtAlertArrD = document.querySelector('#newRouteAlertsBox > div > label:nth-child(3) span.block:last-child');
  if (rtAlertArrD) rtAlertArrD.textContent = dict.rt_alert_arrival_desc || 'Notifica de tranquilidad al llegar al destino';
  const rtAlertStpT = document.querySelector('#newRouteAlertsBox > div > label:nth-child(4) span.font-bold');
  if (rtAlertStpT) rtAlertStpT.textContent = dict.rt_alert_stop_title || '⏱️ Alertar por detención prolongada (> 7 min)';
  const rtAlertStpD = document.querySelector('#newRouteAlertsBox > div > label:nth-child(4) span.block:last-child');
  if (rtAlertStpD) rtAlertStpD.textContent = dict.rt_alert_stop_desc || 'Avisa si el menor permanece inmóvil en la calle';
  const rtAlertVehT = document.querySelector('#newRouteAlertsBox > div > label:nth-child(5) span.font-bold');
  if (rtAlertVehT) rtAlertVehT.textContent = dict.rt_alert_veh_title || '🚗 Alertar si sube a un vehículo no autorizado';
  const rtAlertVehD = document.getElementById('newRouteAlertVehicleDesc');
  if (rtAlertVehD) rtAlertVehD.textContent = dict.rt_alert_veh_desc || 'Avisa si la velocidad supera el ritmo a pie';
  const rtFootElev = document.querySelector('#routesPickerModal div.border-t > span');
  if (rtFootElev) rtFootElev.textContent = dict.rt_footer_elevation || 'Trazado cinemático con relieve 3D';

  // -- Save Route From Map Modal --
  const srfmNameActual = document.getElementById('saveRouteFromMapName');
  if (srfmNameActual) srfmNameActual.placeholder = dict.srfm_name_ph || 'Ej: Camino al Colegio';
  const srfmSubmitActual = document.getElementById('btnSubmitSaveRouteText');
  if (srfmSubmitActual) srfmSubmitActual.textContent = stripEmoji(dict.srfm_btn_save || 'Guardar Ruta Segura');
  const srfmCorridorSel = document.getElementById('saveRouteCorridorSelect');
  if (srfmCorridorSel && srfmCorridorSel.options && srfmCorridorSel.options.length >= 2) {
    srfmCorridorSel.options[0].textContent = dict.srfm_opt_50m || '50 metros (Estándar a pie)';
    srfmCorridorSel.options[1].textContent = dict.srfm_opt_120m || '120 metros (Vehículo / Coche)';
  }
  const srfmSchBtn = document.querySelector('#typeBtnSchool span.font-bold');
  if (srfmSchBtn) srfmSchBtn.textContent = dict.srfm_school || 'Ruta Escolar';
  const srfmSchSub = document.querySelector('#typeBtnSchool span.leading-tight');
  if (srfmSchSub) srfmSchSub.textContent = dict.srfm_school_sub || 'Colegio / Instituto';
  const srfmWalkBtn = document.querySelector('#typeBtnPedestrian span.font-bold');
  if (srfmWalkBtn) srfmWalkBtn.textContent = dict.srfm_walk || 'Ruta a Pie';
  const srfmWalkSub = document.querySelector('#typeBtnPedestrian span.leading-tight');
  if (srfmWalkSub) srfmWalkSub.textContent = dict.srfm_walk_sub || 'Paseo / Andando';
  const srfmCarBtn = document.querySelector('#typeBtnCar span.font-bold');
  if (srfmCarBtn) srfmCarBtn.textContent = dict.rt_badge_car || '🚗 En Coche';
  const srfmCarSub = document.querySelector('#typeBtnCar span.leading-tight');
  if (srfmCarSub) srfmCarSub.textContent = dict.srfm_car_sub || 'Vehículo / Bus';

  // -- Geofences Color Selects & Presence Alerts --
  const gfColorSel = document.getElementById('newGeofenceColorInput');
  if (gfColorSel && gfColorSel.options && gfColorSel.options.length >= 4) {
    gfColorSel.options[0].textContent = dict.gf_opt_green || '🟢 Verde (Seguro)';
    gfColorSel.options[1].textContent = dict.gf_opt_blue || '🔵 Azul (Casa / Familiar)';
    gfColorSel.options[2].textContent = dict.gf_opt_red || '🔴 Rojo (Peligro / Prohibido)';
    gfColorSel.options[3].textContent = dict.gf_opt_pink || '🟣 Rosa (Colegio)';
  }
  const gfPolyColorSel = document.getElementById('newGeofencePolygonColorInput');
  if (gfPolyColorSel && gfPolyColorSel.options && gfPolyColorSel.options.length >= 4) {
    gfPolyColorSel.options[0].textContent = dict.gf_opt_purple || '🟣 Morado (Zona Poligonal)';
    gfPolyColorSel.options[1].textContent = dict.gf_opt_green || '🟢 Verde (Zona Segura)';
    gfPolyColorSel.options[2].textContent = dict.gf_opt_blue || '🔵 Azul (Zona Familiar)';
    gfPolyColorSel.options[3].textContent = dict.gf_opt_red || '🔴 Rojo (Peligro / Prohibido)';
  }
  const gfCoordsSt = document.getElementById('newGeofenceCoordsStatus');
  if (gfCoordsSt && gfCoordsSt.textContent.includes('Sin seleccionar')) {
    gfCoordsSt.textContent = dict.gf_center_unset || 'Sin seleccionar';
  }
  const gfPickLbl = document.getElementById('btnPickPointLabel');
  if (gfPickLbl) gfPickLbl.textContent = dict.gf_pick_btn || 'Elegir un punto del mapa';
  const gfPolyClrTip = document.getElementById('btnClearGeofencePolygon');
  if (gfPolyClrTip) gfPolyClrTip.title = dict.gf_poly_clear_tip || 'Borrar puntos marcados';
  const gfAlertsLbl = document.querySelector('#newGeofenceAlertsBox > span.font-bold span:last-child');
  if (gfAlertsLbl) gfAlertsLbl.textContent = (dict.gf_alerts_lbl || '🔔 Alertas de Presencia Automática:').replace(/^🔔\s*/, '');
  const gfAlertEnt = document.querySelector('#newGeofenceAlertsBox > div > label:nth-child(1) span.text-xs.font-bold');
  if (gfAlertEnt) gfAlertEnt.textContent = dict.gf_alert_enter || '🟢 Al entrar';
  const gfAlertEntS = document.querySelector('#newGeofenceAlertsBox > div > label:nth-child(1) span.block:last-child');
  if (gfAlertEntS) gfAlertEntS.textContent = dict.gf_alert_enter_sub || 'Avisar llegada';
  const gfAlertExt = document.querySelector('#newGeofenceAlertsBox > div > label:nth-child(2) span.text-xs.font-bold');
  if (gfAlertExt) gfAlertExt.textContent = dict.gf_alert_exit || '🚪 Al salir';
  const gfAlertExtS = document.querySelector('#newGeofenceAlertsBox > div > label:nth-child(2) span.block:last-child');
  if (gfAlertExtS) gfAlertExtS.textContent = dict.gf_alert_exit_sub || 'Avisar partida';
  const gfFootFly = document.querySelector('#geofencesMenuModal div.border-t > span');
  if (gfFootFly) gfFootFly.textContent = dict.gf_hint_fly || "Toca 'Volar' para centrar la cámara 3D";

  // -- School Privacy Modal --
  const schPrivHdr = document.querySelector('#schoolPrivacyModal h3');
  if (schPrivHdr) schPrivHdr.textContent = dict.school_privacy_title || 'Entorno Escolar Protegido';
  const schPrivSub = document.querySelector('#schoolPrivacyModal p');
  if (schPrivSub) schPrivSub.textContent = dict.school_privacy_sub || 'Blindaje de privacidad en aulas y docentes';
  const schPrivSosHdr = document.querySelector('#schoolPrivacyModal .font-bold.text-amber-900, #schoolPrivacyModal .font-bold.text-amber-300');
  if (schPrivSosHdr) schPrivSosHdr.textContent = dict.school_sos_exc_title || 'Excepción por Emergencia SOS Vital:';
  const schPrivSosBody = document.querySelector('#schoolPrivacyModal .p-3.rounded-xl p');
  if (schPrivSosBody) schPrivSosBody.textContent = dict.school_sos_exc_body || 'Si el menor pulsa el Botón SOS...';

  // -- Fall Alert Modal --
  const fallDevLbl = document.querySelector('#fallAlertModal .p-3\\.5 div.flex.justify-between:nth-child(1) span:first-child');
  if (fallDevLbl) fallDevLbl.textContent = dict.fall_label_device || 'Dispositivo:';
  const fallTimeLbl = document.querySelector('#fallAlertModal .p-3\\.5 div.flex.justify-between:nth-child(2) span:first-child');
  if (fallTimeLbl) fallTimeLbl.textContent = dict.fall_label_time || 'Hora del impacto:';
  const fallBatLbl = document.querySelector('#fallAlertModal .p-3\\.5 div.flex.justify-between:nth-child(3) span:first-child');
  if (fallBatLbl) fallBatLbl.textContent = dict.fall_label_battery || 'Nivel de Batería:';
  const fallCallBtnSpan = document.querySelector('#fallAlertCallBtn [data-i18n], #fallAlertCallBtn span:last-child');
  if (fallCallBtnSpan) fallCallBtnSpan.textContent = stripEmoji(dict.fall_btn_call || 'Llamar al Menor');
  const fallListenBtnSpan = document.querySelector('#fallAlertListenBtn [data-i18n], #fallAlertListenBtn span:last-child');
  if (fallListenBtnSpan) fallListenBtnSpan.textContent = stripEmoji(dict.fall_btn_listen || 'Escuchar Entorno');
  const fallMapBtnSpan = document.querySelector('#fallAlertMapBtn [data-i18n], #fallAlertMapBtn span:last-child');
  if (fallMapBtnSpan) fallMapBtnSpan.textContent = stripEmoji(dict.fall_btn_map || 'Cómo llegar (Navegar en Google Maps)');

  // -- Users Modal --
  const userNewHdr = document.querySelector('#usersModal div.font-bold');
  if (userNewHdr) userNewHdr.textContent = dict.users_new_header || 'Dar de Alta Nuevo Usuario / Tutor';
  const userPassPh = document.getElementById('newPasswordInput');
  if (userPassPh) userPassPh.placeholder = dict.users_pass_ph || 'Contraseña';
  const userRoleSel = document.getElementById('newUserRoleSelect');
  if (userRoleSel && userRoleSel.options && userRoleSel.options.length > 0) {
    userRoleSel.options[0].textContent = dict.users_role_guardian || 'Tutor / Familia';
  }

  // -- Server Settings Modal --
  const srvApiLbl = document.querySelector('#serverSettingsModal div.space-y-2\\.5 div.flex.justify-between:nth-child(1) span:first-child');
  if (srvApiLbl) srvApiLbl.textContent = dict.server_lbl_api || 'Servidor API:';
  const srvFamLbl = document.querySelector('#serverSettingsModal div.space-y-2\\.5 div.flex.justify-between:nth-child(2) span:first-child');
  if (srvFamLbl) srvFamLbl.textContent = dict.server_lbl_family || 'Familia Activa:';
  const srvLatLbl = document.querySelector('#serverSettingsModal div.space-y-2\\.5 div.flex.justify-between:nth-child(3) span:first-child');
  if (srvLatLbl) srvLatLbl.textContent = dict.server_lbl_latency || 'Latencia (Ping REST):';

  // -- Pair Device Modal --
  const pairDevLbl = document.querySelector('#pairDeviceModal label.uppercase');
  if (pairDevLbl) pairDevLbl.textContent = dict.pair_lbl_devname || 'Nombre Dispositivo';
  const pairDevInp = document.getElementById('pairDeviceInput');
  if (pairDevInp) pairDevInp.placeholder = dict.pair_ph_devname || 'Móvil Menor';
  const pairQrP = document.querySelector('#pairDeviceModal div.flex.flex-col > p');
  if (pairQrP) pairQrP.textContent = dict.pair_qr_instruction || 'Abre la cámara o escáner QR...';
  const pairNotInstQ = document.querySelector('#pairDeviceModal div.p-2\\.5.border div.font-bold');
  if (pairNotInstQ) pairNotInstQ.textContent = dict.pair_not_installed_q || '¿El menor no tiene la app instalada?';
  const pairDlSub = document.querySelector('#pairDeviceModal div.p-2\\.5.border div.text-\\[11px\\]');
  if (pairDlSub) pairDlSub.textContent = dict.pair_download_sub || 'Descarga la APK oficial Vigía Tracker (~7 MB)';
  const pairSyncLbl = document.querySelector('#pairDeviceModal div.space-y-1\\.5 label');
  if (pairSyncLbl) pairSyncLbl.textContent = dict.pair_sync_link_lbl || 'Enlace de sincronización:';

  // -- Master Admin Modal --
  const mStatTrial = document.querySelector('#masterAdminModal div.grid.grid-cols-2 > div:nth-child(1) div:first-child');
  if (mStatTrial) mStatTrial.textContent = dict.master_stat_trial || 'En Periodo de Prueba';
  const mStatDevs = document.querySelector('#masterAdminModal div.grid.grid-cols-2 > div:nth-child(2) div:first-child');
  if (mStatDevs) mStatDevs.textContent = dict.master_stat_devices || 'Dispositivos Conectados';
  const mSrchPh = document.getElementById('masterSearchInput');
  if (mSrchPh) mSrchPh.placeholder = dict.master_search_ph || 'Buscar por nombre de familia o email...';
  const mCreateBoxT = document.querySelector('#masterCreateFamilyBox div.font-bold > span');
  if (mCreateBoxT) mCreateBoxT.textContent = dict.master_create_box_title || 'Crear Nueva Cuenta Familiar';
  const mNameInp = document.getElementById('mCreateName');
  if (mNameInp) mNameInp.placeholder = dict.master_ph_name || 'Nombre de Familia (ej: García)';
  const mUserInp = document.getElementById('mCreateUser');
  if (mUserInp) mUserInp.placeholder = dict.master_ph_user || 'Usuario Padre (ej: garcia_padre)';
  const mPassInp = document.getElementById('mCreatePass');
  if (mPassInp) mPassInp.placeholder = dict.master_ph_pass || 'Contraseña de acceso';
  const mEmailInp = document.getElementById('mCreateEmail');
  if (mEmailInp) mEmailInp.placeholder = dict.master_ph_email || 'Email de contacto (opcional)';
  const mTrialLbl = document.querySelector('#masterCreateFamilyBox form div.flex.items-center > span');
  if (mTrialLbl) mTrialLbl.innerHTML = dict.master_lbl_trial_days || 'Días de prueba iniciales: <b>30 días</b>';
  const mFootRt = document.querySelector('#masterAdminModal div.border-t > span');
  if (mFootRt) mFootRt.textContent = dict.master_footer_rt || 'Panel Maestro Vigía · Cambios aplicados en tiempo real';

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    if (dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const k = el.getAttribute('data-i18n-html');
    if (dict[k]) el.innerHTML = dict[k];
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const k = el.getAttribute('data-i18n-ph');
    if (dict[k]) el.placeholder = dict[k];
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const k = el.getAttribute('data-i18n-title');
    if (dict[k]) el.title = dict[k];
  });

  // 15. Actualizar componentes y listas dinámicas
  if (typeof updateBottomSheetUI === 'function') {
    try { updateBottomSheetUI(); } catch (_) {}
  }
  if (typeof renderGeofencesSheetList === 'function') {
    try { renderGeofencesSheetList(); } catch (_) {}
  }
  const gfModal = document.getElementById('geofencesMenuModal');
  if (gfModal && !gfModal.classList.contains('hidden') && typeof renderGeofencesModalList === 'function') {
    try { renderGeofencesModalList(); } catch (_) {}
  }
  const rtModal = document.getElementById('routesPickerModal');
  if (rtModal && !rtModal.classList.contains('hidden') && typeof fetchSafeRoutesList === 'function') {
    try { fetchSafeRoutesList(); } catch (_) {}
  }
  const accModal = document.getElementById('accountsModal');
  if (accModal && !accModal.classList.contains('hidden') && typeof fetchFamilyMembers === 'function') {
    try { fetchFamilyMembers(); } catch (_) {}
  }
  const tripsContainer = document.getElementById('tripsCardsList');
  if (tripsContainer && typeof renderTripCardsList === 'function') {
    try { renderTripCardsList(state.deviceTrips || [], state.selectedTripId || 'all'); } catch (_) {}
  }
  const csBirthInput = document.getElementById('childSettingsBirthDateInput');
  if (csBirthInput && typeof updateChildAgeBadge === 'function') {
    try { updateChildAgeBadge(csBirthInput.value); } catch (_) {}
  }

  // Re-renderizar paso de Tour si está activo (y no estamos ya dentro de renderVigiaTourStep)
  if (isVigiaTourActive && !_vigiaTourRenderingStep && typeof renderVigiaTourStep === 'function') {
    renderVigiaTourStep(vigiaTourCurrentStep);
  }

  if (typeof applySupportModalI18n === 'function') {
    try { applySupportModalI18n(lang); } catch (_) {}
  }
}

// =========================================================================
// MÓDULO DE SOPORTE OFICIAL, SUGERENCIAS Y QUEJAS (CON SUBIDA DE CAPTURAS/VÍDEOS)
// =========================================================================
let supportSelectedFiles = [];

const SUPPORT_MODAL_I18N = {
  es: {
    badge: 'Ayuda',
    title: 'Soporte y Sugerencias',
    sub: 'Comunicación directa: <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: '¿Qué deseas enviarnos?',
    tabComplaint: 'Queja / Fallo',
    tabSuggestion: 'Sugerencia',
    tabBilling: 'Cuenta / Plan',
    emailLabel: 'Tu correo para responderte',
    subjectLabel: 'Asunto breve',
    subjectPh: 'Ej. Duda con alerta o idea de mejora',
    msgLabel: 'Escribe tu sugerencia, queja o consulta detallada',
    msgPh: 'Cuéntanos con detalle qué ha ocurrido o qué sugerencia tienes para mejorar Vigía...',
    uploadTitle: 'Aportar pruebas (Capturas de pantalla o Vídeos)',
    uploadHint: 'Opcional · Sube hasta 5 fotos o vídeos (máx. 50 MB) para mostrar el problema.',
    uploadBtn: 'Subir archivo',
    cancelBtn: 'Cancelar',
    submitBtn: 'Enviar a Soporte',
    sendingBtn: 'Enviando...',
    successMsg: '✅ Mensaje enviado a soporte.vigiatracker@gmail.com (Ticket #{ticket}). Te responderemos a tu correo lo antes posible.',
    errorMsg: '❌ No se pudo enviar el mensaje: ',
  },
  en: {
    badge: 'Help',
    title: 'Support & Feedback',
    sub: 'Direct contact: <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: 'What would you like to send?',
    tabComplaint: 'Complaint / Bug',
    tabSuggestion: 'Suggestion',
    tabBilling: 'Account / Plan',
    emailLabel: 'Your reply-to email',
    subjectLabel: 'Brief subject',
    subjectPh: 'E.g. Alert issue or feature idea',
    msgLabel: 'Write your suggestion, complaint or detailed inquiry',
    msgPh: 'Tell us in detail what happened or your suggestion to improve Vigia...',
    uploadTitle: 'Attach proof (Screenshots or Videos)',
    uploadHint: 'Optional · Upload up to 5 photos or videos (max 50 MB) to show the issue.',
    uploadBtn: 'Upload file',
    cancelBtn: 'Cancel',
    submitBtn: 'Send to Support',
    sendingBtn: 'Sending...',
    successMsg: '✅ Sent to soporte.vigiatracker@gmail.com (Ticket #{ticket}). We will reply to your email shortly.',
    errorMsg: '❌ Could not send message: ',
  },
  fr: {
    badge: 'Aide',
    title: 'Support & Suggestions',
    sub: 'Contact direct : <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: 'Que souhaitez-vous nous envoyer ?',
    tabComplaint: 'Réclamation / Bug',
    tabSuggestion: 'Suggestion',
    tabBilling: 'Compte / Forfait',
    emailLabel: 'Votre e-mail de réponse',
    subjectLabel: 'Objet bref',
    subjectPh: 'Ex. Problème d\'alerte ou idée',
    msgLabel: 'Écrivez votre suggestion, réclamation ou question détaillée',
    msgPh: 'Expliquez en détail ce qui s\'est passé ou votre suggestion...',
    uploadTitle: 'Joindre des preuves (Captures d\'écran ou Vidéos)',
    uploadHint: 'Optionnel · Jusqu\'à 5 photos ou vidéos (max 50 Mo).',
    uploadBtn: 'Ajouter fichier',
    cancelBtn: 'Annuler',
    submitBtn: 'Envoyer au Support',
    sendingBtn: 'Envoi...',
    successMsg: '✅ Message envoyé à soporte.vigiatracker@gmail.com (Ticket #{ticket}).',
    errorMsg: '❌ Erreur lors de l\'envoi : ',
  },
  de: {
    badge: 'Hilfe',
    title: 'Support & Vorschläge',
    sub: 'Direktkontakt: <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: 'Was möchten Sie uns senden?',
    tabComplaint: 'Beschwerde / Fehler',
    tabSuggestion: 'Vorschlag',
    tabBilling: 'Konto / Abo',
    emailLabel: 'Ihre E-Mail für unsere Antwort',
    subjectLabel: 'Kurzer Betreff',
    subjectPh: 'z.B. Problem mit Alarm oder Verbesserungsidee',
    msgLabel: 'Schreiben Sie Ihren Vorschlag oder Ihre Beschwerde im Detail',
    msgPh: 'Beschreiben Sie genau, was passiert ist oder welchen Vorschlag Sie haben...',
    uploadTitle: 'Nachweise anhängen (Screenshots oder Videos)',
    uploadHint: 'Optional · Bis zu 5 Fotos oder Videos (max. 50 MB) hochladen.',
    uploadBtn: 'Datei wählen',
    cancelBtn: 'Abbrechen',
    submitBtn: 'An Support senden',
    sendingBtn: 'Wird gesendet...',
    successMsg: '✅ Gesendet an soporte.vigiatracker@gmail.com (Ticket #{ticket}).',
    errorMsg: '❌ Fehler beim Senden: ',
  },
  pt: {
    badge: 'Ajuda',
    title: 'Suporte e Sugestões',
    sub: 'Contacto direto: <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: 'O que deseja enviar-nos?',
    tabComplaint: 'Queixa / Erro',
    tabSuggestion: 'Sugestão',
    tabBilling: 'Conta / Plano',
    emailLabel: 'O seu e-mail para resposta',
    subjectLabel: 'Assunto breve',
    subjectPh: 'Ex. Dúvida com alerta ou ideia de melhoria',
    msgLabel: 'Escreva a sua sugestão, queixa ou questão detalhada',
    msgPh: 'Conte-nos em detalhe o que aconteceu ou a sua sugestão para melhorar o Vigía...',
    uploadTitle: 'Anexar provas (Capturas de ecrã ou Vídeos)',
    uploadHint: 'Opcional · Envie até 5 fotos ou vídeos (máx. 50 MB).',
    uploadBtn: 'Subir ficheiro',
    cancelBtn: 'Cancelar',
    submitBtn: 'Enviar ao Suporte',
    sendingBtn: 'A enviar...',
    successMsg: '✅ Mensagem enviada para soporte.vigiatracker@gmail.com (Ticket #{ticket}).',
    errorMsg: '❌ Não foi possível enviar: ',
  },
  it: {
    badge: 'Aiuto',
    title: 'Supporto e Suggerimenti',
    sub: 'Contatto diretto: <span class="font-mono font-bold text-amber-800">soporte.vigiatracker@gmail.com</span>',
    typeLabel: 'Cosa desideri inviarci?',
    tabComplaint: 'Reclamo / Bug',
    tabSuggestion: 'Suggerimento',
    tabBilling: 'Account / Piano',
    emailLabel: 'La tua email per risponderti',
    subjectLabel: 'Oggetto breve',
    subjectPh: 'Es. Problema avviso o idea di miglioramento',
    msgLabel: 'Scrivi il tuo suggerimento, reclamo o richiesta dettagliata',
    msgPh: 'Raccontaci in dettaglio cosa è successo o il tuo suggerimento...',
    uploadTitle: 'Allega prove (Screenshot o Video)',
    uploadHint: 'Opzionale · Carica fino a 5 foto o video (max 50 MB).',
    uploadBtn: 'Carica file',
    cancelBtn: 'Annulla',
    submitBtn: 'Invia al Supporto',
    sendingBtn: 'Invio in corso...',
    successMsg: '✅ Inviato a soporte.vigiatracker@gmail.com (Ticket #{ticket}).',
    errorMsg: '❌ Impossibile inviare il messaggio: ',
  }
};

function applySupportModalI18n(lang) {
  const sDict = SUPPORT_MODAL_I18N[lang] || SUPPORT_MODAL_I18N.es;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
  setTxt('drawerSupportBadge', sDict.badge);
  setTxt('supportModalTitle', sDict.title);
  const subEl = document.getElementById('supportModalSub');
  if (subEl) subEl.innerHTML = sDict.sub;
  setTxt('supportTypeLabel', sDict.typeLabel);
  setTxt('supTabComplaint', sDict.tabComplaint);
  setTxt('supTabSuggestion', sDict.tabSuggestion);
  setTxt('supTabBilling', sDict.tabBilling);
  setTxt('supportEmailLabel', sDict.emailLabel);
  setTxt('supportSubjectLabel', sDict.subjectLabel);
  const subjInp = document.getElementById('supportSubjectInput');
  if (subjInp) subjInp.placeholder = sDict.subjectPh;
  setTxt('supportMessageLabel', sDict.msgLabel);
  const msgInp = document.getElementById('supportMessageInput');
  if (msgInp) msgInp.placeholder = sDict.msgPh;
  const upTitle = document.querySelector('#supportUploadTitle span:last-child');
  if (upTitle) upTitle.textContent = sDict.uploadTitle;
  setTxt('supportUploadHint', sDict.uploadHint);
  setTxt('supportUploadBtnText', sDict.uploadBtn);
  setTxt('supportCancelBtn', sDict.cancelBtn);
  setTxt('supportSubmitBtnText', sDict.submitBtn);
}

function openSupportModal() {
  const modal = document.getElementById('supportModal');
  if (!modal) return;
  modal.classList.remove('hidden');

  const fb = document.getElementById('supportFeedbackBox');
  if (fb) fb.classList.add('hidden');

  const emailInp = document.getElementById('supportEmailInput');
  if (emailInp && !emailInp.value) {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && data.email && !emailInp.value) {
          emailInp.value = data.email;
        }
      })
      .catch(() => {});
  }
}

function closeSupportModal() {
  const modal = document.getElementById('supportModal');
  if (modal) modal.classList.add('hidden');
}

function setSupportReportType(type) {
  const inp = document.getElementById('supportReportTypeInput');
  if (inp) inp.value = type;
  const map = {
    complaint: 'btnSupTypeComplaint',
    suggestion: 'btnSupTypeSuggestion',
    billing: 'btnSupTypeBilling'
  };
  Object.entries(map).forEach(([k, btnId]) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    if (k === type) {
      btn.className = 'support-type-btn p-2.5 rounded-2xl border border-amber-500 bg-amber-50 text-amber-900 font-bold text-[11px] flex flex-col items-center gap-1 transition cursor-pointer shadow-sm';
    } else {
      btn.className = 'support-type-btn p-2.5 rounded-2xl border border-[#E6DDD0] bg-[#FFFDF9] text-[#54483B] hover:bg-[#F5EFE6] font-semibold text-[11px] flex flex-col items-center gap-1 transition cursor-pointer';
    }
  });
}

function handleSupportFilesChange(inputEl) {
  if (!inputEl || !inputEl.files) return;
  const newlyPicked = Array.from(inputEl.files);
  for (const f of newlyPicked) {
    if (supportSelectedFiles.length >= 5) break;
    supportSelectedFiles.push(f);
  }
  inputEl.value = '';
  renderSupportFilesList();
}

function removeSupportFile(index) {
  supportSelectedFiles.splice(index, 1);
  renderSupportFilesList();
}

function renderSupportFilesList() {
  const listEl = document.getElementById('supportFilesList');
  if (!listEl) return;
  if (supportSelectedFiles.length === 0) {
    listEl.innerHTML = '';
    listEl.classList.add('hidden');
    return;
  }
  listEl.classList.remove('hidden');
  listEl.innerHTML = supportSelectedFiles.map((file, idx) => {
    const isVideo = (file.type || '').startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|3gp|m4v)$/i.test(file.name);
    const icon = isVideo ? '🎬' : '🖼️';
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    const safeName = file.name.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `
      <div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-[11px]">
        <div class="flex items-center gap-2 min-w-0">
          <span>${icon}</span>
          <span class="font-semibold text-[#2C251E] truncate">${safeName}</span>
          <span class="text-[10px] text-[#8A7B6B] shrink-0">(${sizeMb} MB)</span>
        </div>
        <button type="button" onclick="removeSupportFile(${idx})" class="text-rose-700 hover:text-rose-900 font-bold px-1.5 py-0.5 rounded-lg hover:bg-rose-100 transition cursor-pointer shrink-0" title="Quitar archivo">
          ✕
        </button>
      </div>
    `;
  }).join('');
}

async function submitSupportForm(e) {
  if (e) e.preventDefault();
  const lang = localStorage.getItem('vigia_lang') || 'es';
  const sDict = SUPPORT_MODAL_I18N[lang] || SUPPORT_MODAL_I18N.es;

  const reportType = (document.getElementById('supportReportTypeInput')?.value || 'complaint').trim();
  const contactEmail = (document.getElementById('supportEmailInput')?.value || '').trim();
  const subject = (document.getElementById('supportSubjectInput')?.value || '').trim();
  const message = (document.getElementById('supportMessageInput')?.value || '').trim();
  const fb = document.getElementById('supportFeedbackBox');
  const submitBtn = document.getElementById('supportSubmitBtn');
  const submitTxt = document.getElementById('supportSubmitBtnText');

  if (!message || message.length < 5) return;

  const fd = new FormData();
  fd.append('report_type', reportType);
  fd.append('contact_email', contactEmail);
  fd.append('subject', subject);
  fd.append('message', message);
  supportSelectedFiles.forEach(file => {
    fd.append('files', file);
  });

  if (submitBtn) submitBtn.disabled = true;
  if (submitTxt) submitTxt.textContent = sDict.sendingBtn;
  if (fb) fb.classList.add('hidden');

  try {
    const resp = await fetch('/api/support/ticket', {
      method: 'POST',
      body: fd,
      credentials: 'same-origin'
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || `HTTP ${resp.status}`);
    }
    try {
      sendSupportDiagnosticBlackbox(`Adjunto automático al ticket ${data.ticket_number || ''}: ${subject}`);
    } catch (_) {}
    if (fb) {
      fb.className = 'p-3 rounded-2xl text-xs font-semibold border bg-emerald-50 border-emerald-300 text-emerald-900';
      fb.textContent = sDict.successMsg.replace('{ticket}', data.ticket_number || 'OK');
      fb.classList.remove('hidden');
    }
    const subjInp = document.getElementById('supportSubjectInput');
    if (subjInp) subjInp.value = '';
    const msgInp = document.getElementById('supportMessageInput');
    if (msgInp) msgInp.value = '';
    supportSelectedFiles = [];
    renderSupportFilesList();
  } catch (err) {
    if (fb) {
      fb.className = 'p-3 rounded-2xl text-xs font-semibold border bg-rose-50 border-rose-300 text-rose-900';
      fb.textContent = sDict.errorMsg + (err.message || 'Error');
      fb.classList.remove('hidden');
    }
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    if (submitTxt) submitTxt.textContent = sDict.submitBtn;
  }
}

async function sendSupportDiagnosticBlackbox(notes = 'Enviado desde soporte') {
  const fb = document.getElementById('supportFeedbackBox');
  try {
    if (window.VigiaNative && typeof window.VigiaNative.triggerDiagnosticBlackboxUpload === 'function') {
      window.VigiaNative.triggerDiagnosticBlackboxUpload(notes);
    }
    let payload = {
      family_id: (state && state.familyId) ? state.familyId : (localStorage.getItem('vigia_active_family') || 'familia_juan'),
      notes: notes,
      pings: [],
      geofence_events: [],
      device_health: {
        device_role: 'parent_web_or_app',
        user_agent: navigator.userAgent,
        ignoring_battery_optimizations: true
      }
    };
    if (window.VigiaNative && typeof window.VigiaNative.exportDiagnosticBlackboxJson === 'function') {
      const rawJson = window.VigiaNative.exportDiagnosticBlackboxJson(notes);
      if (rawJson && rawJson.startsWith('{')) {
        payload = JSON.parse(rawJson);
      }
    }
    const res = await fetch('/api/diagnostics/blackbox-dump', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (fb) {
      fb.className = 'p-3 rounded-2xl text-xs font-semibold border bg-indigo-50 border-indigo-300 text-indigo-900';
      fb.textContent = `✅ Caja Negra enviada a Soporte (${data.inserted_pings || 0} pines nuevos sincronizados para revisión).`;
      fb.classList.remove('hidden');
    }
  } catch (e) {
    if (fb) {
      fb.className = 'p-3 rounded-2xl text-xs font-semibold border bg-rose-50 border-rose-300 text-rose-900';
      fb.textContent = '⚠️ Error al enviar la Caja Negra: ' + (e.message || 'Error');
      fb.classList.remove('hidden');
    }
  }
}

function toggleMasterP2pDiagnosticsBox() {
  const box = document.getElementById('masterP2pDiagnosticsBox');
  if (!box) return;
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) {
    loadMasterP2pDiagnosticsList();
  }
}

async function loadMasterP2pDiagnosticsList() {
  const listEl = document.getElementById('masterP2pDiagnosticsList');
  if (!listEl) return;
  listEl.innerHTML = '<div class="text-center py-3 text-indigo-700 text-[11px]">Consultando estado técnico de las familias...</div>';
  try {
    const res = await fetch('/api/diagnostics/families', { credentials: 'same-origin' });
    const data = await res.json();
    const fams = data.families || [];
    if (!fams.length) {
      listEl.innerHTML = '<div class="text-center py-3 text-indigo-700 text-[11px]">No hay familias registradas.</div>';
      return;
    }
    listEl.innerHTML = fams.map(f => {
      const isOn = !!f.diagnostics_enabled;
      const summaryTxt = (f.diagnosis_summary || []).join(' · ');
      const safeFamId = escapeHtml(f.family_id || '');
      const safeFamJs = escapeJsSingleQuote(f.family_id || '');
      const safeFamName = escapeHtml(f.family_name || f.family_id || '');
      const safeSummary = escapeHtml(summaryTxt);
      return `
        <div class="p-2.5 bg-white border border-indigo-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-indigo-950 text-xs">${safeFamName}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">${safeFamId}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded font-bold ${isOn ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-100 text-slate-600'}">
                ${isOn ? '🟢 Diagnóstico 24h ACTIVO' : '⚪ Modo P2P Privado (0 BD)'}
              </span>
              <span class="text-[10px] text-slate-600">📍 <b>${Number(f.db_pings_available) || 0}</b> pines en servidor</span>
            </div>
            <div class="text-[10px] text-slate-700 mt-1">${safeSummary}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="toggleFamilyRemoteDiagnostics('${safeFamJs}', ${!isOn})"
              class="px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition ${isOn ? 'bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300' : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'}">
              ${isOn ? '⏹ Desactivar' : '🔍 Activar 24h + Volcar SQLite'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    listEl.innerHTML = '<div class="text-center py-3 text-rose-700 text-[11px]">Error cargando diagnóstico P2P.</div>';
  }
}

async function toggleFamilyRemoteDiagnostics(familyId, enable) {
  try {
    await fetch(`/api/diagnostics/toggle?family_id=${encodeURIComponent(familyId)}&enabled=${enable}&hours=24`, {
      method: 'POST',
      credentials: 'same-origin'
    });
    await loadMasterP2pDiagnosticsList();
  } catch (_) {}
}

// Inicializar idioma y verificar primera instalación al cargar la web
try {
  const initialSavedLang = localStorage.getItem('vigia_lang') || 'es';
  applyAppLanguage(initialSavedLang);
} catch (_) {}

// Lanzar automáticamente la guía si es la primera vez en este dispositivo
try {
  checkFirstTimeAutoGuide();
} catch (_) {}

// Comprobación automática de nueva versión APK exclusivamente para la variante de pruebas (VigiaLab)
// Nunca se muestra en la app de Google Play (com.vigia.tracker) para cumplir políticas de Google Play y evitar conflicto de firmas.
async function checkMobileApkUpdateBanner(forceShow = false) {
  try {
    const isLabApp = Boolean(navigator.userAgent && navigator.userAgent.includes('VigiaLab'));
    if (!isLabApp) return;

    const resp = await fetch('/api/app-versions', { credentials: 'include', cache: 'no-store' });
    if (!resp.ok) return;
    const data = await resp.json();
    const appObj = data.app || data.padres || data.tracker;
    if (!appObj) return;

    const serverCode = Number(appObj.version_code || 54);
    const vName = appObj.version_name || '4.23';
    const changelog = appObj.changelog || 'Nueva versión oficial disponible con mejoras de precisión y avisos.';
    const downloadUrl = appObj.relative_download_url || '/download/app';

    // Cualquier APK anterior a v4.23 (Code 54) no expone getAppVersionCode(), por lo que su código es <= 53
    const hasVersionBridge = Boolean(window.VigiaNative && typeof window.VigiaNative.getAppVersionCode === 'function');
    const installedCode = hasVersionBridge ? Number(window.VigiaNative.getAppVersionCode()) : 53;

    if (serverCode <= installedCode) {
      const existing = document.getElementById('vigiaWebApkUpdateBanner');
      if (existing) existing.remove();
      return;
    }

    if (!forceShow && sessionStorage.getItem('vigia_apk_update_dismissed_' + serverCode) === '1') {
      return;
    }

    // Si el APK ya soporta el banner nativo directo (>= v4.23), activarlo también
    if (window.VigiaNative && typeof window.VigiaNative.showNativeUpdateBanner === 'function') {
      try {
        window.VigiaNative.showNativeUpdateBanner(`Vigía v${vName} disponible`, changelog, appObj.download_url || (window.location.origin + downloadUrl));
      } catch (_) {}
    }

    let banner = document.getElementById('vigiaWebApkUpdateBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'vigiaWebApkUpdateBanner';
      banner.className = 'fixed top-14 left-2 right-2 sm:left-auto sm:right-4 sm:max-w-md z-[12000] bg-gradient-to-r from-indigo-900 via-blue-900 to-sky-900 text-white rounded-2xl p-3.5 shadow-2xl border border-sky-400/50 flex flex-col gap-2.5';
      document.body.appendChild(banner);
    }

    banner.innerHTML = `
      <div class="flex items-start justify-between gap-2.5">
        <div class="flex items-start gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-lg shrink-0">🚀</div>
          <div class="min-w-0">
            <div class="font-extrabold text-xs sm:text-sm text-white flex items-center gap-1.5">
              <span>Nueva actualización Vigía v${escapeHtml(vName)}</span>
              <span class="px-1.5 py-0.5 text-[9px] rounded-full bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-bold">APK Oficial</span>
            </div>
            <p class="text-[11px] text-sky-100/90 leading-snug mt-0.5">${escapeHtml(changelog)}</p>
          </div>
        </div>
        <button type="button" onclick="sessionStorage.setItem('vigia_apk_update_dismissed_${serverCode}', '1'); document.getElementById('vigiaWebApkUpdateBanner')?.remove();" class="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer">✕</button>
      </div>
      <div class="flex items-center justify-end gap-2 pt-1 border-t border-white/10">
        <a href="${escapeHtml(downloadUrl)}" class="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg transition active:scale-95 cursor-pointer">
          <span>📲</span>
          <span>Descargar e Instalar v${escapeHtml(vName)} Ahora</span>
        </a>
      </div>
    `;
  } catch (_) {}
}

setTimeout(() => { checkMobileApkUpdateBanner(false); }, 1800);

// Escuchar sincronización de cambio de idioma y visibilidad del Águila entre pestañas
window.addEventListener('storage', (e) => {
  if (e.key === 'vigia_lang' || e.key === 'vigia_guide_lang') {
    if (e.newValue) {
      applyAppLanguage(e.newValue);
      updateLanguageModalUI();
    }
  }
  if (e.key === 'vigia_eagle_guide_enabled') {
    updateEagleGuideVisibility();
  }
});

// Exposición explícita en window para eventos inline HTML y llamadas entre módulos
window.translateVigiaTourString = translateVigiaTourString;
window.applyAppLanguage = applyAppLanguage;
window.applySupportModalI18n = applySupportModalI18n;
window.openSupportModal = openSupportModal;
window.closeSupportModal = closeSupportModal;
window.setSupportReportType = setSupportReportType;
window.handleSupportFilesChange = handleSupportFilesChange;
window.removeSupportFile = removeSupportFile;
window.renderSupportFilesList = renderSupportFilesList;
window.submitSupportForm = submitSupportForm;
window.sendSupportDiagnosticBlackbox = sendSupportDiagnosticBlackbox;
window.toggleMasterP2pDiagnosticsBox = toggleMasterP2pDiagnosticsBox;
window.loadMasterP2pDiagnosticsList = loadMasterP2pDiagnosticsList;
window.toggleFamilyRemoteDiagnostics = toggleFamilyRemoteDiagnostics;
window.checkMobileApkUpdateBanner = checkMobileApkUpdateBanner;
