/**
 * Mòdul 4: Reunions, Actes, Temes pendents i Documents vinculats.
 */

// ---------- MÒDUL 4: REUNIONS I ACTES ----------

function formatSheetDate_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Europe/Madrid', 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s/i.test(s)) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return Utilities.formatDate(d, 'Europe/Madrid', 'yyyy-MM-dd');
  }
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  }
  return s;
}

function getEntityDocumentsList_(ctx) {
  if (ctx && ctx.entityDocuments) return ctx.entityDocuments;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.ACTUACIONS_DOCS);
  if (!sheet || sheet.getLastRow() < 2) {
    if (ctx) ctx.entityDocuments = [];
    return [];
  }
  const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
  const list = vals
    .filter(r => r[0])
    .map((r, i) => ({
      rowNumber: i + 2,
      idRelacio: String(r[0] || ''),
      tipusEntitat: String(r[1] || ''),
      idEntitat: String(r[2] || ''),
      tipusDoc: String(r[3] || 'Altre'),
      nomDoc: String(r[4] || ''),
      driveFileId: String(r[5] || ''),
      url: String(r[6] || ''),
      idMovimentBanc: String(r[7] || ''),
      dataAlta: formatSheetDate_(r[8]),
      pujatPer: String(r[9] || '')
    }));
  if (ctx) ctx.entityDocuments = list;
  return list;
}

function getStructuredReunions_(ctx) {
  if (ctx && ctx.structuredReunions) return ctx.structuredReunions;
  const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
  if (!rSheet || rSheet.getLastRow() < 2) {
    if (ctx) ctx.structuredReunions = [];
    return [];
  }
  const rVals = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 12).getValues();

  const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
  let allPunts = [];
  if (pSheet && pSheet.getLastRow() >= 2) {
    const pVals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 15).getValues();
    allPunts = pVals
      .filter(r => r[0])
      .map((r, i) => ({
        rowNumber: i + 2,
        idPunt: String(r[0] || ''),
        idReunio: String(r[1] || ''),
        ordre: Number(r[2]) || (i + 1),
        titol: String(r[3] || ''),
        descripcio: String(r[4] || ''),
        origenTemaId: String(r[5] || ''),
        decisio: String(r[6] || 'Pendent'),
        detallAcord: String(r[7] || ''),
        requereixActuacio: String(r[8] || 'Sí') !== 'No',
        estatExecucio: String(r[9] || 'No fet'),
        responsable: String(r[10] || ''),
        dataLimit: formatSheetDate_(r[11]),
        dataCompliment: formatSheetDate_(r[12]),
        idActuacioObra: String(r[13] || ''),
        notesSeguiment: String(r[14] || '')
      }));
  }

  const docs = getEntityDocumentsList_(ctx);
  const docsByEntity = {};
  docs.forEach(d => {
    const key = `${d.tipusEntitat}:${d.idEntitat}`;
    if (!docsByEntity[key]) docsByEntity[key] = [];
    docsByEntity[key].push(d);
  });

  const list = rVals
    .filter(r => r[0])
    .map((r, i) => {
      const idReunio = String(r[0] || '');
      const punts = allPunts
        .filter(p => p.idReunio === idReunio)
        .sort((a, b) => a.ordre - b.ordre)
        .map(p => Object.assign({}, p, {
          docs: docsByEntity[`Punt_Reunio:${p.idPunt}`] || []
        }));

      const approvedExec = punts.filter(p => p.decisio === 'Aprovat' && p.requereixActuacio);
      const fets = approvedExec.filter(p => p.estatExecucio === 'Fet').length;
      const enCurs = approvedExec.filter(p => p.estatExecucio === 'En curs').length;
      const noFets = approvedExec.filter(p => p.estatExecucio !== 'Fet' && p.estatExecucio !== 'En curs').length;
      const total = approvedExec.length;
      const percentatge = total > 0 ? Math.round((fets / total) * 100) : 0;

      return {
        rowNumber: i + 2,
        idReunio,
        tipus: String(r[1] || 'Ordinària'),
        data: r[2] instanceof Date ? Utilities.formatDate(r[2], 'Europe/Madrid', 'yyyy-MM-dd') : String(r[2] || ''),
        hora: String(r[3] || ''),
        lloc: String(r[4] || ''),
        estat: String(r[5] || 'Esborrany_Convocatoria'),
        assistents: String(r[6] || ''),
        docConvId: String(r[7] || ''),
        docConvUrl: String(r[8] || ''),
        docActaId: String(r[9] || ''),
        docActaUrl: String(r[10] || ''),
        observacions: String(r[11] || ''),
        punts,
        docs: docsByEntity[`Reunio:${idReunio}`] || [],
        stats: { total, fets, enCurs, noFets, percentatge }
      };
    })
    .sort((a, b) => {
      const cmp = String(b.data || '').localeCompare(String(a.data || ''));
      if (cmp !== 0) return cmp;
      return b.rowNumber - a.rowNumber;
    });

  let customOrder = [];
  let rawOrder = null;
  try {
    rawOrder = (ctx && ctx.reunionsOrderRaw !== undefined)
      ? ctx.reunionsOrderRaw
      : PropertiesService.getScriptProperties().getProperty('REUNIONS_ORDER');
    if (ctx) ctx.reunionsOrderRaw = rawOrder;
    if (rawOrder) customOrder = JSON.parse(rawOrder);
  } catch (e) {}

  let finalResult = list;
  if (Array.isArray(customOrder) && customOrder.length > 0) {
    const orderIdx = {};
    customOrder.forEach((id, idx) => { orderIdx[String(id)] = idx; });
    const newItems = list.filter(r => orderIdx[r.idReunio] === undefined);
    const orderedItems = list
      .filter(r => orderIdx[r.idReunio] !== undefined)
      .sort((a, b) => orderIdx[a.idReunio] - orderIdx[b.idReunio]);
    finalResult = newItems.concat(orderedItems);
  }

  if (ctx) ctx.structuredReunions = finalResult;
  return finalResult;
}

