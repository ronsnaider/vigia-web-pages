/* ==========================================================================
   VIGÍA — UTILIDADES DE FECHA Y HORA OFICIAL ESPAÑA (datetime.js)
   Unifica el parseo UTC y formateo en zona horaria Europe/Madrid.
   ========================================================================== */

function parseUtcDate(isoStr) {
  if (!isoStr) return new Date();
  if (isoStr instanceof Date) return isoStr;
  if (typeof isoStr === 'number') return new Date(isoStr);
  const s = String(isoStr).trim();
  const norm = (s.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(s)) ? s : `${s}Z`;
  const d = new Date(norm);
  return isNaN(d.getTime()) ? new Date(s) : d;
}

function formatMadridTime(isoStr, includeSeconds = false) {
  if (!isoStr) return '--:--';
  try {
    const d = parseUtcDate(isoStr);
    if (isNaN(d.getTime())) return '--:--';
    const opts = {
      timeZone: 'Europe/Madrid',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    };
    if (includeSeconds) opts.second = '2-digit';
    return d.toLocaleTimeString('es-ES', opts);
  } catch (_) {
    return '--:--';
  }
}

function getLocalDateStr(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(d);
    const y = parts.find(p => p.type === 'year')?.value;
    const m = parts.find(p => p.type === 'month')?.value;
    const day = parts.find(p => p.type === 'day')?.value;
    if (y && m && day) return `${y}-${m}-${day}`;
  } catch (_) {}
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatLastSeen(isoStr) {
  const curLang = localStorage.getItem('vigia_lang') || 'es';
  const dict = (typeof VIGIA_APP_I18N !== 'undefined' && VIGIA_APP_I18N[curLang])
    ? VIGIA_APP_I18N[curLang]
    : (typeof VIGIA_APP_I18N !== 'undefined' ? VIGIA_APP_I18N.es : null);
  const strUnknown = dict ? dict.time_unknown : 'Desconocido';
  const strJustNow = dict ? dict.time_just_now : 'Hace unos segundos';
  const strMinAgo = dict ? dict.time_minutes_ago : 'Hace {m} min';

  if (!isoStr) return strUnknown;
  try {
    const d = parseUtcDate(isoStr);
    const now = new Date();
    const diffSec = Math.floor((now - d) / 1000);
    if (diffSec < 60) return strJustNow;
    if (diffSec < 3600) return strMinAgo.replace('{m}', Math.floor(diffSec / 60));
    return formatMadridTime(d, false);
  } catch (_) {
    return isoStr;
  }
}

window.parseUtcDate = parseUtcDate;
window.formatMadridTime = formatMadridTime;
window.getLocalDateStr = getLocalDateStr;
window.formatLastSeen = formatLastSeen;
