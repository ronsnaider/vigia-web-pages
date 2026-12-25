/* ==========================================================================
   VIGÍA — GESTOR DE CICLO DE VIDA WEBSOCKET SIN BUCLES ZOMBI (ws-client.js)
   Garantiza que al cerrar o recrear una conexión WebSocket (por cambio de
   familia o reconexión manual) se desacoplen los handlers del socket previo
   y se cancele cualquier temporizador pendiente (BUG-F03).
   ========================================================================== */

let _vigiaWsReconnectTimer = null;

function clearVigiaWsReconnectTimer() {
  if (_vigiaWsReconnectTimer !== null) {
    clearTimeout(_vigiaWsReconnectTimer);
    _vigiaWsReconnectTimer = null;
  }
}

function scheduleVigiaWsReconnect(callback, delayMs = 4000) {
  clearVigiaWsReconnectTimer();
  _vigiaWsReconnectTimer = setTimeout(() => {
    _vigiaWsReconnectTimer = null;
    if (typeof callback === 'function') {
      callback();
    }
  }, delayMs);
}

function safeCloseWebSocket(wsInstance) {
  clearVigiaWsReconnectTimer();
  if (!wsInstance) return;
  try {
    wsInstance.onopen = null;
    wsInstance.onmessage = null;
    wsInstance.onerror = null;
    wsInstance.onclose = null;
    if (wsInstance.readyState === WebSocket.OPEN || wsInstance.readyState === WebSocket.CONNECTING) {
      wsInstance.close();
    }
  } catch (_) {}
}

window.clearVigiaWsReconnectTimer = clearVigiaWsReconnectTimer;
window.scheduleVigiaWsReconnect = scheduleVigiaWsReconnect;
window.safeCloseWebSocket = safeCloseWebSocket;