function computeGlobalCompliance_(reunions) {
  let total = 0;
  let done = 0;
  (reunions || []).forEach(r => {
    if (r.estat !== 'Acta_Aprovada' && r.estat !== 'Tancada') return;
    (r.punts || []).forEach(p => {
      if (p.decisio === 'Aprovat' && p.requereixActuacio) {
        total++;
        if (p.estatExecucio === 'Fet') done++;
      }
    });
  });
  return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

function getMeetingsData(token, ctx) {
  const session = getSession_(token);
  const convFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, 0)
    .filter(f => !f.isFolder && f.name !== '_Plantilles');
  const comunicats = listFolderFiles_(CONFIG.DRIVE_FOLDERS.COMUNICATS, 0);
  const topics = getPendingTopicsList_(ctx);
  const reunions = getStructuredReunions_(ctx);
  const globalCompliance = computeGlobalCompliance_(reunions);
  const documents = getEntityDocumentsList_(ctx);

  const works = getWorksRaw_(ctx)
    .filter(r => r[0] && r[2])
    .map(r => ({ id: String(r[0]), any: String(r[1]), titol: String(r[2]) }))
    .reverse();

  const recentMovements = getBankMovementsRaw_(ctx)
    .filter(r => r[0])
    .slice(-40)
    .reverse()
    .map(r => ({
      idHash: String(r[0]),
      data: String(r[1] || ''),
      concepte: String(r[2] || ''),
      import: Number(r[3]) || 0
    }));

  const reglamentFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.REGLAMENT, 0).filter(f => !f.isFolder);

  const hasCustomOrder = Boolean(
    (ctx && ctx.reunionsOrderRaw !== undefined)
      ? ctx.reunionsOrderRaw
      : PropertiesService.getScriptProperties().getProperty('REUNIONS_ORDER')
  );
  const sortDescByName = (a, b) => String(b.name || '').localeCompare(String(a.name || ''));

  return {
    ok: true,
    isBoard: session.isBoard,
    hasCustomOrder,
    globalCompliance,
    convocatories: convFiles.filter(f => f.name.toLowerCase().includes('convocat')).sort(sortDescByName),
    actes: convFiles.filter(f => f.name.toLowerCase().includes('acta')).sort(sortDescByName),
    altresDocs: convFiles.filter(f => !f.name.toLowerCase().includes('convocat') && !f.name.toLowerCase().includes('acta')).concat(reglamentFiles),
    comunicats,
    topics,
    reunions,
    documents,
    works,
    recentMovements
  };
}

function assertMeetingEditable_(idReunio) {
  if (!idReunio) return;
  const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
  if (!rSheet || rSheet.getLastRow() < 2) return;
  const vals = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 6).getValues();
  const row = vals.find(r => String(r[0]) === String(idReunio));
  if (!row) return;
  const estat = String(row[5] || '');
  if (estat === 'Acta_Aprovada' || estat === 'Tancada') {
    throw new Error('ACTA_LOCKED');
  }
}

function saveMeetingsOrder(token, order) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const props = PropertiesService.getScriptProperties();
    const clean = Array.isArray(order) ? order.map(x => String(x || '')).filter(Boolean) : [];
    if (clean.length === 0) {
      props.deleteProperty('REUNIONS_ORDER');
    } else {
      props.setProperty('REUNIONS_ORDER', JSON.stringify(clean));
    }
    return { ok: true };
  });
}

