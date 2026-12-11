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
    if (section === 'treasury' && res && res.quotaYear === getCurrentYearSuffix_()) {
      window.STATE.cache.currentQuotas = { year: res.quotaYear, quotas: res.quotas };
    }
    saveDataCache_();
    if (window.STATE.activeNav === section) {
      const backdrop = document.getElementById('modal-backdrop');
      const modalOpen = backdrop && !backdrop.classList.contains('hidden');
      const active = document.activeElement;
      const editingForm = active && active.closest && active.closest('#main-content form, #main-content input, #main-content select, #main-content textarea');
      if (!modalOpen && !editingForm) renderer(res);
    }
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

  let gTotal = 0, gFets = 0, gPct = 0;
  if (res.globalCompliance) {
    gTotal = res.globalCompliance.total || 0;
    gFets = res.globalCompliance.done || 0;
    gPct = res.globalCompliance.pct || 0;
  } else {
    const approvedActas = reunions.filter(r => r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
    approvedActas.forEach(r => {
      (r.punts || []).forEach(p => {
        if (p.decisio === 'Aprovat' && p.requereixActuacio) {
          gTotal++;
          if (p.estatExecucio === 'Fet') gFets++;
        }
      });
    });
    gPct = gTotal > 0 ? Math.round((gFets / gTotal) * 100) : 0;
  }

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

    const isFocusedMeeting = window._focusMeetingId && window._focusMeetingId === r.idReunio;
    return `
      <details class="card md-accordion ${isFocusedMeeting ? 'row-highlight' : ''}" data-meeting-id="${escapeHtml(r.idReunio)}" ${isFocusedMeeting || idx === 0 ? 'open' : ''}>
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
            ${files.map(f => `<a class="doc-link" href="${escapeHtml(safeUrl_(f.url))}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}
          </div>
        </div>`;
    }).join('');

    const otherAndNotices = (res.altresDocs || []).concat(res.comunicats || []);
    const noticesHtml = otherAndNotices.length === 0
      ? '<div class="empty-state">—</div>'
      : `<div class="doc-list" style="margin-bottom:0;">${otherAndNotices.map(f => `<a class="doc-link" href="${escapeHtml(safeUrl_(f.url))}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div>`;

    tabHtml = guideHtml + `
      <div class="card">
        <h3 style="margin-top:0;">${escapeHtml(t('convAndActes'))} (Drive)</h3>
        ${groupedHtml}
      </div>
      <div class="card">
        <h3 style="margin-top:0;">${escapeHtml(t('noticesAndRules'))}</h3>
        ${noticesHtml}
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

  if (window._focusMeetingId) {
    const targetMeeting = document.querySelector(`details[data-meeting-id="${CSS.escape(window._focusMeetingId)}"]`);
    if (targetMeeting) {
      targetMeeting.open = true;
      setTimeout(() => targetMeeting.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }
    window._focusMeetingId = null;
  }
}

function focusMeeting(idReunio) {
  const reunions = (window.STATE.cache.meetings && window.STATE.cache.meetings.reunions) || [];
  const r = reunions.find(x => x.idReunio === idReunio);
  if (r) {
    const isActa = (r.estat === 'Acta_Esborrany' || r.estat === 'Acta_Aprovada' || r.estat === 'Tancada');
    window._mtTab = isActa ? 'ACTES' : 'CONVOCATORIES';
  }
  window._focusMeetingId = idReunio;
  navigate('meetings');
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
    delete mt.globalCompliance;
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

