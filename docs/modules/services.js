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
  const isPhoneKey = (clau) => {
    const norm = String(clau || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /telefon|mobil|movil|whatsapp|\btel\b/.test(norm);
  };
  const isDateKey = (clau) => {
    const norm = String(clau || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /^data\b|\bfecha\b|renovaci/.test(norm);
  };
  const renderConfigVal = (c) => {
    if (!c.valor || isBogusEpochDate_(c.valor)) return '<span style="color:var(--muted);">—</span>';
    if (isDateKey(c.clau) || /(?:GMT|UTC)[+-]\d{4}/i.test(String(c.valor)) || /^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/.test(String(c.valor).trim())) {
      return escapeHtml(formatShortDate_(c.valor));
    }
    const linked = linkifyPhonesHtml_(c.valor, isPhoneKey(c.clau));
    return linked || '<span style="color:var(--muted);">—</span>';
  };
  const savedOrder = Array.isArray(res.order) ? res.order : [];
  const allItems = (res.configItems || []).slice();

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
        <td data-label="${escapeHtml(t('colTitle'))}" style="font-weight:600;width:34%;">${rowHandle}${escapeHtml(labelMap[c.clau] || c.clau)}</td>
        <td data-label="${escapeHtml(t('detailLabel'))}">${renderConfigVal(c)}</td>
        <td data-label="${escapeHtml(t('colNotes'))}" style="color:var(--muted);font-size:12px;">${linkifyPhonesHtml_(c.notes, false)}</td>
        ${res.isBoard ? `<td data-label="" style="text-align:right;white-space:nowrap;">
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceField(this, -1)" ${idx === 0 ? 'disabled' : ''} aria-label="${escapeHtml(t('moveUp'))}">${icon('chevron-up')}</button>
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceField(this, 1)" ${idx === items.length - 1 ? 'disabled' : ''} aria-label="${escapeHtml(t('moveDown'))}">${icon('chevron-down')}</button>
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

  const dashSections = Array.isArray(res.dashboardSections) ? res.dashboardSections : ['Assegurança', 'Neteja'];

  const serviceCards = secNames.map(sec => {
    const isIns = (sec === 'Assegurança');
    const isOnDash = dashSections.includes(sec);
    const cardKey = 'sec:' + sec;
    const extraDocs = isIns && (res.assegurancaFiles || []).some(f => !f.isFolder) ? `
      <h4 style="margin:14px 0 6px;">${t('policyDocs')}</h4>
      <div class="doc-list" style="margin-bottom:0;">${res.assegurancaFiles.filter(f => !f.isFolder).map(f => `<a class="doc-link" href="${escapeHtml(safeUrl_(f.url))}" target="_blank" rel="noopener"><span>${escapeHtml(f.name)}</span>${icon('external-link')}</a>`).join('')}</div>` : '';
    const boardToolbar = res.isBoard ? `
      <div class="md-accordion-toolbar">
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceSection(this, -1)" aria-label="${escapeHtml(t('moveUp'))}">${icon('chevron-up')}</button>
          <button type="button" class="btn btn-sm btn-icon" onclick="moveServiceSection(this, 1)" aria-label="${escapeHtml(t('moveDown'))}">${icon('chevron-down')}</button>
          <label class="check-row" style="margin:0 0 0 6px;font-size:13px;">
            <input type="checkbox" data-sec="${escapeHtml(sec)}" ${isOnDash ? 'checked' : ''} onchange="toggleServiceDashboard(this.dataset.sec, this.checked, this)">
            ${escapeHtml(t('showOnDashboard'))}
          </label>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-sm" data-sec="${escapeHtml(sec)}" onclick="modalEditService(null, this.dataset.sec)">${icon('plus')} ${t('addField')}</button>
          <button type="button" class="btn btn-sm btn-icon" data-sec="${escapeHtml(sec)}" onclick="deleteServiceSection(this.dataset.sec)" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button>
        </div>
      </div>` : '';
    return {
      key: cardKey,
      html: `
        <details class="card md-accordion" data-srv-key="${escapeHtml(cardKey)}" ${res.isBoard ? 'draggable="true"' : ''}>
          <summary class="md-accordion-summary">
            <span class="md-accordion-title">${dragHandle}${secIcon(sec)} ${escapeHtml(secTitle(sec))}</span>
            <span class="md-accordion-right">
              ${res.isBoard && isOnDash ? `<span class="badge badge-info" style="font-size:11px;">${escapeHtml(t('navDashboard'))}</span>` : ''}
              <span class="md-accordion-chevron" aria-hidden="true">${icon('chevron-down')}</span>
            </span>
          </summary>
          <div class="md-accordion-body">
            ${boardToolbar}
            <div class="table-wrap"><table class="kv-table mobile-cards"><tbody>${renderConfigList(sec)}</tbody></table></div>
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

  const providers = Array.isArray(res.providers) ? res.providers : [];
  const providersHtml = providers.length === 0 ? '' : `
    <div class="card" style="margin-top:16px;">
      <h3 style="margin-top:0;">${escapeHtml(t('providers'))} (${providers.length})</h3>
      <div class="table-wrap">
        <table class="mobile-cards">
          <thead><tr><th>${escapeHtml(t('colService'))}</th><th>${escapeHtml(t('colCompany'))}</th><th>${escapeHtml(t('phone'))}</th><th>${escapeHtml(t('colNotes'))}</th>${res.isBoard ? `<th>${escapeHtml(t('colActions'))}</th>` : ''}</tr></thead>
          <tbody>
            ${providers.map(p => `<tr>
              <td data-label="${escapeHtml(t('colService'))}"><strong>${escapeHtml(p.servei)}</strong></td>
              <td data-label="${escapeHtml(t('colCompany'))}">${escapeHtml(p.nom)}</td>
              <td data-label="${escapeHtml(t('phone'))}">${linkifyPhonesHtml_(p.telefon, true) || '—'}</td>
              <td data-label="${escapeHtml(t('colNotes'))}" style="font-size:12px;color:var(--muted);">${linkifyPhonesHtml_(p.notes, false) || '—'}</td>
              ${res.isBoard ? `<td data-label=""><button type="button" class="btn btn-sm btn-icon" onclick="deleteProvider(${p.id})" aria-label="${escapeHtml(t('deleteBtn'))}">${icon('trash')}</button></td>` : ''}
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navServices'))}
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" onclick="toggleAllServices(true)">${icon('chevron-down')} ${escapeHtml(t('expandAll'))}</button>
        <button type="button" class="btn btn-sm" onclick="toggleAllServices(false)">${icon('chevron-up')} ${escapeHtml(t('collapseAll'))}</button>
      </div>
      ${res.isBoard ? `<button type="button" class="btn btn-sm btn-primary" onclick="modalEditProvider(null)">${icon('plus')} ${t('newProvider')}</button>` : ''}
    </div>
    <div id="services-list">${serviceCards.map(c => c.html).join('')}</div>
    ${providersHtml}`;

  if (res.isBoard) {
    updateServiceSectionArrows_();
    initServicesDragDrop_();
  }
}

function persistServicesOrder_() {
  updateServiceSectionArrows_();
  const list = document.getElementById('services-list');
  if (!list) return;
  const cardOrder = Array.from(list.querySelectorAll('.md-accordion')).map(el => el.getAttribute('data-srv-key')).filter(Boolean);
  const fieldOrder = Array.from(list.querySelectorAll('tr[data-field-key]')).map(el => el.getAttribute('data-field-key')).filter(Boolean);
  const order = cardOrder.concat(fieldOrder);
  if (window.STATE.cache.services) {
    window.STATE.cache.services.order = order;
    saveDataCache_();
  }
  callApi('saveServicesOrder', window.STATE.token, order).catch(err => onGasError(err));
}

async function toggleServiceDashboard(sec, checked, cb) {
  const srv = window.STATE.cache.services || {};
  const prev = Array.isArray(srv.dashboardSections) ? srv.dashboardSections.slice() : ['Assegurança', 'Neteja'];
  const next = checked
    ? (prev.includes(sec) ? prev : prev.concat([sec]))
    : prev.filter(s => s !== sec);
  if (cb) cb.disabled = true;
  try {
    await callApi('saveServicesDashboard', window.STATE.token, next);
    if (window.STATE.cache.services) {
      window.STATE.cache.services.dashboardSections = next;
      saveDataCache_();
    }
    const card = cb && cb.closest ? cb.closest('.md-accordion') : null;
    const right = card ? card.querySelector('.md-accordion-right') : null;
    if (right) {
      const existing = right.querySelector('.badge-info');
      if (checked && !existing) {
        const badge = document.createElement('span');
        badge.className = 'badge badge-info';
        badge.style.fontSize = '11px';
        badge.textContent = t('navDashboard');
        right.insertBefore(badge, right.firstChild);
      } else if (!checked && existing) {
        existing.remove();
      }
    }
    showToast(t('savedOk'), 'ok');
  } catch (err) {
    if (cb) cb.checked = !checked;
    onGasError(err);
  } finally {
    if (cb) cb.disabled = false;
  }
}

function updateServiceSectionArrows_() {
  const list = document.getElementById('services-list');
  if (!list) return;
  const cards = Array.from(list.querySelectorAll('.md-accordion[data-srv-key]'));
  cards.forEach((card, i) => {
    const btns = card.querySelectorAll('.md-accordion-toolbar button[onclick*="moveServiceSection"]');
    if (btns[0]) btns[0].disabled = (i === 0);
    if (btns[1]) btns[1].disabled = (i === cards.length - 1);
  });
}

function moveServiceSection(btn, dir) {
  const card = btn && btn.closest ? btn.closest('.md-accordion[data-srv-key]') : null;
  const list = document.getElementById('services-list');
  if (!card || !list) return;
  if (dir < 0 && card.previousElementSibling) {
    list.insertBefore(card, card.previousElementSibling);
  } else if (dir > 0 && card.nextElementSibling) {
    list.insertBefore(card.nextElementSibling, card);
  } else {
    return;
  }
  updateServiceSectionArrows_();
  persistServicesOrder_();
}

function updateServiceFieldArrows_(tbody) {
  if (!tbody) return;
  const rows = Array.from(tbody.querySelectorAll('tr[data-field-key]'));
  rows.forEach((tr, i) => {
    const btns = tr.querySelectorAll('button[onclick*="moveServiceField"]');
    if (btns[0]) btns[0].disabled = (i === 0);
    if (btns[1]) btns[1].disabled = (i === rows.length - 1);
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

function deleteProvider(id) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('saveProviderRow', window.STATE.token, { deleteProviderId: id });
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      navigate('services', true);
    } catch (err) { onGasError(err); }
  });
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

function modalEditProvider() {
  openModal(t('newProvider'), `
    <form onsubmit="event.preventDefault(); submitProviderEdit();">
      <label for="m-prv-servei">${t('colService')}</label><input id="m-prv-servei" required>
      <label for="m-prv-nom">${t('colCompany')}</label><input id="m-prv-nom" required>
      <label for="m-prv-tel">${t('phone')}</label><input id="m-prv-tel" type="tel">
      <label for="m-prv-notes">${t('colNotes')}</label><input id="m-prv-notes">
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button type="submit" class="btn btn-primary">${t('save')}</button>
      </div>
    </form>`);
}

async function submitProviderEdit() {
  const data = {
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

function deleteProvider(id) {
  openConfirmModal(t('confirmDelete'), async () => {
    try {
      await callApi('saveProviderRow', window.STATE.token, { deleteProviderId: id });
      invalidateCaches_(['dashboard']);
      showToast(t('savedOk'), 'ok');
      navigate('services', true);
    } catch (err) { onGasError(err); }
  });
}

