async function loadAdmin() {
  try {
    const res = await callApi('getAdminData', window.STATE.token);
    window.STATE.cache.admin = res;
    saveDataCache_();
    renderAdmin_(res);
  } catch (err) { onGasError(err); }
}

function renderAdmin_(res) {
  const sheetBtn = res.sheetUrl ? `<a class="btn btn-primary" href="${escapeHtml(safeUrl_(res.sheetUrl))}" target="_blank" rel="noopener">${icon('external-link')} ${t('openMasterSheet')}</a>` : '';
  document.getElementById('main-content').innerHTML = `
    ${toolbarHtml_(t('navAdmin'))}
    <div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">${sheetBtn}<a class="btn" href="${escapeHtml(safeUrl_(res.driveUrl))}" target="_blank" rel="noopener">${icon('folder')} ${t('openDriveFolder')}</a><button type="button" class="btn btn-primary" id="btn-sync-drive" onclick="syncDriveNow()">${icon('refresh-cw')} ${t('syncDriveNow')}</button></div>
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
  if (typeof applySyncReadOnlyState_ === 'function') applySyncReadOnlyState_();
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
      <div class="fitxa-grid">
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
        <div class="fitxa-grid">
          <div><label for="m-adm-res-nom">${escapeHtml(t('name'))}</label><input id="m-adm-res-nom" value="${escapeHtml(r.nom || '')}"></div>
          <div><label for="m-adm-res-cog">${escapeHtml(t('surname'))}</label><input id="m-adm-res-cog" value="${escapeHtml(r.cognoms || '')}"></div>
        </div>
        <div class="fitxa-grid">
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

async function syncDriveNow() {
  const btn = document.getElementById('btn-sync-drive');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${icon('refresh-cw')} ${t('syncDriveRunning')}`;
  }
  try {
    await callApi('syncDriveAll');
    showToast(t('syncDriveOk'), 'ok');
  } catch (err) {
    showToast(tErr(err.message), 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${icon('refresh-cw')} ${t('syncDriveNow')}`;
    }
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

async function syncDriveNow() {
  const btn = document.getElementById('btn-sync-drive');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `${icon('refresh-cw')} ${t('syncDriveRunning')}`;
  }
  try {
    await callApi('syncDriveAll');
    showToast(t('syncDriveOk'), 'ok');
  } catch (err) {
    showToast(tErr(err.message), 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${icon('refresh-cw')} ${t('syncDriveNow')}`;
    }
  }
}