function saveMeeting(token, payload) {
  requireBoard_(token);
  payload = payload || {};
  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const rSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REUNIONS, [
      'ID_Reunio', 'Tipus', 'Data', 'Hora', 'Lloc', 'Estat', 'Assistents',
      'Doc_Convocatoria_ID', 'Doc_Convocatoria_URL', 'Doc_Acta_ID', 'Doc_Acta_URL', 'Observacions'
    ]);
    const pSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.PUNTS_REUNIO, [
      'ID_Punt', 'ID_Reunio', 'Ordre', 'Titol', 'Descripcio', 'Origen_Tema_ID',
      'Decisio_Junta', 'Detall_Acord', 'Requereix_Actuacio', 'Estat_Execucio',
      'Responsable', 'Data_Limit', 'Data_Compliment', 'ID_Actuacio_Obra', 'Notes_Seguiment'
    ]);

    const dataStr = String(payload.data || Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd'));
    const idReunio = String(payload.idReunio || generateShortId_('REU-' + dataStr.slice(0, 4)));
    const tipus = String(payload.tipus || 'Ordinària');
    const hora = String(payload.hora || '19:00h');
    const lloc = String(payload.lloc || 'Vestíbul / Escala');
    const obs = String(payload.observacions || '');

    const existingRows = rSheet.getLastRow() >= 2 ? rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 6).getValues() : [];
    const idx = existingRows.findIndex(r => String(r[0]) === idReunio);

    if (idx !== -1) {
      const estat = String(existingRows[idx][5] || '');
      if (estat === 'Acta_Aprovada' || estat === 'Tancada') {
        throw new Error('ACTA_LOCKED');
      }
      const row = idx + 2;
      rSheet.getRange(row, 2, 1, 4).setValues([[tipus, dataStr, hora, lloc]]);
      rSheet.getRange(row, 12).setValue(obs);
    } else {
      rSheet.appendRow([
        idReunio, tipus, dataStr, hora, lloc, 'Esborrany_Convocatoria', '', '', '', '', '', obs
      ]);
    }

    // Afegir punts inicials si s'han passat
    if (Array.isArray(payload.punts) && payload.punts.length > 0) {
      const pointRows = [];
      payload.punts.forEach((pt, i) => {
        const titol = String(pt.titol || '').trim();
        if (!titol) return;
        const idPunt = generateShortId_('P');
        pointRows.push([
          idPunt, idReunio, i + 1, titol, String(pt.descripcio || ''), String(pt.origenTemaId || ''),
          'Pendent', '', pt.requereixActuacio === false ? 'No' : 'Sí', 'No fet', '', '', '', '', ''
        ]);
        if (pt.origenTemaId) {
          markTopicStatusById_(pt.origenTemaId, 'Assignat');
        }
      });
      if (pointRows.length > 0) {
        pSheet.getRange(pSheet.getLastRow() + 1, 1, pointRows.length, 15).setValues(pointRows);
      }
    }

    SpreadsheetApp.flush();
    return { ok: true, idReunio };
  });
}

function markTopicsStatusBatch_(updatesById) {
  const keys = Object.keys(updatesById || {});
  if (keys.length === 0) return;
  const tSheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  if (!tSheet || tSheet.getLastRow() < 2) return;
  const numRows = tSheet.getLastRow() - 1;
  const vals = tSheet.getRange(2, 1, numRows, 6).getValues();
  let changed = false;
  for (let i = 0; i < vals.length; i++) {
    const id = String(vals[i][0] || '').trim();
    if (id && updatesById[id]) {
      vals[i][5] = updatesById[id];
      changed = true;
    }
  }
  if (changed) {
    tSheet.getRange(2, 1, numRows, 6).setValues(vals);
  }
}

function markTopicStatusById_(topicId, newStatus) {
  markTopicsStatusBatch_({ [String(topicId)]: newStatus });
}

