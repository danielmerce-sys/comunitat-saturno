/**
 * Mòdul 5: Obres, Reformes i ITE.
 */

// ---------- MÒDUL 5: OBRES I ITE ----------

function getWorksRaw_(ctx) {
  if (ctx && ctx.worksRaw !== undefined) return ctx.worksRaw;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);
  const vals = (sheet && sheet.getLastRow() >= 2)
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues()
    : [];
  if (ctx) ctx.worksRaw = vals;
  return vals;
}

function getWorksData(token, ctx) {
  const session = getSession_(token);

  // Creuar punts d'acta vinculats a cada obra
  const pointsByWorkId = {};
  const reunions = getStructuredReunions_(ctx);
  reunions.forEach(r => {
    (r.punts || []).forEach(p => {
      const rawIds = String(p.idActuacioObra || '');
      if (!rawIds) return;
      rawIds.split(',').map(s => s.trim()).filter(Boolean).forEach(workId => {
        if (!pointsByWorkId[workId]) pointsByWorkId[workId] = [];
        pointsByWorkId[workId].push({
          idPunt: p.idPunt,
          idReunio: r.idReunio,
          data: r.data,
          tipus: r.tipus,
          ordre: p.ordre,
          titol: p.titol,
          decisio: p.decisio,
          estatExecucio: p.estatExecucio,
          docActaUrl: r.docActaUrl || ''
        });
      });
    });
  });

  // Creuar moviments bancaris vinculats via Actuacions_Documents
  const documents = getEntityDocumentsList_(ctx).filter(d => d.tipusEntitat === 'Obra_Reforma');
  const movAmountsByHash = {};
  getBankMovementsRaw_(ctx).forEach(r => {
    if (r[0]) movAmountsByHash[String(r[0])] = Number(r[3]) || 0;
  });
  const bankTotalByWorkId = {};
  documents.forEach(d => {
    if (d.idMovimentBanc && movAmountsByHash[d.idMovimentBanc] !== undefined) {
      bankTotalByWorkId[d.idEntitat] = (bankTotalByWorkId[d.idEntitat] || 0) + Math.abs(movAmountsByHash[d.idMovimentBanc]);
    }
  });

  const rawWorks = getWorksRaw_(ctx);
  const works = rawWorks
    .filter(r => r[2])
    .map((r, i) => {
      const id = String(r[0]);
      return {
        rowNumber: i + 2,
        id,
        any: String(r[1]),
        titol: String(r[2]),
        descripcio: String(r[3]),
        proveidor: String(r[4]),
        pressupost: Number(r[5]) || 0,
        importFinal: Number(r[6]) || 0,
        estat: String(r[7] || 'Pressupost'),
        enllac: String(r[8] || ''),
        data: formatSheetDate_(r[9]),
        linkedPoints: pointsByWorkId[id] || [],
        linkedBankTotal: bankTotalByWorkId[id] || 0
      };
    })
    .reverse();

  const latestActa = reunions.find(r => r.estat === 'Acta_Aprovada' || r.estat === 'Tancada' || r.estat === 'Acta_Esborrany') || reunions[0] || null;
  const currentActa = latestActa ? {
    idReunio: latestActa.idReunio,
    data: latestActa.data,
    tipus: latestActa.tipus,
    estat: latestActa.estat,
    docActaUrl: latestActa.docActaUrl || '',
    punts: (latestActa.punts || [])
      .filter(p => p.idActuacioObra || (p.requereixActuacio && p.decisio !== 'No aprovat'))
      .map(p => ({
        idPunt: p.idPunt,
        ordre: p.ordre,
        titol: p.titol,
        descripcio: p.descripcio,
        detallAcord: p.detallAcord,
        decisio: p.decisio,
        estatExecucio: p.estatExecucio,
        responsable: p.responsable,
        idActuacioObra: p.idActuacioObra
      }))
  } : null;

  const driveTree = listFolderFiles_(CONFIG.DRIVE_FOLDERS.REFORMES, 2);
  return { ok: true, isBoard: session.isBoard, works, currentActa, driveTree, documents };
}

function syncPointsDoneForWork_(workId) {
  if (!workId) return 0;
  const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
  if (!pSheet || pSheet.getLastRow() < 2) return 0;
  const numRows = pSheet.getLastRow() - 1;
  const vals = pSheet.getRange(2, 1, numRows, 15).getValues();
  const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
  let synced = 0;
  vals.forEach(r => {
    const rawIds = String(r[13] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!rawIds.includes(String(workId))) return;
    const decisio = String(r[6] || '');
    const req = String(r[8] || 'Sí') !== 'No';
    const estat = String(r[9] || '');
    if (decisio === 'Aprovat' && req && estat !== 'Fet') {
      r[9] = 'Fet';
      r[12] = today;
      synced++;
    }
  });
  if (synced > 0) {
    pSheet.getRange(2, 1, numRows, 15).setValues(vals);
  }
  return synced;
}

