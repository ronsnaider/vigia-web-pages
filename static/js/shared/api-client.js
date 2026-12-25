/* ==========================================================================
   VIGÍA — CLIENTE API, TOKENS Y PORTAPAPELES SEGURO (api-client.js)
   Unifica la resolución de token de dispositivo (X-Vigia-Key), normalización
   de family_id y escritura defensiva en portapapeles.
   ========================================================================== */

function getDeviceToken() {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('token');
    if (urlToken && urlToken.trim()) {
      return urlToken.trim();
    }
    return (localStorage.getItem('vigia_device_token') || '').trim();
  } catch (_) {
    return '';
  }
}

function buildDeviceHeaders(extraHeaders = {}) {
  const headers = Object.assign({}, extraHeaders);
  const token = getDeviceToken();
  if (token) {
    headers['X-Vigia-Key'] = token;
  }
  return headers;
}

function normalizeFamilyId(rawId) {
  if (!rawId) return '';
  let fId = String(rawId).trim().replace(/^familia_/, '');
  if (fId === 'ron') fId = 'familia_ron';
  return fId;
}

async function safeCopyClipboardText(text, successMsg = '') {
  if (!text) return false;
  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(String(text));
      copied = true;
    }
  } catch (_) {}
  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = String(text);
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      copied = Boolean(document.execCommand('copy'));
      ta.remove();
    } catch (_) {
      copied = false;
    }
  }
  if (copied && successMsg && typeof showToast === 'function') {
    showToast(successMsg, 'success');
  } else if (!copied && successMsg && typeof showToast === 'function') {
    showToast('⚠️ No se pudo copiar automáticamente; selecciona el texto manualmente.', 'warning');
  }
  return copied;
}

window.getDeviceToken = getDeviceToken;
window.buildDeviceHeaders = buildDeviceHeaders;
window.normalizeFamilyId = normalizeFamilyId;
window.safeCopyClipboardText = safeCopyClipboardText;