function saveMeetingPoint(token, payload) {
  requireBoard_(token);
  const idReunio = String(payload.idReunio || '');
  if (!idReunio) throw new Error('Falta ID_Reunio');

  return withScriptLock_(() => {
    assertMeetingEditable_(idReunio);
    const ss = getMasterSpreadsheet();
    const pSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.PUNTS_REUNIO, [
      'ID_Punt', 'ID_Reunio', 'Ordre', 'Titol', 'Descripcio', 'Origen_Tema_ID',
      'Decisio_Junta', 'Detall_Acord', 'Requereix_Actuacio', 'Estat_Execucio',
      'Responsable', 'Data_Limit', 'Data_Compliment', 'ID_Actuacio_Obra', 'Notes_Seguiment'
    ]);

    if (payload.idPunt) {
      const ids = pSheet.getLastRow() >= 2 ? pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 1).getValues() : [];
      const idx = ids.findIndex(r => String(r[0]) === String(payload.idPunt));
      if (idx === -1) throw new Error('Punt no trobat.');
      const row = idx + 2;
      pSheet.getRange(row, 3, 1, 3).setValues([[
        Number(payload.ordre) || 1,
        String(payload.titol || '').trim(),
        String(payload.descripcio || '').trim()
      ]]);
      pSheet.getRange(row, 9).setValue(payload.requereixActuacio === false ? 'No' : 'Sí');
      pSheet.getRange(row, 11, 1, 2).setValues([[
        String(payload.responsable || ''),
        String(payload.dataLimit || '')
      ]]);
      if (payload.idActuacioObra !== undefined) {
        pSheet.getRange(row, 14).setValue(String(payload.idActuacioObra || ''));
      }
    } else {
      let nextOrder = 1;
      if (pSheet.getLastRow() >= 2) {
        const existing = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 2).getValues()
          .filter(r => String(r[0]) === idReunio);
        nextOrder = existing.length + 1;
      }
      const idPunt = generateShortId_('P');
      pSheet.appendRow([
        idPunt,
        idReunio,
        Number(payload.ordre) || nextOrder,
        String(payload.titol || '').trim(),
        String(payload.descripcio || '').trim(),
        String(payload.origenTemaId || ''),
        'Pendent',
        '',
        payload.requereixActuacio === false ? 'No' : 'Sí',
        'No fet',
        String(payload.responsable || ''),
        String(payload.dataLimit || ''),
        '',
        String(payload.idActuacioObra || ''),
        ''
      ]);
      if (payload.origenTemaId) {
        markTopicStatusById_(payload.origenTemaId, 'Assignat');
      }
    }
    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function deleteMeetingPoint(token, idPunt) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (!pSheet || pSheet.getLastRow() < 2) return { ok: true };
    const rows = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 6).getValues();
    const idx = rows.findIndex(r => String(r[0]) === String(idPunt));
    if (idx !== -1) {
      assertMeetingEditable_(String(rows[idx][1] || ''));
      const origenTemaId = String(rows[idx][5] || '').trim();
      pSheet.deleteRow(idx + 2);
      deleteEntityDocumentsByEntity_('Punt_Reunio', [String(idPunt)]);
      if (origenTemaId) reopenTopicsIfAssigned_([origenTemaId]);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

function updatePointDecisionsBatch(token, decisions) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (!pSheet || pSheet.getLastRow() < 2) throw new Error('Sense punts.');
    const numRows = pSheet.getLastRow() - 1;
    const allVals = pSheet.getRange(2, 1, numRows, 15).getValues();
    const ids = allVals.map(r => String(r[0]));

    const checkedMeetings = new Set();
    let changed = false;
    (decisions || []).forEach(d => {
      const idx = ids.indexOf(String(d.idPunt));
      if (idx === -1) return;
      const idReunio = String(allVals[idx][1] || '');
      if (idReunio && !checkedMeetings.has(idReunio)) {
        assertMeetingEditable_(idReunio);
        checkedMeetings.add(idReunio);
      }
      allVals[idx][6] = String(d.decisio || 'Pendent');
      allVals[idx][7] = String(d.detallAcord || '');
      allVals[idx][8] = d.requereixActuacio === false ? 'No' : 'Sí';
      if (d.responsable !== undefined) allVals[idx][10] = String(d.responsable || '');
      if (d.dataLimit !== undefined) allVals[idx][11] = String(d.dataLimit || '');
      if (d.idActuacioObra !== undefined) allVals[idx][13] = String(d.idActuacioObra || '');
      changed = true;
    });

    if (changed) {
      pSheet.getRange(2, 1, numRows, 15).setValues(allVals);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

function generateConvocatoriaFromMeeting(token, idReunio) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const reunions = getStructuredReunions_();
    const meeting = reunions.find(r => r.idReunio === String(idReunio));
    if (!meeting) throw new Error('Reunió no trobada.');

    const docRes = generateConvocatoriaFromMeeting_(meeting, meeting.punts);
    const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
    const newEstat = meeting.estat === 'Esborrany_Convocatoria' ? 'Convocada' : meeting.estat;
    rSheet.getRange(meeting.rowNumber, 6).setValue(newEstat);
    rSheet.getRange(meeting.rowNumber, 8, 1, 2).setValues([[docRes.id, docRes.url]]);
    SpreadsheetApp.flush();
    return docRes;
  });
}