function saveWorkItem(token, payload) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const sheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REFORMES, [
      'ID', 'Any', 'Titol', 'Descripcio', 'Proveidor', 'Pressupost_EUR', 'Import_Final_EUR', 'Estat', 'Enllac_Drive', 'Data_Actualitzacio'
    ]);
    const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    const estat = String(payload.estat || 'Pressupost');
    let workId = '';

    if (payload.id || payload.rowNumber) {
      let rn = Number(payload.rowNumber) || 0;
      if (payload.id && sheet.getLastRow() >= 2) {
        const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
        const idx = ids.findIndex(r => String(r[0]).trim() === String(payload.id).trim());
        if (idx === -1) throw new Error('Obra no trobada.');
        rn = idx + 2;
      }
      if (!rn || rn < 2) throw new Error('Obra no trobada.');
      workId = String(sheet.getRange(rn, 1).getValue() || payload.id || '');
      sheet.getRange(rn, 2, 1, 9).setValues([[
        payload.any,
        payload.titol,
        payload.descripcio || '',
        payload.proveidor || '',
        Number(payload.pressupost) || 0,
        Number(payload.importFinal) || 0,
        estat,
        payload.enllac || '',
        nowStr
      ]]);
    } else {
      workId = generateShortId_('OBR');
      sheet.appendRow([
        workId,
        payload.any || String(new Date().getFullYear()),
        payload.titol,
        payload.descripcio || '',
        payload.proveidor || '',
        Number(payload.pressupost) || 0,
        Number(payload.importFinal) || 0,
        estat,
        payload.enllac || '',
        nowStr
      ]);
    }

    let syncedPoints = 0;
    if ((estat === 'Finalitzat' || estat === 'Pagat') && payload.syncLinkedPoints !== false && workId) {
      syncedPoints = syncPointsDoneForWork_(workId);
    }

    SpreadsheetApp.flush();
    return { ok: true, id: workId, syncedPoints };
  });
}

function createWorkFromPoint(token, payload) {
  requireBoard_(token);
  const idPunt = typeof payload === 'string' ? payload : String((payload && payload.idPunt) || '');
  if (!idPunt) throw new Error('Falta ID_Punt');

  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (!pSheet || pSheet.getLastRow() < 2) throw new Error('Punt no trobat.');
    const pVals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 15).getValues();
    const idx = pVals.findIndex(r => String(r[0]) === idPunt);
    if (idx === -1) throw new Error('Punt no trobat.');

    const pRow = pVals[idx];
    const existingWorkId = String(pRow[13] || '').trim();
    if (existingWorkId) {
      return { ok: true, id: existingWorkId, alreadyLinked: true };
    }

    const idReunio = String(pRow[1] || '');
    let meetingYear = String(new Date().getFullYear());
    let docActaUrl = '';
    const rSheet = getSheetByTrimmedName(CONFIG.SHEETS.REUNIONS);
    if (rSheet && rSheet.getLastRow() >= 2 && idReunio) {
      const rVals = rSheet.getRange(2, 1, rSheet.getLastRow() - 1, 12).getValues();
      const mRow = rVals.find(r => String(r[0]) === idReunio);
      if (mRow) {
        const mDate = formatSheetDate_(mRow[2]);
        if (/^\d{4}/.test(mDate)) meetingYear = mDate.slice(0, 4);
        docActaUrl = String(mRow[10] || '');
      }
    }

    const decisio = String(pRow[6] || 'Pendent');
    const defaultEstat = (payload && payload.estat) ? String(payload.estat) : (decisio === 'Aprovat' ? 'Aprovat' : 'Pressupost');
    const ss = getMasterSpreadsheet();
    const wSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REFORMES, [
      'ID', 'Any', 'Titol', 'Descripcio', 'Proveidor', 'Pressupost_EUR', 'Import_Final_EUR', 'Estat', 'Enllac_Drive', 'Data_Actualitzacio'
    ]);
    const workId = generateShortId_('OBR');
    const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    const titol = String(pRow[3] || '').trim();
    const descripcio = String(pRow[7] || pRow[4] || '').trim();

    wSheet.appendRow([
      workId,
      meetingYear,
      titol,
      descripcio,
      String((payload && payload.proveidor) || ''),
      Number((payload && payload.pressupost) || 0),
      0,
      defaultEstat,
      docActaUrl,
      nowStr
    ]);

    pSheet.getRange(idx + 2, 14).setValue(workId);
    SpreadsheetApp.flush();
    return { ok: true, id: workId, titol };
  });
}

function deleteWorkItem(token, idOrRow) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);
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
      const workId = String(sheet.getRange(rn, 1).getValue() || raw || '').trim();
      sheet.deleteRow(rn);
      if (workId) unlinkWorkReferences_(workId);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

