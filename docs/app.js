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
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (dmy) return s;
  const d = new Date(s);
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
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, args })
  });
  const data = await resp.json();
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

function togglePinVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  if (btn) btn.innerHTML = icon(isPass ? 'eye-off' : 'eye');
}

function openModal(title, htmlBody, isLarge) {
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
      closeModal();
      await onConfirm();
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
  document.getElementById('app-lang-ca').classList.toggle('active', lang === 'ca');
  document.getElementById('app-lang-es').classList.toggle('active', lang === 'es');
  document.getElementById('btn-logout').textContent = t('logout');
  callApi('setUserLanguage', window.STATE.token, lang).catch(() => {});
  renderSidebar();
  navigate(window.STATE.activeNav);
}

async function enterApp() {
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  const s = window.STATE.session;
  document.documentElement.lang = window.STATE.lang;
  document.getElementById('user-badge').textContent = `${s.pis || ''} · ${s.nom} (${tVal(s.rol)})`;
  document.getElementById('app-lang-ca').classList.toggle('active', window.STATE.lang === 'ca');
  document.getElementById('app-lang-es').classList.toggle('active', window.STATE.lang === 'es');
  document.getElementById('btn-logout').textContent = t('logout');

  const initHash = window.location.hash.replace(/^#/, '');
  let startNav = VALID_ROUTES.includes(initHash) ? initHash : 'dashboard';
  if (startNav === 'admin' && !s.isBoard) startNav = 'dashboard';
  window.STATE.activeNav = startNav;
  window.STATE.isSyncing = true;
  renderSidebar();

  if (window.STATE.cache && window.STATE.cache[startNav]) {
    renderSectionFromCache_(startNav, window.STATE.cache[startNav]);
  } else {
    document.getElementById('main-content').innerHTML = `
      <div class="card">
        <div style="font-weight:600;">${t('loadingFirstTime')}</div>
        <div class="loading-bar"><div></div></div>
      </div>`;
  }

  try {
    const all = await callApi('bootstrapAll', window.STATE.token);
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
    const cur = window.STATE.activeNav;
    if (window.STATE.cache[cur]) renderSectionFromCache_(cur, window.STATE.cache[cur]);
  } catch (err) {
    window.STATE.isSyncing = false;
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
    return `<button type="button" class="nav-btn ${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''} onclick="navigate('${it.id}')">${it.icon} ${escapeHtml(it.label)}</button>`;
  }).join('');
}

function navigate(id, force, fromHash) {
  window.STATE.activeNav = id;
  if (!fromHash && window.location.hash !== '#' + id) {
    try { history.pushState(null, '', '#' + id); } catch (e) { window.location.hash = id; }
  }
  renderSidebar();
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

async function forceRefreshTab() {
  const id = window.STATE.activeNav;
  delete window.STATE.cache[id];
  try {
    await callApi('clearDriveCache', window.STATE.token);
    navigate(id, true);
  } catch (err) {
    onGasError(err);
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
}

function toolbarHtml_(title) {
  const syncHtml = window.STATE.isSyncing
    ? `<span class="sync-status"><span class="sync-dot is-syncing"></span> ${escapeHtml(t('syncing'))}</span>`
    : (window.STATE.lastSyncAt ? `<span class="sync-status"><span class="sync-dot"></span> ${escapeHtml(t('syncedNow'))}</span>` : '');
  return `<div class="section-toolbar"><h2 style="margin:0;font-size:18px;">${escapeHtml(title)}</h2><div class="toolbar-actions">${syncHtml}<button type="button" class="btn btn-sm" onclick="forceRefreshTab()">${icon('refresh')} ${t('refresh')}</button></div></div>`;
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

async function loadDashboard() {
  try {
    const res = await callApi('getDashboardData', window.STATE.token);
    window.STATE.cache.dashboard = res;
    saveDataCache_();
    renderDashboard_(res);
  } catch (err) { onGasError(err); }
}

function renderDashboard_(res) {
  const s = window.STATE.session || {};
  const tr = window.STATE.cache.treasury || {};
  const mt = window.STATE.cache.meetings || {};
  const wk = window.STATE.cache.works || {};
  const sv = window.STATE.cache.services || {};

  // Càlcul econòmic de l'any més recent disponible
  const movs = tr.movements || [];
  let curYear = '';
  movs.forEach(m => {
    const p = parseDateDMY_(m.data);
    if (p && p.y && (!curYear || p.y > curYear)) curYear = p.y;
  });
  let yIn = 0, yOut = 0;
  movs.forEach(m => {
    const p = parseDateDMY_(m.data);
    if (!curYear || (p && p.y === curYear)) {
      const v = Number(m.import) || 0;
      if (v >= 0) yIn += v; else yOut += Math.abs(v);
    }
  });
  const ySup = yIn - yOut;

  // Última convocatòria i acta (prioritzant data YYYY-MM-DD i excloent annexos)
  const pickLatestDoc = (arr) => {
    const dated = (arr || []).filter(f => /^\d{4}-\d{2}/.test(f.name) && !/^an(n)?ex/i.test(f.name));
    const pool = dated.length > 0 ? dated : (arr || []);
    return pool.slice().sort((a, b) => {
      const da = (a.name.match(/^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2})/) || ['', ''])[1];
      const db = (b.name.match(/^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2})/) || ['', ''])[1];
      if (db !== da) return db.localeCompare(da);
      const aPdf = a.name.toLowerCase().endsWith('.pdf') ? 1 : 0;
      const bPdf = b.name.toLowerCase().endsWith('.pdf') ? 1 : 0;
      if (bPdf !== aPdf) return bPdf - aPdf;
      return b.name.localeCompare(a.name);
    })[0];
  };
  const lastConv = res.latestConvDoc || pickLatestDoc(mt.convocatories);
  const lastActa = res.latestActaDoc || pickLatestDoc(mt.actes);

  // Obres actives
  const activeWorks = (wk.works || []).filter(w => !['Pagat', 'Finalitzat'].includes(w.estat));

  // Alertes per a la Junta
  const alerts = [];
  if (s.isBoard) {
    const isEs = window.STATE.lang === 'es';
    if (res.bank.pendingReview > 0) {
      alerts.push(`<a class="alert-item" href="#" onclick="event.preventDefault(); window._trTab='MOVS'; window._trYear='ALL'; window._trCatFilter=null; window._trFilter='PEND'; navigate('treasury');"><span class="alert-item-left"><span class="alert-item-icon">${icon('alert')}</span><span>${isEs ? `Tienes <strong>${res.bank.pendingReview}</strong> movimientos bancarios pendientes de revisar` : `Tens <strong>${res.bank.pendingReview}</strong> moviments bancaris pendents de revisar`}</span></span><span class="alert-item-chevron">${icon('chevron-right')}</span></a>`);
    }
    const insRen = (sv.configItems || []).find(c => c.clau === 'Data_Renovacio');
    if (insRen && !insRen.valor) {
      alerts.push(`<a class="alert-item" href="#" onclick="event.preventDefault(); navigate('services');"><span class="alert-item-left"><span class="alert-item-icon">${icon('calendar')}</span><span>${isEs ? 'Falta indicar la fecha de renovación del seguro en Servicios' : 'Falta indicar la data de renovació de l\'assegurança a Serveis'}</span></span><span class="alert-item-chevron">${icon('chevron-right')}</span></a>`);
    }
    const propVeins = (res.topics || []).filter(tp => tp.prioritat === 'Proposta veí');
    if (propVeins.length > 0) {
      alerts.push(`<a class="alert-item" href="#" onclick="event.preventDefault(); navigate('meetings');"><span class="alert-item-left"><span class="alert-item-icon">${icon('message')}</span><span>${isEs ? `Hay <strong>${propVeins.length}</strong> propuestas nuevas de vecinos en Reuniones` : `Hi ha <strong>${propVeins.length}</strong> propostes noves de veïns a Reunions`}</span></span><span class="alert-item-chevron">${icon('chevron-right')}</span></a>`);
    }
  }

  // Avisos de derrames actives o planificades visibles per a tots els veïns
  const myPisDash = String(s.pis || '').trim().toLowerCase();
  const visibleDerrames = (tr.derrames || []).filter(d => d.estat === 'Activa' || d.estat === 'Planificada');
  visibleDerrames.forEach(d => {
    const myPay = (d.pagaments || []).find(p => formatPis_(p.pis).toLowerCase() === myPisDash);
    if (myPay && (myPay.estat === 'Pendent' || myPay.estat === 'Parcial')) {
      const rest = Math.max(0, (myPay.importAssignat || 0) - (myPay.importPagat || 0));
      const dueTxt = d.dataLimit ? ` · ${t('derramaDueDate')}: ${formatDateShort_(d.dataLimit)}` : '';
      const statusTag = d.estat === 'Planificada' ? ` (${t('derramaPlannedNotice')})` : '';
      alerts.push(`<a class="alert-item" href="#" onclick="event.preventDefault(); window._trTab='DERRAMES'; window._trDerramaId='${escapeHtml(d.idDerrama)}'; navigate('treasury');"><span class="alert-item-left"><span class="alert-item-icon">${icon('alert')}</span><span><strong>${escapeHtml(d.titol)}</strong>${escapeHtml(statusTag)}: <strong>${escapeHtml(formatEur(rest))}</strong>${escapeHtml(dueTxt)}</span></span><span class="alert-item-chevron">${icon('chevron-right')}</span></a>`);
    }
  });

  const showPinBanner = (window._otpRequested || s.hasPin === false) && !window._pinBannerDismissed;

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navDashboard'))}

    ${showPinBanner ? `
      <div class="card pin-banner" role="region" aria-label="${escapeHtml(t('setPinBannerTitle'))}">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span class="card-title-icon">${icon('lock')}</span>
          <div>
            <div style="font-weight:700;">${escapeHtml(t('setPinBannerTitle'))}</div>
            <div style="font-size:12px;opacity:0.9;">${escapeHtml(t('setPinBannerDesc'))}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="btn btn-sm btn-primary" onclick="navigate('myflat')">${escapeHtml(t('goToMyFlat'))}</button>
          <button type="button" class="btn btn-sm" onclick="window._pinBannerDismissed=true; this.closest('.pin-banner').remove();" aria-label="${escapeHtml(t('cancel'))}">✕</button>
        </div>
      </div>` : ''}

    ${alerts.length > 0 ? `<div class="card alerts-card"><h3 class="alerts-title">${icon('bell')} ${t('alertsTitle')}</h3><div class="alert-list">${alerts.join('')}</div></div>` : ''}

    <div class="grid-kpi">
      <div class="card kpi-card" role="button" tabindex="0" onclick="navigate('treasury')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate('treasury');}">
        <div class="kpi-head">
          <div class="kpi-label">${t('bankBalance')}</div>
          <span class="kpi-icon">${icon('treasury')}</span>
        </div>
        <div class="kpi-val">${escapeHtml(formatEur(res.bank.saldo))}</div>
        <div class="kpi-sub">${escapeHtml(formatShortDate_(res.bank.lastDate))}</div>
      </div>
      <div class="card kpi-card" role="button" tabindex="0" onclick="navigate('treasury')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate('treasury');}">
        <div class="kpi-head">
          <div class="kpi-label">${t('incomes')} ${curYear || ''}</div>
          <span class="kpi-icon is-ok">${icon('trending-up')}</span>
        </div>
        <div class="kpi-val" style="color:var(--success);">+${escapeHtml(formatEur(yIn))}</div>
      </div>
      <div class="card kpi-card" role="button" tabindex="0" onclick="navigate('treasury')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate('treasury');}">
        <div class="kpi-head">
          <div class="kpi-label">${t('expenses')} ${curYear || ''}</div>
          <span class="kpi-icon is-danger">${icon('trending-down')}</span>
        </div>
        <div class="kpi-val" style="color:var(--danger);">-${escapeHtml(formatEur(yOut))}</div>
      </div>
      <div class="card kpi-card" role="button" tabindex="0" onclick="navigate('treasury')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate('treasury');}">
        <div class="kpi-head">
          <div class="kpi-label">${ySup >= 0 ? t('surplus') : t('deficit')} ${curYear || ''}</div>
          <span class="kpi-icon ${ySup >= 0 ? 'is-ok' : 'is-danger'}">${icon('scale')}</span>
        </div>
        <div class="kpi-val" style="color:${ySup >= 0 ? 'var(--success)' : 'var(--danger)'};">${ySup >= 0 ? '+' : ''}${escapeHtml(formatEur(ySup))}</div>
      </div>
    </div>

    <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:12px;">
        <span class="card-title-icon" style="width:40px;height:40px;border-radius:12px;">${icon('myflat')}</span>
        <div>
          <div class="kpi-label" style="margin-bottom:2px;">${t('navMyFlat')}</div>
          <div style="font-size:16px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>${escapeHtml(s.pis || '')} · ${escapeHtml(s.nom || '')}</span>
            ${(() => {
              const myPis = String(s.pis || '').trim().toLowerCase();
              const cq = window.STATE.cache.currentQuotas || { year: tr.quotaYear, quotas: tr.quotas };
              const myQuota = (cq.quotas || []).find(q => formatPis_(q.pis).toLowerCase() === myPis);
              if (!myQuota) return '';
              const curQ = Math.floor(new Date().getMonth() / 3);
              const qIdxs = [0, 3, 6, 9].slice(0, curQ + 1);
              const unpaid = qIdxs.filter(i => !myQuota.months[i] || myQuota.months[i].val === '').length;
              return unpaid === 0
                ? `<span class="badge badge-ok">${icon('check-circle')} ${escapeHtml(t('flatUpToDate'))} (20${escapeHtml(cq.year || getCurrentYearSuffix_())})</span>`
                : `<span class="badge badge-warn">${icon('alert-circle')} ${unpaid} ${escapeHtml(t('flatPendingQuotas'))}</span>`;
            })()}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" onclick="navigate('myflat')">${t('myFlatBtn')}</button>
        <button type="button" class="btn btn-sm btn-primary" onclick="generateMyCert(this)">${icon('file')} ${t('downloadCert')}</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;">
      <div class="card" style="margin-bottom:0;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 class="card-title-row" style="margin:0;"><span class="card-title-icon">${icon('meetings')}</span> ${t('meetingsCleanTitle')}</h3>
          <button type="button" class="btn btn-sm" onclick="navigate('meetings')">${t('viewAllInMeetings')}</button>
        </div>
        ${res.latestActa && res.latestActa.stats && res.latestActa.stats.total > 0 ? `
          <div style="margin-bottom:12px;">
            <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">${t('complianceRate')} (${escapeHtml(formatShortDate_(res.latestActa.data))}):</div>
            <div class="progress-wrap">
              <div class="progress-track" role="progressbar" aria-valuenow="${res.latestActa.stats.percentatge}" aria-valuemin="0" aria-valuemax="100" aria-label="${t('complianceRate')}">
                <div class="progress-fill ${res.latestActa.stats.percentatge === 100 ? 'is-complete' : ''}" style="width:${res.latestActa.stats.percentatge}%;"></div>
              </div>
              <span class="progress-label">${res.latestActa.stats.fets}/${res.latestActa.stats.total} (${res.latestActa.stats.percentatge}%)</span>
            </div>
          </div>
          ${(res.latestActa.pendingItems || []).length > 0 ? `
            <div style="margin-bottom:10px;">
              <div style="font-size:12px;font-weight:600;color:var(--warning);margin-bottom:4px;display:flex;align-items:center;gap:6px;">${icon('alert-circle')} ${escapeHtml(t('pendingItemsTitle'))} (${res.latestActa.pendingItems.length})</div>
              <ul style="margin:0;padding-left:18px;font-size:13px;">
                ${res.latestActa.pendingItems.slice(0, 5).map(it => `<li>${escapeHtml(it.titol)}</li>`).join('')}
              </ul>
            </div>` : ''}
          ${(res.latestActa.doneItems || []).length > 0 ? `
            <div style="margin-bottom:10px;">
              <div style="font-size:12px;font-weight:600;color:var(--success);margin-bottom:4px;display:flex;align-items:center;gap:6px;">${icon('check-circle')} ${escapeHtml(t('doneItemsTitle'))} (${res.latestActa.doneItems.length})</div>
              <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--muted);">
                ${res.latestActa.doneItems.slice(0, 4).map(it => `<li>${escapeHtml(it.titol)}</li>`).join('')}
              </ul>
            </div>` : ''}` : ''}
        <div class="doc-list" style="margin-bottom:0;">
          ${lastConv ? `<a class="doc-link" href="${lastConv.url}" target="_blank" rel="noopener"><span><span class="doc-link-meta">${escapeHtml(t('lastConv'))}</span><br><strong>${escapeHtml(lastConv.name)}</strong></span>${icon('external-link')}</a>` : ''}
          ${lastActa ? `<a class="doc-link" href="${lastActa.url}" target="_blank" rel="noopener"><span><span class="doc-link-meta">${escapeHtml(t('lastActa'))}</span><br><strong>${escapeHtml(lastActa.name)}</strong></span>${icon('external-link')}</a>` : ''}
        </div>
      </div>

      <div class="card kpi-card" style="margin-bottom:0;" role="button" tabindex="0" onclick="navigate('works')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();navigate('works');}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <h3 class="card-title-row" style="margin:0;"><span class="card-title-icon">${icon('works')}</span> ${t('activeWorks')} (${activeWorks.length})</h3>
          <span style="color:var(--muted);">${icon('chevron-right')}</span>
        </div>
        ${activeWorks.length === 0 ? `<p style="color:var(--muted);margin:0;">${t('noActiveWorks')}</p>` : `<div class="doc-list" style="margin-bottom:0;">${activeWorks.slice(0, 4).map(w => `<div class="doc-link" style="cursor:pointer;"><span>${escapeHtml(w.titol)}</span><span class="badge">${escapeHtml(tVal(w.estat))}</span></div>`).join('')}</div>`}
      </div>
    </div>

    <div class="card" style="margin-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <h3 style="margin:0;">${t('openTopics')} (${res.openTopicsCount})</h3>
        <button type="button" class="btn btn-sm" onclick="modalNewTopic()">${icon('plus')} ${escapeHtml(t('proposeTopic'))}</button>
      </div>
      ${res.topics.length === 0 ? '<p style="color:var(--muted);">—</p>' : `<div class="table-wrap"><table><thead><tr><th>${t('colTitle')}</th><th>${t('colStatus')}</th><th>${t('colPriority')}</th>${s.isBoard ? `<th>${t('colActions')}</th>` : ''}</tr></thead><tbody>${res.topics.map(tp => `<tr><td><strong>${escapeHtml(tp.titol)}</strong>${tp.detall ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(tp.detall)}</div>` : ''}</td><td><span class="badge">${escapeHtml(tVal(tp.estat))}</span></td><td>${escapeHtml(tVal(tp.prioritat))}</td>${s.isBoard ? `<td style="white-space:nowrap;"><button type="button" class="btn btn-sm btn-icon" data-tid="${escapeHtml(tp.id || tp.rowNumber)}" onclick="modalEditTopic(this.dataset.tid, 'dashboard')" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button> <button type="button" class="btn btn-sm btn-icon" data-tid="${escapeHtml(tp.id || tp.rowNumber)}" onclick="runDeleteTopic(this.dataset.tid, 'dashboard')" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`}
    </div>

    <div class="card">
      <h3 class="card-title-row"><span class="card-title-icon">${icon('file')}</span> ${t('normativeAndServicesTitle')}</h3>
      <div class="doc-list">
        ${(() => {
          const reg = res.reglament || (mt.altresDocs || []).find(f => /reglamen/i.test(f.name));
          return reg ? `<a class="doc-link" href="${reg.url}" target="_blank" rel="noopener"><span><span class="doc-link-meta">${escapeHtml(t('internalRulesLabel'))}</span><br><strong>${escapeHtml(reg.name)}</strong></span>${icon('external-link')}</a>` : '';
        })()}
        ${res.comunicats.map(c => `<a class="doc-link" href="${c.url}" target="_blank" rel="noopener"><span><span class="doc-link-meta">${escapeHtml(t('recentNotices'))} (${escapeHtml(formatShortDate_(c.updated))})</span><br><strong>${escapeHtml(c.name)}</strong></span>${icon('external-link')}</a>`).join('')}
      </div>
      <p class="badge badge-ok" style="margin:0;display:inline-flex;align-items:center;gap:6px;">${icon('sparkles')} ${t('cleaningNote')}</p>
    </div>

    ${(() => {
      const items = sv.configItems || [];
      const findVal = (secRe, keyRe) => {
        const it = items.find(c => secRe.test(c.seccio || '') && keyRe.test(c.clau || ''));
        return it ? String(it.valor || '').trim() : '';
      };
      const insComp = findVal(/asseguran/i, /companyia/i);
      const insTel = findVal(/asseguran/i, /tel/i);
      const cleanEmp = findVal(/neteja/i, /empresa/i);
      const cleanTel = findVal(/neteja/i, /tel/i);
      if (!insComp && !insTel && !cleanEmp && !cleanTel) return '';
      return `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <h3 class="card-title-row" style="margin:0;"><span class="card-title-icon">${icon('phone')}</span> ${escapeHtml(t('usefulPhonesTitle'))}</h3>
            <button type="button" class="btn btn-sm" onclick="navigate('services')">${escapeHtml(t('viewServicesBtn'))}</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
            ${(insComp || insTel) ? `<div class="point-card" style="padding:10px 14px;"><div class="kpi-label">${escapeHtml(t('insuranceTitle'))}</div><div><strong>${escapeHtml(insComp || '—')}</strong>${insTel ? ` · <a href="tel:${escapeHtml(insTel)}">${escapeHtml(insTel)}</a>` : ''}</div></div>` : ''}
            ${(cleanEmp || cleanTel) ? `<div class="point-card" style="padding:10px 14px;"><div class="kpi-label">${escapeHtml(t('cleaningTitle'))}</div><div><strong>${escapeHtml(cleanEmp || '—')}</strong>${cleanTel ? ` · <a href="tel:${escapeHtml(cleanTel)}">${escapeHtml(cleanTel)}</a>` : ''}</div></div>` : ''}
          </div>
        </div>`;
    })()}`;
}

async function loadMyFlat() {
  try {
    const res = await callApi('getMyProfile', window.STATE.token);
    window.STATE.cache.myflat = res;
    saveDataCache_();
    renderMyFlat_(res);
  } catch (err) { onGasError(err); }
}