function transferConvocatoriaToActa(token, payload) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const idReunio = String(payload.idReunio || '');
    const reunions = getStructuredReunions_();
    const meeting = reunions.find(r => r.idReunio === idReunio);
    if (!meeting) throw new Error('Reunió no trobada.');
    if (meeting.estat === 'Acta_Aprovada' || meeting.estat === 'Tancada') {
      throw new Error('ACTA_LOCKED');
    }

    meeting.assistents = String(payload.assistents || meeting.assistents || '');
    const docRes = generateActaFromMeeting_(meeting, meeting.punts);

    const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
    rSheet.getRange(meeting.rowNumber, 6, 1, 2).setValues([['Acta_Esborrany', meeting.assistents]]);
    rSheet.getRange(meeting.rowNumber, 10, 1, 2).setValues([[docRes.id, docRes.url]]);

    // Opcional: retornar punts ajornats a Temes_Pendents o marcar els resolts
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (pSheet && pSheet.getLastRow() >= 2 && meeting.punts.length > 0) {
      const pNumRows = pSheet.getLastRow() - 1;
      const execCol = pSheet.getRange(2, 10, pNumRows, 1).getValues();
      let execChanged = false;
      const topicUpdates = {};
      meeting.punts.forEach(pt => {
        if (pt.decisio === 'No aprovat' || pt.decisio === 'Ajornat' || !pt.requereixActuacio) {
          const idx = pt.rowNumber - 2;
          if (idx >= 0 && idx < execCol.length) {
            execCol[idx][0] = 'N/A';
            execChanged = true;
          }
        }
        if (pt.origenTemaId && pt.decisio === 'Aprovat') {
          topicUpdates[String(pt.origenTemaId).trim()] = 'Resolt';
        } else if (pt.origenTemaId && pt.decisio === 'Ajornat') {
          topicUpdates[String(pt.origenTemaId).trim()] = 'Obert';
        }
      });
      if (execChanged) {
        pSheet.getRange(2, 10, pNumRows, 1).setValues(execCol);
      }
      markTopicsStatusBatch_(topicUpdates);
    }

    SpreadsheetApp.flush();
    return docRes;
  });
}

function approveActa(token, idReunio) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const reunions = getStructuredReunions_();
    const meeting = reunions.find(r => r.idReunio === String(idReunio));
    if (!meeting) throw new Error('Reunió no trobada.');

    const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
    rSheet.getRange(meeting.rowNumber, 6).setValue('Acta_Aprovada');

    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (pSheet && pSheet.getLastRow() >= 2 && meeting.punts.length > 0) {
      const pNumRows = pSheet.getLastRow() - 1;
      const execCol = pSheet.getRange(2, 10, pNumRows, 1).getValues();
      let execChanged = false;
      meeting.punts.forEach(pt => {
        const idx = pt.rowNumber - 2;
        if (idx < 0 || idx >= execCol.length) return;
        if (pt.decisio === 'Aprovat' && pt.requereixActuacio) {
          if (!pt.estatExecucio || pt.estatExecucio === 'N/A') {
            execCol[idx][0] = 'No fet';
            execChanged = true;
          }
        } else {
          execCol[idx][0] = 'N/A';
          execChanged = true;
        }
      });
      if (execChanged) {
        pSheet.getRange(2, 10, pNumRows, 1).setValues(execCol);
      }
    }

    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function updatePointExecution(token, payload) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (!pSheet || pSheet.getLastRow() < 2) throw new Error('Sense punts.');
    const ids = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 1).getValues();
    const idx = ids.findIndex(r => String(r[0]) === String(payload.idPunt));
    if (idx === -1) throw new Error('Punt no trobat.');

    const row = idx + 2;
    const estat = String(payload.estatExecucio || 'No fet');
    pSheet.getRange(row, 10).setValue(estat);

    if (estat === 'Fet') {
      const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
      pSheet.getRange(row, 13).setValue(today);
    } else {
      pSheet.getRange(row, 13).setValue('');
    }

    if (payload.responsable !== undefined) pSheet.getRange(row, 11).setValue(String(payload.responsable || ''));
    if (payload.dataLimit !== undefined) pSheet.getRange(row, 12).setValue(String(payload.dataLimit || ''));
    if (payload.idActuacioObra !== undefined) pSheet.getRange(row, 14).setValue(String(payload.idActuacioObra || ''));
    if (payload.notesSeguiment !== undefined) pSheet.getRange(row, 15).setValue(String(payload.notesSeguiment || ''));

    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function linkDocumentToEntity(token, payload) {
  const session = requireBoard_(token);
  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const sheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.ACTUACIONS_DOCS, [
      'ID_Relacio', 'Tipus_Entitat', 'ID_Entitat', 'Tipus_Doc', 'Nom_Doc',
      'Drive_File_ID', 'URL', 'ID_Moviment_Banc', 'Data_Alta', 'Pujat_Per'
    ]);

    let driveFileId = String(payload.driveFileId || '').trim();
    let url = String(payload.url || '').trim();
    if (!driveFileId && url) {
      const match = url.match(/[-\w]{25,}/);
      if (match) driveFileId = match[0];
    }
    if (driveFileId && !url) {
      url = 'https://drive.google.com/file/d/' + driveFileId + '/view';
    }

    const idRelacio = generateShortId_('DOC');
    const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    sheet.appendRow([
      idRelacio,
      String(payload.tipusEntitat || 'Punt_Reunio'),
      String(payload.idEntitat || ''),
      String(payload.tipusDoc || 'Altre'),
      String(payload.nomDoc || 'Document relacionat').trim(),
      driveFileId,
      url,
      String(payload.idMovimentBanc || ''),
      today,
      `${session.pis} (${session.nom})`
    ]);

    SpreadsheetApp.flush();
    return { ok: true, idRelacio };
  });
}

