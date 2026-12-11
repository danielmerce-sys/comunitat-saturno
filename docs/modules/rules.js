async function loadRules() {
  try {
    const mt = await callApi('getMeetingsData', window.STATE.token);
    window.STATE.cache.meetings = mt;
    const res = { reglamentFiles: mt.reglamentFiles || [] };
    window.STATE.cache.rules = res;
    saveDataCache_();
    renderRules_(res);
  } catch (err) {
    onGasError(err);
  }
}

function buildRulesListHtml_(files, query) {
  const q = String(query || '').trim().toLowerCase();
  const list = (files || []).filter(f => !q || String(f.name || '').toLowerCase().includes(q));
  if (list.length === 0) {
    return `<div class="empty-state">${escapeHtml(t('noRulesDocs'))}</div>`;
  }
  return `<div class="doc-list" style="margin-bottom:0;">${list.map(f => `<a class="doc-link" href="${escapeHtml(safeUrl_(f.url))}" target="_blank" rel="noopener"><span>${icon('file')} ${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div>`;
}

function filterRulesList_() {
  const input = document.getElementById('rules-search-input');
  window._rulesSearch = input ? input.value : '';
  const container = document.getElementById('rules-list');
  const cached = window.STATE.cache.rules || window.STATE.cache.meetings || {};
  if (container) {
    container.innerHTML = buildRulesListHtml_(cached.reglamentFiles || [], window._rulesSearch);
  }
}

function renderRules_(res) {
  const files = (res && res.reglamentFiles) ? res.reglamentFiles : [];
  const searchVal = window._rulesSearch || '';
  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navRules'))}
    <div class="guide-banner">${icon('scale')} <span>${escapeHtml(t('rulesGuide'))}</span></div>
    <div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
      <input type="search" id="rules-search-input" value="${escapeHtml(searchVal)}" placeholder="${escapeHtml(t('searchRulesPlaceholder'))}" oninput="filterRulesList_()" style="flex:1;min-width:200px;margin:0;">
    </div>
    <div class="card">
      <h3 style="margin-top:0;">${icon('lock')} ${escapeHtml(t('rulesAndNormativeTitle'))}</h3>
      <div id="rules-list">${buildRulesListHtml_(files, searchVal)}</div>
    </div>`;
}
