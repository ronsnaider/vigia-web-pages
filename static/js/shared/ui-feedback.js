/* ==========================================================================
   VIGÍA — FEEDBACK VISUAL, SANEAMIENTO XSS Y HÁPTICA (ui-feedback.js)
   Unifica escapeHtml, escapeJsSingleQuote, hapticFeedback y showToast.
   ========================================================================== */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Escapa comillas simples y barras invertidas para literales JS dentro de atributos onclick="" (BUG-F19)
function escapeJsSingleQuote(str) {
  if (str === null || str === undefined) return '';
  return escapeHtml(
    String(str)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
  );
}

function hapticFeedback(pattern = 15) {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

let _trackerToastTimer = null;

function showToast(message, type = 'info') {
  // Modo Banner Transmisor (tracker.html) si existe #toastNotification y no #toastContainer
  const trackerToastEl = document.getElementById('toastNotification');
  const trackerMsgEl = document.getElementById('toastMessage');
  const trackerIconEl = document.getElementById('toastIcon');
  if (trackerToastEl && trackerMsgEl && !document.getElementById('map3d')) {
    const isError = type === true || type === 'error';
    trackerMsgEl.textContent = message;
    if (trackerIconEl) trackerIconEl.textContent = isError ? '⚠️' : '✅';
    trackerToastEl.className = `fixed top-16 left-4 right-4 z-50 rounded-xl p-3.5 shadow-2xl border flex items-center gap-3 transition-all duration-300 ${
      isError ? 'bg-red-950/95 border-red-700 text-red-100' : 'bg-emerald-950/95 border-emerald-700 text-emerald-100'
    }`;
    trackerToastEl.classList.remove('hidden');
    if (_trackerToastTimer) {
      clearTimeout(_trackerToastTimer);
    }
    _trackerToastTimer = setTimeout(() => {
      trackerToastEl.classList.add('hidden');
      _trackerToastTimer = null;
    }, 4000);
    return;
  }

  // Modo HUD Panel Familiar (index.html)
  let toastContainer = document.getElementById('toastContainer');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toastContainer';
    toastContainer.className = 'fixed top-16 right-3 sm:right-4 z-[11000] flex flex-col gap-2 pointer-events-none max-w-sm w-full';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  const bg = type === 'success' ? 'bg-emerald-50/95 border-emerald-400 text-emerald-900' :
             (type === 'error' || type === true) ? 'bg-rose-50/95 border-rose-400 text-rose-900' :
             type === 'warning' ? 'bg-amber-50/95 border-amber-400 text-amber-900' :
             'bg-[#FAF7F2]/95 border-[#D5C7B3] text-[#2C251E]';

  toast.className = `pointer-events-auto ${bg} border rounded-xl p-3 shadow-2xl backdrop-blur text-xs flex items-center justify-between gap-2.5 transition-all duration-300 transform translate-x-4 opacity-0`;
  toast.innerHTML = `
    <div class="flex-1 min-w-0 font-medium">${escapeHtml(message)}</div>
    <button class="text-[#8A7B6B] hover:text-[#2C251E] p-1 text-xs cursor-pointer" onclick="this.parentElement.remove()">✕</button>
  `;

  toastContainer.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove('translate-x-4', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-x-4');
    setTimeout(() => toast.remove(), 300);
  }, 4500);
}

window.escapeHtml = escapeHtml;
window.escapeJsSingleQuote = escapeJsSingleQuote;
window.hapticFeedback = hapticFeedback;
window.showToast = showToast;