function deleteEntityDocument(token, idRelacio) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.ACTUACIONS_DOCS);
    if (!sheet || sheet.getLastRow() < 2) return { ok: true };
    const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    const idx = ids.findIndex(r => String(r[0]) === String(idRelacio));
    if (idx !== -1) {
      sheet.deleteRow(idx + 2);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

function deleteEntityDocumentsByEntity_(tipusEntitat, entityIds) {
  const targetSet = new Set((entityIds || []).map(x => String(x || '').trim()).filter(Boolean));
  if (targetSet.size === 0) return;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.ACTUACIONS_DOCS);
  if (!sheet || sheet.getLastRow() < 2) return;
  const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  for (let i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][1] || '').trim() === tipusEntitat && targetSet.has(String(vals[i][2] || '').trim())) {
      sheet.deleteRow(i + 2);
    }
  }
}

function reopenTopicsIfAssigned_(topicIds) {
  const targetSet = new Set((topicIds || []).map(x => String(x || '').trim()).filter(Boolean));
  if (targetSet.size === 0) return;
  const tSheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  if (!tSheet || tSheet.getLastRow() < 2) return;
  const vals = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, 6).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (targetSet.has(String(vals[i][0] || '').trim()) && String(vals[i][5] || '').trim() === 'Assignat') {
      tSheet.getRange(i + 2, 6).setValue('Obert');
    }
  }
}

function removeWorkIdFromCsv_(csvStr, workId) {
  const target = String(workId || '').trim();
  if (!target) return String(csvStr || '').trim();
  return String(csvStr || '')
    .split(',')
    .map(s => s.trim())
    .filter(s => s && s !== target)
    .join(', ');
}

function unlinkWorkReferences_(workId) {
  const id = String(workId || '').trim();
  if (!id) return;
  deleteEntityDocumentsByEntity_('Obra_Reforma', [id]);

  const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
  if (pSheet && pSheet.getLastRow() >= 2) {
    const pVals = pSheet.getRange(2, 14, pSheet.getLastRow() - 1, 1).getValues();
    let changed = false;
    for (let i = 0; i < pVals.length; i++) {
      const cur = String(pVals[i][0] || '').trim();
      if (!cur) continue;
      const next = removeWorkIdFromCsv_(cur, id);
      if (next !== cur) {
        pVals[i][0] = next;
        changed = true;
      }
    }
    if (changed) pSheet.getRange(2, 14, pVals.length, 1).setValues(pVals);
  }

  const dSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES);
  if (dSheet && dSheet.getLastRow() >= 2) {
    const dVals = dSheet.getRange(2, 9, dSheet.getLastRow() - 1, 1).getValues();
    let changed = false;
    for (let i = 0; i < dVals.length; i++) {
      if (String(dVals[i][0] || '').trim() === id) {
        dVals[i][0] = '';
        changed = true;
      }
    }
    if (changed) dSheet.getRange(2, 9, dVals.length, 1).setValues(dVals);
  }
}

function extractXmlText_(el) {
  let out = '';
  const children = el.getChildren();
  for (let i = 0; i < children.length; i++) {
    const ch = children[i];
    if (ch.getName() === 't') {
      out += ch.getText();
    } else {
      out += extractXmlText_(ch);
    }
  }
  return out;
}

