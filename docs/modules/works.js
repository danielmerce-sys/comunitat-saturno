registerActions({
  'work-create-from-point': (el) => runCreateWorkFromPoint(el, el.dataset.id, true),
  'work-submit': (el) => submitWork(el.dataset.id || '')
});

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
      return `<li><a href="${escapeHtml(safeUrl_(n.url))}" target="_blank" rel="noopener">${icon('file')} ${escapeHtml(n.name)}</a></li>`;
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
        ${ca.docActaUrl ? `<a class="btn btn-sm" href="${escapeHtml(safeUrl_(ca.docActaUrl))}" target="_blank" rel="noopener">${icon('external-link')} ${escapeHtml(t('viewActaDoc'))}</a>` : ''}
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
                    : (res.isBoard ? `<button type="button" class="btn btn-sm btn-primary" data-action="work-create-from-point" data-id="${escapeHtml(pt.idPunt)}">${icon('plus')} ${escapeHtml(t('registerAsWorkBtn'))}</button>` : `<span class="badge">${escapeHtml(t('pendingLabel'))}</span>`)}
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
      <div class="table-wrap"><table class="mobile-cards"><thead><tr><th>${t('colYear')}</th><th>${t('colTitle')}</th><th>${t('colProvider')}</th><th>${t('colBudget')}</th><th>${t('colStatus')}</th><th>${t('colActions')}</th></tr></thead><tbody>${filteredWorks.map(w => {
        const cnt = docs.filter(d => d.idEntitat === w.id).length;
        const pts = w.linkedPoints || [];
        const ptsHtml = pts.length > 0 ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${pts.map(lp => {
          const label = `${formatShortDate_(lp.data) || lp.idReunio} · #${lp.ordre} (${tVal(lp.decisio)})`;
          return lp.docActaUrl
            ? `<a href="${escapeHtml(safeUrl_(lp.docActaUrl))}" target="_blank" rel="noopener" class="badge badge-info" style="text-decoration:none;" title="${escapeHtml(lp.titol)}">${icon('meetings')} ${escapeHtml(label)}</a>`
            : `<button type="button" class="badge badge-info" style="border:none;cursor:pointer;" data-action="focus-meeting" data-id="${escapeHtml(lp.idReunio)}" title="${escapeHtml(lp.titol)}">${icon('meetings')} ${escapeHtml(label)}</button>`;
        }).join('')}</div>` : '';
        const bankHtml = w.linkedBankTotal > 0 ? `<div style="color:var(--success);font-size:12px;">${escapeHtml(t('bankPaidLabel'))}: ${escapeHtml(formatEur(w.linkedBankTotal))}</div>` : '';
        const isFocused = window._focusWorkId && window._focusWorkId === w.id;
        return `<tr data-work-id="${escapeHtml(w.id)}" class="${isFocused ? 'row-highlight' : ''}"><td data-label="${escapeHtml(t('colYear'))}">${escapeHtml(w.any)}</td><td data-label="${escapeHtml(t('colTitle'))}"><div><strong>${escapeHtml(w.titol)}</strong>${w.descripcio ? `<div style="font-size:12px;color:var(--muted);">${escapeHtml(w.descripcio)}</div>` : ''}${ptsHtml}</div></td><td data-label="${escapeHtml(t('colProvider'))}">${escapeHtml(w.proveidor)}</td><td data-label="${escapeHtml(t('colBudget'))}"><div>${escapeHtml(formatEur(w.pressupost))}${w.importFinal ? ` <div style="color:var(--muted);font-size:12px;">(${escapeHtml(formatEur(w.importFinal))})</div>` : ''}${bankHtml}</div></td><td data-label="${escapeHtml(t('colStatus'))}"><span class="badge ${isFinished(w) ? 'badge-ok' : 'badge-warn'}">${escapeHtml(tVal(w.estat))}</span></td><td data-label="" style="white-space:nowrap;">${(w.enllacDrive || w.enllac) ? `<a class="btn btn-sm btn-icon" href="${escapeHtml(safeUrl_(w.enllacDrive || w.enllac))}" target="_blank" rel="noopener" aria-label="${escapeHtml(t('openDocBtn'))}">${icon('external-link')}</a> ` : ''}<button type="button" class="btn btn-sm" data-ent-type="Obra_Reforma" data-ent-id="${escapeHtml(w.id)}" data-ent-title="${escapeHtml(w.titol)}" onclick="modalEntityDocs(this.dataset.entType, this.dataset.entId, this.dataset.entTitle)">${icon('paperclip')} ${cnt}</button>${res.isBoard ? ` <button type="button" class="btn btn-sm btn-icon" data-wid="${escapeHtml(w.id || w.rowNumber)}" onclick="modalEditWork(this.dataset.wid)" aria-label="${escapeHtml(t('editField'))}">${icon('edit')}</button> <button type="button" class="btn btn-sm btn-icon" data-wid="${escapeHtml(w.id || w.rowNumber)}" onclick="runDeleteWork(this.dataset.wid)" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>` : ''}</td></tr>`;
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
    <form data-action="work-submit" data-id="${isEdit ? escapeHtml(w.id || w.rowNumber) : ''}">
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
      <label for="m-wk-url">${escapeHtml(t('driveLinkLabel'))}</label><input id="m-wk-url" type="url" value="${escapeHtml(w ? (w.enllacDrive || w.enllac || '') : '')}" placeholder="https://drive.google.com/...">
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
    enllacDrive: document.getElementById('m-wk-url').value.trim()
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

