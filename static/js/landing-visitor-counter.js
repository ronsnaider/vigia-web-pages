(function () {
  var STORAGE_KEY = 'vigia_landing_visitor_no';
  var CONTAINER_ID = 'vigiaVisitorCounter';

  function formatNumber(n) {
    try {
      return Number(n).toLocaleString('es-ES');
    } catch (_) {
      return String(n);
    }
  }

  function buildCounterNode(visitorNum) {
    var existing = document.getElementById(CONTAINER_ID);
    var el = existing || document.createElement('div');
    el.id = CONTAINER_ID;
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = [
      'display:inline-flex',
      'align-items:center',
      'gap:5px',
      "font-family:'JetBrains Mono',ui-monospace,monospace",
      'font-size:10px',
      'line-height:1.25',
      'letter-spacing:0.02em',
      'color:rgba(148,163,184,0.68)',
      'padding:2px 6px',
      'user-select:none',
      'pointer-events:none',
      'transition:opacity 0.35s ease',
      'opacity:0.9'
    ].join(';');

    el.innerHTML = '';
    var dot = document.createElement('span');
    dot.style.cssText = 'width:5px;height:5px;border-radius:9999px;background:rgba(34,211,238,0.52);flex-shrink:0;';
    var txt = document.createElement('span');
    txt.textContent = 'Eres el visitante nº ' + formatNumber(visitorNum);
    el.appendChild(dot);
    el.appendChild(txt);
    return el;
  }

  function mountCounter(visitorNum) {
    if (!visitorNum || !document.body) return;
    var node = buildCounterNode(visitorNum);
    var hudLeft = document.querySelector('.hud-bottom-left');
    if (hudLeft) {
      if (node.parentElement !== hudLeft) {
        hudLeft.appendChild(node);
      }
      return;
    }

    // Fallback discreto si aún no montó el HUD
    node.style.position = 'fixed';
    node.style.left = '12px';
    node.style.bottom = '4px';
    node.style.zIndex = '25';
    if (!node.parentElement) {
      document.body.appendChild(node);
    }

    if (typeof MutationObserver === 'function') {
      var obs = new MutationObserver(function () {
        var target = document.querySelector('.hud-bottom-left');
        if (target) {
          obs.disconnect();
          var fresh = buildCounterNode(visitorNum);
          target.appendChild(fresh);
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () {
        try { obs.disconnect(); } catch (_) {}
      }, 8000);
    }
  }

  async function initVisitorCounter() {
    try {
      var cached = null;
      try {
        cached = sessionStorage.getItem(STORAGE_KEY);
      } catch (_) {}

      if (cached && /^\d+$/.test(cached) && Number(cached) > 0) {
        mountCounter(Number(cached));
        return;
      }

      var res = await fetch('/api/public/landing-visit', {
        method: 'POST',
        credentials: 'same-origin'
      });
      if (!res || !res.ok) return;
      var data = await res.json();
      var num = data && Number(data.visitor_number);
      if (num > 0) {
        try {
          sessionStorage.setItem(STORAGE_KEY, String(num));
        } catch (_) {}
        mountCounter(num);
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVisitorCounter);
  } else {
    initVisitorCounter();
  }
})();