function extractDocLines_(file) {
  const mime = file.getMimeType();
  if (mime === MimeType.GOOGLE_DOCS) {
    const doc = DocumentApp.openById(file.getId());
    const paras = doc.getBody().getParagraphs();
    return paras.map(p => p.getText().trim()).filter(Boolean);
  }
  if (mime === MimeType.MICROSOFT_WORD || file.getName().toLowerCase().endsWith('.docx')) {
    const zipBlob = file.getBlob().copyBlob().setContentType('application/zip');
    const blobs = Utilities.unzip(zipBlob);
    const docXmlBlob = blobs.find(b => b.getName() === 'word/document.xml');
    if (!docXmlBlob) throw new Error('No s\'ha trobat word/document.xml al fitxer .docx');
    const xml = XmlService.parse(docXmlBlob.getDataAsString('UTF-8'));
    const wNs = XmlService.getNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main');
    const body = xml.getRootElement().getChild('body', wNs);
    if (!body) return [];
    const paras = body.getChildren('p', wNs);
    return paras.map(p => extractXmlText_(p).trim()).filter(Boolean);
  }
  throw new Error('Format no compatible per importar automàticament (usa Google Doc o .docx).');
}

function parseActaLines_(lines, fileName) {
  const dateMatch = String(fileName || '').match(/(\d{4}-\d{2}-\d{2})/);
  const data = dateMatch ? dateMatch[1] : Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
  const tipus = String(fileName || '').toLowerCase().includes('extra') ? 'Extraordinària' : 'Ordinària';

  let assistents = '';
  const rawPoints = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();

    const assMatch = line.match(/Asiste(?:ntes|nts)?:\s*(.+)$/i);
    if (assMatch && !assistents) {
      assistents = assMatch[1].trim();
    }

    if (/^(próximas actuaciones|properes actuacions|cierre de la reunión|tancament de la reunió|signat:)/i.test(lower)) {
      if (current) { rawPoints.push(current); current = null; }
      break;
    }

    const ptMatch = line.match(/^(\d+(?:\.\d+)?)\.\s+(.+)$/);
    if (ptMatch) {
      if (current) rawPoints.push(current);
      current = {
        numStr: ptMatch[1],
        titol: ptMatch[2].trim(),
        bodyLines: []
      };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }
  if (current) rawPoints.push(current);

  // Filtrar capçaleres pare buides si van seguides d'un subpunt (ex: "5. Aprobación..." seguit de "5.1.")
  const finalPoints = rawPoints.filter((pt, idx) => {
    const next = rawPoints[idx + 1];
    if (next && next.numStr.indexOf(pt.numStr + '.') === 0 && pt.bodyLines.length === 0) {
      return false;
    }
    return true;
  });

  return {
    data,
    tipus,
    assistents,
    punts: finalPoints.map((pt, idx) => {
      const fullText = pt.bodyLines.join('\n');
      const tLow = pt.titol.toLowerCase();
      const isInfo = tLow.includes('lectura') || tLow.includes('estado de la cuenta') ||
        tLow.includes('estat de comptes') || tLow.includes('precs') || tLow.includes('ruegos');
      const isNotApproved = /no\s+aprov|no\s+aprob|rebutj|rechaz/i.test(fullText);
      const decisio = isNotApproved ? 'No aprovat' : 'Aprovat';
      return {
        ordre: idx + 1,
        titol: `${pt.numStr}. ${pt.titol}`,
        descripcio: fullText,
        decisio,
        detallAcord: pt.bodyLines.find(l => /^acuerdo:/i.test(l) || /^acord:/i.test(l)) || '',
        requereixActuacio: !isInfo && decisio === 'Aprovat'
      };
    })
  };
}

