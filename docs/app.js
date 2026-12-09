// URL /exec de la Web App d'Apps Script fixada per a tots els veïns
const DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbzeTQCupLzaogreojsKgqzPlKFtAlot_KIRKNLCJRRTC-uJXqp5QUywBWzDTUQhf-a14w/exec';

window.STATE = { token: null, session: null, lang: 'ca', activeNav: 'dashboard', cache: {} };

const ICONS = {
  dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  myflat: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  treasury: '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  meetings: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  works: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  services: '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  admin: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  'trending-down': '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
  'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-up': '<path d="m18 15-6-6-6 6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>'
};

function icon(name, cls = '') {
  const paths = ICONS[name] || '';
  return `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function formatShortDate_(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (isBogusEpochDate_(s)) return '';
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (iso) return `${String(iso[3]).padStart(2, '0')}/${String(iso[2]).padStart(2, '0')}/${iso[1]}`;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+\d{1,2}:\d{2}.*)?$/);
  if (dmy) return `${String(dmy[1]).padStart(2, '0')}/${String(dmy[2]).padStart(2, '0')}/${dmy[3]}`;
  const cleaned = s.replace(/\s*\([^)]*\)\s*$/, '');
  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return s;
}

function getCurrentYearSuffix_(date) {
  const d = date instanceof Date ? date : new Date();
  return String(d.getFullYear()).slice(-2);
}

function getQuotaYearChoices_(avail, date) {
  const d = date instanceof Date ? date : new Date();
  const curYr = getCurrentYearSuffix_(d);
  const choices = new Set([curYr, ...(avail || [])]);
  if (d.getMonth() === 11) {
    choices.add(String(d.getFullYear() + 1).slice(-2));
  }
  return Array.from(choices).filter(Boolean).sort((a, b) => b.localeCompare(a));
}

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  ['btn-theme', 'login-btn-theme'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.innerHTML = icon(isDark ? 'sun' : 'moon');
      btn.setAttribute('aria-pressed', String(isDark));
    }
  });
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('cs_theme', next); } catch (e) {}
}

(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('cs_theme'); } catch (e) {}
  if (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    saved = 'dark';
  }
  applyTheme(saved || 'light');
})();

function applyFontSize(mode) {
  const isLarge = mode === 'large';
  if (isLarge) document.documentElement.setAttribute('data-font', 'large');
  else document.documentElement.removeAttribute('data-font');
  ['btn-font', 'login-btn-font'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.setAttribute('aria-pressed', String(isLarge));
      btn.classList.toggle('btn-primary', isLarge);
    }
  });
}

function toggleFontSize() {
  const isLarge = document.documentElement.getAttribute('data-font') === 'large';
  const next = isLarge ? 'normal' : 'large';
  applyFontSize(next);
  try { localStorage.setItem('cs_font', next); } catch (e) {}
}

(function initFontSize() {
  let saved = null;
  try { saved = localStorage.getItem('cs_font'); } catch (e) {}
  applyFontSize(saved || 'normal');
})();

function getApiUrl() {
  return DEFAULT_API_URL || localStorage.getItem('cs_api_url') || '';
}

function saveApiUrl() {
  const val = document.getElementById('setup-api-url').value.trim();
  if (!val || !val.startsWith('https://script.google.com/')) {
    showToast('URL no vàlida');
    return;
  }
  localStorage.setItem('cs_api_url', val);
  document.getElementById('api-setup-box').classList.add('hidden');
  showToast('URL desada');
}

async function callApi(action, ...args) {
  const url = getApiUrl();
  if (!url) throw new Error('Falta configurar la URL d\'Apps Script.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('OFFLINE');
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 25000) : null;
  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, args }),
      signal: controller ? controller.signal : undefined
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('TIMEOUT');
    throw new Error('NETWORK');
  } finally {
    if (timer) clearTimeout(timer);
  }
  const text = await resp.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(!resp.ok ? `HTTP_${resp.status}` : 'SERVER_INVALID_RESPONSE');
  }
  if (data && data.ok === false && data.error) {
    throw new Error(data.error);
  }
  return data;
}

function saveDataCache_() {
  try {
    localStorage.setItem('cs_data_cache', JSON.stringify(window.STATE.cache));
  } catch (e) {
    try { localStorage.removeItem('cs_data_cache'); } catch (_e) {}
  }
}

function invalidateCaches_(sections, opts) {
  (sections || []).forEach(sec => {
    if (window.STATE.cache) delete window.STATE.cache[sec];
  });
  saveDataCache_();
  if (opts && Array.isArray(opts.refresh)) {
    opts.refresh.forEach(sec => silentRefresh_(sec));
  }
}

function showToast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden', 'toast-ok', 'toast-error');
  if (type === 'ok') el.classList.add('toast-ok');
  else if (type === 'error') el.classList.add('toast-error');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), type === 'error' ? 4500 : 3200);
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}

function safeUrl_(url) {
  const s = String(url || '').trim();
  if (!s) return '#';
  if (/^https?:\/\//i.test(s)) return s;
  return '#';
}

function isBogusEpochDate_(val) {
  return /^Thu Jan 01 1970\b/i.test(String(val || '').trim());
}

function linkifyPhonesHtml_(val, withIcon = false) {
  const s = String(val || '').trim();
  if (!s || isBogusEpochDate_(s)) return '';
  if (/(?:GMT|UTC)[+-]\d{4}/i.test(s)) return escapeHtml(formatShortDate_(s));
  const re = /(?:\+?\d[\d\s().-]{6,}\d)/g;
  let out = '';
  let lastIdx = 0;
  let match;
  while ((match = re.exec(s)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    const nextChar = s.charAt(match.index + raw.length);
    const isDateLike = /^\d{1,2}[-.]\d{1,2}[-.]\d{2,4}$/.test(trimmed) || /^\d{4}[-.]\d{1,2}[-.]\d{1,2}$/.test(trimmed);
    const digits = trimmed.replace(/\D/g, '');
    if (nextChar === ':' || isDateLike || digits.length < 7 || digits.length > 15) continue;
    out += escapeHtml(s.slice(lastIdx, match.index));
    const telHref = (trimmed.startsWith('+') ? '+' : '') + digits;
    out += `<a href="tel:${escapeHtml(telHref)}">${withIcon ? icon('phone') + ' ' : ''}${escapeHtml(trimmed)}</a>`;
    lastIdx = match.index + raw.length;
  }
  out += escapeHtml(s.slice(lastIdx));
  return out;
}

function togglePinVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  if (btn) {
    btn.innerHTML = icon(isPass ? 'eye-off' : 'eye');
    btn.setAttribute('aria-pressed', String(isPass));
  }
}

function openModal(title, htmlBody, isLarge) {
  if (window.STATE && window.STATE.isSyncing) {
    showToast(t('syncing'));
    return;
  }
  window._lastFocusedEl = document.activeElement;
  document.getElementById('modal-title').textContent = title;
  const card = document.querySelector('#modal-backdrop .modal-card');
  if (card) card.classList.toggle('modal-lg', Boolean(isLarge));
  const body = document.getElementById('modal-body');
  body.innerHTML = `<div id="modal-err" class="modal-error hidden" role="alert"></div>` + htmlBody;
  document.getElementById('modal-backdrop').classList.remove('hidden');
  const appView = document.getElementById('app-view');
  if (appView) appView.setAttribute('aria-hidden', 'true');
  const firstField = body.querySelector('input, textarea, select, button');
  if (firstField) {
    setTimeout(() => {
      firstField.focus();
      if (typeof firstField.select === 'function' && (firstField.tagName === 'INPUT' || firstField.tagName === 'TEXTAREA')) {
        firstField.select();
      }
    }, 20);
  }
}

function setModalBusy(busy) {
  const body = document.getElementById('modal-body');
  if (!body) return;
  body.querySelectorAll('button, input, select, textarea').forEach(el => {
    if (busy) {
      el.dataset.wasDisabled = el.disabled ? '1' : '0';
      el.disabled = true;
    } else {
      if (el.dataset.wasDisabled !== '1') el.disabled = false;
    }
  });
  const submitBtn = body.querySelector('button[type="submit"]');
  if (submitBtn) {
    if (busy) {
      submitBtn.dataset.origHtml = submitBtn.innerHTML;
      submitBtn.textContent = t('saving');
    } else if (submitBtn.dataset.origHtml) {
      submitBtn.innerHTML = submitBtn.dataset.origHtml;
    }
  }
}

function showModalError(msg) {
  const box = document.getElementById('modal-err');
  if (box) {
    box.textContent = msg;
    box.classList.remove('hidden');
  } else {
    showToast(msg, 'error');
  }
}

function openConfirmModal(message, onConfirm, isDanger = true) {
  openModal(t('confirmAction'), `
    <p style="margin-top:0;font-size:14px;color:var(--text);">${escapeHtml(message)}</p>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px;">
      <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
      <button type="button" id="m-confirm-yes" class="btn ${isDanger ? 'btn-danger' : 'btn-primary'}">${escapeHtml(isDanger ? t('deleteBtn') : t('confirmAction'))}</button>
    </div>`);
  const yesBtn = document.getElementById('m-confirm-yes');
  if (yesBtn) {
    yesBtn.addEventListener('click', async () => {
      yesBtn.textContent = t('loading');
      setModalBusy(true);
      try {
        await onConfirm();
      } finally {
        if (document.getElementById('m-confirm-yes')) closeModal();
      }
    });
  }
}

function openGeneratedDocModal(title, url, docName) {
  openModal(title || t('docReadyTitle'), `
    <p style="margin-top:0;color:var(--muted);">${escapeHtml(t('docReadyDesc'))}</p>
    ${docName ? `<p style="font-weight:600;margin-bottom:16px;">${escapeHtml(docName)}</p>` : ''}
    <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
      <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
      <a class="btn btn-primary" href="${escapeHtml(url)}" target="_blank" rel="noopener" onclick="setTimeout(closeModal, 150)">${icon('external-link')} ${escapeHtml(t('openDocBtn'))}</a>
    </div>`);
}

function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop.classList.contains('hidden')) return;
  backdrop.classList.add('hidden');
  const card = backdrop.querySelector('.modal-card');
  if (card) card.classList.remove('modal-lg');
  document.getElementById('modal-body').innerHTML = '';
  const appView = document.getElementById('app-view');
  if (appView) appView.removeAttribute('aria-hidden');
  if (window._lastFocusedEl && typeof window._lastFocusedEl.focus === 'function') {
    window._lastFocusedEl.focus();
  }
  window._lastFocusedEl = null;
}

document.addEventListener('keydown', function(e) {
  const backdrop = document.getElementById('modal-backdrop');
  if (!backdrop || backdrop.classList.contains('hidden')) return;
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key === 'Tab') {
    const focusables = Array.from(backdrop.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter(el => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
document.getElementById('modal-backdrop').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

function switchLoginLang(lang) {
  window.STATE.lang = lang;
  document.documentElement.lang = lang;
  document.getElementById('login-lang-ca').classList.toggle('active', lang === 'ca');
  document.getElementById('login-lang-es').classList.toggle('active', lang === 'es');
  document.getElementById('login-lang-ca').setAttribute('aria-pressed', lang === 'ca');
  document.getElementById('login-lang-es').setAttribute('aria-pressed', lang === 'es');
  document.getElementById('lbl-login-title').textContent = t('loginTitle');
  document.getElementById('lbl-login-sub').textContent = t('loginSub');
  document.getElementById('lbl-email').textContent = t('email');
  document.getElementById('lbl-pin').textContent = t('pin');
  document.getElementById('btn-login').textContent = t('loginBtn');
  document.getElementById('btn-send-code').textContent = t('sendCodeBtn');
  const hint = document.getElementById('lbl-login-hint');
  if (hint) hint.textContent = t('loginHint');
  const setupLbl = document.getElementById('lbl-setup-api');
  if (setupLbl) setupLbl.textContent = t('setupApiLabel');
  const setupBtn = document.getElementById('btn-save-api');
  if (setupBtn) setupBtn.textContent = t('saveApiBtn');
}

function setLoginBusy(busy) {
  document.getElementById('btn-login').disabled = busy;
  document.getElementById('btn-send-code').disabled = busy;
}

async function doRequestCode() {
  const email = document.getElementById('login-email').value.trim();
  const msg = document.getElementById('login-msg');
  if (!email) {
    msg.style.color = 'var(--danger)';
    msg.textContent = t('err_EMAIL_EMPTY');
    document.getElementById('login-email').focus();
    return;
  }
  setLoginBusy(true);
  msg.style.color = 'var(--muted)';
  msg.textContent = t('loading');
  try {
    await callApi('requestPinCode', email, window.STATE.lang);
    window._otpRequested = true;
    msg.style.color = 'var(--success)';
    msg.textContent = t('codeSent');
    const pinInp = document.getElementById('login-pin');
    if (pinInp) pinInp.focus();
  } catch (err) {
    msg.style.color = 'var(--danger)';
    msg.textContent = tErr(err.message);
  } finally {
    setLoginBusy(false);
  }
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pin = document.getElementById('login-pin').value.trim();
  const msg = document.getElementById('login-msg');
  setLoginBusy(true);
  msg.style.color = 'var(--muted)';
  msg.textContent = t('loading');
  try {
    const res = await callApi('loginWithPin', email, pin);
    msg.textContent = '';
    window.STATE.token = res.token;
    window.STATE.session = res.session;
    window.STATE.lang = res.session.idioma || 'ca';
    window.STATE.cache = {};
    try {
      localStorage.setItem('cs_email', email);
      localStorage.setItem('cs_sess', JSON.stringify({ token: res.token, session: res.session }));
    } catch (e) {}
    enterApp();
  } catch (err) {
    msg.style.color = 'var(--danger)';
    msg.textContent = tErr(err.message);
  } finally {
    setLoginBusy(false);
  }
}

function doLogout(reasonMsg) {
  stopSyncProgressTimer_();
  window.STATE.isSyncing = false;
  if (window.STATE.token) callApi('logoutSession', window.STATE.token).catch(() => {});
  window.STATE.token = null;
  window.STATE.session = null;
  window.STATE.cache = {};
  window._otpRequested = false;
  try {
    localStorage.removeItem('cs_sess');
    localStorage.removeItem('cs_data_cache');
  } catch (e) {}
  closeModal();
  document.getElementById('app-view').classList.add('hidden');
  document.getElementById('login-view').classList.remove('hidden');
  document.getElementById('login-pin').value = '';
  const msg = document.getElementById('login-msg');
  if (msg) {
    msg.style.color = reasonMsg ? 'var(--warning)' : 'var(--muted)';
    msg.textContent = reasonMsg || '';
  }
}

const VALID_ROUTES = ['dashboard', 'myflat', 'treasury', 'meetings', 'works', 'services', 'admin'];

window.addEventListener('hashchange', function() {
  if (!window.STATE.token) return;
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop && !backdrop.classList.contains('hidden')) {
    closeModal();
    return;
  }
  const h = window.location.hash.replace(/^#/, '');
  if (VALID_ROUTES.includes(h) && h !== window.STATE.activeNav) {
    if (h === 'admin' && !(window.STATE.session && window.STATE.session.isBoard)) return;
    navigate(h, false, true);
  }
});

window.addEventListener('DOMContentLoaded', function() {
  if (!getApiUrl()) {
    document.getElementById('api-setup-box').classList.remove('hidden');
  }
  try {
    const savedEmail = localStorage.getItem('cs_email');
    if (savedEmail) document.getElementById('login-email').value = savedEmail;
    const rawSess = localStorage.getItem('cs_sess');
    if (rawSess) {
      const parsed = JSON.parse(rawSess);
      if (parsed && parsed.token && parsed.session) {
        window.STATE.token = parsed.token;
        window.STATE.session = parsed.session;
        window.STATE.lang = parsed.session.idioma || 'ca';
        const rawCache = localStorage.getItem('cs_data_cache');
        if (rawCache) {
          try { window.STATE.cache = JSON.parse(rawCache) || {}; } catch (e) {}
        }
        enterApp();
      }
    }
  } catch (e) {}
});

function switchAppLang(lang) {
  window.STATE.lang = lang;
  document.documentElement.lang = lang;
  if (window.STATE.session) {
    window.STATE.session.idioma = lang;
    try {
      localStorage.setItem('cs_sess', JSON.stringify({ token: window.STATE.token, session: window.STATE.session }));
    } catch (e) {}
  }
  const caBtn = document.getElementById('app-lang-ca');
  const esBtn = document.getElementById('app-lang-es');
  if (caBtn) { caBtn.classList.toggle('active', lang === 'ca'); caBtn.setAttribute('aria-pressed', String(lang === 'ca')); }
  if (esBtn) { esBtn.classList.toggle('active', lang === 'es'); esBtn.setAttribute('aria-pressed', String(lang === 'es')); }
  document.getElementById('btn-logout').textContent = t('logout');
  callApi('setUserLanguage', window.STATE.token, lang).catch(() => {});
  renderSidebar();
  navigate(window.STATE.activeNav);
}

function getEstimatedSyncMs_() {
  try {
    const raw = Number(localStorage.getItem('cs_sync_avg_ms'));
    if (Number.isFinite(raw) && raw >= 1500 && raw <= 20000) return raw;
  } catch (_e) {}
  return 4500;
}

function recordSyncDuration_(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
  const clamped = Math.min(20000, Math.max(1500, Math.round(elapsedMs)));
  const prev = getEstimatedSyncMs_();
  const next = Math.round(prev * 0.6 + clamped * 0.4);
  try { localStorage.setItem('cs_sync_avg_ms', String(next)); } catch (_e) {}
}

function getSyncProgressPct_() {
  if (!window.STATE || !window.STATE.isSyncing) return 100;
  const start = window.STATE.syncStartAt || Date.now();
  const est = window.STATE.syncEstimatedMs || 4500;
  const ratio = Math.max(0, (Date.now() - start) / est);
  if (ratio <= 0.85) return Math.min(82, Math.max(2, Math.round((ratio / 0.85) * 82)));
  const tail = 82 + 12 * (1 - Math.exp(-(ratio - 0.85) * 2.5));
  return Math.min(94, Math.round(tail));
}

function updateSyncProgressUi_() {
  const pct = getSyncProgressPct_();
  document.querySelectorAll('.sync-progress-pct').forEach(el => {
    el.textContent = `${pct}%`;
  });
  document.querySelectorAll('.sync-progress-fill').forEach(el => {
    el.style.width = `${pct}%`;
  });
  document.querySelectorAll('.sync-progress-track').forEach(el => {
    el.setAttribute('aria-valuenow', String(pct));
  });
}

function stopSyncProgressTimer_() {
  if (window._syncProgressTimer) {
    clearInterval(window._syncProgressTimer);
    window._syncProgressTimer = null;
  }
}

function startSyncProgressTimer_() {
  stopSyncProgressTimer_();
  window.STATE.syncStartAt = Date.now();
  window.STATE.syncEstimatedMs = getEstimatedSyncMs_();
  updateSyncProgressUi_();
  window._syncProgressTimer = setInterval(() => {
    if (!window.STATE || !window.STATE.isSyncing) {
      stopSyncProgressTimer_();
      return;
    }
    updateSyncProgressUi_();
  }, 120);
}

async function enterApp() {
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  const s = window.STATE.session;
  document.documentElement.lang = window.STATE.lang;
  document.getElementById('user-badge').textContent = `${s.pis || ''} · ${s.nom} (${tVal(s.rol)})`;
  const caBtn = document.getElementById('app-lang-ca');
  const esBtn = document.getElementById('app-lang-es');
  if (caBtn) { caBtn.classList.toggle('active', window.STATE.lang === 'ca'); caBtn.setAttribute('aria-pressed', String(window.STATE.lang === 'ca')); }
  if (esBtn) { esBtn.classList.toggle('active', window.STATE.lang === 'es'); esBtn.setAttribute('aria-pressed', String(window.STATE.lang === 'es')); }
  document.getElementById('btn-logout').textContent = t('logout');

  const initHash = window.location.hash.replace(/^#/, '');
  let startNav = VALID_ROUTES.includes(initHash) ? initHash : 'dashboard';
  if (startNav === 'admin' && !s.isBoard) startNav = 'dashboard';
  window.STATE.activeNav = startNav;
  window.STATE.isSyncing = true;
  startSyncProgressTimer_();
  renderSidebar();

  if (window.STATE.cache && window.STATE.cache[startNav]) {
    renderSectionFromCache_(startNav, window.STATE.cache[startNav]);
  } else {
    const pct = getSyncProgressPct_();
    document.getElementById('main-content').innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <div style="font-weight:600;">${t('loadingFirstTime')}</div>
          <span class="sync-progress-pct" style="font-size:12px;font-weight:600;color:var(--muted);">${pct}%</span>
        </div>
        <div class="sync-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <div class="sync-progress-fill" style="width:${pct}%;"></div>
        </div>
      </div>`;
  }

  try {
    const all = await callApi('bootstrapAll', window.STATE.token);
    recordSyncDuration_(Date.now() - (window.STATE.syncStartAt || Date.now()));
    stopSyncProgressTimer_();
    window.STATE.isSyncing = false;
    window.STATE.lastSyncAt = new Date();
    window.STATE.cache = {
      dashboard: all.dashboard,
      myflat: all.myflat,
      treasury: all.treasury,
      currentQuotas: all.treasury ? { year: all.treasury.quotaYear, quotas: all.treasury.quotas } : null,
      meetings: all.meetings,
      works: all.works,
      services: all.services,
      admin: all.admin
    };
    try { localStorage.setItem('cs_data_cache', JSON.stringify(window.STATE.cache)); } catch (e) {}
    const activeEl = document.activeElement;
    const preserveId = (activeEl && activeEl.id && activeEl.closest && activeEl.closest('#main-content') && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT')) ? activeEl.id : null;
    const selStart = preserveId && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
    const selEnd = preserveId && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;
    const cur = window.STATE.activeNav;
    if (window.STATE.cache[cur]) renderSectionFromCache_(cur, window.STATE.cache[cur]);
    if (preserveId) {
      const restored = document.getElementById(preserveId);
      if (restored && typeof restored.focus === 'function') {
        restored.focus({ preventScroll: true });
        if (selStart !== null && typeof restored.setSelectionRange === 'function') {
          try { restored.setSelectionRange(selStart, selEnd); } catch (_e) {}
        }
      }
    }
  } catch (err) {
    stopSyncProgressTimer_();
    window.STATE.isSyncing = false;
    applySyncReadOnlyState_();
    onGasError(err);
  }
}