function renderMyFlat_(res) {
  const o = res.owner, r = res.resident;
  const tr = window.STATE.cache.treasury || {};
  const cq = window.STATE.cache.currentQuotas || { year: tr.quotaYear, quotas: tr.quotas };
  const myQuota = (cq.quotas || []).find(q => formatPis_(q.pis).toLowerCase() === String(o.pis || '').trim().toLowerCase());
  const myPisNorm = formatPis_(o.pis).toLowerCase();
  const myDerrames = (tr.derrames || [])
    .map(d => ({
      derrama: d,
      pay: (d.pagaments || []).find(p => formatPis_(p.pis).toLowerCase() === myPisNorm)
    }))
    .filter(x => x.pay);
  const qDefs = [
    { label: 'T1', idx: 0 },
    { label: 'T2', idx: 3 },
    { label: 'T3', idx: 6 },
    { label: 'T4', idx: 9 }
  ];

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navMyFlat'))}
    ${myQuota ? `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h3 style="margin:0;">${escapeHtml(t('myQuotasTitle'))} (20${escapeHtml(cq.year || getCurrentYearSuffix_())})</h3>
          <span class="badge badge-ok">Total: ${escapeHtml(myQuota.total || '0')} €</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:10px;">
          ${qDefs.map(d => {
            const m = myQuota.months[d.idx] || { val: '' };
            const v = m.val || '';
            return `<div style="padding:10px;border-radius:10px;background:var(--surface-low);border:1px solid var(--border);text-align:center;">
              <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">${d.label}</div>
              <span class="badge ${v ? 'badge-ok' : 'badge-warn'}">${v ? (isNaN(Number(v)) ? escapeHtml(v) : escapeHtml(v + ' €')) : escapeHtml(t('pendingLabel'))}</span>
            </div>`;
          }).join('')}
        </div>
      </div>` : ''}
    ${myDerrames.length > 0 ? `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h3 style="margin:0;">${escapeHtml(t('myDerramesTitle'))}</h3>
          <button type="button" class="btn btn-sm" onclick="window._trTab='DERRAMES'; navigate('treasury');">${escapeHtml(t('tabDerrames'))}</button>
        </div>
        <div style="display:grid;gap:10px;">
          ${myDerrames.map(({ derrama, pay }) => {
            const cls = pay.estat === 'Pagat' || pay.estat === 'Exempt' ? 'badge-ok' : (pay.estat === 'Parcial' ? 'badge-info' : 'badge-warn');
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:10px;background:var(--surface-low);border:1px solid var(--border);">
              <div>
                <div style="font-weight:600;">${escapeHtml(derrama.titol)} <span class="badge ${derrama.estat === 'Planificada' ? 'badge-info' : ''}" style="margin-left:4px;">${escapeHtml(tVal(derrama.estat))}</span></div>
                <div style="font-size:12px;color:var(--muted);">${derrama.dataLimit ? `${escapeHtml(t('derramaDueDate'))}: ${escapeHtml(formatDateShort_(derrama.dataLimit))}` : ''}${derrama.descripcio ? ` · ${escapeHtml(derrama.descripcio)}` : ''}</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:13px;font-weight:600;">${escapeHtml(formatEur(pay.importPagat))} / ${escapeHtml(formatEur(pay.importAssignat))}</span>
                <span class="badge ${cls}">${escapeHtml(tVal(pay.estat))}</span>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>` : ''}
    <div class="card">
      <div class="fitxa-header">
        <div class="fitxa-title-wrap">
          <span class="card-title-icon" style="width:42px;height:42px;border-radius:12px;">${icon('myflat')}</span>
          <div>
            <h3 style="margin:0;font-size:16px;">${t('myFlatTitle')}</h3>
            <div style="font-size:12px;color:var(--muted);">${escapeHtml(o.correu || (window.STATE.session && window.STATE.session.email) || '')}</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span class="badge badge-info">${escapeHtml(o.pis)}</span>
          <span class="badge">${escapeHtml(tVal(o.rol || 'Veí'))}</span>
        </div>
      </div>
      <form id="myflat-form" onsubmit="event.preventDefault(); saveMyFlat(this);">
        <div class="fitxa-grid">
          <div><label for="pf-nom">${t('name')}</label><input id="pf-nom" value="${escapeHtml(o.nom)}" required></div>
          <div><label for="pf-cognoms">${t('surname')}</label><input id="pf-cognoms" value="${escapeHtml(o.cognoms)}"></div>
          <div><label for="pf-tel">${t('phone')}</label><input id="pf-tel" type="tel" value="${escapeHtml(o.telefon)}"></div>
          <div><label for="pf-email">${t('email')}</label><input id="pf-email" value="${escapeHtml(o.correu || (window.STATE.session && window.STATE.session.email) || '')}" disabled></div>
        </div>
        <div class="fitxa-section">
          <label for="pf-pin">${t('newPin')}</label>
          <div class="input-pass-wrap" style="max-width:360px;">
            <input id="pf-pin" type="password" minlength="4" maxlength="12" placeholder="••••">
            <button type="button" class="toggle-pass" onclick="togglePinVisibility('pf-pin', this)" aria-label="Mostrar PIN">${icon('eye')}</button>
          </div>
        </div>
        <div class="fitxa-actions">
          <button type="submit" id="btn-save-myflat" class="btn btn-primary">${t('save')}</button>
          <button type="button" class="btn" onclick="generateMyCert(this)">${icon('file')} ${t('downloadCert')}</button>
        </div>
      </form>
    </div>
    <div class="card">
      <div class="fitxa-header" style="margin-bottom:10px;">
        <div class="fitxa-title-wrap">
          <span class="card-title-icon" style="width:36px;height:36px;border-radius:10px;">${icon('phone')}</span>
          <div>
            <h3 style="margin:0;font-size:15px;">${t('residentTitle')}</h3>
            <div style="font-size:12px;color:var(--muted);">${escapeHtml(t('residentHint'))}</div>
          </div>
        </div>
      </div>
      <form id="resident-form" onsubmit="event.preventDefault(); saveMyResident(this);">
        <div class="fitxa-grid">
          <div><label for="res-nom">${t('name')}</label><input id="res-nom" value="${escapeHtml((r && r.nom) || '')}"></div>
          <div><label for="res-cog">${t('surname')}</label><input id="res-cog" value="${escapeHtml((r && r.cognoms) || '')}"></div>
          <div><label for="res-tel">${t('phone')}</label><input id="res-tel" type="tel" value="${escapeHtml((r && r.telefon) || '')}"></div>
          <div><label for="res-email">${t('email')}</label><input id="res-email" type="email" value="${escapeHtml((r && r.correu) || '')}"></div>
        </div>
        <div class="fitxa-actions">
          <button type="submit" id="btn-save-resident" class="btn btn-primary">${t('save')}</button>
        </div>
      </form>
    </div>`;
}

async function saveMyResident(form) {
  const btn = document.getElementById('btn-save-resident');
  if (btn) { btn.disabled = true; btn.textContent = t('saving'); }
  const payload = {
    nom: document.getElementById('res-nom').value.trim(),
    cognoms: document.getElementById('res-cog').value.trim(),
    telefon: document.getElementById('res-tel').value.trim(),
    correu: document.getElementById('res-email').value.trim()
  };
  try {
    await callApi('saveMyResident', window.STATE.token, payload);
    if (window.STATE.cache.myflat) {
      window.STATE.cache.myflat.resident = payload;
    }
    invalidateCaches_(['admin']);
    showToast(t('savedOk'), 'ok');
  } catch (err) {
    onGasError(err);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('save'); }
  }
}

async function saveMyFlat(form) {
  const btn = document.getElementById('btn-save-myflat');
  if (btn) { btn.disabled = true; btn.textContent = t('saving'); }
  const nom = document.getElementById('pf-nom').value.trim();
  const cognoms = document.getElementById('pf-cognoms').value.trim();
  const telefon = document.getElementById('pf-tel').value.trim();
  const newPin = document.getElementById('pf-pin').value;
  try {
    await callApi('updateMyProfile', window.STATE.token, {
      nom,
      cognoms,
      telefon,
      newPin
    });
    document.getElementById('pf-pin').value = '';
    if (window.STATE.session) {
      window.STATE.session.nom = nom;
      window.STATE.session.cognoms = cognoms;
      if (newPin) {
        window.STATE.session.hasPin = true;
        window._otpRequested = false;
      }
      const badge = document.getElementById('user-badge');
      if (badge) badge.textContent = `${window.STATE.session.pis || ''} · ${nom} (${tVal(window.STATE.session.rol)})`;
      try { localStorage.setItem('cs_sess', JSON.stringify({ token: window.STATE.token, session: window.STATE.session })); } catch (e) {}
    }
    if (window.STATE.cache.myflat && window.STATE.cache.myflat.owner) {
      Object.assign(window.STATE.cache.myflat.owner, { nom, cognoms, telefon });
    }
    invalidateCaches_(['admin']);
    showToast(t('savedOk'), 'ok');
  } catch (err) {
    showToast(tErr(err.message), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = t('save'); }
  }
}

async function generateMyCert(btn) {
  if (btn) btn.disabled = true;
  showToast(t('generatingDoc'));
  try {
    const res = await callApi('createCorrentPagamentCertificat', window.STATE.token);
    window.open(res.url, '_blank');
    openGeneratedDocModal(t('downloadCert'), res.url, res.name);
  } catch (err) {
    onGasError(err);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadTreasury(yr) {
  try {
    const res = await callApi('getTreasuryData', window.STATE.token, yr);
    window.STATE.cache.treasury = res;
    if (res && res.quotaYear === getCurrentYearSuffix_()) {
      window.STATE.cache.currentQuotas = { year: res.quotaYear, quotas: res.quotas };
    }
    saveDataCache_();
    renderTreasury_(res);
  } catch (err) { onGasError(err); }
}

function parseDateDMY_(str) {
  const s = String(str || '').trim();
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) return { y: dmy[3], m: Number(dmy[2]), d: Number(dmy[1]) };
  const iso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (iso) return { y: iso[1], m: Number(iso[2]), d: Number(iso[3]) };
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return { y: String(dt.getFullYear()), m: dt.getMonth() + 1, d: dt.getDate() };
  }
  return null;
}

function formatDateShort_(str) {
  const p = parseDateDMY_(str);
  if (!p) return String(str || '');
  return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}`;
}