function importActaFromDriveDoc(token, fileId) {
  requireBoard_(token);
  const file = DriveApp.getFileById(String(fileId));
  const lines = extractDocLines_(file);
  const parsed = parseActaLines_(lines, file.getName());

  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const rSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REUNIONS, [
      'ID_Reunio', 'Tipus', 'Data', 'Hora', 'Lloc', 'Estat', 'Assistents',
      'Doc_Convocatoria_ID', 'Doc_Convocatoria_URL', 'Doc_Acta_ID', 'Doc_Acta_URL', 'Observacions'
    ]);
    const pSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.PUNTS_REUNIO, [
      'ID_Punt', 'ID_Reunio', 'Ordre', 'Titol', 'Descripcio', 'Origen_Tema_ID',
      'Decisio_Junta', 'Detall_Acord', 'Requereix_Actuacio', 'Estat_Execucio',
      'Responsable', 'Data_Limit', 'Data_Compliment', 'ID_Actuacio_Obra', 'Notes_Seguiment'
    ]);

    if (rSheet.getLastRow() >= 2) {
      const existingActaIds = rSheet.getRange(2, 10, rSheet.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
      if (existingActaIds.includes(file.getId())) {
        throw new Error('Aquesta acta ja ha estat importada anteriorment.');
      }
    }

    const idReunio = generateShortId_('REU-' + parsed.data.slice(0, 4));

    // Buscar convocatòria de la mateixa data a la carpeta
    let convId = '', convUrl = '';
    const convFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, 0);
    const matchConv = convFiles.find(f => !f.isFolder && f.name.includes(parsed.data) && f.name.toLowerCase().includes('convocat'));
    if (matchConv) {
      convId = matchConv.id;
      convUrl = matchConv.url;
    }

    rSheet.appendRow([
      idReunio, parsed.tipus, parsed.data, '', 'Comunitat Saturno', 'Acta_Aprovada',
      parsed.assistents, convId, convUrl, file.getId(), file.getUrl(),
      'Importada de Drive: ' + file.getName()
    ]);

    if (parsed.punts.length > 0) {
      const pointRows = parsed.punts.map(pt => [
        generateShortId_('P'), idReunio, pt.ordre, pt.titol, pt.descripcio, '',
        pt.decisio, pt.detallAcord, pt.requereixActuacio ? 'Sí' : 'No',
        pt.requereixActuacio ? 'No fet' : 'N/A', '', '', '', '', ''
      ]);
      pSheet.getRange(pSheet.getLastRow() + 1, 1, pointRows.length, 15).setValues(pointRows);
    }

    SpreadsheetApp.flush();
    return { ok: true, idReunio, pointsImported: parsed.punts.length };
  });
}

function deleteMeeting(token, idReunio) {
  requireBoard_(token);
  return withScriptLock_(() => {
    assertMeetingEditable_(idReunio);
    const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
    if (rSheet && rSheet.getLastRow() >= 2) {
      const ids = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 1).getValues();
      const idx = ids.findIndex(r => String(r[0]) === String(idReunio));
      if (idx !== -1) rSheet.deleteRow(idx + 2);
    }
    const deletedPointIds = [];
    const reopenTopicIds = [];
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (pSheet && pSheet.getLastRow() >= 2) {
      const pRows = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 6).getValues();
      for (let i = pRows.length - 1; i >= 0; i--) {
        if (String(pRows[i][1]) === String(idReunio)) {
          if (pRows[i][0]) deletedPointIds.push(String(pRows[i][0]));
          if (pRows[i][5]) reopenTopicIds.push(String(pRows[i][5]));
          pSheet.deleteRow(i + 2);
        }
      }
    }
    deleteEntityDocumentsByEntity_('Reunio', [String(idReunio)]);
    if (deletedPointIds.length > 0) deleteEntityDocumentsByEntity_('Punt_Reunio', deletedPointIds);
    if (reopenTopicIds.length > 0) reopenTopicsIfAssigned_(reopenTopicIds);
    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function savePendingTopic(token, payload) {
  const session = getSession_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
    const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');

    if ((payload.id || payload.rowNumber) && session.isBoard) {
      let targetRow = Number(payload.rowNumber) || 0;
      if (payload.id && sheet && sheet.getLastRow() >= 2) {
        const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
        const idx = ids.findIndex(r => String(r[0]).trim() === String(payload.id).trim());
        if (idx === -1) throw new Error('Tema no trobat.');
        targetRow = idx + 2;
      }
      if (!targetRow || targetRow < 2) throw new Error('Tema no trobat.');
      sheet.getRange(targetRow, 3, 1, 5).setValues([[
        String(payload.titol || '').trim(),
        String(payload.detall || '').trim(),
        String(payload.proposatPer || session.pis).trim(),
        String(payload.estat || 'Obert').trim(),
        String(payload.prioritat || 'Mitjana').trim()
      ]]);
    } else {
      const id = generateShortId_('T');
      sheet.appendRow([
        id,
        nowStr,
        String(payload.titol || '').trim(),
        String(payload.detall || '').trim(),
        `${session.pis} (${session.nom})`,
        'Obert',
        session.isBoard ? (payload.prioritat || 'Mitjana') : 'Proposta veí'
      ]);
    }
    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function deletePendingTopic(token, idOrRow) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
    if (!sheet || sheet.getLastRow() < 2) return { ok: true };
    let rn = 0;
    const raw = String(idOrRow || '').trim();
    if (raw && !/^\d+$/.test(raw)) {
      const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
      const idx = ids.findIndex(r => String(r[0]).trim() === raw);
      if (idx !== -1) rn = idx + 2;
    } else {
      rn = Number(idOrRow);
    }
    if (rn >= 2 && rn <= sheet.getLastRow()) {
      sheet.deleteRow(rn);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