function renderSidebar() {
  const s = window.STATE.session;
  const items = [
    { id: 'dashboard', icon: icon('dashboard'), label: t('navDashboard') },
    { id: 'myflat', icon: icon('myflat'), label: t('navMyFlat') },
    { id: 'treasury', icon: icon('treasury'), label: t('navTreasury') },
    { id: 'meetings', icon: icon('meetings'), label: t('navMeetings') },
    { id: 'works', icon: icon('works'), label: t('navWorks') },
    { id: 'services', icon: icon('services'), label: t('navServices') }
  ];
  if (s && s.isBoard) items.push({ id: 'admin', icon: icon('admin'), label: t('navAdmin') });
  document.getElementById('sidebar-nav').innerHTML = items.map(it => {
    const active = window.STATE.activeNav === it.id;
    return `<button type="button" class="nav-btn ${active ? 'active' : ''}" data-nav="${it.id}" ${active ? 'aria-current="page"' : ''} onclick="navigate('${it.id}')">${it.icon} ${escapeHtml(it.label)}</button>`;
  }).join('');
}

function updateSidebarActive_(id) {
  const nav = document.getElementById('sidebar-nav');
  if (!nav || !nav.children.length) {
    renderSidebar();
    return;
  }
  nav.querySelectorAll('.nav-btn[data-nav]').forEach(btn => {
    const active = btn.getAttribute('data-nav') === id;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function navigate(id, force, fromHash) {
  window.STATE.activeNav = id;
  if (!fromHash && window.location.hash !== '#' + id) {
    try { history.pushState(null, '', '#' + id); } catch (e) { window.location.hash = id; }
  }
  updateSidebarActive_(id);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const main = document.getElementById('main-content');
  if (!force && window.STATE.cache[id]) {
    renderSectionFromCache_(id, window.STATE.cache[id]);
    if (main) main.focus({ preventScroll: true });
    return;
  }
  main.innerHTML = `<div class="card" data-loading-skeleton="1"><div style="font-weight:600;">${t('loading')}</div><div class="loading-bar"><div></div></div></div>`;
  if (id === 'dashboard') loadDashboard();
  else if (id === 'myflat') loadMyFlat();
  else if (id === 'treasury') loadTreasury(getCurrentYearSuffix_());
  else if (id === 'meetings') loadMeetings();
  else if (id === 'works') loadWorks();
  else if (id === 'services') loadServices();
  else if (id === 'admin') loadAdmin();
}

async function forceRefreshTab(btn) {
  if (window.STATE.isSyncing) return;
  const id = window.STATE.activeNav;
  if (btn) {
    btn.disabled = true;
    btn.dataset.origHtml = btn.innerHTML;
    btn.textContent = t('loading');
  }
  delete window.STATE.cache[id];
  try {
    await callApi('clearDriveCache', window.STATE.token);
    navigate(id, true);
  } catch (err) {
    if (btn) {
      btn.disabled = false;
      if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
    }
    onGasError(err);
  }
}

function isReadOnlyNavControl_(el) {
  if (!el || el.tagName !== 'BUTTON') return false;
  if (el.getAttribute('role') === 'tab' || el.classList.contains('pill-btn')) return true;
  const onclick = el.getAttribute('onclick') || '';
  return onclick.includes('navigate(') ||
    onclick.includes('focusWorkFromPoint(') ||
    onclick.includes('focusMeeting(') ||
    onclick.includes('toggleAllServices(') ||
    onclick.includes('clearAllTreasuryFilters(') ||
    onclick.includes('toggleTreasuryMonthFilter(') ||
    onclick.includes('window._trCatFilter=null') ||
    onclick.includes('window._trQuotasAllMonths') ||
    onclick.includes('window._pinBannerDismissed');
}

function applySyncReadOnlyState_() {
  const main = document.getElementById('main-content');
  if (!main) return;
  const syncing = Boolean(window.STATE && window.STATE.isSyncing);
  if (syncing) {
    main.setAttribute('aria-busy', 'true');
  } else {
    main.removeAttribute('aria-busy');
  }
  const syncMsg = typeof t === 'function' ? t('syncing') : '';
  const targets = main.querySelectorAll('form input, form select, form textarea, form button, button, select[onchange*="quickUpdate"], select[onchange*="changeRole"]');
  targets.forEach(el => {
    if (isReadOnlyNavControl_(el)) return;
    if (syncing) {
      if (!el.dataset.syncDisabled) {
        el.dataset.syncDisabled = '1';
        el.dataset.wasDisabled = el.disabled ? '1' : '0';
        if (!el.getAttribute('title') && syncMsg) {
          el.dataset.syncTitle = '1';
          el.setAttribute('title', syncMsg);
        }
      }
      el.disabled = true;
    } else if (el.dataset.syncDisabled === '1') {
      if (el.dataset.wasDisabled !== '1') el.disabled = false;
      if (el.dataset.syncTitle === '1') {
        el.removeAttribute('title');
        delete el.dataset.syncTitle;
      }
      delete el.dataset.syncDisabled;
      delete el.dataset.wasDisabled;
    }
  });
  if (!syncing) {
    const syncStatus = main.querySelector('.sync-status');
    if (syncStatus && syncStatus.querySelector('.is-syncing')) {
      syncStatus.remove();
    }
    const syncNotice = main.querySelector('.sync-notice');
    if (syncNotice) syncNotice.remove();
  }
}

function renderSectionFromCache_(id, res) {
  if (id === 'dashboard') renderDashboard_(res);
  else if (id === 'myflat') renderMyFlat_(res);
  else if (id === 'treasury') renderTreasury_(res);
  else if (id === 'meetings') renderMeetings_(res);
  else if (id === 'works') renderWorks_(res);
  else if (id === 'services') renderServices_(res);
  else if (id === 'admin') renderAdmin_(res);
  applySyncReadOnlyState_();
}

function toolbarHtml_(title) {
  const pct = window.STATE.isSyncing ? getSyncProgressPct_() : 100;
  const syncHtml = window.STATE.isSyncing
    ? `<span class="sync-status"><span class="sync-dot is-syncing"></span> ${escapeHtml(t('syncing'))} <strong class="sync-progress-pct">${pct}%</strong></span>`
    : (window.STATE.lastSyncAt ? `<span class="sync-status"><span class="sync-dot"></span> ${escapeHtml(t('syncedNow'))}</span>` : '');
  const noticeHtml = window.STATE.isSyncing
    ? `<div class="sync-notice" role="status" aria-live="polite">
        <div class="sync-notice-row">
          <span class="sync-dot is-syncing" aria-hidden="true"></span>
          <span style="flex:1;">${escapeHtml(t('syncReadOnlyNotice'))}</span>
          <strong class="sync-progress-pct">${pct}%</strong>
        </div>
        <div class="sync-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${escapeHtml(t('syncing'))}">
          <div class="sync-progress-fill" style="width:${pct}%;"></div>
        </div>
      </div>`
    : '';
  return `<div class="section-toolbar"><h2 style="margin:0;font-size:18px;">${escapeHtml(title)}</h2><div class="toolbar-actions">${syncHtml}<button type="button" class="btn btn-sm" onclick="forceRefreshTab(this)">${icon('refresh')} ${t('refresh')}</button></div></div>${noticeHtml}`;
}

function onGasError(err, opts) {
  const raw = (err && err.message) ? err.message : String(err || 'Error');
  if (raw.includes('SESSION_EXPIRED') || raw.includes('UNAUTHORIZED')) {
    doLogout(tErr(raw));
    return;
  }
  const msg = tErr(raw);
  const main = document.getElementById('main-content');
  const hasSkeleton = main && main.querySelector('[data-loading-skeleton="1"], .loading-bar');
  if (main && !hasSkeleton && !(opts && opts.replaceMain)) {
    showToast(msg, 'error');
    return;
  }
  if (main) {
    main.innerHTML = `<div class="card" role="alert" style="border-color:var(--danger);color:var(--danger);">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">${icon('alert-circle')} <strong>Error:</strong> ${escapeHtml(msg)}</div>
      <button type="button" class="btn btn-sm" onclick="navigate('${escapeHtml(window.STATE.activeNav || 'dashboard')}', true)">${icon('refresh')} ${escapeHtml(t('retry'))}</button>
    </div>`;
  }
}