function renderTreasury_(res) {
  const cats = ['Quota / Ingrés', 'Derrama', 'Neteja', 'Subministraments · Llum', 'Subministraments · Aigua', 'Assegurança', 'Manteniment bancari', 'Taxes i Administració', 'Reformes i Reparacions', 'Altres'];
  window._treasuryCats = cats;

  const allMovs = res.movements || [];
  const yearsSet = new Set();
  allMovs.forEach(m => {
    const p = parseDateDMY_(m.data);
    if (p && p.y) yearsSet.add(p.y);
  });
  const years = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
  if (!window._trYear || (window._trYear !== 'ALL' && !years.includes(window._trYear))) {
    window._trYear = years[0] || 'ALL';
  }
  if (!window._trFilter) window._trFilter = 'ALL';

  const selYear = window._trYear;
  const yearMovs = selYear === 'ALL'
    ? allMovs
    : allMovs.filter(m => { const p = parseDateDMY_(m.data); return p && p.y === selYear; });

  const ORDINARY_CATS = new Set(['Neteja', 'Subministraments · Llum', 'Subministraments · Aigua', 'Assegurança', 'Manteniment bancari']);
  let totalIn = 0, totalOut = 0, ordinaryOut = 0, extraOut = 0;
  const activeMonths = new Set();
  const months = Array.from({ length: 12 }, () => ({ in: 0, out: 0 }));
  yearMovs.forEach(m => {
    const val = Number(m.import) || 0;
    if (val >= 0) {
      totalIn += val;
    } else {
      const absV = Math.abs(val);
      totalOut += absV;
      if (ORDINARY_CATS.has(m.categoria)) ordinaryOut += absV;
      else extraOut += absV;
    }
    const p = parseDateDMY_(m.data);
    if (p && p.m >= 1 && p.m <= 12) {
      activeMonths.add(`${p.y}-${p.m}`);
      if (val >= 0) months[p.m - 1].in += val;
      else months[p.m - 1].out += Math.abs(val);
    }
  });
  const surplus = totalIn - totalOut;
  const ordinarySurplus = totalIn - ordinaryOut;
  const avgMonthlyFixed = activeMonths.size > 0 ? (ordinaryOut / activeMonths.size) : 0;
  const maxBar = Math.max(1, ...months.map(x => Math.max(x.in, x.out)));
  const monthNames = t('monthsShort');

  // Tendència anual
  const byYear = {};
  allMovs.forEach(m => {
    const p = parseDateDMY_(m.data);
    const y = (p && p.y) ? p.y : '—';
    if (!byYear[y]) byYear[y] = { in: 0, out: 0 };
    const val = Number(m.import) || 0;
    if (val >= 0) byYear[y].in += val;
    else byYear[y].out += Math.abs(val);
  });

  // Filtre de taula (inclou filtre per categoria clicable)
  const catFilter = window._trCatFilter || null;
  const filteredMovs = yearMovs.filter(m => {
    if (catFilter && (m.categoria || 'Altres') !== catFilter) return false;
    if (window._trFilter === 'PEND') return String(m.estat || '').toLowerCase().includes('pendent');
    if (window._trFilter === 'IN') return m.import >= 0;
    if (window._trFilter === 'OUT') return m.import < 0;
    return true;
  });

  if (!window._trTab) window._trTab = 'MOVS';
  if (!window._trLimit) window._trLimit = 80;
  const subTabsHtml = `
    <div class="filter-pills" style="margin-bottom:14px;">
      <button type="button" class="pill-btn ${window._trTab === 'MOVS' ? 'active' : ''}" onclick="window._trTab='MOVS'; renderTreasury_(window.STATE.cache.treasury);">${icon('trending-up')} ${t('tabMovements')}</button>
      <button type="button" class="pill-btn ${window._trTab === 'QUOTAS' ? 'active' : ''}" onclick="window._trTab='QUOTAS'; renderTreasury_(window.STATE.cache.treasury);">${icon('myflat')} ${t('tabQuotas')}</button>
      <button type="button" class="pill-btn ${window._trTab === 'DERRAMES' ? 'active' : ''}" onclick="window._trTab='DERRAMES'; renderTreasury_(window.STATE.cache.treasury);">${icon('alert')} ${t('tabDerrames')}</button>
    </div>`;

  if (window._trTab === 'QUOTAS') {
    renderQuotasTab_(res, subTabsHtml);
    return;
  }
  if (window._trTab === 'DERRAMES') {
    renderDerramesTab_(res, subTabsHtml);
    return;
  }

  const monthFilter = window._trMonth || null; // 1..12
  const movsAfterFilters = filteredMovs.filter(m => {
    if (monthFilter) {
      const p = parseDateDMY_(m.data);
      if (!p || p.m !== monthFilter) return false;
    }
    return true;
  });

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navTreasury'))}
    ${subTabsHtml}
    ${res.isBoard ? `<div class="card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;"><input type="file" id="csv-file-input" accept=".csv" aria-label="CSV CaixaBankNow" style="width:auto;margin:0;"><button type="button" class="btn btn-primary" onclick="uploadBankCsv(this)">${icon('upload')} ${t('importCsv')}</button><button type="button" class="btn" onclick="syncBankFolder(this)">${icon('folder')} ${t('processFolder')}</button></div>` : ''}

    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <label for="tr-year-sel" style="margin:0;">${t('yearLabel')}</label>
      <select id="tr-year-sel" onchange="window._trYear=this.value; window._trLimit=80; renderTreasury_(window.STATE.cache.treasury);" style="width:auto;margin:0;min-height:34px;">
        ${years.map(y => `<option value="${y}" ${selYear === y ? 'selected' : ''}>${y}</option>`).join('')}
        <option value="ALL" ${selYear === 'ALL' ? 'selected' : ''}>${t('allYears')}</option>
      </select>
    </div>

    <div class="grid-kpi">
      <div class="card">
        <div class="kpi-label">${t('incomes')} (${selYear === 'ALL' ? 'Total' : selYear})</div>
        <div class="kpi-val" style="color:var(--success);">+${escapeHtml(formatEur(totalIn))}</div>
      </div>
      <div class="card">
        <div class="kpi-label">${t('expenses')} (${selYear === 'ALL' ? 'Total' : selYear})</div>
        <div class="kpi-val" style="color:var(--danger);">-${escapeHtml(formatEur(totalOut))}</div>
      </div>
      <div class="card">
        <div class="kpi-label">${surplus >= 0 ? t('surplus') : t('deficit')} (${selYear === 'ALL' ? 'Total' : selYear})</div>
        <div class="kpi-val" style="color:${surplus >= 0 ? 'var(--success)' : 'var(--danger)'};">${surplus >= 0 ? '+' : ''}${escapeHtml(formatEur(surplus))}</div>
      </div>
    </div>

    <div class="grid-kpi">
      <div class="card">
        <div class="kpi-label">${t('ordinaryExpenses')}</div>
        <div class="kpi-val" style="font-size:20px;">-${escapeHtml(formatEur(ordinaryOut))}</div>
        <div style="font-size:12px;color:var(--muted);">${t('avgMonthlyFixed')}: ${escapeHtml(formatEur(avgMonthlyFixed))}</div>
      </div>
      <div class="card">
        <div class="kpi-label">${t('extraordinaryExpenses')}</div>
        <div class="kpi-val" style="font-size:20px;color:var(--warning);">-${escapeHtml(formatEur(extraOut))}</div>
      </div>
      <div class="card">
        <div class="kpi-label">${t('ordinarySurplus')}</div>
        <div class="kpi-val" style="font-size:20px;color:${ordinarySurplus >= 0 ? 'var(--success)' : 'var(--danger)'};">${ordinarySurplus >= 0 ? '+' : ''}${escapeHtml(formatEur(ordinarySurplus))}</div>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
        <h3 style="margin:0;">${t('monthlyTrend')} (${selYear === 'ALL' ? t('filterAll') : selYear})</h3>
        ${monthFilter ? `<button type="button" class="btn btn-sm" onclick="toggleTreasuryMonthFilter(${monthFilter})">✕ ${escapeHtml(monthNames[monthFilter - 1])} · ${escapeHtml(t('clearMonthFilter'))}</button>` : ''}
      </div>
      <div class="chart-bars">
        ${months.map((m, idx) => {
          const hIn = m.in > 0 ? Math.max(4, Math.round((m.in / maxBar) * 115)) : 2;
          const hOut = m.out > 0 ? Math.max(4, Math.round((m.out / maxBar) * 115)) : 2;
          const isSel = monthFilter === (idx + 1);
          return `<div class="bar-month ${isSel ? 'is-selected' : ''}" role="button" tabindex="0" onclick="toggleTreasuryMonthFilter(${idx + 1})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleTreasuryMonthFilter(${idx + 1});}" title="${monthNames[idx]}: +${formatEur(m.in)} / -${formatEur(m.out)}">
            <div class="bar-pair">
              <div class="bar-in" style="height:${hIn}px;"></div>
              <div class="bar-out" style="height:${hOut}px;"></div>
            </div>
            <span class="bar-lbl">${monthNames[idx]}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="chart-legend" style="justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:16px;">
          <span><i class="dot-in"></i>${t('incomes')}</span>
          <span><i class="dot-out"></i>${t('expenses')}</span>
        </div>
        ${monthFilter ? `<span class="badge">${escapeHtml(monthNames[monthFilter - 1])}: <span style="color:var(--success);">+${escapeHtml(formatEur(months[monthFilter - 1].in))}</span> / <span style="color:var(--danger);">-${escapeHtml(formatEur(months[monthFilter - 1].out))}</span></span>` : ''}
      </div>
    </div>

    <div class="card">
      <h3 style="margin-top:0;">${t('annualTrend')}</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>${t('colYear')}</th><th>${t('incomes')}</th><th>${t('expenses')}</th><th>${t('surplus')} / ${t('deficit')}</th></tr></thead>
          <tbody>
            ${Object.keys(byYear).sort((a, b) => b.localeCompare(a)).map(y => {
              const d = byYear[y];
              const diff = d.in - d.out;
              return `<tr>
                <td><strong>${escapeHtml(y)}</strong></td>
                <td style="color:var(--success);">+${escapeHtml(formatEur(d.in))}</td>
                <td style="color:var(--danger);">-${escapeHtml(formatEur(d.out))}</td>
                <td style="font-weight:700;color:${diff >= 0 ? 'var(--success)' : 'var(--danger)'};">${diff >= 0 ? '+' : ''}${escapeHtml(formatEur(diff))}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    ${(() => {
      const byCat = {};
      yearMovs.forEach(m => {
        const v = Number(m.import) || 0;
        if (v < 0) {
          const cat = m.categoria || 'Altres';
          byCat[cat] = (byCat[cat] || 0) + Math.abs(v);
        }
      });
      const catList = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
      if (catList.length === 0) return '';
      return `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <h3 style="margin:0;">${t('expensesByCategory')} (${selYear === 'ALL' ? t('filterAll') : selYear})</h3>
          ${catFilter ? `<button type="button" class="btn btn-sm" onclick="window._trCatFilter=null; window._trLimit=80; renderTreasury_(window.STATE.cache.treasury);">✕ ${t('clearCatFilter')}</button>` : ''}
        </div>
        ${catList.map(([cat, amt]) => {
          const pct = totalOut > 0 ? Math.round((amt / totalOut) * 100) : 0;
          const isOrd = ORDINARY_CATS.has(cat);
          const isSelected = catFilter === cat;
          return `<div role="button" tabindex="0" data-cat="${escapeHtml(cat)}" onclick="toggleTreasuryCatFilter_(this.dataset.cat)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" style="margin-bottom:10px;padding:6px 8px;border-radius:8px;cursor:pointer;border:1px solid ${isSelected ? 'var(--primary)' : 'transparent'};background:${isSelected ? 'var(--primary-container)' : 'transparent'};">
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;gap:8px;flex-wrap:wrap;">
              <span><strong>${escapeHtml(tVal(cat))}</strong> <span class="badge" style="font-size:10px;padding:1px 6px;">${isOrd ? t('tagOrdinary') : t('tagExtra')}</span></span>
              <span>-${escapeHtml(formatEur(amt))} (${pct}%)</span>
            </div>
            <div style="height:8px;background:var(--surface-container);border-radius:999px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:${isOrd ? 'var(--primary)' : 'var(--warning)'};border-radius:999px;"></div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
    })()}

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <h3 style="margin:0;">${t('bankMovements')} (<span id="tr-movs-count">${movsAfterFilters.length}</span>)${catFilter ? ` · <span class="badge">${escapeHtml(tVal(catFilter))}</span>` : ''}${monthFilter ? ` · <span class="badge">${escapeHtml(monthNames[monthFilter - 1])}</span>` : ''}</h3>
        <input type="search" id="tr-search" value="${escapeHtml(window._trSearch || '')}" placeholder="${t('searchMovements')}" aria-label="${t('searchMovements')}" oninput="window._trSearch=this.value; window._trLimit=80; updateTreasuryMovsTable_();" style="width:auto;min-width:220px;max-width:100%;margin:0;min-height:36px;">
      </div>
      <div class="filter-pills" id="tr-filter-pills">
        <button type="button" class="pill-btn ${window._trFilter === 'ALL' ? 'active' : ''}" data-tr-filter="ALL" onclick="setTreasuryFilter('ALL')">${t('filterAll')}</button>
        <button type="button" class="pill-btn ${window._trFilter === 'PEND' ? 'active' : ''}" data-tr-filter="PEND" onclick="setTreasuryFilter('PEND')">${t('filterPend')}</button>
        <button type="button" class="pill-btn ${window._trFilter === 'IN' ? 'active' : ''}" data-tr-filter="IN" onclick="setTreasuryFilter('IN')">${t('incomes')}</button>
        <button type="button" class="pill-btn ${window._trFilter === 'OUT' ? 'active' : ''}" data-tr-filter="OUT" onclick="setTreasuryFilter('OUT')">${t('expenses')}</button>
      </div>
      <div class="table-wrap" id="tr-movs-wrap">
        ${buildTreasuryMovsTableHtml_(movsAfterFilters, res.isBoard, cats)}
      </div>
    </div>
    <div class="card"><h3 style="margin-top:0;">${t('taxesBankDocs')}</h3><div class="doc-list" style="margin-bottom:0;">${res.taxesFiles.concat(res.bancoFiles).map(f => `<a class="doc-link" href="${f.url}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div></div>`;

  if (window._trSearch) updateTreasuryMovsTable_();
}

function toggleTreasuryCatFilter_(cat) {
  window._trCatFilter = (window._trCatFilter === cat) ? null : cat;
  window._trLimit = 80;
  renderTreasury_(window.STATE.cache.treasury);
}

function toggleTreasuryMonthFilter(monthNum) {
  window._trMonth = (window._trMonth === monthNum) ? null : monthNum;
  window._trLimit = 80;
  renderTreasury_(window.STATE.cache.treasury);
}

function setTreasuryFilter(filter) {
  window._trFilter = filter;
  window._trLimit = 80;
  if (filter === 'PEND' && window._trYear !== 'ALL') {
    window._trYear = 'ALL';
    renderTreasury_(window.STATE.cache.treasury);
    return;
  }
  document.querySelectorAll('#tr-filter-pills .pill-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tr-filter') === filter);
  });
  updateTreasuryMovsTable_();
}

function loadMoreTreasuryMovs() {
  window._trLimit = (window._trLimit || 80) + 80;
  updateTreasuryMovsTable_();
}

function buildTreasuryMovsTableHtml_(list, isBoard, cats) {
  if (!list || list.length === 0) {
    return `<div class="empty-state">${escapeHtml(t('noMovementsMatch'))}</div>`;
  }
  const limit = window._trLimit || 80;
  const visible = list.slice(0, limit);
  const hasMore = list.length > visible.length;
  const countLabel = t('showingXofY').replace('{x}', visible.length).replace('{y}', list.length);

  return `<table><thead><tr><th>${t('colDate')}</th><th>${t('colConcept')}</th><th>${t('colAmount')}</th><th>${t('colBalance')}</th><th>${t('colCategory')}</th><th>${t('colRef')}</th><th>${t('colStatus')}</th>${isBoard ? `<th>${t('colActions')}</th>` : ''}</tr></thead>
    <tbody>${visible.map(m => {
      const isPend = String(m.estat || '').toLowerCase().includes('pendent');
      const catCell = isBoard
        ? `<select aria-label="${t('colCategory')}" onchange="quickUpdateMovement('${escapeHtml(m.idHash)}', this.value, null)" style="margin:0;padding:3px 6px;min-height:30px;font-size:12px;min-width:140px;">${cats.map(c => `<option value="${escapeHtml(c)}" ${m.categoria === c ? 'selected' : ''}>${escapeHtml(tVal(c))}</option>`).join('')}</select>`
        : escapeHtml(tVal(m.categoria));
      const actionCell = isBoard
        ? `<td style="white-space:nowrap;display:flex;gap:4px;">${isPend ? `<button type="button" class="btn btn-sm btn-icon" style="background:var(--success-bg);border-color:var(--success);color:var(--success);" onclick="quickUpdateMovement('${escapeHtml(m.idHash)}', null, 'Conciliat')" title="Conciliar" aria-label="Conciliar">${icon('check')}</button>` : ''}<button type="button" class="btn btn-sm btn-icon" onclick="modalReviewMovement('${escapeHtml(m.idHash)}')" aria-label="${t('reviewMovement')}">${icon('edit')}</button></td>`
        : '';
      return `<tr>
        <td>${escapeHtml(formatDateShort_(m.data))}</td>
        <td>${escapeHtml(m.concepte)}</td>
        <td style="color:${m.import >= 0 ? 'var(--success)' : 'var(--danger)'};font-weight:600;">${escapeHtml(formatEur(m.import))}</td>
        <td>${escapeHtml(formatEur(m.saldo))}</td>
        <td>${catCell}</td>
        <td style="font-size:12px;color:var(--muted);">${escapeHtml(m.referencia || '—')}</td>
        <td><span class="badge ${isPend ? 'badge-warn' : 'badge-ok'}">${escapeHtml(tVal(m.estat))}</span></td>
        ${actionCell}
      </tr>`;
    }).join('')}</tbody></table>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;">
      <span style="font-size:12px;color:var(--muted);">${escapeHtml(countLabel)}</span>
      ${hasMore ? `<button type="button" class="btn btn-sm" onclick="loadMoreTreasuryMovs()">${escapeHtml(t('loadMore'))}</button>` : ''}
    </div>`;
}

function updateTreasuryMovsTable_() {
  const res = window.STATE.cache.treasury;
  if (!res) return;
  const cats = window._treasuryCats || [];
  const allMovs = res.movements || [];
  const selYear = window._trYear || 'ALL';
  const catFilter = window._trCatFilter || null;
  const monthFilter = window._trMonth || null;
  const q = String(window._trSearch || '').trim().toLowerCase();
  const filtered = allMovs.filter(m => {
    if (selYear !== 'ALL' || monthFilter) {
      const p = parseDateDMY_(m.data);
      if (selYear !== 'ALL' && (!p || p.y !== selYear)) return false;
      if (monthFilter && (!p || p.m !== monthFilter)) return false;
    }
    if (catFilter && (m.categoria || 'Altres') !== catFilter) return false;
    if (window._trFilter === 'PEND' && !String(m.estat || '').toLowerCase().includes('pendent')) return false;
    if (window._trFilter === 'IN' && m.import < 0) return false;
    if (window._trFilter === 'OUT' && m.import >= 0) return false;
    if (q) {
      const hay = `${m.concepte || ''} ${m.referencia || ''} ${m.categoria || ''} ${Number(m.import || 0).toFixed(2)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const wrap = document.getElementById('tr-movs-wrap');
  const cnt = document.getElementById('tr-movs-count');
  if (cnt) cnt.textContent = String(filtered.length);
  if (wrap) wrap.innerHTML = buildTreasuryMovsTableHtml_(filtered, res.isBoard, cats);
}

async function quickUpdateMovement(idHash, newCat, newStat) {
  const movs = (window.STATE.cache.treasury && window.STATE.cache.treasury.movements) || [];
  const target = movs.find(x => x.idHash === idHash);
  if (!target) return;
  const prevCat = target.categoria;
  const prevStat = target.estat;
  const categoria = newCat !== null ? newCat : prevCat;
  const estat = newStat !== null ? newStat : prevStat;
  const referencia = target.referencia || '';

  target.categoria = categoria;
  target.estat = estat;
  if (window.STATE.cache.dashboard && window.STATE.cache.dashboard.bank) {
    window.STATE.cache.dashboard.bank.pendingReview = movs.filter(x => String(x.estat || '').toLowerCase().includes('pendent')).length;
  }
  saveDataCache_();
  updateTreasuryMovsTable_();

  try {
    await callApi('updateBankMovement', window.STATE.token, idHash, categoria, estat, referencia);
    showToast(t('savedOk'), 'ok');
  } catch (err) {
    target.categoria = prevCat;
    target.estat = prevStat;
    if (window.STATE.cache.dashboard && window.STATE.cache.dashboard.bank) {
      window.STATE.cache.dashboard.bank.pendingReview = movs.filter(x => String(x.estat || '').toLowerCase().includes('pendent')).length;
    }
    saveDataCache_();
    updateTreasuryMovsTable_();
    onGasError(err);
  }
}

function formatPis_(val) {
  const s = String(val || '').trim();
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+[A-Z][a-z]{2}\s+\d{2}\s+\d{4}/.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return `${d.getDate()}-${d.getMonth() + 1}`;
  }
  return s;
}

function renderQuotasTab_(res, subTabsHtml) {
  const yr = res.quotaYear || getCurrentYearSuffix_();
  const avail = res.availableQuotaYears || [];
  const allYrChoices = getQuotaYearChoices_(avail);
  const quotas = res.quotas || [];
  const myPis = (window.STATE.session && window.STATE.session.pis || '').trim().toLowerCase();
  const showAll = Boolean(window._trQuotasAllMonths);
  const monthNames = t('monthsShort');

  const qDefs = showAll
    ? monthNames.map((lbl, idx) => ({ label: lbl, idx, col: idx + 4 }))
    : [
        { label: `T1 (${monthNames[0]})`, idx: 0, col: 4 },
        { label: `T2 (${monthNames[3]})`, idx: 3, col: 7 },
        { label: `T3 (${monthNames[6]})`, idx: 6, col: 10 },
        { label: `T4 (${monthNames[9]})`, idx: 9, col: 13 }
      ];

  const qCheckIndices = [0, 3, 6, 9];
  let totalCobrat = 0, pisosOk = 0, quotesPendents = 0, hasOtherMonths = false;
  quotas.forEach(q => {
    const rowSum = Number(String(q.total || '0').replace(',', '.')) || 0;
    totalCobrat += rowSum;
    let paidCount = 0;
    qCheckIndices.forEach(idx => {
      const m = q.months[idx];
      if (m && m.val !== '') paidCount++;
      else quotesPendents++;
    });
    if (paidCount === 4) pisosOk++;
    (q.months || []).forEach((m, idx) => {
      if (!qCheckIndices.includes(idx) && m && m.val !== '') hasOtherMonths = true;
    });
  });
  const qSum = res.quotasSummary;
  const kpiTotalCobrat = qSum ? qSum.totalCollected : totalCobrat;
  const kpiPisosOk = qSum ? qSum.paidFlats : pisosOk;
  const kpiTotalFlats = qSum ? qSum.totalFlats : quotas.length;
  const kpiQuotesPendents = qSum ? qSum.pendingQuotas : quotesPendents;

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navTreasury'))}
    ${subTabsHtml}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <label for="q-year-sel" style="margin:0;">${t('yearLabel')}</label>
        <select id="q-year-sel" onchange="loadTreasury(this.value)" style="width:auto;margin:0;min-height:34px;">
          ${allYrChoices.map(y => `<option value="${y}" ${yr === y ? 'selected' : ''}>20${y}</option>`).join('')}
        </select>
        ${res.isBoard && quotas.length === 0 ? `<button type="button" class="btn btn-sm btn-primary" onclick="createQuotaYear_('${yr}')">${icon('plus')} ${t('createQuotaYear')} 20${yr}</button>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        ${res.isBoard && quotas.length > 0 ? `<button type="button" class="btn btn-sm btn-primary" onclick="modalBatchQuotas_('${yr}')">${icon('edit')} ${escapeHtml(t('batchQuotasBtn'))}</button>` : ''}
        ${quotas.length > 0 ? `<button type="button" class="btn btn-sm" onclick="window._trQuotasAllMonths=!window._trQuotasAllMonths; renderTreasury_(window.STATE.cache.treasury);">${escapeHtml(showAll ? t('showQuarterly') : t('showAllMonths'))}</button>` : ''}
      </div>
    </div>

    ${quotas.length === 0 ? `<div class="card"><p style="margin:0;color:var(--muted);">${t('noQuotaSheet')}</p></div>` : `
      <div class="grid-kpi">
        <div class="card"><div class="kpi-label">${t('totalCollected')} (20${yr})</div><div class="kpi-val" style="color:var(--success);">${escapeHtml(formatEur(kpiTotalCobrat))}</div></div>
        <div class="card"><div class="kpi-label">${t('paidFlats')}</div><div class="kpi-val">${kpiPisosOk} / ${kpiTotalFlats}</div></div>
        <div class="card"><div class="kpi-label">${t('pendingQuotas')}</div><div class="kpi-val" style="color:${kpiQuotesPendents > 0 ? 'var(--warning)' : 'var(--success)'};">${kpiQuotesPendents}</div></div>
      </div>
      <div class="card">
        ${hasOtherMonths && !showAll ? `<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">ℹ️ ${escapeHtml(t('otherMonthsNote'))}</p>` : ''}
        <div class="table-wrap">
          <table class="mobile-cards">
            <thead><tr><th>${t('colFlat')}</th><th>${t('name')}</th>${qDefs.map(d => `<th>${escapeHtml(d.label)}</th>`).join('')}<th>Total</th></tr></thead>
            <tbody>
              ${quotas.map(q => {
                const pisLabel = formatPis_(q.pis);
                const isMine = myPis && pisLabel.toLowerCase() === myPis;
                return `<tr class="${isMine ? 'row-highlight' : ''}">
                <td data-label="${escapeHtml(t('colFlat'))}"><strong>${escapeHtml(pisLabel)}</strong></td>
                <td data-label="${escapeHtml(t('name'))}">${escapeHtml(q.nom)}</td>
                ${qDefs.map(d => {
                  const m = q.months[d.idx] || { val: '', colIndex: d.col };
                  const v = m.val || '';
                  const cls = v ? 'badge-ok' : 'badge-warn';
                  const txt = v ? (isNaN(Number(v)) ? v : `${v} €`) : '—';
                  return res.isBoard
                    ? `<td data-label="${escapeHtml(d.label)}"><button type="button" class="btn btn-sm ${v ? '' : 'badge-warn'}" style="min-height:28px;padding:2px 8px;" data-yr="${escapeHtml(yr)}" data-row="${q.rowNumber}" data-col="${d.col}" data-pis="${escapeHtml(pisLabel)}" data-label="${escapeHtml(d.label)}" data-val="${escapeHtml(v)}" onclick="modalEditQuota_(this.dataset.yr, Number(this.dataset.row), Number(this.dataset.col), this.dataset.pis, this.dataset.label, this.dataset.val)">${escapeHtml(txt)}</button></td>`
                    : `<td data-label="${escapeHtml(d.label)}"><span class="badge ${cls}">${escapeHtml(txt)}</span></td>`;
                }).join('')}
                <td data-label="Total"><strong>${escapeHtml(q.total || '0')} €</strong></td>
              </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}`;
}

function modalEditQuota_(yr, rowNumber, colIndex, pis, label, currentVal) {
  openModal(`${t('editQuotaTitle')} · ${pis} (${label})`, `
    <form onsubmit="event.preventDefault(); submitQuotaEdit_('${yr}', ${rowNumber}, ${colIndex});">
      <label for="m-qt-val">${t('quotaAmountHint')}</label>
      <input id="m-qt-val" value="${escapeHtml(currentVal)}" placeholder="180">
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitQuotaEdit_(yr, rowNumber, colIndex) {
  const val = document.getElementById('m-qt-val').value;
  setModalBusy(true);
  try {
    await callApi('updateQuotaCell', window.STATE.token, yr, rowNumber, colIndex, val);
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury(yr);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalBatchQuotas_(yr) {
  const tr = window.STATE.cache.treasury || {};
  const quotas = tr.quotas || [];
  if (quotas.length === 0) return;
  const monthNames = t('monthsShort');
  const showAll = Boolean(window._trQuotasAllMonths);
  const qDefs = showAll
    ? monthNames.map((lbl, idx) => ({ label: lbl, idx, col: idx + 4 }))
    : [
        { label: `T1 (${monthNames[0]})`, idx: 0, col: 4 },
        { label: `T2 (${monthNames[3]})`, idx: 3, col: 7 },
        { label: `T3 (${monthNames[6]})`, idx: 6, col: 10 },
        { label: `T4 (${monthNames[9]})`, idx: 9, col: 13 }
      ];
  const curMonthIdx = new Date().getMonth();
  const defaultIdx = showAll ? curMonthIdx : (curMonthIdx < 3 ? 0 : curMonthIdx < 6 ? 3 : curMonthIdx < 9 ? 6 : 9);
  const firstDef = qDefs.find(d => d.idx === defaultIdx) || qDefs[0];

  openModal(`${t('batchQuotasTitle')} · 20${yr}`, `
    <form onsubmit="event.preventDefault(); submitBatchQuotas_('${escapeHtml(yr)}');">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:end;margin-bottom:12px;">
        <div>
          <label for="m-bq-col">${escapeHtml(t('selectQuarterMonth'))}</label>
          <select id="m-bq-col" onchange="onBatchQuotaColChange_()">
            ${qDefs.map(d => `<option value="${d.col}" data-idx="${d.idx}" ${d.col === firstDef.col ? 'selected' : ''}>${escapeHtml(d.label)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="m-bq-common">${escapeHtml(t('applyToAllLabel'))}</label>
          <input id="m-bq-common" type="text" value="180" placeholder="180">
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="btn btn-sm" onclick="applyBatchQuotaAmount_(false)">${escapeHtml(t('applyAllBtn'))}</button>
        <button type="button" class="btn btn-sm" onclick="applyBatchQuotaAmount_(true)">${escapeHtml(t('applyEmptyBtn'))}</button>
      </div>
      <div style="max-height:320px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:8px;">
        ${quotas.map(q => {
          const curVal = (q.months && q.months[firstDef.idx] && q.months[firstDef.idx].val) || '';
          return `
            <div style="display:grid;grid-template-columns:70px 1fr 110px;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--border);">
              <strong>${escapeHtml(formatPis_(q.pis))}</strong>
              <span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(q.nom)}</span>
              <input type="text" class="bq-row-val" data-row="${q.rowNumber}" value="${escapeHtml(curVal)}" placeholder="0" style="margin:0;min-height:32px;padding:4px 8px;">
            </div>`;
        }).join('')}
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`, true);
}

function onBatchQuotaColChange_() {
  const sel = document.getElementById('m-bq-col');
  if (!sel) return;
  const opt = sel.options[sel.selectedIndex];
  const mIdx = Number(opt && opt.getAttribute('data-idx'));
  const quotas = (window.STATE.cache.treasury && window.STATE.cache.treasury.quotas) || [];
  document.querySelectorAll('#modal-body .bq-row-val').forEach(inp => {
    const rn = Number(inp.getAttribute('data-row'));
    const q = quotas.find(x => x.rowNumber === rn);
    inp.value = (q && q.months && q.months[mIdx] && q.months[mIdx].val) || '';
  });
}

function applyBatchQuotaAmount_(onlyEmpty) {
  const common = (document.getElementById('m-bq-common') || {}).value || '';
  document.querySelectorAll('#modal-body .bq-row-val').forEach(inp => {
    if (!onlyEmpty || String(inp.value || '').trim() === '') {
      inp.value = common;
    }
  });
}

async function submitBatchQuotas_(yr) {
  const colIndex = Number(document.getElementById('m-bq-col').value);
  const entries = Array.from(document.querySelectorAll('#modal-body .bq-row-val')).map(inp => ({
    rowNumber: Number(inp.getAttribute('data-row')),
    value: inp.value
  }));
  setModalBusy(true);
  try {
    await callApi('updateQuotaColumnBatch', window.STATE.token, yr, colIndex, entries);
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury(yr);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

async function createQuotaYear_(yr) {
  showToast(t('loading'));
  try {
    await callApi('createQuotaYearSheet', window.STATE.token, yr);
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury(yr);
  } catch (err) { onGasError(err); }
}

function renderDerramesTab_(res, subTabsHtml) {
  const derrames = res.derrames || [];
  const myPis = (window.STATE.session && window.STATE.session.pis || '').trim().toLowerCase();
  let sel = derrames.find(d => d.idDerrama === window._trDerramaId) || derrames[0] || null;
  if (sel) window._trDerramaId = sel.idDerrama;

  const works = (window.STATE.cache.works && window.STATE.cache.works.works) || null;
  if (!works && !window._wkSilentFetch) {
    window._wkSilentFetch = true;
    silentRefresh_('works');
  }
  const linkedWork = sel && sel.idObra && works ? works.find(w => w.id === sel.idObra) : null;

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navTreasury'))}
    ${subTabsHtml}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        ${derrames.length > 0 ? `
          <label for="der-sel" style="margin:0;">${escapeHtml(t('derramaSelect'))}</label>
          <select id="der-sel" onchange="window._trDerramaId=this.value; renderTreasury_(window.STATE.cache.treasury);" style="width:auto;margin:0;min-height:34px;">
            ${derrames.map(d => `<option value="${escapeHtml(d.idDerrama)}" ${sel && sel.idDerrama === d.idDerrama ? 'selected' : ''}>${escapeHtml(d.titol)} (${escapeHtml(tVal(d.estat))})</option>`).join('')}
          </select>
        ` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        ${res.isBoard && sel ? `<button type="button" class="btn btn-sm btn-primary" onclick="modalBatchDerrama_('${escapeHtml(sel.idDerrama)}')">${icon('edit')} ${escapeHtml(t('derramaBatchBtn'))}</button>` : ''}
        ${res.isBoard ? `<button type="button" class="btn btn-sm ${sel ? '' : 'btn-primary'}" onclick="modalEditDerrama_()">${icon('plus')} ${escapeHtml(t('newDerrama'))}</button>` : ''}
      </div>
    </div>

    ${!sel ? `<div class="card"><p style="margin:0;color:var(--muted);">${escapeHtml(t('noDerrames'))}</p></div>` : `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h3 style="margin:0;">${escapeHtml(sel.titol)}</h3>
              <span class="badge ${sel.estat === 'Activa' ? 'badge-warn' : (sel.estat === 'Tancada' ? 'badge-ok' : 'badge-info')}">${escapeHtml(tVal(sel.estat))}</span>
              ${sel.dataLimit ? `<span class="badge">${escapeHtml(t('derramaDueDate'))}: ${escapeHtml(formatDateShort_(sel.dataLimit))}</span>` : ''}
            </div>
            ${sel.descripcio ? `<p style="margin:8px 0 0;color:var(--muted);font-size:13px;">${escapeHtml(sel.descripcio)}</p>` : ''}
            ${linkedWork ? `<p style="margin:6px 0 0;font-size:12px;"><a href="#" onclick="event.preventDefault(); navigate('works');">${icon('works')} ${escapeHtml(linkedWork.titol)}</a></p>` : ''}
          </div>
          ${res.isBoard ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" onclick="modalEditDerrama_('${escapeHtml(sel.idDerrama)}')">${icon('edit')} ${escapeHtml(t('editDerrama'))}</button>
              <button type="button" class="btn btn-sm" style="color:var(--danger);" onclick="deleteDerramaConfirm_('${escapeHtml(sel.idDerrama)}')">${icon('trash')}</button>
            </div>` : ''}
        </div>
      </div>

      <div class="grid-kpi">
        <div class="card"><div class="kpi-label">${escapeHtml(t('derramaExpected'))}</div><div class="kpi-val">${escapeHtml(formatEur(sel.stats.totalAssignat))}</div></div>
        <div class="card"><div class="kpi-label">${escapeHtml(t('derramaCollected'))}</div><div class="kpi-val" style="color:var(--success);">${escapeHtml(formatEur(sel.stats.totalPagat))}</div></div>
        <div class="card"><div class="kpi-label">${escapeHtml(t('derramaPending'))}</div><div class="kpi-val" style="color:${sel.stats.totalPendent > 0 ? 'var(--warning)' : 'var(--success)'};">${escapeHtml(formatEur(sel.stats.totalPendent))}</div></div>
        <div class="card"><div class="kpi-label">${escapeHtml(t('derramaFlatsPaid'))}</div><div class="kpi-val">${sel.stats.pisosPagats} / ${sel.stats.pisosTotal}</div></div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="mobile-cards">
            <thead>
              <tr>
                <th>${t('colFlat')}</th>
                <th>${t('name')}</th>
                <th>${escapeHtml(t('derramaAssigned'))}</th>
                <th>${escapeHtml(t('derramaPaid'))}</th>
                <th>${t('colDate')}</th>
                <th>${t('colStatus')}</th>
                ${res.isBoard ? `<th>${t('colActions')}</th>` : ''}
              </tr>
            </thead>
            <tbody>
              ${(sel.pagaments || []).map(p => {
                const pisLabel = formatPis_(p.pis);
                const isMine = myPis && pisLabel.toLowerCase() === myPis;
                const cls = p.estat === 'Pagat' || p.estat === 'Exempt' ? 'badge-ok' : (p.estat === 'Parcial' ? 'badge-info' : 'badge-warn');
                return `<tr class="${isMine ? 'row-highlight' : ''}">
                  <td data-label="${escapeHtml(t('colFlat'))}"><strong>${escapeHtml(pisLabel)}</strong></td>
                  <td data-label="${escapeHtml(t('name'))}">${escapeHtml(p.nom)}</td>
                  <td data-label="${escapeHtml(t('derramaAssigned'))}">${escapeHtml(formatEur(p.importAssignat))}</td>
                  <td data-label="${escapeHtml(t('derramaPaid'))}"><strong>${escapeHtml(formatEur(p.importPagat))}</strong></td>
                  <td data-label="${escapeHtml(t('colDate'))}">${p.dataPagament ? escapeHtml(formatDateShort_(p.dataPagament)) : '—'}</td>
                  <td data-label="${escapeHtml(t('colStatus'))}"><span class="badge ${cls}">${escapeHtml(tVal(p.estat))}</span></td>
                  ${res.isBoard ? `
                    <td data-label="${escapeHtml(t('colActions'))}">
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${p.estat !== 'Pagat' && p.estat !== 'Exempt' ? `<button type="button" class="btn btn-sm btn-primary" style="min-height:28px;padding:2px 8px;" data-der="${escapeHtml(sel.idDerrama)}" data-pis="${escapeHtml(p.pis)}" data-amt="${p.importAssignat}" onclick="quickMarkDerramaPaid_(this.dataset.der, this.dataset.pis, Number(this.dataset.amt))">${escapeHtml(t('derramaMarkPaidQuick'))}</button>` : ''}
                        <button type="button" class="btn btn-sm" style="min-height:28px;padding:2px 8px;" data-der="${escapeHtml(sel.idDerrama)}" data-pis="${escapeHtml(p.pis)}" onclick="modalEditDerramaPayment_(this.dataset.der, this.dataset.pis)">${icon('edit')}</button>
                      </div>
                    </td>` : ''}
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}`;
}

function modalEditDerrama_(idDerrama) {
  const tr = window.STATE.cache.treasury || {};
  const der = idDerrama ? (tr.derrames || []).find(d => d.idDerrama === idDerrama) : null;
  const works = (window.STATE.cache.works && window.STATE.cache.works.works) || [];
  const activeFlatsCount = Math.max(1, (tr.quotas || []).length || 12);
  const curYr = String(new Date().getFullYear());

  openModal(der ? t('editDerrama') : t('newDerrama'), `
    <form onsubmit="event.preventDefault(); submitDerrama_('${escapeHtml(idDerrama || '')}');">
      <label for="m-der-titol">${t('colTitle')}</label>
      <input id="m-der-titol" required value="${escapeHtml(der ? der.titol : '')}" placeholder="Derrama Juliol 2026">
      <label for="m-der-desc">${t('description') || 'Descripció'}</label>
      <textarea id="m-der-desc" rows="2" placeholder="Motiu o detall de la derrama">${escapeHtml(der ? der.descripcio : '')}</textarea>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label for="m-der-per-pis">${escapeHtml(t('derramaPerFlat'))}</label>
          <input id="m-der-per-pis" type="number" step="0.01" min="0" value="${der ? der.importPerPis : ''}" placeholder="300" oninput="onDerramaPerFlatInput_(${activeFlatsCount})">
        </div>
        <div>
          <label for="m-der-total">${escapeHtml(t('derramaTotalTarget'))}</label>
          <input id="m-der-total" type="number" step="0.01" min="0" value="${der ? der.importTotal : ''}" placeholder="${activeFlatsCount * 300}" oninput="onDerramaTotalInput_(${activeFlatsCount})">
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label for="m-der-limit">${escapeHtml(t('derramaDueDate'))}</label>
          <input id="m-der-limit" type="date" value="${escapeHtml(der ? der.dataLimit : `${curYr}-07-31`)}">
        </div>
        <div>
          <label for="m-der-estat">${t('colStatus')}</label>
          <select id="m-der-estat">
            <option value="Planificada" ${!der || der.estat === 'Planificada' ? 'selected' : ''}>${escapeHtml(tVal('Planificada'))}</option>
            <option value="Activa" ${der && der.estat === 'Activa' ? 'selected' : ''}>${escapeHtml(tVal('Activa'))}</option>
            <option value="Tancada" ${der && der.estat === 'Tancada' ? 'selected' : ''}>${escapeHtml(tVal('Tancada'))}</option>
          </select>
        </div>
      </div>
      <label for="m-der-obra">${escapeHtml(t('derramaLinkedWork'))}</label>
      <select id="m-der-obra">
        <option value="">—</option>
        ${works.map(w => `<option value="${escapeHtml(w.id)}" ${der && der.idObra === w.id ? 'selected' : ''}>${escapeHtml(w.titol)} (${escapeHtml(w.any)})</option>`).join('')}
      </select>
      ${der ? `
        <label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-weight:400;cursor:pointer;">
          <input type="checkbox" id="m-der-upd-pend" style="width:auto;margin:0;">
          <span>${escapeHtml(t('derramaUpdatePendingHint'))}</span>
        </label>` : ''}
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

function onDerramaPerFlatInput_(flatsCount) {
  const per = parseFloat((document.getElementById('m-der-per-pis') || {}).value);
  const totEl = document.getElementById('m-der-total');
  if (totEl && !isNaN(per) && flatsCount > 0) {
    totEl.value = Math.round(per * flatsCount * 100) / 100;
  }
}

function onDerramaTotalInput_(flatsCount) {
  const tot = parseFloat((document.getElementById('m-der-total') || {}).value);
  const perEl = document.getElementById('m-der-per-pis');
  if (perEl && !isNaN(tot) && flatsCount > 0) {
    perEl.value = Math.round((tot / flatsCount) * 100) / 100;
  }
}

async function submitDerrama_(idDerrama) {
  const payload = {
    idDerrama: idDerrama || undefined,
    titol: document.getElementById('m-der-titol').value.trim(),
    descripcio: document.getElementById('m-der-desc').value.trim(),
    importPerPis: Number(document.getElementById('m-der-per-pis').value) || 0,
    importTotal: Number(document.getElementById('m-der-total').value) || 0,
    dataLimit: document.getElementById('m-der-limit').value,
    any: (document.getElementById('m-der-limit').value || String(new Date().getFullYear())).slice(0, 4),
    estat: document.getElementById('m-der-estat').value,
    idObra: document.getElementById('m-der-obra').value,
    updatePendingAmounts: Boolean((document.getElementById('m-der-upd-pend') || {}).checked)
  };
  setModalBusy(true);
  try {
    const res = await callApi('saveDerrama', window.STATE.token, payload);
    if (res && res.idDerrama) window._trDerramaId = res.idDerrama;
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury();
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function deleteDerramaConfirm_(idDerrama) {
  openConfirmModal(t('deleteDerramaConfirm'), async () => {
    showToast(t('loading'));
    try {
      await callApi('deleteDerrama', window.STATE.token, idDerrama);
      if (window._trDerramaId === idDerrama) window._trDerramaId = null;
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      loadTreasury();
    } catch (err) { onGasError(err); }
  });
}

async function quickMarkDerramaPaid_(idDerrama, pis, importAssignat) {
  showToast(t('loading'));
  try {
    await callApi('updateDerramaPayment', window.STATE.token, {
      idDerrama,
      pis,
      importPagat: Number(importAssignat) || 0
    });
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury();
  } catch (err) { onGasError(err); }
}

function modalEditDerramaPayment_(idDerrama, pis) {
  const der = ((window.STATE.cache.treasury && window.STATE.cache.treasury.derrames) || []).find(d => d.idDerrama === idDerrama);
  if (!der) return;
  const p = (der.pagaments || []).find(x => formatPis_(x.pis) === formatPis_(pis));
  if (!p) return;

  openModal(`${t('derramaEditPayment')} · ${formatPis_(p.pis)}`, `
    <p style="margin-top:0;font-size:13px;color:var(--muted);">${escapeHtml(p.nom)} · ${escapeHtml(der.titol)}</p>
    <form onsubmit="event.preventDefault(); submitDerramaPayment_('${escapeHtml(idDerrama)}','${escapeHtml(p.pis)}');">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label for="m-dp-ass">${escapeHtml(t('derramaAssigned'))} (€)</label>
          <input id="m-dp-ass" type="number" step="0.01" min="0" value="${p.importAssignat}">
        </div>
        <div>
          <label for="m-dp-pag">${escapeHtml(t('derramaPaid'))} (€)</label>
          <input id="m-dp-pag" type="number" step="0.01" min="0" value="${p.importPagat}">
        </div>
      </div>
      <label for="m-dp-data">${t('colDate')}</label>
      <input id="m-dp-data" type="date" value="${escapeHtml(p.dataPagament)}">
      <label for="m-dp-notes">${t('colNotes')}</label>
      <input id="m-dp-notes" value="${escapeHtml(p.notes || '')}" placeholder="Transferència / Exempt...">
      <label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-weight:400;cursor:pointer;">
        <input type="checkbox" id="m-dp-exempt" ${p.estat === 'Exempt' ? 'checked' : ''} style="width:auto;margin:0;">
        <span>${escapeHtml(tVal('Exempt'))}</span>
      </label>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitDerramaPayment_(idDerrama, pis) {
  const isExempt = Boolean((document.getElementById('m-dp-exempt') || {}).checked);
  const payload = {
    idDerrama,
    pis,
    importAssignat: Number(document.getElementById('m-dp-ass').value) || 0,
    importPagat: Number(document.getElementById('m-dp-pag').value) || 0,
    dataPagament: document.getElementById('m-dp-data').value,
    notes: document.getElementById('m-dp-notes').value.trim(),
    estat: isExempt ? 'Exempt' : ''
  };
  setModalBusy(true);
  try {
    await callApi('updateDerramaPayment', window.STATE.token, payload);
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury();
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalBatchDerrama_(idDerrama) {
  const der = ((window.STATE.cache.treasury && window.STATE.cache.treasury.derrames) || []).find(d => d.idDerrama === idDerrama);
  if (!der || !(der.pagaments || []).length) return;

  openModal(`${t('derramaBatchTitle')} · ${der.titol}`, `
    <form onsubmit="event.preventDefault(); submitBatchDerrama_('${escapeHtml(idDerrama)}');">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="btn btn-sm" onclick="markAllBatchDerramaPaid_()">${escapeHtml(t('derramaMarkAllPaid'))}</button>
      </div>
      <div style="max-height:340px;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:8px;">
        ${der.pagaments.map(p => `
          <div style="display:grid;grid-template-columns:64px 1fr 95px 95px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);">
            <strong>${escapeHtml(formatPis_(p.pis))}</strong>
            <span style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.nom)}</span>
            <input type="number" step="0.01" min="0" class="bd-ass-val" data-pis="${escapeHtml(p.pis)}" value="${p.importAssignat}" style="margin:0;min-height:32px;padding:4px 8px;" title="${escapeHtml(t('derramaAssigned'))}">
            <input type="number" step="0.01" min="0" class="bd-pag-val" data-pis="${escapeHtml(p.pis)}" value="${p.importPagat}" style="margin:0;min-height:32px;padding:4px 8px;" title="${escapeHtml(t('derramaPaid'))}">
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`, true);
}

function markAllBatchDerramaPaid_() {
  document.querySelectorAll('#modal-body .bd-pag-val').forEach(inp => {
    const pis = inp.getAttribute('data-pis');
    const assInp = document.querySelector(`#modal-body .bd-ass-val[data-pis="${CSS.escape(pis)}"]`);
    if (assInp) inp.value = assInp.value;
  });
}

async function submitBatchDerrama_(idDerrama) {
  const entries = Array.from(document.querySelectorAll('#modal-body .bd-pag-val')).map(inp => {
    const pis = inp.getAttribute('data-pis');
    const assInp = document.querySelector(`#modal-body .bd-ass-val[data-pis="${CSS.escape(pis)}"]`);
    return {
      pis,
      importAssignat: Number(assInp ? assInp.value : 0) || 0,
      importPagat: Number(inp.value) || 0
    };
  });
  setModalBusy(true);
  try {
    await callApi('updateDerramaPaymentsBatch', window.STATE.token, idDerrama, entries);
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    loadTreasury();
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalReviewMovement(idHash) {
  const m = window.STATE.cache.treasury.movements.find(x => x.idHash === idHash);
  if (!m) return;
  const cats = window._treasuryCats || ['Altres'];
  const catOpts = cats.map(c => `<option value="${escapeHtml(c)}" ${m.categoria === c ? 'selected' : ''}>${escapeHtml(tVal(c))}</option>`).join('');
  const derrames = ((window.STATE.cache.treasury && window.STATE.cache.treasury.derrames) || []).filter(d => d.estat !== 'Tancada');
  const derOpts = [`<option value="">${escapeHtml(t('derramaNoLink'))}</option>`]
    .concat(derrames.map(d => `<option value="${escapeHtml(d.idDerrama)}">${escapeHtml(d.titol)}</option>`)).join('');

  openModal(t('reviewMovement'), `
    <p style="margin-top:0;font-size:13px;color:var(--muted);">${escapeHtml(formatDateShort_(m.data))} · <strong>${escapeHtml(m.concepte)}</strong> (${escapeHtml(formatEur(m.import))})</p>
    <form onsubmit="event.preventDefault(); submitReviewMovement('${escapeHtml(m.idHash)}');">
      <label for="m-mv-cat">${t('colCategory')}</label>
      <select id="m-mv-cat" onchange="onReviewCatChange_()">${catOpts}</select>
      <div id="m-mv-derrama-wrap" class="${m.categoria === 'Derrama' && derrames.length > 0 ? '' : 'hidden'}" style="padding:10px;border-radius:10px;background:var(--surface-low);border:1px solid var(--border);margin-bottom:10px;">
        <label for="m-mv-der" style="margin-top:0;">${escapeHtml(t('derramaLinkBank'))}</label>
        <select id="m-mv-der" onchange="onReviewDerramaChange_()">${derOpts}</select>
        <label for="m-mv-der-pis">${escapeHtml(t('colFlat'))}</label>
        <select id="m-mv-der-pis"><option value="">—</option></select>
      </div>
      <label for="m-mv-est">${t('colStatus')}</label>
      <select id="m-mv-est">
        <option value="Conciliat" ${m.estat === 'Conciliat' ? 'selected' : ''}>${escapeHtml(tVal('Conciliat'))}</option>
        <option value="Pendent de revisar" ${m.estat.includes('Pendent') ? 'selected' : ''}>${escapeHtml(tVal('Pendent de revisar'))}</option>
      </select>
      <label for="m-mv-ref">${t('refLabel')}</label>
      <input id="m-mv-ref" value="${escapeHtml(m.referencia)}" placeholder="Pis 4-1 / Fra. 130-23">
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

function onReviewCatChange_() {
  const cat = (document.getElementById('m-mv-cat') || {}).value;
  const wrap = document.getElementById('m-mv-derrama-wrap');
  const derrames = ((window.STATE.cache.treasury && window.STATE.cache.treasury.derrames) || []).filter(d => d.estat !== 'Tancada');
  if (wrap) wrap.classList.toggle('hidden', cat !== 'Derrama' || derrames.length === 0);
}

function onReviewDerramaChange_() {
  const idDer = (document.getElementById('m-mv-der') || {}).value;
  const pisSel = document.getElementById('m-mv-der-pis');
  if (!pisSel) return;
  const der = ((window.STATE.cache.treasury && window.STATE.cache.treasury.derrames) || []).find(d => d.idDerrama === idDer);
  if (!der) {
    pisSel.innerHTML = '<option value="">—</option>';
    return;
  }
  pisSel.innerHTML = '<option value="">—</option>' + (der.pagaments || []).map(p =>
    `<option value="${escapeHtml(p.pis)}">${escapeHtml(formatPis_(p.pis))} · ${escapeHtml(p.nom)} (${escapeHtml(tVal(p.estat))})</option>`
  ).join('');
}

async function submitReviewMovement(idHash) {
  const categoria = document.getElementById('m-mv-cat').value;
  const estat = document.getElementById('m-mv-est').value;
  const referencia = document.getElementById('m-mv-ref').value.trim();
  const idDer = (document.getElementById('m-mv-der') || {}).value || '';
  const pisDer = (document.getElementById('m-mv-der-pis') || {}).value || '';
  const linkDerrama = (categoria === 'Derrama' && idDer && pisDer) ? { idDerrama: idDer, pis: pisDer } : null;

  setModalBusy(true);
  try {
    await callApi('updateBankMovement', window.STATE.token, idHash, categoria, estat, referencia, linkDerrama);
    closeModal();
    if (linkDerrama) {
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      loadTreasury();
      return;
    }
    const movs = (window.STATE.cache.treasury && window.STATE.cache.treasury.movements) || [];
    const target = movs.find(x => x.idHash === idHash);
    if (target) {
      target.categoria = categoria;
      target.estat = estat;
      target.referencia = referencia;
    }
    if (window.STATE.cache.dashboard && window.STATE.cache.dashboard.bank) {
      window.STATE.cache.dashboard.bank.pendingReview = movs.filter(x => String(x.estat || '').toLowerCase().includes('pendent')).length;
    }
    saveDataCache_();
    showToast(t('savedOk'), 'ok');
    renderTreasury_(window.STATE.cache.treasury);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function uploadBankCsv(btn) {
  const input = document.getElementById('csv-file-input');
  if (!input.files || !input.files[0]) return showToast(t('selectCsvFirst'), 'error');
  if (btn) btn.disabled = true;
  showToast(t('loading'));
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const res = await callApi('importCaixaBankCsvText', window.STATE.token, e.target.result);
      showToast(t('importedSummary').replace('{ins}', res.inserted).replace('{dup}', res.duplicates), 'ok');
      invalidateCaches_(['dashboard']);
      navigate('treasury', true);
    } catch (err) {
      if (btn) btn.disabled = false;
      onGasError(err);
    }
  };
  reader.readAsText(input.files[0], 'UTF-8');
}

async function syncBankFolder(btn) {
  if (btn) btn.disabled = true;
  showToast(t('loading'));
  try {
    const res = await callApi('processPendingBankFolder', window.STATE.token);
    showToast(t('folderSyncedSummary').replace('{files}', res.filesProcessed).replace('{ins}', res.totalInserted).replace('{dup}', res.totalDuplicates), 'ok');
    invalidateCaches_(['dashboard']);
    navigate('treasury', true);
  } catch (err) {
    if (btn) btn.disabled = false;
    onGasError(err);
  }
}

async function loadMeetings() {
  try {
    const res = await callApi('getMeetingsData', window.STATE.token);
    window.STATE.cache.meetings = res;
    saveDataCache_();
    renderMeetings_(res);
  } catch (err) { onGasError(err); }
}

function invalidateMeetingsCache_() {
  invalidateCaches_(['meetings', 'dashboard', 'works']);
}

function recalcMeetingStats_(r) {
  const approvedExec = (r.punts || []).filter(p => p.decisio === 'Aprovat' && p.requereixActuacio);
  const fets = approvedExec.filter(p => p.estatExecucio === 'Fet').length;
  const enCurs = approvedExec.filter(p => p.estatExecucio === 'En curs').length;
  const total = approvedExec.length;
  r.stats = {
    total,
    fets,
    enCurs,
    noFets: total - fets - enCurs,
    percentatge: total > 0 ? Math.round((fets / total) * 100) : 0
  };
}

function silentRefresh_(section) {
  const map = {
    dashboard: ['getDashboardData', renderDashboard_],
    myflat: ['getMyProfile', renderMyFlat_],
    treasury: ['getTreasuryData', renderTreasury_],
    meetings: ['getMeetingsData', renderMeetings_],
    works: ['getWorksData', renderWorks_],
    services: ['getServicesData', renderServices_],
    admin: ['getAdminData', renderAdmin_]
  };
  const entry = map[section];
  if (!entry) return;
  const [action, renderer] = entry;
  const args = section === 'treasury' ? [window.STATE.token, (window.STATE.cache.treasury && window.STATE.cache.treasury.quotaYear) || getCurrentYearSuffix_()] : [window.STATE.token];
  callApi(action, ...args).then(res => {
    window.STATE.cache[section] = res;
    saveDataCache_();
    if (window.STATE.activeNav === section) renderer(res);
  }).catch(() => {});
}

function decisionBadge_(dec) {
  if (dec === 'Aprovat') return `<span class="badge badge-ok">${escapeHtml(t('approvedLabel'))}</span>`;
  if (dec === 'No aprovat') return `<span class="badge badge-danger">${escapeHtml(t('notApprovedLabel'))}</span>`;
  if (dec === 'Ajornat') return `<span class="badge badge-warn">${escapeHtml(t('deferredLabel'))}</span>`;
  return `<span class="badge">${escapeHtml(t('pendingLabel'))}</span>`;
}

function execBadge_(estat) {
  if (estat === 'Fet') return `<span class="badge badge-ok">${escapeHtml(t('doneLabel'))}</span>`;
  if (estat === 'En curs') return `<span class="badge badge-warn">${escapeHtml(t('inProgressLabel'))}</span>`;
  return `<span class="badge">${escapeHtml(t('notDoneLabel'))}</span>`;
}

function meetingStatusBadge_(estat) {
  const lbl = tMeetingStatus(estat);
  if (estat === 'Acta_Aprovada' || estat === 'Tancada') return `<span class="badge badge-ok">${escapeHtml(lbl)}</span>`;
  if (estat === 'Acta_Esborrany' || estat === 'Convocada') return `<span class="badge badge-warn">${escapeHtml(lbl)}</span>`;
  return `<span class="badge">${escapeHtml(lbl)}</span>`;
}

function meetingStepperHtml_(estat) {
  const steps = [
    { key: 'Esborrany_Convocatoria', label: t('stepDraft') },
    { key: 'Convocada', label: t('stepCalled') },
    { key: 'Acta_Esborrany', label: t('stepActaDraft') },
    { key: 'Acta_Aprovada', label: t('stepActaApproved') }
  ];
  const curIdx = estat === 'Tancada' ? 3 : Math.max(0, steps.findIndex(s => s.key === estat));
  return `<div class="stepper" aria-label="${escapeHtml(t('colStatus'))}">
    ${steps.map((st, i) => {
      const cls = i < curIdx ? 'is-done' : (i === curIdx ? 'is-current' : '');
      const mark = i < curIdx ? icon('check') : `${i + 1}.`;
      return `${i > 0 ? '<span class="step-sep">›</span>' : ''}<span class="step-item ${cls}">${mark} ${escapeHtml(st.label)}</span>`;
    }).join('')}
  </div>`;
}

function switchMeetingsTab(tab) {
  window._mtTab = tab;
  if (window.STATE.cache.meetings) renderMeetings_(window.STATE.cache.meetings);
}

function setComplianceFilter(filter) {
  window._mtCompFilter = filter;
  if (window.STATE.cache.meetings) renderMeetings_(window.STATE.cache.meetings);
}

function moveMeeting(idReunio, dir) {
  const mt = window.STATE.cache.meetings;
  if (!mt || !Array.isArray(mt.reunions)) return;
  const idx = mt.reunions.findIndex(r => r.idReunio === idReunio);
  const target = idx + dir;
  if (idx === -1 || target < 0 || target >= mt.reunions.length) return;
  const arr = mt.reunions.slice();
  const tmp = arr[idx];
  arr[idx] = arr[target];
  arr[target] = tmp;
  mt.reunions = arr;
  mt.hasCustomOrder = true;
  saveDataCache_();
  renderMeetings_(mt);
  const order = arr.map(r => r.idReunio);
  callApi('saveMeetingsOrder', window.STATE.token, order).catch(() => {});
}

function resetMeetingsOrder() {
  const mt = window.STATE.cache.meetings;
  if (!mt || !Array.isArray(mt.reunions)) return;
  mt.reunions = mt.reunions.slice().sort((a, b) => {
    const cmp = String(b.data || '').localeCompare(String(a.data || ''));
    if (cmp !== 0) return cmp;
    return (b.rowNumber || 0) - (a.rowNumber || 0);
  });
  mt.hasCustomOrder = false;
  saveDataCache_();
  renderMeetings_(mt);
  callApi('saveMeetingsOrder', window.STATE.token, []).catch(() => {});
}

function renderMeetings_(res) {
  const tab = window._mtTab || 'TOPICS';
  const compFilter = window._mtCompFilter || 'ALL';
  const reunions = res.reunions || [];
  const worksById = {};
  (res.works || []).forEach(w => { worksById[w.id] = w; });

  const convocatoriesList = reunions.filter(r => r.estat === 'Esborrany_Convocatoria' || r.estat === 'Convocada');
  const actesList = reunions.filter(r => r.estat === 'Acta_Esborrany' || r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
  const openTopicsCount = (res.topics || []).filter(tp => tp.estat === 'Obert').length;

  const approvedActas = reunions.filter(r => r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
  let gTotal = 0, gFets = 0;
  approvedActas.forEach(r => {
    (r.punts || []).forEach(p => {
      if (p.decisio === 'Aprovat' && p.requereixActuacio) {
        gTotal++;
        if (p.estatExecucio === 'Fet') gFets++;
      }
    });
  });
  const gPct = gTotal > 0 ? Math.round((gFets / gTotal) * 100) : 0;

  const renderMeetingCard = (r, idx, listLen, applyPointFilter) => {
    const allPunts = r.punts || [];
    const hasActa = (r.estat === 'Acta_Esborrany' || r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
    const isApprovedActa = (r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
    const isDraft = r.estat === 'Esborrany_Convocatoria';
    const isCalled = r.estat === 'Convocada';
    const isActaDraft = r.estat === 'Acta_Esborrany';

    const punts = applyPointFilter && compFilter !== 'ALL'
      ? allPunts.filter(pt => {
          if (!pt.requereixActuacio || pt.decisio !== 'Aprovat') return false;
          if (compFilter === 'PENDING') return pt.estatExecucio !== 'Fet';
          if (compFilter === 'DONE') return pt.estatExecucio === 'Fet';
          return true;
        })
      : allPunts;

    return `
      <details class="card md-accordion" ${idx === 0 ? 'open' : ''}>
        <summary class="md-accordion-summary">
          <div class="md-accordion-title">
            <span>${icon('meetings')} ${escapeHtml(formatShortDate_(r.data))} · ${escapeHtml(tVal(r.tipus))}</span>
            ${meetingStatusBadge_(r.estat)}
          </div>
          <div class="md-accordion-right">
            ${r.stats && r.stats.total > 0 && hasActa ? `
              <div class="progress-wrap" title="${escapeHtml(t('complianceRate'))}">
                <div class="progress-track" role="progressbar" aria-valuenow="${r.stats.percentatge}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(t('complianceRate'))}">
                  <div class="progress-fill ${r.stats.percentatge === 100 ? 'is-complete' : ''}" style="width:${r.stats.percentatge}%;"></div>
                </div>
                <span class="progress-label">${r.stats.fets}/${r.stats.total} (${r.stats.percentatge}%)</span>
              </div>` : ''}
            <span class="badge">${allPunts.length} ${escapeHtml(t('pointsCount'))}</span>
            ${res.isBoard && listLen > 1 ? `
              <button type="button" class="btn btn-sm btn-icon" onclick="event.preventDefault(); event.stopPropagation(); moveMeeting('${escapeHtml(r.idReunio)}', -1)" ${idx === 0 ? 'disabled' : ''} aria-label="Moure amunt">${icon('chevron-up')}</button>
              <button type="button" class="btn btn-sm btn-icon" onclick="event.preventDefault(); event.stopPropagation(); moveMeeting('${escapeHtml(r.idReunio)}', 1)" ${idx === listLen - 1 ? 'disabled' : ''} aria-label="Moure avall">${icon('chevron-down')}</button>
            ` : ''}
            <span class="md-accordion-chevron" aria-hidden="true">${icon('chevron-down')}</span>
          </div>
        </summary>
        <div class="md-accordion-body">
          ${meetingStepperHtml_(r.estat)}
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding-top:12px;">
            <div style="font-size:13px;color:var(--muted);">
              ${escapeHtml(r.hora || '-')} · ${escapeHtml(r.lloc || '-')}
              ${r.assistents ? ` · ${escapeHtml(r.assistents)}` : ''}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${r.docConvUrl ? `<a class="btn btn-sm" href="${escapeHtml(safeUrl_(r.docConvUrl))}" target="_blank" rel="noopener">${icon('file')} ${escapeHtml(t('viewConvDoc'))} ${icon('external-link')}</a>` : ''}
              ${r.docActaUrl ? `<a class="btn btn-sm" href="${escapeHtml(safeUrl_(r.docActaUrl))}" target="_blank" rel="noopener">${icon('file')} ${escapeHtml(t('viewActaDoc'))} ${icon('external-link')}</a>` : ''}
              ${hasActa ? `<button type="button" class="btn btn-sm ${isApprovedActa ? 'btn-primary' : ''}" onclick="printActa('${escapeHtml(r.idReunio)}')">${icon('file')} ${escapeHtml(t('printActaPdf'))}</button>` : ''}
            </div>
          </div>

          ${res.isBoard ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
              ${!hasActa ? `<button type="button" class="btn btn-sm" onclick="modalAddPoint('${escapeHtml(r.idReunio)}')">${icon('plus')} ${escapeHtml(t('addPoint'))}</button>` : ''}
              ${isActaDraft ? `<button type="button" class="btn btn-sm" onclick="modalAddPoint('${escapeHtml(r.idReunio)}', true)">${icon('plus')} ${escapeHtml(t('addActaNote'))}</button>` : ''}
              ${!hasActa ? `<button type="button" class="btn btn-sm ${isDraft ? 'btn-primary' : ''}" onclick="runGenerateConvocatoria(this, '${escapeHtml(r.idReunio)}')">${icon('file')} ${escapeHtml(t('generateConvDoc'))}</button>` : ''}
              ${allPunts.length > 0 && !isApprovedActa ? `<button type="button" class="btn btn-sm ${isCalled ? 'btn-primary' : ''}" onclick="modalVotePoints('${escapeHtml(r.idReunio)}')">${icon('check-circle')} ${escapeHtml(t('votePoints'))}</button>` : ''}
              ${allPunts.length > 0 && !hasActa ? `<button type="button" class="btn btn-sm ${!isDraft ? 'btn-primary' : ''}" onclick="modalTransferActa('${escapeHtml(r.idReunio)}')">${icon('file')} ${escapeHtml(t('transferToActa'))}</button>` : ''}
              ${isActaDraft ? `<button type="button" class="btn btn-sm btn-primary" onclick="runApproveActa(this, '${escapeHtml(r.idReunio)}')">${icon('lock')} ${escapeHtml(t('approveActaBtn'))}</button>` : ''}
              ${!isApprovedActa ? `<button type="button" class="btn btn-sm btn-icon" onclick="modalEditMeeting('${escapeHtml(r.idReunio)}')" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button>` : ''}
              ${!isApprovedActa ? `<button type="button" class="btn btn-sm btn-icon" onclick="runDeleteMeeting('${escapeHtml(r.idReunio)}')" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}
            </div>` : ''}

          <div class="point-list">
            ${punts.length === 0 ? `<div class="empty-state">${escapeHtml(allPunts.length === 0 ? t('addPoint') : t('noCompliancePoints'))}</div>` : punts.map(pt => `
              <div class="point-card">
                <div class="point-card-header">
                  <div class="point-card-title">${pt.ordre}. ${escapeHtml(pt.titol)}</div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${decisionBadge_(pt.decisio)}
                    ${isApprovedActa && pt.decisio === 'Aprovat' && pt.requereixActuacio ? execBadge_(pt.estatExecucio) : ''}
                  </div>
                </div>
                ${pt.descripcio ? `<div class="point-card-desc">${escapeHtml(pt.descripcio)}</div>` : ''}
                ${pt.detallAcord ? `<div class="point-card-desc"><strong>${escapeHtml(t('agreementDetailLabel'))}:</strong> ${escapeHtml(pt.detallAcord)}</div>` : ''}
                <div class="point-card-meta">
                  ${pt.responsable ? `<span>${escapeHtml(t('responsibleLabel'))}: ${escapeHtml(pt.responsable)}</span>` : ''}
                  ${pt.dataLimit ? `<span>· ${escapeHtml(t('dueDateLabel'))}: ${escapeHtml(formatShortDate_(pt.dataLimit))}</span>` : ''}
                  ${pt.dataCompliment ? `<span>· ${escapeHtml(t('doneLabel'))}: ${escapeHtml(formatShortDate_(pt.dataCompliment))}</span>` : ''}
                </div>
                <div class="point-card-actions">
                  ${res.isBoard && isApprovedActa && pt.decisio === 'Aprovat' && pt.requereixActuacio ? `
                    <button type="button" class="btn btn-sm ${pt.estatExecucio === 'Fet' ? 'btn-tonal-ok' : ''}"
                      aria-pressed="${pt.estatExecucio === 'Fet'}"
                      aria-label="${escapeHtml(pt.estatExecucio === 'Fet' ? t('notDoneLabel') : t('doneLabel'))}: ${escapeHtml(pt.titol)}"
                      onclick="togglePointDone(this, '${escapeHtml(pt.idPunt)}', '${pt.estatExecucio === 'Fet' ? 'No fet' : 'Fet'}')">
                      ${pt.estatExecucio === 'Fet' ? icon('check-circle') + ' ' + escapeHtml(t('doneLabel')) : icon('check') + ' ' + escapeHtml(t('doneLabel'))}
                    </button>` : ''}
                  <button type="button" class="btn btn-sm" data-ent-type="Punt_Reunio" data-ent-id="${escapeHtml(pt.idPunt)}" data-ent-title="${escapeHtml(pt.titol)}" onclick="modalEntityDocs(this.dataset.entType, this.dataset.entId, this.dataset.entTitle)">
                    ${icon('paperclip')} ${escapeHtml(t('docsLinked'))} (${(pt.docs || []).length})
                  </button>
                  ${pt.idActuacioObra ? pt.idActuacioObra.split(',').map(s => s.trim()).filter(Boolean).map(wId => {
                    const w = worksById[wId];
                    const wLabel = w ? w.titol : wId;
                    return `<button type="button" class="btn btn-sm btn-tonal-ok" onclick="focusWork('${escapeHtml(wId)}')" title="${escapeHtml(t('workLinkedBadge'))}">${icon('works')} ${escapeHtml(wLabel)}</button>`;
                  }).join('') : (res.isBoard && pt.requereixActuacio ? `<button type="button" class="btn btn-sm" onclick="runCreateWorkFromPoint(this, '${escapeHtml(pt.idPunt)}')">${icon('works')} ${escapeHtml(t('convertToWorkBtn'))}</button>` : '')}
                  ${res.isBoard ? `<button type="button" class="btn btn-sm btn-icon" onclick="modalEditPoint('${escapeHtml(r.idReunio)}', '${escapeHtml(pt.idPunt)}')" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button>` : ''}
                  ${res.isBoard && !isApprovedActa ? `<button type="button" class="btn btn-sm btn-icon" onclick="runDeletePoint('${escapeHtml(pt.idPunt)}')" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </details>`;
  };

  let tabHtml = '';
  const guideMap = {
    TOPICS: t('guideTopics'),
    CONVOCATORIES: t('guideConvocatories'),
    ACTES: t('guideActes'),
    DOCS: t('guideDocs')
  };
  const guideHtml = `<p style="margin:0 0 12px;font-size:13px;color:var(--muted);">${escapeHtml(guideMap[tab] || '')}</p>`;

  if (tab === 'TOPICS') {
    const topicsList = res.topics || [];
    tabHtml = guideHtml + `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h3 style="margin:0;">${escapeHtml(t('tabTopics'))} (${topicsList.length})</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" onclick="modalNewTopic()">${icon('plus')} ${escapeHtml(t('proposeTopic'))}</button>
            ${res.isBoard ? `<button type="button" class="btn btn-sm btn-primary" onclick="createConvFromSelectedTopics()">${icon('meetings')} ${escapeHtml(t('createConvFromTopics'))}</button>` : ''}
          </div>
        </div>
        <div class="table-wrap" style="margin-top:10px;">
          <table class="mobile-cards">
            <thead><tr>${res.isBoard ? `<th style="width:32px;"></th>` : ''}<th>${escapeHtml(t('colTitle'))}</th><th>${escapeHtml(t('colProposedBy'))}</th><th>${escapeHtml(t('colPriority'))}</th><th>${escapeHtml(t('colStatus'))}</th>${res.isBoard ? `<th>${escapeHtml(t('colActions'))}</th>` : ''}</tr></thead>
            <tbody>${topicsList.length === 0 ? `<tr><td colspan="${res.isBoard ? 6 : 4}" class="empty-state">—</td></tr>` : topicsList.map(tp => `<tr>${res.isBoard ? `<td data-label=""><input type="checkbox" class="mt-topic-select-cb" value="${escapeHtml(tp.id)}" ${tp.estat === 'Obert' ? 'checked' : ''} ${tp.estat === 'Resolt' ? 'disabled' : ''} aria-label="${escapeHtml(tp.titol)}"></td>` : ''}<td data-label="${escapeHtml(t('colTitle'))}"><strong>${escapeHtml(tp.titol)}</strong>${tp.detall ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(tp.detall)}</div>` : ''}</td><td data-label="${escapeHtml(t('colProposedBy'))}">${escapeHtml(tp.proposatPer)}</td><td data-label="${escapeHtml(t('colPriority'))}">${escapeHtml(tVal(tp.prioritat))}</td><td data-label="${escapeHtml(t('colStatus'))}"><span class="badge">${escapeHtml(tVal(tp.estat))}</span></td>${res.isBoard ? `<td data-label="" style="white-space:nowrap;"><button type="button" class="btn btn-sm btn-icon" data-tid="${escapeHtml(tp.id || tp.rowNumber)}" onclick="modalEditTopic(this.dataset.tid, 'meetings')" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button> <button type="button" class="btn btn-sm btn-icon" data-tid="${escapeHtml(tp.id || tp.rowNumber)}" onclick="runDeleteTopic(this.dataset.tid, 'meetings')" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button></td>` : ''}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  } else if (tab === 'CONVOCATORIES') {
    if (convocatoriesList.length === 0) {
      tabHtml = guideHtml + `
        <div class="empty-state">
          <p style="margin-top:0;">${escapeHtml(t('noConvocatoriesYet'))}</p>
          ${res.isBoard ? `<button type="button" class="btn btn-primary" onclick="modalNewMeeting()">${icon('plus')} ${escapeHtml(t('newConvocatoria'))}</button>` : ''}
        </div>`;
    } else {
      const convBar = res.isBoard ? `
        <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <h3 style="margin:0;">${escapeHtml(t('tabConvocatories'))} (${convocatoriesList.length})</h3>
          <button type="button" class="btn btn-sm btn-primary" onclick="modalNewMeeting()">${icon('plus')} ${escapeHtml(t('newConvocatoria'))}</button>
        </div>` : '';
      tabHtml = guideHtml + convBar + convocatoriesList.map((r, idx) => renderMeetingCard(r, idx, convocatoriesList.length, false)).join('');
    }
  } else if (tab === 'ACTES') {
    const boardActesActions = res.isBoard ? `
      <div style="display:flex;gap:8px;flex-wrap:wrap;${gTotal > 0 ? 'margin-top:12px;' : ''}">
        <button type="button" class="btn btn-sm" onclick="modalImportActaFromDrive()">${icon('download')} ${escapeHtml(t('importActaBtn'))}</button>
        ${res.hasCustomOrder ? `<button type="button" class="btn btn-sm" onclick="resetMeetingsOrder()">${icon('refresh')} ${escapeHtml(t('resetMeetingsOrder'))}</button>` : ''}
      </div>` : '';
    const summaryHtml = (gTotal > 0 || res.isBoard) ? `
      <div class="card">
        ${gTotal > 0 ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <div style="font-weight:700;font-size:15px;">${escapeHtml(t('globalCompliance'))}</div>
              <div style="font-size:13px;color:var(--muted);">${gFets} / ${gTotal} (${gPct}%)</div>
            </div>
            <div class="filter-pills" style="margin:0;">
              <button type="button" class="pill-btn ${compFilter === 'ALL' ? 'active' : ''}" onclick="setComplianceFilter('ALL')">${escapeHtml(t('allStatuses'))}</button>
              <button type="button" class="pill-btn ${compFilter === 'PENDING' ? 'active' : ''}" onclick="setComplianceFilter('PENDING')">${escapeHtml(t('pendingLabel'))} (${gTotal - gFets})</button>
              <button type="button" class="pill-btn ${compFilter === 'DONE' ? 'active' : ''}" onclick="setComplianceFilter('DONE')">${escapeHtml(t('doneLabel'))} (${gFets})</button>
            </div>
          </div>
          <div class="progress-track" style="height:10px;"><div class="progress-fill ${gPct === 100 ? 'is-complete' : ''}" style="width:${gPct}%;"></div></div>
        ` : ''}
        ${boardActesActions}
      </div>` : '';

    if (actesList.length === 0) {
      tabHtml = guideHtml + `${summaryHtml}<div class="empty-state"><p style="margin:0;">${escapeHtml(t('noActesYet'))}</p></div>`;
    } else {
      tabHtml = guideHtml + summaryHtml + actesList.map((r, idx) => renderMeetingCard(r, idx, actesList.length, true)).join('');
    }
  } else {
    const rawMeetingDocs = (res.convocatories || []).concat(res.actes || []);
    const seenDocIds = new Set();
    const allMeetingDocs = rawMeetingDocs.filter(f => {
      const k = f.id || f.url || f.name;
      if (seenDocIds.has(k)) return false;
      seenDocIds.add(k);
      return true;
    });
    const groupsMap = {};
    allMeetingDocs.forEach(f => {
      const m = String(f.name || '').match(/^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2})/);
      const key = m ? m[1] : '_OTHER_';
      if (!groupsMap[key]) groupsMap[key] = [];
      groupsMap[key].push(f);
    });
    const groupKeys = Object.keys(groupsMap).sort((a, b) => {
      if (a === '_OTHER_') return 1;
      if (b === '_OTHER_') return -1;
      return b.localeCompare(a);
    });
    const groupedHtml = groupKeys.length === 0 ? '<div class="empty-state">—</div>' : groupKeys.map(key => {
      const label = key === '_OTHER_' ? t('otherDocsGroup') : (key.length === 10 ? formatShortDate_(key) : key);
      const files = groupsMap[key].slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
      return `
        <div style="margin-bottom:14px;">
          <div style="font-weight:700;font-size:13px;color:var(--primary);margin-bottom:6px;">${icon('calendar')} ${escapeHtml(label)}</div>
          <div class="doc-list" style="margin-bottom:0;">
            ${files.map(f => `<a class="doc-link" href="${escapeHtml(f.url)}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}
          </div>
        </div>`;
    }).join('');

    tabHtml = guideHtml + `
      <div class="card">
        <h3 style="margin-top:0;">${escapeHtml(t('convAndActes'))} (Drive)</h3>
        ${groupedHtml}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">${escapeHtml(t('noticesAndRules'))}</h3>
        <div class="doc-list" style="margin-bottom:0;">${(res.altresDocs || []).concat(res.comunicats || []).map(f => `<a class="doc-link" href="${escapeHtml(f.url)}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div>
      </div>`;
  }

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navMeetings'))}
    <div class="filter-pills" role="tablist" aria-label="${escapeHtml(t('navMeetings'))}">
      <button type="button" role="tab" aria-selected="${tab === 'TOPICS'}" class="pill-btn ${tab === 'TOPICS' ? 'active' : ''}" onclick="switchMeetingsTab('TOPICS')">1. ${escapeHtml(t('tabTopics'))} (${openTopicsCount})</button>
      <button type="button" role="tab" aria-selected="${tab === 'CONVOCATORIES'}" class="pill-btn ${tab === 'CONVOCATORIES' ? 'active' : ''}" onclick="switchMeetingsTab('CONVOCATORIES')">2. ${escapeHtml(t('tabConvocatories'))} (${convocatoriesList.length})</button>
      <button type="button" role="tab" aria-selected="${tab === 'ACTES'}" class="pill-btn ${tab === 'ACTES' ? 'active' : ''}" onclick="switchMeetingsTab('ACTES')">3. ${escapeHtml(t('tabActes'))} (${actesList.length})</button>
      <button type="button" role="tab" aria-selected="${tab === 'DOCS'}" class="pill-btn ${tab === 'DOCS' ? 'active' : ''}" onclick="switchMeetingsTab('DOCS')">${escapeHtml(t('tabDocsDrive'))}</button>
    </div>
    <div role="tabpanel">${tabHtml}</div>`;
}

function printActa(idReunio) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const r = reunions.find(x => x.idReunio === idReunio);
  if (!r) return;
  const dateStr = formatShortDate_(r.data) || r.data || '';
  const puntsHtml = (r.punts || []).map(pt => `
    <div style="margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #e2e8f0;page-break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline;">
        <div style="font-weight:700;font-size:14px;">${pt.ordre}. ${escapeHtml(pt.titol)}</div>
        <div style="font-size:12px;font-weight:600;padding:2px 8px;border:1px solid #94a3b8;border-radius:999px;white-space:nowrap;">${escapeHtml(tVal(pt.decisio))}</div>
      </div>
      ${pt.descripcio ? `<div style="margin-top:4px;font-size:13px;color:#334155;">${escapeHtml(pt.descripcio)}</div>` : ''}
      ${pt.detallAcord ? `<div style="margin-top:4px;font-size:13px;"><strong>${escapeHtml(t('agreementDetailLabel'))}:</strong> ${escapeHtml(pt.detallAcord)}</div>` : ''}
      ${(pt.responsable || pt.dataLimit) ? `<div style="margin-top:4px;font-size:12px;color:#475569;">${pt.responsable ? `${escapeHtml(t('responsibleLabel'))}: ${escapeHtml(pt.responsable)}` : ''}${pt.dataLimit ? ` · ${escapeHtml(t('dueDateLabel'))}: ${escapeHtml(formatShortDate_(pt.dataLimit))}` : ''}</div>` : ''}
    </div>`).join('');

  const html = `<!DOCTYPE html>
<html lang="${window.STATE.lang || 'ca'}">
<head>
  <meta charset="utf-8">
  <title>Acta ${escapeHtml(dateStr)} — Comunitat Saturno</title>
  <style>
    @page { margin: 18mm; }
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; line-height: 1.5; max-width: 800px; margin: 0 auto; padding: 20px; }
    .hdr { border-bottom: 2px solid #0b57d0; padding-bottom: 10px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .meta { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; font-size: 13px; margin-bottom: 20px; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 48px; page-break-inside: avoid; }
    .sig-box { border-top: 1px solid #334155; padding-top: 8px; font-size: 13px; min-height: 70px; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div style="font-size:18px;font-weight:800;color:#0b57d0;">Comunitat de Propietaris Saturno</div>
      <div style="font-size:12px;color:#475569;">Camí Nou, 14 · Caldes d'Estrac · CIF H59118687</div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:16px;font-weight:700;">ACTA (${escapeHtml(tVal(r.tipus))})</div>
      <div style="font-size:13px;color:#475569;">${escapeHtml(dateStr)}</div>
    </div>
  </div>
  <div class="meta">
    <div><strong>${escapeHtml(t('dateLabel'))}:</strong> ${escapeHtml(dateStr)} · <strong>${escapeHtml(t('hourLabel'))}:</strong> ${escapeHtml(r.hora || '-')} · <strong>${escapeHtml(t('placeLabel'))}:</strong> ${escapeHtml(r.lloc || '-')}</div>
    ${r.assistents ? `<div style="margin-top:4px;"><strong>${escapeHtml(t('attendeesLabel'))}:</strong> ${escapeHtml(r.assistents)}</div>` : ''}
    ${r.observacions ? `<div style="margin-top:4px;">${escapeHtml(r.observacions)}</div>` : ''}
  </div>
  ${puntsHtml || '<p>—</p>'}
  <div style="margin-top:28px;font-size:13px;">Caldes d'Estrac, ${escapeHtml(dateStr)}</div>
  <div class="sigs">
    <div class="sig-box">${escapeHtml(t('signaturePresident'))}</div>
    <div class="sig-box">${escapeHtml(t('signatureSecretary'))}</div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=750');
  if (win) {
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
    return;
  }
  const prev = document.getElementById('cs-print-frame');
  if (prev) prev.remove();
  const iframe = document.createElement('iframe');
  iframe.id = 'cs-print-frame';
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 250);
}

function modalImportActaFromDrive() {
  const mt = window.STATE.cache.meetings || {};
  const actes = (mt.actes || []).filter(f => !f.name.toLowerCase().endsWith('.pdf'));
  openModal(t('importActaBtn'), `
    <form onsubmit="event.preventDefault(); submitImportActaFromDrive();">
      <p style="margin-top:0;font-size:13px;color:var(--muted);">${escapeHtml(t('importActaDesc'))}</p>
      <label for="m-imp-acta">${escapeHtml(t('selectActaDoc'))}</label>
      <select id="m-imp-acta" required>
        ${actes.map(a => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)}</option>`).join('')}
      </select>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('importActaBtn'))}</button>
      </div>
    </form>`);
}

async function submitImportActaFromDrive() {
  const fileId = document.getElementById('m-imp-acta').value;
  setModalBusy(true);
  try {
    const res = await callApi('importActaFromDriveDoc', window.STATE.token, fileId);
    closeModal();
    showToast(`${t('importedPointsOk')} ${res.pointsImported}`, 'ok');
    window._mtTab = 'ACTES';
    invalidateMeetingsCache_();
    navigate('meetings', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalNewTopic() {
  openModal(t('proposeTopic'), `
    <form onsubmit="event.preventDefault(); submitNewTopic();">
      <label for="m-tp-titol">${escapeHtml(t('colTitle'))}</label><input id="m-tp-titol" required>
      <label for="m-tp-detall">${escapeHtml(t('detailLabel'))}</label><textarea id="m-tp-detall" rows="3"></textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

async function submitNewTopic() {
  const titol = document.getElementById('m-tp-titol').value;
  const detall = document.getElementById('m-tp-detall').value;
  const nav = window.STATE.activeNav === 'dashboard' ? 'dashboard' : 'meetings';
  setModalBusy(true);
  try {
    await callApi('savePendingTopic', window.STATE.token, { titol, detall });
    closeModal();
    showToast(t('savedOk'), 'ok');
    invalidateMeetingsCache_();
    navigate(nav, true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function findTopicByIdOrRow_(list, idOrRow) {
  const key = String(idOrRow || '');
  return (list || []).find(x => (x.id && String(x.id) === key) || String(x.rowNumber) === key);
}

function modalEditTopic(idOrRow, source) {
  const mt = window.STATE.cache.meetings || {};
  const db = window.STATE.cache.dashboard || {};
  const tp = findTopicByIdOrRow_(mt.topics, idOrRow) || findTopicByIdOrRow_(db.topics, idOrRow);
  if (!tp) return;
  const topicKey = tp.id || String(tp.rowNumber);
  openModal(t('editField'), `
    <form onsubmit="event.preventDefault(); submitEditTopic('${escapeHtml(topicKey)}', '${escapeHtml(source || 'meetings')}');">
      <label for="m-tpe-titol">${escapeHtml(t('colTitle'))}</label><input id="m-tpe-titol" value="${escapeHtml(tp.titol)}" required>
      <label for="m-tpe-detall">${escapeHtml(t('detailLabel'))}</label><textarea id="m-tpe-detall" rows="3">${escapeHtml(tp.detall || '')}</textarea>
      <label for="m-tpe-prop">${escapeHtml(t('colProposedBy'))}</label><input id="m-tpe-prop" value="${escapeHtml(tp.proposatPer || '')}">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label for="m-tpe-est">${escapeHtml(t('colStatus'))}</label>
          <select id="m-tpe-est">
            <option value="Obert" ${tp.estat === 'Obert' ? 'selected' : ''}>${escapeHtml(tVal('Obert'))}</option>
            <option value="Assignat" ${tp.estat === 'Assignat' ? 'selected' : ''}>${escapeHtml(tVal('Assignat'))}</option>
            <option value="Resolt" ${tp.estat === 'Resolt' ? 'selected' : ''}>${escapeHtml(tVal('Resolt'))}</option>
          </select>
        </div>
        <div>
          <label for="m-tpe-pri">${escapeHtml(t('colPriority'))}</label>
          <select id="m-tpe-pri">
            <option value="Alta" ${tp.prioritat === 'Alta' ? 'selected' : ''}>${escapeHtml(tVal('Alta'))}</option>
            <option value="Mitjana" ${tp.prioritat === 'Mitjana' ? 'selected' : ''}>${escapeHtml(tVal('Mitjana'))}</option>
            <option value="Baixa" ${tp.prioritat === 'Baixa' ? 'selected' : ''}>${escapeHtml(tVal('Baixa'))}</option>
            <option value="Proposta veí" ${tp.prioritat === 'Proposta veí' ? 'selected' : ''}>${escapeHtml(tVal('Proposta veí'))}</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

async function submitEditTopic(idOrRow, source) {
  const mt = window.STATE.cache.meetings || {};
  const db = window.STATE.cache.dashboard || {};
  const tp = findTopicByIdOrRow_(mt.topics, idOrRow) || findTopicByIdOrRow_(db.topics, idOrRow);
  const payload = {
    id: (tp && tp.id) || (String(idOrRow).startsWith('T-') ? String(idOrRow) : ''),
    rowNumber: tp ? tp.rowNumber : Number(idOrRow) || 0,
    titol: document.getElementById('m-tpe-titol').value,
    detall: document.getElementById('m-tpe-detall').value,
    proposatPer: document.getElementById('m-tpe-prop').value,
    estat: document.getElementById('m-tpe-est').value,
    prioritat: document.getElementById('m-tpe-pri').value
  };
  setModalBusy(true);
  try {
    await callApi('savePendingTopic', window.STATE.token, payload);
    closeModal();
    const applyTopic = (list) => (list || []).forEach(item => {
      if ((item.id && String(item.id) === String(idOrRow)) || String(item.rowNumber) === String(idOrRow)) Object.assign(item, payload);
    });
    if (window.STATE.cache.meetings) applyTopic(window.STATE.cache.meetings.topics);
    if (window.STATE.cache.dashboard) applyTopic(window.STATE.cache.dashboard.topics);
    saveDataCache_();
    if (source === 'dashboard' && window.STATE.cache.dashboard) renderDashboard_(window.STATE.cache.dashboard);
    else if (window.STATE.cache.meetings) renderMeetings_(window.STATE.cache.meetings);
    showToast(t('savedOk'), 'ok');
    silentRefresh_(source === 'dashboard' ? 'meetings' : 'dashboard');
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runDeleteTopic(idOrRow, source) {
  openConfirmModal(t('confirmDelete'), async () => {
    const match = (tp) => (tp.id && String(tp.id) === String(idOrRow)) || String(tp.rowNumber) === String(idOrRow);
    if (window.STATE.cache.meetings) {
      window.STATE.cache.meetings.topics = (window.STATE.cache.meetings.topics || []).filter(tp => !match(tp));
    }
    if (window.STATE.cache.dashboard) {
      window.STATE.cache.dashboard.topics = (window.STATE.cache.dashboard.topics || []).filter(tp => !match(tp));
      window.STATE.cache.dashboard.openTopicsCount = Math.max(0, (window.STATE.cache.dashboard.openTopicsCount || 1) - 1);
    }
    saveDataCache_();
    if (source === 'dashboard' && window.STATE.cache.dashboard) renderDashboard_(window.STATE.cache.dashboard);
    else if (window.STATE.cache.meetings) renderMeetings_(window.STATE.cache.meetings);

    try {
      await callApi('deletePendingTopic', window.STATE.token, idOrRow);
      showToast(t('savedOk'), 'ok');
      silentRefresh_(source === 'dashboard' ? 'dashboard' : 'meetings');
    } catch (err) { onGasError(err); }
  });
}

function modalEditMeeting(idReunio) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const r = reunions.find(x => x.idReunio === idReunio);
  if (!r) return;
  openModal(t('editField'), `
    <form onsubmit="event.preventDefault(); submitEditMeeting('${escapeHtml(idReunio)}');">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
        <div><label for="m-mte-data">${escapeHtml(t('dateLabel'))}</label><input id="m-mte-data" type="date" value="${escapeHtml(r.data)}" required></div>
        <div><label for="m-mte-tipus">${escapeHtml(t('typeLabel'))}</label><select id="m-mte-tipus"><option value="Ordinària" ${r.tipus === 'Ordinària' ? 'selected' : ''}>${escapeHtml(tVal('Ordinària'))}</option><option value="Extraordinària" ${r.tipus === 'Extraordinària' ? 'selected' : ''}>${escapeHtml(tVal('Extraordinària'))}</option></select></div>
        <div><label for="m-mte-hora">${escapeHtml(t('hourLabel'))}</label><input id="m-mte-hora" value="${escapeHtml(r.hora || '')}"></div>
        <div><label for="m-mte-lloc">${escapeHtml(t('placeLabel'))}</label><input id="m-mte-lloc" value="${escapeHtml(r.lloc || '')}"></div>
      </div>
      <label for="m-mte-obs">${escapeHtml(t('colNotes'))}</label><textarea id="m-mte-obs" rows="2">${escapeHtml(r.observacions || '')}</textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

async function submitEditMeeting(idReunio) {
  const payload = {
    idReunio,
    data: document.getElementById('m-mte-data').value,
    tipus: document.getElementById('m-mte-tipus').value,
    hora: document.getElementById('m-mte-hora').value,
    lloc: document.getElementById('m-mte-lloc').value,
    observacions: document.getElementById('m-mte-obs').value
  };
  setModalBusy(true);
  try {
    await callApi('saveMeeting', window.STATE.token, payload);
    closeModal();
    const mt = window.STATE.cache.meetings;
    if (mt && mt.reunions) {
      const r = mt.reunions.find(x => x.idReunio === idReunio);
      if (r) Object.assign(r, payload);
      saveDataCache_();
      renderMeetings_(mt);
    }
    showToast(t('savedOk'), 'ok');
    silentRefresh_('dashboard');
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runDeleteMeeting(idReunio) {
  openConfirmModal(t('confirmDelete'), async () => {
    const mt = window.STATE.cache.meetings;
    if (mt && mt.reunions) {
      mt.reunions = mt.reunions.filter(x => x.idReunio !== idReunio);
      saveDataCache_();
      renderMeetings_(mt);
    }
    try {
      await callApi('deleteMeeting', window.STATE.token, idReunio);
      showToast(t('savedOk'), 'ok');
      silentRefresh_('dashboard');
    } catch (err) { onGasError(err); }
  });
}

function workOptionsHtml_(selectedId, includeCreateOption) {
  const works = (window.STATE.cache.meetings && window.STATE.cache.meetings.works)
    || (window.STATE.cache.works && window.STATE.cache.works.works)
    || [];
  const sel = String(selectedId || '').trim();
  let html = `<option value="">${escapeHtml(t('noLinkedWork'))}</option>`;
  if (includeCreateOption) {
    html += `<option value="__NEW__">${escapeHtml(t('createNewWorkFromPoint'))}</option>`;
  }
  works.forEach(w => {
    const label = `${w.any ? `[${w.any}] ` : ''}${w.titol}`;
    html += `<option value="${escapeHtml(w.id)}" ${sel === w.id ? 'selected' : ''}>${escapeHtml(label)}</option>`;
  });
  return html;
}

async function runCreateWorkFromPoint(btn, idPunt, returnToWorks) {
  if (btn) btn.disabled = true;
  try {
    await callApi('createWorkFromPoint', window.STATE.token, { idPunt });
    showToast(t('workCreatedFromPointOk'), 'ok');
    delete window.STATE.cache.works;
    delete window.STATE.cache.dashboard;
    invalidateMeetingsCache_();
    navigate(returnToWorks ? 'works' : 'meetings', true);
  } catch (err) {
    if (btn) btn.disabled = false;
    onGasError(err);
  }
}

function modalEditPoint(idReunio, idPunt) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const r = reunions.find(x => x.idReunio === idReunio);
  const pt = r && (r.punts || []).find(p => p.idPunt === idPunt);
  if (!pt) return;
  openModal(t('editField'), `
    <form onsubmit="event.preventDefault(); submitEditPoint('${escapeHtml(idReunio)}', '${escapeHtml(idPunt)}');">
      <label for="m-pte-ord">#</label><input id="m-pte-ord" type="number" value="${pt.ordre}" required>
      <label for="m-pte-titol">${escapeHtml(t('colTitle'))}</label><input id="m-pte-titol" value="${escapeHtml(pt.titol)}" required>
      <label for="m-pte-desc">${escapeHtml(t('detailLabel'))}</label><textarea id="m-pte-desc" rows="3">${escapeHtml(pt.descripcio || '')}</textarea>
      <label for="m-pte-resp">${escapeHtml(t('responsibleLabel'))}</label><input id="m-pte-resp" value="${escapeHtml(pt.responsable || '')}">
      <label for="m-pte-lim">${escapeHtml(t('dueDateLabel'))}</label><input id="m-pte-lim" type="date" value="${escapeHtml(pt.dataLimit || '')}">
      <label for="m-pte-work">${escapeHtml(t('linkWorkLabel'))}</label>
      <select id="m-pte-work">${workOptionsHtml_(pt.idActuacioObra || '', true)}</select>
      <label class="check-row"><input type="checkbox" id="m-pte-req" ${pt.requereixActuacio ? 'checked' : ''}><span>${escapeHtml(t('requiresAction'))}</span></label>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

async function submitEditPoint(idReunio, idPunt) {
  const workSel = document.getElementById('m-pte-work').value;
  const createNewWork = workSel === '__NEW__';
  const payload = {
    idReunio,
    idPunt,
    ordre: Number(document.getElementById('m-pte-ord').value) || 1,
    titol: document.getElementById('m-pte-titol').value,
    descripcio: document.getElementById('m-pte-desc').value,
    responsable: document.getElementById('m-pte-resp').value,
    dataLimit: document.getElementById('m-pte-lim').value,
    requereixActuacio: document.getElementById('m-pte-req').checked,
    idActuacioObra: createNewWork ? '' : workSel
  };
  setModalBusy(true);
  try {
    await callApi('saveMeetingPoint', window.STATE.token, payload);
    if (createNewWork) {
      const cw = await callApi('createWorkFromPoint', window.STATE.token, { idPunt });
      if (cw && cw.id) payload.idActuacioObra = cw.id;
    }
    closeModal();
    delete window.STATE.cache.works;
    const mt = window.STATE.cache.meetings;
    if (createNewWork) {
      invalidateMeetingsCache_();
      navigate('meetings', true);
    } else if (mt && mt.reunions) {
      const r = mt.reunions.find(x => x.idReunio === idReunio);
      const pt = r && (r.punts || []).find(p => p.idPunt === idPunt);
      if (pt) {
        Object.assign(pt, payload);
        r.punts.sort((a, b) => a.ordre - b.ordre);
        recalcMeetingStats_(r);
        saveDataCache_();
        renderMeetings_(mt);
      }
    }
    showToast(t('savedOk'), 'ok');
    silentRefresh_('dashboard');
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function createConvFromSelectedTopics() {
  const ids = Array.from(document.querySelectorAll('.mt-topic-select-cb:checked')).map(cb => cb.value);
  modalNewMeeting(ids);
}

function modalNewMeeting(preselectedIds) {
  const today = new Date().toISOString().slice(0, 10);
  const mt = window.STATE.cache.meetings || {};
  const availableTopics = (mt.topics || []).filter(tp => tp.estat !== 'Resolt');
  const hasExplicit = Array.isArray(preselectedIds);
  openModal(t('newConvocatoria'), `
    <form onsubmit="event.preventDefault(); submitNewMeeting();">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
        <div><label for="m-mt-data">${escapeHtml(t('dateLabel'))}</label><input id="m-mt-data" type="date" value="${today}" required></div>
        <div><label for="m-mt-tipus">${escapeHtml(t('typeLabel'))}</label><select id="m-mt-tipus"><option value="Ordinària">${escapeHtml(tVal('Ordinària'))}</option><option value="Extraordinària">${escapeHtml(tVal('Extraordinària'))}</option></select></div>
        <div><label for="m-mt-hora">${escapeHtml(t('hourLabel'))}</label><input id="m-mt-hora" value="19:00h"></div>
        <div><label for="m-mt-lloc">${escapeHtml(t('placeLabel'))}</label><input id="m-mt-lloc" value="Vestíbul / Escala"></div>
      </div>
      ${availableTopics.length > 0 ? `
        <div style="margin:6px 0 12px;">
          <label>${escapeHtml(t('importOpenTopics'))}</label>
          ${availableTopics.map(tp => {
            const checked = hasExplicit ? preselectedIds.includes(tp.id) : tp.estat === 'Obert';
            return `
              <label class="check-row">
                <input type="checkbox" class="m-mt-topic-cb" value="${escapeHtml(tp.id)}" data-title="${escapeHtml(tp.titol)}" data-desc="${escapeHtml(tp.detall)}" ${checked ? 'checked' : ''}>
                <span>${escapeHtml(tp.titol)} <span style="font-size:11px;color:var(--muted);">(${escapeHtml(tVal(tp.estat))})</span></span>
              </label>`;
          }).join('')}
        </div>` : ''}
      <label for="m-mt-ordre">${escapeHtml(t('agendaLabel'))}</label>
      <textarea id="m-mt-ordre" rows="4">Lectura i aprovació de l'acta anterior\nEstat de comptes i tresoreria\nPrecs i preguntes</textarea>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`, true);
}

async function submitNewMeeting() {
  const punts = [];
  document.querySelectorAll('.m-mt-topic-cb:checked').forEach(cb => {
    punts.push({
      origenTemaId: cb.value,
      titol: cb.getAttribute('data-title'),
      descripcio: cb.getAttribute('data-desc') || '',
      requereixActuacio: true
    });
  });
  const lines = document.getElementById('m-mt-ordre').value.split('\n').map(l => l.trim()).filter(Boolean);
  lines.forEach(l => {
    const lower = l.toLowerCase();
    const isInfo = lower.includes('lectura') || lower.includes('precs') || lower.includes('ruegos');
    punts.push({ titol: l, descripcio: '', requereixActuacio: !isInfo });
  });

  const payload = {
    data: document.getElementById('m-mt-data').value,
    tipus: document.getElementById('m-mt-tipus').value,
    hora: document.getElementById('m-mt-hora').value,
    lloc: document.getElementById('m-mt-lloc').value,
    punts
  };
  setModalBusy(true);
  try {
    await callApi('saveMeeting', window.STATE.token, payload);
    closeModal();
    showToast(t('savedOk'), 'ok');
    window._mtTab = 'CONVOCATORIES';
    invalidateMeetingsCache_();
    navigate('meetings', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalAddPoint(idReunio, isActaNote) {
  openModal(isActaNote ? t('addActaNote') : t('addPoint'), `
    <form onsubmit="event.preventDefault(); submitAddPoint('${escapeHtml(idReunio)}');">
      ${isActaNote ? `<p style="margin-top:0;font-size:12px;color:var(--muted);">${escapeHtml(t('actaNoteHint'))}</p>` : ''}
      <label for="m-pt-titol">${escapeHtml(t('colTitle'))}</label><input id="m-pt-titol" required>
      <label for="m-pt-desc">${escapeHtml(t('detailLabel'))}</label><textarea id="m-pt-desc" rows="3"></textarea>
      <label for="m-pt-resp">${escapeHtml(t('responsibleLabel'))}</label><input id="m-pt-resp" placeholder="President / Proveïdor...">
      <label for="m-pt-work">${escapeHtml(t('linkWorkLabel'))}</label>
      <select id="m-pt-work">${workOptionsHtml_('', false)}</select>
      <label class="check-row"><input type="checkbox" id="m-pt-req" ${isActaNote ? '' : 'checked'}><span>${escapeHtml(t('requiresAction'))}</span></label>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`);
}

async function submitAddPoint(idReunio) {
  const payload = {
    idReunio,
    titol: document.getElementById('m-pt-titol').value,
    descripcio: document.getElementById('m-pt-desc').value,
    responsable: document.getElementById('m-pt-resp').value,
    idActuacioObra: document.getElementById('m-pt-work').value,
    requereixActuacio: document.getElementById('m-pt-req').checked
  };
  setModalBusy(true);
  try {
    await callApi('saveMeetingPoint', window.STATE.token, payload);
    closeModal();
    showToast(t('savedOk'), 'ok');
    delete window.STATE.cache.works;
    invalidateMeetingsCache_();
    navigate('meetings', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runDeletePoint(idPunt) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('deleteMeetingPoint', window.STATE.token, idPunt);
      showToast(t('savedOk'), 'ok');
      invalidateMeetingsCache_();
      navigate('meetings', true);
    } catch (err) { onGasError(err); }
  });
}

async function runGenerateConvocatoria(btn, idReunio) {
  if (btn) btn.disabled = true;
  showToast(t('generatingDoc'));
  try {
    const res = await callApi('generateConvocatoriaFromMeeting', window.STATE.token, idReunio);
    showToast(t('convCreated'), 'ok');
    if (res && res.url) {
      window.open(res.url, '_blank');
      openGeneratedDocModal(t('convCreated'), res.url, res.name);
    }
    invalidateMeetingsCache_();
    silentRefresh_('meetings');
  } catch (err) {
    if (btn) btn.disabled = false;
    onGasError(err);
  }
}

function modalVotePoints(idReunio) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const meeting = reunions.find(r => r.idReunio === idReunio);
  if (!meeting) return;

  openModal(t('votePoints'), `
    <form onsubmit="event.preventDefault(); submitVotePoints('${escapeHtml(idReunio)}');">
      <div class="point-list">
        ${(meeting.punts || []).map(pt => `
          <div class="point-card" data-punt-id="${escapeHtml(pt.idPunt)}">
            <div class="point-card-title">${pt.ordre}. ${escapeHtml(pt.titol)}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">
              <div>
                <label>${escapeHtml(t('decisionLabel'))}</label>
                <select class="vp-dec">
                  <option value="Pendent" ${pt.decisio === 'Pendent' ? 'selected' : ''}>${escapeHtml(t('pendingLabel'))}</option>
                  <option value="Aprovat" ${pt.decisio === 'Aprovat' ? 'selected' : ''}>${escapeHtml(t('approvedLabel'))}</option>
                  <option value="No aprovat" ${pt.decisio === 'No aprovat' ? 'selected' : ''}>${escapeHtml(t('notApprovedLabel'))}</option>
                  <option value="Ajornat" ${pt.decisio === 'Ajornat' ? 'selected' : ''}>${escapeHtml(t('deferredLabel'))}</option>
                </select>
              </div>
              <div>
                <label>${escapeHtml(t('responsibleLabel'))}</label>
                <input class="vp-resp" value="${escapeHtml(pt.responsable || '')}" placeholder="President / Secretari">
              </div>
            </div>
            <label>${escapeHtml(t('agreementDetailLabel'))}</label>
            <textarea class="vp-acord" rows="2">${escapeHtml(pt.detallAcord || '')}</textarea>
            <label>${escapeHtml(t('linkWorkLabel'))}</label>
            <select class="vp-work">${workOptionsHtml_(pt.idActuacioObra || '', false)}</select>
            <label class="check-row"><input type="checkbox" class="vp-req" ${pt.requereixActuacio ? 'checked' : ''}><span>${escapeHtml(t('requiresAction'))}</span></label>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('save'))}</button>
      </div>
    </form>`, true);
}

async function submitVotePoints() {
  const cards = document.querySelectorAll('#modal-body .point-card[data-punt-id]');
  const decisions = Array.from(cards).map(card => ({
    idPunt: card.getAttribute('data-punt-id'),
    decisio: card.querySelector('.vp-dec').value,
    responsable: card.querySelector('.vp-resp').value,
    detallAcord: card.querySelector('.vp-acord').value,
    idActuacioObra: card.querySelector('.vp-work').value,
    requereixActuacio: card.querySelector('.vp-req').checked
  }));
  setModalBusy(true);
  try {
    await callApi('updatePointDecisionsBatch', window.STATE.token, decisions);
    closeModal();
    showToast(t('savedOk'), 'ok');
    delete window.STATE.cache.works;
    invalidateMeetingsCache_();
    navigate('meetings', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function modalTransferActa(idReunio) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const meeting = reunions.find(r => r.idReunio === idReunio);
  if (!meeting) return;
  const approved = (meeting.punts || []).filter(p => p.decisio === 'Aprovat').length;
  const notApproved = (meeting.punts || []).filter(p => p.decisio === 'No aprovat' || p.decisio === 'Ajornat').length;

  openModal(t('transferToActa'), `
    <form onsubmit="event.preventDefault(); submitTransferActa('${escapeHtml(idReunio)}');">
      <p style="margin-top:0;font-size:13px;color:var(--muted);">${escapeHtml(t('confirmTransferActa'))}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="badge badge-ok">${escapeHtml(t('approvedLabel'))}: ${approved}</span>
        <span class="badge badge-danger">${escapeHtml(t('notApprovedLabel'))} / ${escapeHtml(t('deferredLabel'))}: ${notApproved}</span>
      </div>
      <label for="m-tr-ass">${escapeHtml(t('attendeesLabel'))}</label>
      <input id="m-tr-ass" value="${escapeHtml(meeting.assistents || '')}" placeholder="Pisos assistents..." required>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('transferToActa'))}</button>
      </div>
    </form>`);
}

async function submitTransferActa(idReunio) {
  const assistents = document.getElementById('m-tr-ass').value;
  setModalBusy(true);
  try {
    const res = await callApi('transferConvocatoriaToActa', window.STATE.token, { idReunio, assistents });
    closeModal();
    showToast(t('actaCreated'), 'ok');
    if (res && res.url) {
      window.open(res.url, '_blank');
      openGeneratedDocModal(t('actaCreated'), res.url, res.name);
    }
    window._mtTab = 'ACTES';
    invalidateMeetingsCache_();
    silentRefresh_('meetings');
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runApproveActa(btn, idReunio) {
  openConfirmModal(t('confirmApproveActa'), async () => {
    if (btn) btn.disabled = true;
    try {
      await callApi('approveActa', window.STATE.token, idReunio);
      showToast(t('savedOk'), 'ok');
      invalidateMeetingsCache_();
      navigate('meetings', true);
    } catch (err) {
      if (btn) btn.disabled = false;
      onGasError(err);
    }
  }, false);
}

async function togglePointDone(btn, idPunt, nextStatus) {
  const mt = window.STATE.cache.meetings;
  if (mt && Array.isArray(mt.reunions)) {
    const todayIso = new Date().toISOString().slice(0, 10);
    mt.reunions.forEach(r => {
      (r.punts || []).forEach(p => {
        if (p.idPunt === idPunt) {
          p.estatExecucio = nextStatus;
          p.dataCompliment = nextStatus === 'Fet' ? todayIso : '';
        }
      });
      recalcMeetingStats_(r);
    });
    saveDataCache_();
    delete window.STATE.cache.dashboard;
    renderMeetings_(mt);
  } else if (btn) {
    btn.disabled = true;
  }

  try {
    await callApi('updatePointExecution', window.STATE.token, { idPunt, estatExecucio: nextStatus });
    showToast(t('savedOk'), 'ok');
    silentRefresh_('dashboard');
  } catch (err) {
    delete window.STATE.cache.meetings;
    onGasError(err);
  }
}

function modalEntityDocs(tipusEntitat, idEntitat, title) {
  const mt = window.STATE.cache.meetings || {};
  const wk = window.STATE.cache.works || {};
  const isBoard = (window.STATE.session && window.STATE.session.isBoard) || mt.isBoard || wk.isBoard;
  const allDocs = (mt.documents || []).concat(wk.documents || []);
  const seen = {};
  const docs = allDocs.filter(d => {
    if (d.tipusEntitat !== tipusEntitat || d.idEntitat !== idEntitat) return false;
    if (seen[d.idRelacio]) return false;
    seen[d.idRelacio] = true;
    return true;
  });
  const movs = mt.recentMovements || [];

  openModal(`${t('linkDocTitle')} · ${title}`, `
    <div>
      ${docs.length === 0 ? `<div class="empty-state" style="margin-bottom:14px;">${escapeHtml(t('noDocsLinked'))}</div>` : `
        <div class="point-list" style="margin-bottom:16px;">
          ${docs.map(d => `
            <div class="point-card" style="padding:10px 12px;">
              <div class="point-card-header">
                <div>
                  <span class="badge">${escapeHtml(tVal(d.tipusDoc))}</span>
                  <strong style="margin-left:6px;">${escapeHtml(d.nomDoc)}</strong>
                </div>
                <div style="display:flex;gap:6px;">
                  ${d.url ? `<a class="btn btn-sm btn-icon" href="${escapeHtml(safeUrl_(d.url))}" target="_blank" rel="noopener" aria-label="${escapeHtml(t('openDocBtn'))}">${icon('external-link')}</a>` : ''}
                  ${isBoard ? `<button type="button" class="btn btn-sm btn-icon" data-rel-id="${escapeHtml(d.idRelacio)}" data-ent-type="${escapeHtml(tipusEntitat)}" data-ent-id="${escapeHtml(idEntitat)}" data-ent-title="${escapeHtml(title)}" onclick="runDeleteEntityDoc(this.dataset.relId, this.dataset.entType, this.dataset.entId, this.dataset.entTitle)" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}
                </div>
              </div>
              ${d.idMovimentBanc ? `<div style="font-size:12px;color:var(--muted);">Moviment: ${escapeHtml(d.idMovimentBanc)}</div>` : ''}
            </div>
          `).join('')}
        </div>`}
      ${isBoard ? `
        <form onsubmit="event.preventDefault(); submitLinkDoc('${escapeHtml(tipusEntitat)}', '${escapeHtml(idEntitat)}', '${escapeHtml(title)}');">
          <label for="m-doc-type">${escapeHtml(t('docTypeLabel'))}</label>
          <select id="m-doc-type">
            <option value="Pressupost">${escapeHtml(tVal('Pressupost'))}</option>
            <option value="Factura">${escapeHtml(tVal('Factura'))}</option>
            <option value="Contracte">${escapeHtml(tVal('Contracte'))}</option>
            <option value="Foto">${escapeHtml(tVal('Foto'))}</option>
            <option value="Certificat">${escapeHtml(tVal('Certificat'))}</option>
            <option value="Moviment_Banc">${escapeHtml(tVal('Moviment bancari'))}</option>
            <option value="Altre">${escapeHtml(tVal('Altre'))}</option>
          </select>
          <label for="m-doc-name">${escapeHtml(t('docNameLabel'))}</label>
          <input id="m-doc-name" required placeholder="Ex: Pressupost ascensor">
          <label for="m-doc-url">${escapeHtml(t('docUrlLabel'))}</label>
          <input id="m-doc-url" type="url" placeholder="https://drive.google.com/...">
          <label for="m-doc-mov">${escapeHtml(t('bankMovLabel'))}</label>
          <select id="m-doc-mov">
            <option value="">--</option>
            ${movs.map(m => `<option value="${escapeHtml(m.idHash)}">${escapeHtml(formatShortDate_(m.data))} · ${escapeHtml(m.concepte)} (${escapeHtml(formatEur(m.import))})</option>`).join('')}
          </select>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button>
            <button type="submit" class="btn btn-primary">${escapeHtml(t('addDocBtn'))}</button>
          </div>
        </form>` : `<div style="display:flex;justify-content:flex-end;"><button type="button" class="btn" onclick="closeModal()">${escapeHtml(t('cancel'))}</button></div>`}
    </div>`, true);
}

async function submitLinkDoc(tipusEntitat, idEntitat, title) {
  const payload = {
    tipusEntitat,
    idEntitat,
    tipusDoc: document.getElementById('m-doc-type').value,
    nomDoc: document.getElementById('m-doc-name').value,
    url: document.getElementById('m-doc-url').value,
    idMovimentBanc: document.getElementById('m-doc-mov').value
  };
  setModalBusy(true);
  try {
    await callApi('linkDocumentToEntity', window.STATE.token, payload);
    showToast(t('savedOk'), 'ok');
    invalidateMeetingsCache_();
    if (window.STATE.activeNav === 'works') await loadWorks();
    else await loadMeetings();
    modalEntityDocs(tipusEntitat, idEntitat, title);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runDeleteEntityDoc(idRelacio, tipusEntitat, idEntitat, title) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('deleteEntityDocument', window.STATE.token, idRelacio);
      showToast(t('savedOk'), 'ok');
      invalidateMeetingsCache_();
      if (window.STATE.activeNav === 'works') await loadWorks();
      else await loadMeetings();
      modalEntityDocs(tipusEntitat, idEntitat, title);
    } catch (err) { onGasError(err); }
  });
}

async function loadWorks() {
  try {
    const res = await callApi('getWorksData', window.STATE.token);
    window.STATE.cache.works = res;
    saveDataCache_();
    renderWorks_(res);
  } catch (err) { onGasError(err); }
}

function renderWorks_(res) {
  const renderTree = (nodes) => {
    if (!nodes || nodes.length === 0) return '<div style="color:var(--muted);font-size:13px;">—</div>';
    return '<ul class="drive-tree">' + nodes.map(n => {
      if (n.isFolder) {
        return `<li><details class="drive-folder-details" open><summary>${icon('folder')} ${escapeHtml(n.name)}</summary>${renderTree(n.children || [])}</details></li>`;
      }
      return `<li><a href="${escapeHtml(n.url)}" target="_blank" rel="noopener">${icon('file')} ${escapeHtml(n.name)}</a></li>`;
    }).join('') + '</ul>';
  };

  if (!window._wkFilter) window._wkFilter = 'ALL';
  const allWorks = res.works || [];
  const isFinished = (w) => ['Pagat', 'Finalitzat'].includes(w.estat);
  const filteredWorks = allWorks.filter(w => {
    if (window._wkFilter === 'ACTIVE') return !isFinished(w);
    if (window._wkFilter === 'DONE') return isFinished(w);
    return true;
  });

  const totalBudget = filteredWorks.reduce((acc, w) => acc + (Number(w.pressupost) || 0), 0);
  const totalFinal = filteredWorks.reduce((acc, w) => acc + (Number(w.importFinal) || 0), 0);
  const docs = res.documents || [];
  const worksById = {};
  allWorks.forEach(w => { worksById[w.id] = w; });
  const ca = res.currentActa;
  const caPoints = (ca && ca.punts) || [];
  const currentActaHtml = ca ? `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">${icon('meetings')} ${escapeHtml(t('currentActaWorksTitle'))} (${caPoints.length})</h3>
          <div style="font-size:12px;color:var(--muted);margin-top:2px;">${escapeHtml(formatShortDate_(ca.data))} · ${escapeHtml(tVal(ca.tipus))}</div>
        </div>
        ${ca.docActaUrl ? `<a class="btn btn-sm" href="${escapeHtml(ca.docActaUrl)}" target="_blank" rel="noopener">${icon('external-link')} ${escapeHtml(t('viewActaDoc'))}</a>` : ''}
      </div>
      ${caPoints.length === 0 ? `<div class="empty-state">${escapeHtml(t('noCurrentActaWorks'))}</div>` : `
        <div class="point-list">
          ${caPoints.map(pt => {
            const linkedIds = String(pt.idActuacioObra || '').split(',').map(s => s.trim()).filter(Boolean);
            const linkedWork = linkedIds.length > 0 ? worksById[linkedIds[0]] : null;
            return `
              <div class="point-card">
                <div class="point-card-header">
                  <div class="point-card-title">${pt.ordre}. ${escapeHtml(pt.titol)}</div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${decisionBadge_(pt.decisio)}
                    ${pt.decisio === 'Aprovat' ? execBadge_(pt.estatExecucio) : ''}
                  </div>
                </div>
                ${pt.detallAcord || pt.descripcio ? `<div class="point-card-desc">${escapeHtml(pt.detallAcord || pt.descripcio)}</div>` : ''}
                <div class="point-card-actions">
                  ${linkedIds.length > 0
                    ? `<span class="badge badge-ok">${icon('works')} ${escapeHtml(linkedWork ? `${linkedWork.titol} (${tVal(linkedWork.estat)})` : linkedIds.join(', '))}</span>`
                    : (res.isBoard ? `<button type="button" class="btn btn-sm btn-primary" onclick="runCreateWorkFromPoint(this, '${escapeHtml(pt.idPunt)}', true)">${icon('plus')} ${escapeHtml(t('registerAsWorkBtn'))}</button>` : `<span class="badge">${escapeHtml(t('pendingLabel'))}</span>`)}
                </div>
              </div>`;
          }).join('')}
        </div>`}
    </div>` : '';

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navWorks'))}
    ${res.isBoard ? `<div class="card"><button type="button" class="btn btn-primary" onclick="modalNewWork()">${icon('plus')} ${t('newWork')}</button></div>` : ''}
    <div class="grid-kpi">
      <div class="card"><div class="kpi-label">${t('colBudget')}</div><div class="kpi-val">${escapeHtml(formatEur(totalBudget))}</div></div>
      <div class="card"><div class="kpi-label">${t('finalAmountLabel')}</div><div class="kpi-val" style="color:var(--primary);">${escapeHtml(formatEur(totalFinal))}</div></div>
    </div>
    ${currentActaHtml}
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
        <h3 style="margin:0;">${t('worksRegistry')} (${filteredWorks.length})</h3>
        <div class="filter-pills" style="margin:0;">
          <button type="button" class="pill-btn ${window._wkFilter === 'ALL' ? 'active' : ''}" onclick="window._wkFilter='ALL'; renderWorks_(window.STATE.cache.works);">${escapeHtml(t('allStatuses'))} (${allWorks.length})</button>
          <button type="button" class="pill-btn ${window._wkFilter === 'ACTIVE' ? 'active' : ''}" onclick="window._wkFilter='ACTIVE'; renderWorks_(window.STATE.cache.works);">${escapeHtml(t('activeStatuses'))} (${allWorks.filter(w => !isFinished(w)).length})</button>
          <button type="button" class="pill-btn ${window._wkFilter === 'DONE' ? 'active' : ''}" onclick="window._wkFilter='DONE'; renderWorks_(window.STATE.cache.works);">${escapeHtml(t('finishedStatuses'))} (${allWorks.filter(isFinished).length})</button>
        </div>
      </div>
      ${filteredWorks.length === 0 ? `<div class="empty-state">${escapeHtml(t('noWorksMatch'))}</div>` : `
      <div class="table-wrap"><table><thead><tr><th>${t('colYear')}</th><th>${t('colTitle')}</th><th>${t('colProvider')}</th><th>${t('colBudget')}</th><th>${t('colStatus')}</th><th>${t('colActions')}</th></tr></thead><tbody>${filteredWorks.map(w => {
        const cnt = docs.filter(d => d.idEntitat === w.id).length;
        const pts = w.linkedPoints || [];
        const ptsHtml = pts.length > 0 ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${pts.map(lp => {
          const label = `${formatShortDate_(lp.data) || lp.idReunio} · #${lp.ordre} (${tVal(lp.decisio)})`;
          return lp.docActaUrl
            ? `<a href="${escapeHtml(safeUrl_(lp.docActaUrl))}" target="_blank" rel="noopener" class="badge badge-info" style="text-decoration:none;" title="${escapeHtml(lp.titol)}">${icon('meetings')} ${escapeHtml(label)}</a>`
            : `<button type="button" class="badge badge-info" style="border:none;cursor:pointer;" onclick="navigate('meetings')" title="${escapeHtml(lp.titol)}">${icon('meetings')} ${escapeHtml(label)}</button>`;
        }).join('')}</div>` : '';
        const bankHtml = w.linkedBankTotal > 0 ? `<div style="color:var(--ok);font-size:12px;">${escapeHtml(t('bankPaidLabel'))}: ${escapeHtml(formatEur(w.linkedBankTotal))}</div>` : '';
        const isFocused = window._focusWorkId && window._focusWorkId === w.id;
        return `<tr data-work-id="${escapeHtml(w.id)}" class="${isFocused ? 'row-highlight' : ''}"><td>${escapeHtml(w.any)}</td><td><strong>${escapeHtml(w.titol)}</strong>${w.descripcio ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(w.descripcio)}</div>` : ''}${ptsHtml}</td><td>${escapeHtml(w.proveidor)}</td><td>${escapeHtml(formatEur(w.pressupost))}${w.importFinal ? ` <div style="color:var(--muted);font-size:12px;">(${escapeHtml(formatEur(w.importFinal))})</div>` : ''}${bankHtml}</td><td><span class="badge ${isFinished(w) ? 'badge-ok' : 'badge-warn'}">${escapeHtml(tVal(w.estat))}</span></td><td style="white-space:nowrap;">${w.enllac ? `<a class="btn btn-sm btn-icon" href="${escapeHtml(safeUrl_(w.enllac))}" target="_blank" rel="noopener" aria-label="${escapeHtml(t('openDocBtn'))}">${icon('external-link')}</a> ` : ''}<button type="button" class="btn btn-sm" data-ent-type="Obra_Reforma" data-ent-id="${escapeHtml(w.id)}" data-ent-title="${escapeHtml(w.titol)}" onclick="modalEntityDocs(this.dataset.entType, this.dataset.entId, this.dataset.entTitle)">${icon('paperclip')} ${cnt}</button>${res.isBoard ? ` <button type="button" class="btn btn-sm btn-icon" data-wid="${escapeHtml(w.id || w.rowNumber)}" onclick="modalEditWork(this.dataset.wid)" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button> <button type="button" class="btn btn-sm btn-icon" data-wid="${escapeHtml(w.id || w.rowNumber)}" onclick="runDeleteWork(this.dataset.wid)" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`}
    </div>
    <div class="card"><h3 style="margin-top:0;">${t('worksDriveDocs')}</h3>${renderTree(res.driveTree)}</div>`;

  if (window._focusWorkId) {
    const targetRow = document.querySelector(`tr[data-work-id="${CSS.escape(window._focusWorkId)}"]`);
    if (targetRow) {
      setTimeout(() => targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }
    window._focusWorkId = null;
  }
}

function focusWork(workId) {
  window._focusWorkId = workId;
  navigate('works');
}

function modalNewWork() {
  modalWorkForm_(null);
}

function modalEditWork(idOrRow) {
  const wk = (window.STATE.cache.works && window.STATE.cache.works.works) || [];
  const key = String(idOrRow || '');
  const item = wk.find(w => (w.id && String(w.id) === key) || String(w.rowNumber) === key);
  if (item) modalWorkForm_(item);
}

function modalWorkForm_(w) {
  const isEdit = Boolean(w);
  const hasLinkedPoints = Boolean(w && w.linkedPoints && w.linkedPoints.length > 0);
  openModal(isEdit ? t('editField') : t('newWork'), `
    <form onsubmit="event.preventDefault(); submitWork('${isEdit ? escapeHtml(w.id || w.rowNumber) : ''}');">
      <div style="display:grid;grid-template-columns:1fr 2fr;gap:10px;">
        <div><label for="m-wk-any">${t('colYear')}</label><input id="m-wk-any" value="${escapeHtml(w ? w.any : String(new Date().getFullYear()))}" required></div>
        <div><label for="m-wk-est">${t('colStatus')}</label><select id="m-wk-est">
          <option value="Pressupost" ${(!w || w.estat === 'Pressupost') ? 'selected' : ''}>${escapeHtml(tVal('Pressupost'))}</option>
          <option value="Aprovat" ${(w && w.estat === 'Aprovat') ? 'selected' : ''}>${escapeHtml(tVal('Aprovat'))}</option>
          <option value="En curs" ${(w && w.estat === 'En curs') ? 'selected' : ''}>${escapeHtml(tVal('En curs'))}</option>
          <option value="Finalitzat" ${(w && w.estat === 'Finalitzat') ? 'selected' : ''}>${escapeHtml(tVal('Finalitzat'))}</option>
          <option value="Pagat" ${(w && w.estat === 'Pagat') ? 'selected' : ''}>${escapeHtml(tVal('Pagat'))}</option>
        </select></div>
      </div>
      ${hasLinkedPoints ? `<div style="font-size:12px;color:var(--muted);margin:-4px 0 10px;">${escapeHtml(t('syncPointsDoneNote'))}</div>` : ''}
      <label for="m-wk-titol">${t('colTitle')}</label><input id="m-wk-titol" value="${escapeHtml(w ? w.titol : '')}" required>
      <label for="m-wk-desc">${t('detailLabel')}</label><textarea id="m-wk-desc" rows="2">${escapeHtml(w ? (w.descripcio || '') : '')}</textarea>
      <label for="m-wk-prov">${t('colProvider')}</label><input id="m-wk-prov" value="${escapeHtml(w ? (w.proveidor || '') : '')}">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div><label for="m-wk-pres">${t('colBudget')} (€)</label><input id="m-wk-pres" type="number" step="0.01" value="${w ? (w.pressupost || 0) : 0}"></div>
        <div><label for="m-wk-fin">${escapeHtml(t('finalAmountLabel'))}</label><input id="m-wk-fin" type="number" step="0.01" value="${w ? (w.importFinal || 0) : 0}"></div>
      </div>
      <label for="m-wk-url">${escapeHtml(t('driveLinkLabel'))}</label><input id="m-wk-url" type="url" value="${escapeHtml(w ? (w.enllac || '') : '')}" placeholder="https://drive.google.com/...">
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitWork(idOrRow) {
  const wk = (window.STATE.cache.works && window.STATE.cache.works.works) || [];
  const key = String(idOrRow || '');
  const item = key ? wk.find(w => (w.id && String(w.id) === key) || String(w.rowNumber) === key) : null;
  const payload = {
    id: (item && item.id) || (key.startsWith('OBR-') ? key : undefined),
    rowNumber: item ? item.rowNumber : (Number(key) || undefined),
    any: document.getElementById('m-wk-any').value,
    titol: document.getElementById('m-wk-titol').value,
    descripcio: document.getElementById('m-wk-desc').value,
    proveidor: document.getElementById('m-wk-prov').value,
    pressupost: document.getElementById('m-wk-pres').value,
    importFinal: document.getElementById('m-wk-fin').value,
    estat: document.getElementById('m-wk-est').value,
    enllac: document.getElementById('m-wk-url').value.trim()
  };
  setModalBusy(true);
  try {
    await callApi('saveWorkItem', window.STATE.token, payload);
    closeModal();
    showToast(t('savedOk'), 'ok');
    invalidateCaches_(['dashboard', 'meetings']);
    navigate('works', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function runDeleteWork(idOrRow) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('deleteWorkItem', window.STATE.token, idOrRow);
      showToast(t('savedOk'), 'ok');
      invalidateCaches_(['dashboard', 'meetings']);
      navigate('works', true);
    } catch (err) { onGasError(err); }
  });
}

async function loadServices() {
  try {
    const res = await callApi('getServicesData', window.STATE.token);
    window.STATE.cache.services = res;
    saveDataCache_();
    renderServices_(res);
  } catch (err) { onGasError(err); }
}

function toggleAllServices(expand) {
  document.querySelectorAll('#services-list .md-accordion').forEach(d => {
    d.open = expand;
  });
}

function renderServices_(res) {
  const isEs = window.STATE.lang === 'es';
  const labelMap = isEs ? {
    Companyia: 'Compañía',
    Data_Renovacio: 'Fecha de renovación',
    Telefon_Sinistres: 'Teléfono de asistencia / siniestros',
    Empresa_Persona: 'Empresa o persona encargada',
    Frequencia: 'Frecuencia y día habitual',
    Telefon: 'Teléfono de contacto'
  } : {
    Companyia: 'Companyia',
    Data_Renovacio: 'Data de renovació',
    Telefon_Sinistres: 'Telèfon d\'assistència / sinistres',
    Empresa_Persona: 'Empresa o persona encarregada',
    Frequencia: 'Freqüència i dia habitual',
    Telefon: 'Telèfon de contacte'
  };
  const renderConfigVal = (c) => {
    if (!c.valor) return '<span style="color:var(--muted);">—</span>';
    if (String(c.clau || '').toLowerCase().includes('telefon')) {
      return `<a href="tel:${escapeHtml(String(c.valor).replace(/\s+/g, ''))}">${icon('phone')} ${escapeHtml(c.valor)}</a>`;
    }
    return escapeHtml(c.valor);
  };
  const savedOrder = Array.isArray(res.order) ? res.order : [];

  const isNetOrAsseg = (s) => /^(neteja|limpieza|asseguran[cç]a|seguro)\b/i.test(String(s || '').trim());
  const allItems = (res.configItems || []).slice();
  const existingSecLowers = new Set(allItems.map(c => String(c.seccio || '').trim().toLowerCase()).filter(Boolean));
  (res.proveidors || []).forEach((p, idx) => {
    const secName = String(p.servei || p.nom || '').trim();
    if (!secName || isNetOrAsseg(secName) || existingSecLowers.has(secName.toLowerCase())) return;
    existingSecLowers.add(secName.toLowerCase());
    allItems.push({ rowNumber: null, provIdx: idx, seccio: secName, clau: 'Empresa_Persona', valor: p.nom || '', notes: '' });
    if (p.telefon) allItems.push({ rowNumber: null, provIdx: idx, seccio: secName, clau: 'Telefon', valor: p.telefon, notes: '' });
    if (p.notes) allItems.push({ rowNumber: null, provIdx: idx, seccio: secName, clau: 'Notes', valor: p.notes, notes: '' });
  });

  const renderConfigList = (sec) => {
    const items = allItems.filter(c => c.seccio === sec);
    if (savedOrder.length > 0) {
      items.sort((a, b) => {
        const ia = savedOrder.indexOf(`field:${sec}:${a.clau}`);
        const ib = savedOrder.indexOf(`field:${sec}:${b.clau}`);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    return items.map((c, idx) => {
      const fKey = `field:${sec}:${c.clau}`;
      const rowHandle = res.isBoard ? `<span class="md-drag-handle md-field-drag-handle" title="Arrossegar / Arrastrar">⋮⋮</span>` : '';
      const editBtn = c.rowNumber
        ? `<button type="button" class="btn btn-sm btn-icon" onclick="modalEditService(${c.rowNumber})" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button>`
        : `<button type="button" class="btn btn-sm btn-icon" data-sec="${escapeHtml(sec)}" onclick="modalEditService(null, this.dataset.sec)" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button>`;
      return `
      <tr data-field-key="${escapeHtml(fKey)}" ${res.isBoard ? 'draggable="true"' : ''}>
        <td style="font-weight:600;width:34%;">${rowHandle}${escapeHtml(labelMap[c.clau] || c.clau)}</td>
        <td>${renderConfigVal(c)}</td>
        <td style="color:var(--muted);font-size:12px;">${escapeHtml(c.notes)}</td>
        ${res.isBoard ? `<td style="text-align:right;white-space:nowrap;">
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceField(this, -1)" ${idx === 0 ? 'disabled' : ''} aria-label="↑">${icon('chevron-up')}</button>
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceField(this, 1)" ${idx === items.length - 1 ? 'disabled' : ''} aria-label="↓">${icon('chevron-down')}</button>
          ${editBtn}
        </td>` : ''}
      </tr>`;
    }).join('');
  };

  const secIcon = (s) => {
    const v = String(s || '').toLowerCase();
    if (/^(neteja|limpieza)\b/.test(v)) return '🧹';
    if (/^(asseguran[cç]a|seguro)\b/.test(v)) return '🛡️';
    if (v.includes('llum') || v.includes('electr')) return '⚡';
    if (v.includes('aigua') || v.includes('agua') || v.includes('fontan')) return '💧';
    if (v.includes('ascens')) return '🛗';
    if (v.includes('extint') || v.includes('incendi')) return '🧯';
    if (v.includes('antena') || v.includes('porter') || v.includes('telecom')) return '📡';
    if (v.includes('jard')) return '🌿';
    return '🔧';
  };
  const secTitle = (s) => {
    if (s === 'Neteja') return t('cleaningTitle');
    if (s === 'Assegurança') return t('insuranceTitle');
    return s;
  };

  const dragHandle = res.isBoard ? `<span class="md-drag-handle" title="Arrossegar / Arrastrar">⋮⋮</span>` : '';

  const secNames = [];
  allItems.forEach(c => {
    if (c.seccio && !secNames.includes(c.seccio)) secNames.push(c.seccio);
  });

  const serviceCards = secNames.map(sec => {
    const isIns = (sec === 'Assegurança');
    const cardKey = 'sec:' + sec;
    const extraDocs = isIns && (res.assegurancaFiles || []).some(f => !f.isFolder) ? `
      <h4 style="margin:14px 0 6px;">${t('policyDocs')}</h4>
      <div class="doc-list" style="margin-bottom:0;">${res.assegurancaFiles.filter(f => !f.isFolder).map(f => `<a class="doc-link" href="${escapeHtml(safeUrl_(f.url))}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div>` : '';
    return {
      key: cardKey,
      html: `
        <details class="card md-accordion" data-srv-key="${escapeHtml(cardKey)}" ${res.isBoard ? 'draggable="true"' : ''}>
          <summary class="md-accordion-summary">
            <span class="md-accordion-title">${dragHandle}${secIcon(sec)} ${escapeHtml(secTitle(sec))}</span>
            <span class="md-accordion-right">
              ${res.isBoard ? `<button type="button" class="btn btn-sm" data-sec="${escapeHtml(sec)}" onclick="event.preventDefault(); event.stopPropagation(); modalEditService(null, this.dataset.sec)">${icon('plus')} ${t('addField')}</button>` : ''}
              ${res.isBoard ? `<button type="button" class="btn btn-sm btn-icon" data-sec="${escapeHtml(sec)}" onclick="event.preventDefault(); event.stopPropagation(); deleteServiceSection(this.dataset.sec)" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}
              <span class="md-accordion-chevron" aria-hidden="true">${icon('chevron-down')}</span>
            </span>
          </summary>
          <div class="md-accordion-body">
            <div class="table-wrap"><table class="kv-table"><tbody>${renderConfigList(sec)}</tbody></table></div>
            ${extraDocs}
          </div>
        </details>`
    };
  });

  if (savedOrder.length > 0) {
    serviceCards.sort((a, b) => {
      const ia = savedOrder.indexOf(a.key);
      const ib = savedOrder.indexOf(b.key);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navServices'))}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" onclick="toggleAllServices(true)">${icon('chevron-down')} ${escapeHtml(t('expandAll'))}</button>
        <button type="button" class="btn btn-sm" onclick="toggleAllServices(false)">${icon('chevron-up')} ${escapeHtml(t('collapseAll'))}</button>
      </div>
      ${res.isBoard ? `<button type="button" class="btn btn-sm btn-primary" onclick="modalEditProvider(null)">${icon('plus')} ${t('newProvider')}</button>` : ''}
    </div>
    <div id="services-list">${serviceCards.map(c => c.html).join('')}</div>`;

  if (res.isBoard) initServicesDragDrop_();
}

function persistServicesOrder_() {
  const list = document.getElementById('services-list');
  if (!list) return;
  const cardOrder = Array.from(list.querySelectorAll('.md-accordion')).map(el => el.getAttribute('data-srv-key')).filter(Boolean);
  const fieldOrder = Array.from(list.querySelectorAll('tr[data-field-key]')).map(el => el.getAttribute('data-field-key')).filter(Boolean);
  const order = cardOrder.concat(fieldOrder);
  if (window.STATE.cache.services) {
    window.STATE.cache.services.order = order;
    saveDataCache_();
  }
  callApi('saveServicesOrder', window.STATE.token, order).catch(() => {});
}

function updateServiceFieldArrows_(tbody) {
  if (!tbody) return;
  const rows = Array.from(tbody.querySelectorAll('tr[data-field-key]'));
  rows.forEach((tr, i) => {
    const up = tr.querySelector('button[aria-label="↑"]');
    const down = tr.querySelector('button[aria-label="↓"]');
    if (up) up.disabled = (i === 0);
    if (down) down.disabled = (i === rows.length - 1);
  });
}

function moveServiceField(btn, dir) {
  const tr = btn && btn.closest ? btn.closest('tr[data-field-key]') : null;
  const tbody = tr && tr.parentElement;
  if (!tr || !tbody) return;
  if (dir < 0 && tr.previousElementSibling) {
    tbody.insertBefore(tr, tr.previousElementSibling);
  } else if (dir > 0 && tr.nextElementSibling) {
    tbody.insertBefore(tr.nextElementSibling, tr);
  } else {
    return;
  }
  updateServiceFieldArrows_(tbody);
  persistServicesOrder_();
}

function initServicesDragDrop_() {
  const list = document.getElementById('services-list');
  if (!list) return;
  let dragEl = null;
  let dragRow = null;
  let touchTarget = null;
  let touchAfter = false;

  const clearIndicators = () => {
    list.querySelectorAll('.md-accordion').forEach(el => el.classList.remove('drag-over-top', 'drag-over-bottom'));
  };
  const clearRowIndicators = () => {
    list.querySelectorAll('tr[data-field-key]').forEach(el => el.classList.remove('drag-row-over-top', 'drag-row-over-bottom'));
  };

  list.querySelectorAll('.md-accordion').forEach(item => {
    item.addEventListener('dragstart', e => {
      if (e.target && e.target.closest && e.target.closest('tr[data-field-key]')) return;
      dragEl = item;
      item.classList.add('dragging');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      clearIndicators();
      dragEl = null;
    });
    item.addEventListener('dragover', e => {
      if (!dragEl || dragEl === item) return;
      e.preventDefault();
      clearIndicators();
      const rect = item.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      item.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
    });
    item.addEventListener('dragleave', () => {
      item.classList.remove('drag-over-top', 'drag-over-bottom');
    });
    item.addEventListener('drop', e => {
      if (!dragEl || dragEl === item) return;
      e.preventDefault();
      clearIndicators();
      const rect = item.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      list.insertBefore(dragEl, after ? item.nextSibling : item);
      persistServicesOrder_();
    });

    const handle = item.querySelector('.md-accordion-summary .md-drag-handle');
    if (handle) {
      handle.addEventListener('touchstart', () => {
        dragEl = item;
        touchTarget = null;
        item.classList.add('dragging');
      }, { passive: true });
      handle.addEventListener('touchmove', e => {
        if (!dragEl || !e.touches[0]) return;
        e.preventDefault();
        const t = e.touches[0];
        const over = document.elementFromPoint(t.clientX, t.clientY);
        const target = over && over.closest ? over.closest('#services-list .md-accordion') : null;
        clearIndicators();
        if (target && target !== dragEl) {
          const rect = target.getBoundingClientRect();
          const after = (t.clientY - rect.top) > rect.height / 2;
          target.classList.add(after ? 'drag-over-bottom' : 'drag-over-top');
          touchTarget = target;
          touchAfter = after;
        } else {
          touchTarget = null;
        }
      }, { passive: false });
      handle.addEventListener('touchend', () => {
        if (!dragEl) return;
        if (touchTarget && touchTarget !== dragEl) {
          list.insertBefore(dragEl, touchAfter ? touchTarget.nextSibling : touchTarget);
          persistServicesOrder_();
        }
        dragEl.classList.remove('dragging');
        clearIndicators();
        dragEl = null;
        touchTarget = null;
      });
    }
  });

  // Drag & drop de camps dins Neteja / Assegurança
  list.querySelectorAll('tr[data-field-key]').forEach(row => {
    row.addEventListener('dragstart', e => {
      e.stopPropagation();
      dragRow = row;
      row.classList.add('dragging-row');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragend', e => {
      e.stopPropagation();
      row.classList.remove('dragging-row');
      clearRowIndicators();
      dragRow = null;
    });
    row.addEventListener('dragover', e => {
      if (!dragRow || dragRow === row || dragRow.parentElement !== row.parentElement) return;
      e.preventDefault();
      e.stopPropagation();
      clearRowIndicators();
      const rect = row.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      row.classList.add(after ? 'drag-row-over-bottom' : 'drag-row-over-top');
    });
    row.addEventListener('dragleave', e => {
      e.stopPropagation();
      row.classList.remove('drag-row-over-top', 'drag-row-over-bottom');
    });
    row.addEventListener('drop', e => {
      if (!dragRow || dragRow === row || dragRow.parentElement !== row.parentElement) return;
      e.preventDefault();
      e.stopPropagation();
      clearRowIndicators();
      const rect = row.getBoundingClientRect();
      const after = (e.clientY - rect.top) > rect.height / 2;
      const tbody = row.parentElement;
      tbody.insertBefore(dragRow, after ? row.nextSibling : row);
      updateServiceFieldArrows_(tbody);
      persistServicesOrder_();
    });
  });
}

function modalEditService(rowNumber, defaultSec) {
  const items = (window.STATE.cache.services && window.STATE.cache.services.configItems) || [];
  const item = rowNumber ? items.find(c => c.rowNumber === rowNumber) : null;
  const seccio = String(item ? item.seccio : (defaultSec || 'Neteja')).trim();
  const clau = item ? item.clau : '';
  const valor = item ? item.valor : '';
  const notes = item ? item.notes : '';
  const title = item ? t('editField') : t('addField');

  const allSecs = Array.from(new Set(['Neteja', 'Assegurança'].concat(items.map(c => c.seccio).filter(Boolean)).concat(seccio ? [seccio] : [])));
  const secLabel = (s) => s === 'Neteja' ? t('cleaningTitle') : (s === 'Assegurança' ? t('insuranceTitle') : s);

  openModal(title, `
    <form data-orig-sec="${escapeHtml(item ? item.seccio : '')}" data-orig-clau="${escapeHtml(item ? item.clau : '')}" onsubmit="event.preventDefault(); submitServiceEdit(${item ? item.rowNumber : 'null'}, this.dataset.origSec, this.dataset.origClau);">
      <label for="m-srv-sec">${t('sectionLabel')}</label>
      <select id="m-srv-sec">
        ${allSecs.map(s => `<option value="${escapeHtml(s)}" ${seccio === s ? 'selected' : ''}>${escapeHtml(secLabel(s))}</option>`).join('')}
      </select>
      <label for="m-srv-clau">${t('fieldKeyLabel')}</label><input id="m-srv-clau" value="${escapeHtml(clau)}" required>
      <label for="m-srv-val">${t('valueLabel')}</label><input id="m-srv-val" value="${escapeHtml(valor)}">
      <label for="m-srv-not">${t('colNotes')}</label><input id="m-srv-not" value="${escapeHtml(notes)}">
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
        ${item ? `<button type="button" class="btn btn-sm btn-tonal-danger" data-orig-sec="${escapeHtml(item.seccio)}" data-orig-clau="${escapeHtml(item.clau)}" onclick="deleteServiceField(${item.rowNumber}, this.dataset.origSec, this.dataset.origClau)">${t('deleteBtn')}</button>` : '<span></span>'}
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
          <button type="submit" class="btn btn-primary">${t('save')}</button>
        </div>
      </div>
    </form>`);
}

function deleteServiceSection(seccio) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('saveProviderRow', window.STATE.token, { deleteSection: true, seccio });
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      navigate('services', true);
    } catch (err) { onGasError(err); }
  });
}

async function submitServiceEdit(rowNumber, origSeccio, origClau) {
  const seccio = document.getElementById('m-srv-sec').value;
  const clau = document.getElementById('m-srv-clau').value.trim();
  const valor = document.getElementById('m-srv-val').value;
  const notes = document.getElementById('m-srv-not').value;
  setModalBusy(true);
  try {
    await callApi('updateServiceConfigRow', window.STATE.token, rowNumber, valor, notes, seccio, clau, false, origSeccio || '', origClau || '');
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    navigate('services', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function deleteServiceField(rowNumber, origSeccio, origClau) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('updateServiceConfigRow', window.STATE.token, rowNumber, '', '', '', '', true, origSeccio || '', origClau || '');
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      navigate('services', true);
    } catch (err) { onGasError(err); }
  });
}

function modalEditProvider(idx) {
  const provs = (window.STATE.cache.services && window.STATE.cache.services.proveidors) || [];
  const p = (idx !== null && idx !== undefined) ? provs[idx] : null;
  const title = p ? t('editProvider') : t('newProvider');
  openModal(title, `
    <form onsubmit="event.preventDefault(); submitProviderEdit(${p && p.rowNumber ? p.rowNumber : 'null'});">
      <label for="m-prv-servei">${t('colService')}</label><input id="m-prv-servei" value="${escapeHtml(p ? p.servei : '')}" required>
      <label for="m-prv-nom">${t('colCompany')}</label><input id="m-prv-nom" value="${escapeHtml(p ? p.nom : '')}" required>
      <label for="m-prv-tel">${t('phone')}</label><input id="m-prv-tel" type="tel" value="${escapeHtml(p ? p.telefon : '')}">
      <label for="m-prv-notes">${t('colNotes')}</label><input id="m-prv-notes" value="${escapeHtml(p ? p.notes : '')}">
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;">
        ${p && p.rowNumber ? `<button type="button" class="btn btn-sm btn-tonal-danger" onclick="deleteProviderRow(${p.rowNumber})">${t('deleteBtn')}</button>` : '<span></span>'}
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
          <button type="submit" class="btn btn-primary">${t('save')}</button>
        </div>
      </div>
    </form>`);
}

async function submitProviderEdit(rowNumber) {
  const data = {
    rowNumber: rowNumber,
    servei: document.getElementById('m-prv-servei').value.trim(),
    nom: document.getElementById('m-prv-nom').value.trim(),
    telefon: document.getElementById('m-prv-tel').value.trim(),
    notes: document.getElementById('m-prv-notes').value.trim()
  };
  setModalBusy(true);
  try {
    await callApi('saveProviderRow', window.STATE.token, data);
    closeModal();
    invalidateCaches_(['dashboard']);
    showToast(t('savedOk'), 'ok');
    navigate('services', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

function deleteProviderRow(rowNumber) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('saveProviderRow', window.STATE.token, { rowNumber, deleteRow: true });
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      navigate('services', true);
    } catch (err) { onGasError(err); }
  });
}

async function loadAdmin() {
  try {
    const res = await callApi('getAdminData', window.STATE.token);
    window.STATE.cache.admin = res;
    saveDataCache_();
    renderAdmin_(res);
  } catch (err) { onGasError(err); }
}

function renderAdmin_(res) {
  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navAdmin'))}
    <div class="card" style="display:flex;gap:10px;flex-wrap:wrap;"><a class="btn btn-primary" href="${res.sheetUrl}" target="_blank" rel="noopener">${icon('external-link')} ${t('openMasterSheet')}</a><a class="btn" href="${res.driveUrl}" target="_blank" rel="noopener">${icon('folder')} ${t('openDriveFolder')}</a></div>
    <div class="card"><h3 style="margin-top:0;">${t('ownersDirectory')}</h3><div class="table-wrap"><table class="mobile-cards"><thead><tr><th>${t('colFlat')}</th><th>${t('name')}</th><th>${t('email')}</th><th>${t('phone')}</th><th>${escapeHtml(t('residentCol'))}</th><th>${t('colRole')}</th><th>PIN</th><th>${t('activeUserLabel')}</th><th>${t('colActions')}</th></tr></thead><tbody>
    ${res.owners.map(o => {
      const isAct = String(o.actiu || 'Sí').toLowerCase() !== 'no';
      const r = o.resident || {};
      const oName = `${o.nom || ''} ${o.cognoms || ''}`.trim().toLowerCase();
      const oEmail = (o.correu || '').trim().toLowerCase();
      const oTel = (o.telefon || '').replace(/\s+/g, '');
      const rName = `${r.nom || ''} ${r.cognoms || ''}`.trim();
      const rEmail = (r.correu || '').trim().toLowerCase();
      const rTel = (r.telefon || '').replace(/\s+/g, '');
      const isSameAsOwner = Boolean(
        (rName && oName && rName.toLowerCase() === oName) ||
        (rEmail && oEmail && rEmail === oEmail) ||
        (rTel && oTel && rTel === oTel)
      );
      const rHtml = (!isSameAsOwner && (rName || r.telefon || r.correu))
        ? `<div>${rName ? `<strong>${escapeHtml(rName)}</strong>` : ''}${r.telefon ? `<div><a href="tel:${escapeHtml(rTel)}">${escapeHtml(r.telefon)}</a></div>` : ''}${r.correu ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(r.correu)}</div>` : ''}</div>`
        : '—';
      return `<tr><td data-label="${escapeHtml(t('colFlat'))}"><strong>${escapeHtml(o.pis)}</strong></td><td data-label="${escapeHtml(t('name'))}">${escapeHtml(o.nom)} ${escapeHtml(o.cognoms)}</td><td data-label="${escapeHtml(t('email'))}">${escapeHtml(o.correu)}</td><td data-label="${escapeHtml(t('phone'))}">${o.telefon ? `<a href="tel:${escapeHtml(o.telefon.replace(/\s+/g, ''))}">${escapeHtml(o.telefon)}</a>` : '—'}</td><td data-label="${escapeHtml(t('residentCol'))}">${rHtml}</td><td data-label="${escapeHtml(t('colRole'))}"><select aria-label="Rol ${escapeHtml(o.pis)}" data-pis="${escapeHtml(o.pis)}" onchange="changeRole(${o.rowNumber}, this.value, this.dataset.pis)" style="margin:0;padding:4px;min-height:32px;"><option value="Veí" ${o.rol === 'Veí' ? 'selected' : ''}>${escapeHtml(tVal('Veí'))}</option><option value="President" ${o.rol === 'President' ? 'selected' : ''}>${escapeHtml(tVal('President'))}</option><option value="Secretari" ${o.rol === 'Secretari' ? 'selected' : ''}>${escapeHtml(tVal('Secretari'))}</option></select></td><td data-label="PIN">${o.hasPin ? icon('check-circle') : '—'}</td><td data-label="${escapeHtml(t('activeUserLabel'))}"><span class="badge ${isAct ? 'badge-ok' : 'badge-danger'}">${escapeHtml(tVal(isAct ? 'Sí' : 'No'))}</span></td><td data-label="" style="white-space:nowrap;display:flex;gap:6px;"><button type="button" class="btn btn-sm btn-icon" onclick="modalEditOwner(${o.rowNumber})" aria-label="${escapeHtml(t('editOwnerTitle'))}">${icon('edit')}</button><button type="button" class="btn btn-sm" onclick="modalResetPin(${o.rowNumber})">${icon('lock')} ${t('setPinBtn')}</button></td></tr>`;
    }).join('')}
    </tbody></table></div></div>`;
}

function modalEditOwner(rowNumber) {
  const owners = (window.STATE.cache.admin && window.STATE.cache.admin.owners) || [];
  const o = owners.find(x => x.rowNumber === rowNumber);
  if (!o) return;
  const isAct = String(o.actiu || 'Sí').toLowerCase() !== 'no';
  const r = o.resident || {};
  openModal(`${t('editOwnerTitle')} · ${o.pis}`, `
    <form onsubmit="event.preventDefault(); submitEditOwner(${rowNumber});">
      <label for="m-adm-email">${escapeHtml(t('email'))}</label><input id="m-adm-email" type="email" value="${escapeHtml(o.correu || '')}">
      <label for="m-adm-tel">${escapeHtml(t('phone'))}</label><input id="m-adm-tel" type="tel" value="${escapeHtml(o.telefon || '')}">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label for="m-adm-rol">${escapeHtml(t('colRole'))}</label>
          <select id="m-adm-rol">
            <option value="Veí" ${o.rol === 'Veí' ? 'selected' : ''}>${escapeHtml(tVal('Veí'))}</option>
            <option value="President" ${o.rol === 'President' ? 'selected' : ''}>${escapeHtml(tVal('President'))}</option>
            <option value="Secretari" ${o.rol === 'Secretari' ? 'selected' : ''}>${escapeHtml(tVal('Secretari'))}</option>
          </select>
        </div>
        <div>
          <label for="m-adm-act">${escapeHtml(t('activeUserLabel'))}</label>
          <select id="m-adm-act">
            <option value="Sí" ${isAct ? 'selected' : ''}>${escapeHtml(tVal('Sí'))}</option>
            <option value="No" ${!isAct ? 'selected' : ''}>${escapeHtml(tVal('No'))}</option>
          </select>
        </div>
      </div>
      <div style="border-top:1px solid var(--border);margin:6px 0 12px;padding-top:12px;">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;">${escapeHtml(t('residentTitle'))}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div><label for="m-adm-res-nom">${escapeHtml(t('name'))}</label><input id="m-adm-res-nom" value="${escapeHtml(r.nom || '')}"></div>
          <div><label for="m-adm-res-cog">${escapeHtml(t('surname'))}</label><input id="m-adm-res-cog" value="${escapeHtml(r.cognoms || '')}"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div><label for="m-adm-res-tel">${escapeHtml(t('phone'))}</label><input id="m-adm-res-tel" type="tel" value="${escapeHtml(r.telefon || '')}"></div>
          <div><label for="m-adm-res-email">${escapeHtml(t('email'))}</label><input id="m-adm-res-email" type="email" value="${escapeHtml(r.correu || '')}"></div>
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitEditOwner(rowNumber) {
  const owners = (window.STATE.cache.admin && window.STATE.cache.admin.owners) || [];
  const o = owners.find(x => x.rowNumber === rowNumber);
  const payload = {
    rowNumber,
    pis: o ? o.pis : undefined,
    correu: document.getElementById('m-adm-email').value.trim(),
    telefon: document.getElementById('m-adm-tel').value.trim(),
    rol: document.getElementById('m-adm-rol').value,
    actiu: document.getElementById('m-adm-act').value,
    resident: {
      nom: document.getElementById('m-adm-res-nom').value.trim(),
      cognoms: document.getElementById('m-adm-res-cog').value.trim(),
      telefon: document.getElementById('m-adm-res-tel').value.trim(),
      correu: document.getElementById('m-adm-res-email').value.trim()
    }
  };
  setModalBusy(true);
  try {
    await callApi('saveAdminOwner', window.STATE.token, payload);
    closeModal();
    invalidateCaches_(['myflat']);
    showToast(t('savedOk'), 'ok');
    navigate('admin', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}

async function changeRole(rowNumber, rol, pis) {
  try {
    await callApi('saveAdminOwner', window.STATE.token, { rowNumber, pis, rol });
    const owners = (window.STATE.cache.admin && window.STATE.cache.admin.owners) || [];
    const target = owners.find(x => (pis && x.pis === pis) || x.rowNumber === rowNumber);
    if (target) target.rol = rol;
    invalidateCaches_(['myflat']);
    showToast(t('savedOk'), 'ok');
  } catch (err) { onGasError(err); }
}

function modalResetPin(rowNumber) {
  openModal(t('setPinTitle'), `
    <form onsubmit="event.preventDefault(); submitResetPin(${rowNumber});">
      <label for="m-adm-pin">${t('newPinRange')}</label><input id="m-adm-pin" minlength="4" maxlength="12" required>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitResetPin(rowNumber) {
  const owners = (window.STATE.cache.admin && window.STATE.cache.admin.owners) || [];
  const o = owners.find(x => x.rowNumber === rowNumber);
  const resetPin = document.getElementById('m-adm-pin').value.trim();
  setModalBusy(true);
  try {
    await callApi('saveAdminOwner', window.STATE.token, { rowNumber, pis: o ? o.pis : undefined, resetPin });
    closeModal();
    if (window.STATE.session && window.STATE.session.rowNumber === rowNumber) {
      window.STATE.session.hasPin = true;
      try { localStorage.setItem('cs_sess', JSON.stringify({ token: window.STATE.token, session: window.STATE.session })); } catch (e) {}
    }
    showToast(t('savedOk'), 'ok');
    navigate('admin', true);
  } catch (err) {
    setModalBusy(false);
    showModalError(tErr(err.message));
  }
}
