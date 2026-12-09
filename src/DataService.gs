/**
 * Servei de dades per als 7 mòduls del Dashboard.
 */

function listFolderFiles_(folderId, maxDepth, currentDepth) {
  const depth = currentDepth || 0;
  const max = maxDepth !== undefined ? maxDepth : 1;

  if (depth === 0) {
    const cache = CacheService.getScriptCache();
    const cacheKey = `drv_${folderId}_${max}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      try { return JSON.parse(cached); } catch (e) {}
    }
    const result = listFolderFilesUncached_(folderId, max, 0);
    try {
      const json = JSON.stringify(result);
      if (json.length < 95000) cache.put(cacheKey, json, 600);
    } catch (e) {}
    return result;
  }
  return listFolderFilesUncached_(folderId, max, depth);
}

function listFolderFilesUncached_(folderId, max, depth) {
  const folder = DriveApp.getFolderById(folderId);
  const items = [];

  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (f.getName().startsWith('~$')) continue;
    items.push({
      id: f.getId(),
      name: f.getName(),
      mimeType: f.getMimeType(),
      url: f.getUrl(),
      updated: Utilities.formatDate(f.getLastUpdated(), 'Europe/Madrid', 'yyyy-MM-dd')
    });
  }

  if (depth < max) {
    const subs = folder.getFolders();
    while (subs.hasNext()) {
      const sub = subs.next();
      items.push({
        id: sub.getId(),
        name: sub.getName(),
        isFolder: true,
        url: sub.getUrl(),
        children: listFolderFilesUncached_(sub.getId(), max, depth + 1)
      });
    }
  }

  return items.sort((a, b) => a.name.localeCompare(b.name));
}

function clearFolderCache_(folderId) {
  const cache = CacheService.getScriptCache();
  cache.removeAll([`drv_${folderId}_0`, `drv_${folderId}_1`, `drv_${folderId}_2`]);
}

function clearDriveCache(token) {
  getSession_(token);
  const cache = CacheService.getScriptCache();
  const keys = [
    `drv_${CONFIG.DRIVE_FOLDERS.COMUNICATS}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.BANCO}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.TAXES}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.REGLAMENT}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.REFORMES}_2`,
    `drv_${CONFIG.DRIVE_FOLDERS.ASSEGURANCA}_1`
  ];
  cache.removeAll(keys);
  return { ok: true };
}

function pickLatestMeetingDoc_(files) {
  const dated = (files || []).filter(f => !f.isFolder && /^\d{4}-\d{2}/.test(f.name) && !/^an(n)?ex/i.test(f.name));
  const pool = dated.length > 0 ? dated : (files || []).filter(f => !f.isFolder);
  if (pool.length === 0) return null;
  return pool.slice().sort((a, b) => {
    const da = (a.name.match(/^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2})/) || ['', ''])[1];
    const db = (b.name.match(/^(\d{4}-\d{2}-\d{2}|\d{4}-\d{2})/) || ['', ''])[1];
    if (db !== da) return db.localeCompare(da);
    const aPdf = a.name.toLowerCase().endsWith('.pdf') ? 1 : 0;
    const bPdf = b.name.toLowerCase().endsWith('.pdf') ? 1 : 0;
    if (bPdf !== aPdf) return bPdf - aPdf;
    return b.name.localeCompare(a.name);
  })[0];
}

function getBankMovementsRaw_(ctx) {
  if (ctx && ctx.bankMovementsRaw !== undefined) return ctx.bankMovementsRaw;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.MOVIMENTS_BANC);
  let vals = [];
  if (sheet && sheet.getLastRow() >= 2) {
    vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
  }
  if (ctx) ctx.bankMovementsRaw = vals;
  return vals;
}

function parseBankDateMs_(val) {
  if (val instanceof Date) return val.getTime();
  const s = String(val || '').trim();
  if (!s) return 0;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  const iso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])).getTime();
  const dt = new Date(s);
  return isNaN(dt.getTime()) ? 0 : dt.getTime();
}

function getLatestBankBalance_(ctx) {
  if (ctx && ctx.latestBankBalance) return ctx.latestBankBalance;
  const vals = getBankMovementsRaw_(ctx);
  let res;
  const validRows = vals.filter(r => r[0]);
  if (validRows.length > 0) {
    let latestRow = validRows[validRows.length - 1];
    let latestMs = parseBankDateMs_(latestRow[1]);
    validRows.forEach((r, idx) => {
      const ms = parseBankDateMs_(r[1]);
      if (ms > latestMs || (ms === latestMs && idx > validRows.indexOf(latestRow))) {
        latestMs = ms;
        latestRow = r;
      }
    });
    const pendingCount = validRows.filter(r => String(r[7] || '').toLowerCase().includes('pendent')).length;
    res = {
      saldo: Number(latestRow[4]) || 0,
      lastDate: String(latestRow[1] || ''),
      pendingReview: pendingCount
    };
  } else {
    // Fallback a Despeses 26 cel·la B2
    const d26 = getSheetByTrimmedName('Despeses 26');
    if (d26) {
      res = { saldo: Number(d26.getRange('B2').getValue()) || 0, lastDate: '2026', pendingReview: 0 };
    } else {
      res = { saldo: 0, lastDate: '', pendingReview: 0 };
    }
  }
  if (ctx) ctx.latestBankBalance = res;
  return res;
}

function getPendingTopicsList_(ctx) {
  if (ctx && ctx.pendingTopics) return ctx.pendingTopics;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  if (!sheet || sheet.getLastRow() < 2) {
    if (ctx) ctx.pendingTopics = [];
    return [];
  }
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  const list = data
    .filter(r => r[2])
    .map((r, i) => ({
      rowNumber: i + 2,
      id: String(r[0] || ''),
      dataAlta: String(r[1] || ''),
      titol: String(r[2] || ''),
      detall: String(r[3] || ''),
      proposatPer: String(r[4] || ''),
      estat: String(r[5] || 'Obert'),
      prioritat: String(r[6] || 'Mitjana')
    }));
  if (ctx) ctx.pendingTopics = list;
  return list;
}

function getDashboardData(token, ctx) {
  const session = getSession_(token);
  const bank = getLatestBankBalance_(ctx);
  const topics = getPendingTopicsList_(ctx).filter(t => t.estat !== 'Resolt');
  const comunicats = listFolderFiles_(CONFIG.DRIVE_FOLDERS.COMUNICATS, 0);
  const reunions = getStructuredReunions_(ctx);
  const latestActa = reunions.find(r => r.estat === 'Acta_Aprovada' || r.estat === 'Tancada') || reunions[0] || null;
  const convFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, 0)
    .filter(f => !f.isFolder && f.name !== '_Plantilles');
  const latestConvDoc = pickLatestMeetingDoc_(convFiles.filter(f => f.name.toLowerCase().includes('convocat')));
  const latestActaDoc = pickLatestMeetingDoc_(convFiles.filter(f => f.name.toLowerCase().includes('acta')));
  const reglamentFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.REGLAMENT, 0);
  const reglament = reglamentFiles.find(f => !f.isFolder) || null;

  return {
    ok: true,
    session,
    bank,
    openTopicsCount: topics.length,
    topics: topics.slice(0, 5),
    comunicats: comunicats.slice(0, 5),
    reglament,
    latestConvDoc,
    latestActaDoc,
    latestActa: latestActa ? {
      idReunio: latestActa.idReunio,
      data: latestActa.data,
      tipus: latestActa.tipus,
      estat: latestActa.estat,
      docActaUrl: latestActa.docActaUrl,
      docConvUrl: latestActa.docConvUrl,
      stats: latestActa.stats,
      doneItems: (latestActa.punts || []).filter(p => p.decisio === 'Aprovat' && p.requereixActuacio && p.estatExecucio === 'Fet').map(p => ({ titol: p.titol })),
      pendingItems: (latestActa.punts || []).filter(p => p.decisio === 'Aprovat' && p.requereixActuacio && p.estatExecucio !== 'Fet').map(p => ({ titol: p.titol, responsable: p.responsable }))
    } : null
  };
}

// ---------- MÒDUL 2: EL MEU PIS ----------

function getResidentsTable_(ctx) {
  if (ctx && ctx.residentsTable) return ctx.residentsTable;
  const ss = getMasterSpreadsheet();
  let sheet = getSheetByTrimmedName(CONFIG.SHEETS.RESIDENTS);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEETS.RESIDENTS);
    sheet.getRange(1, 1).setValue('Residents / Llogaters').setFontWeight('bold');
    sheet.getRange(2, 1, 1, 7).setValues([['ID', 'Pis', 'Nom', 'Cognoms', 'Correu', 'Telèfon', 'Notes']]).setFontWeight('bold');
  }

  const lastRow = Math.min(Math.max(sheet.getLastRow(), 2), 150);
  const lastCol = Math.min(Math.max(sheet.getLastColumn(), 7), 15);
  const maxScan = Math.min(lastRow, 10);
  let headerRow = 2;
  let foundHeader = false;
  for (let r = 1; r <= maxScan; r++) {
    const vals = sheet.getRange(r, 1, 1, lastCol).getValues()[0].map(h => String(h).trim().toLowerCase());
    if (vals.includes('pis') && (vals.includes('nom') || vals.includes('correu') || vals.includes('telèfon') || vals.includes('telefon'))) {
      headerRow = r;
      foundHeader = true;
      break;
    }
  }

  let colMap = { pis: 1, nom: 2, cognoms: 3, correu: 4, telefon: 5 };
  if (foundHeader) {
    const headers = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0].map(h => String(h).trim().toLowerCase());
    const findCol = (names, fallback) => {
      const idx = headers.findIndex(h => names.includes(h));
      return idx !== -1 ? idx : fallback;
    };
    colMap = {
      pis: findCol(['pis', 'piso'], 1),
      nom: findCol(['nom', 'nombre'], 2),
      cognoms: findCol(['cognoms', 'apellidos'], 3),
      correu: findCol(['correu', 'correo', 'email'], 4),
      telefon: findCol(['telèfon', 'telefon', 'teléfono', 'telefono', 'tel'], 5)
    };
  }

  const dataStart = headerRow + 1;
  const rows = [];
  let lastNonEmptyRow = headerRow;
  if (sheet.getLastRow() >= dataStart) {
    const data = sheet.getRange(dataStart, 1, Math.min(sheet.getLastRow(), 150) - headerRow, lastCol).getValues();
    data.forEach((r, i) => {
      const rowNum = i + dataStart;
      const pis = formatPisCell_(r[colMap.pis]);
      const nom = String(r[colMap.nom] || '').trim();
      const cognoms = String(r[colMap.cognoms] || '').trim();
      const correu = String(r[colMap.correu] || '').trim();
      const telefon = String(r[colMap.telefon] || '').trim();
      if (pis || nom || cognoms || correu || telefon) {
        lastNonEmptyRow = rowNum;
        rows.push({ rowNumber: rowNum, pis, nom, cognoms, correu, telefon });
      }
    });
  }

  const res = { sheet, headerRow, colMap, rows, lastNonEmptyRow };
  if (ctx) ctx.residentsTable = res;
  return res;
}

function getResidentsMap_(ctx) {
  if (ctx && ctx.residentsMap) return ctx.residentsMap;
  const map = {};
  const tbl = getResidentsTable_(ctx);
  tbl.rows.forEach(r => {
    if (!r.pis) return;
    map[r.pis.toLowerCase()] = {
      nom: r.nom,
      cognoms: r.cognoms,
      correu: r.correu,
      telefon: r.telefon
    };
  });
  if (ctx) ctx.residentsMap = map;
  return map;
}

function upsertResidentByPis_(pis, data) {
  const cleanPis = formatPisCell_(pis);
  if (!cleanPis) throw new Error('Pis no vàlid.');
  const tbl = getResidentsTable_();
  const sheet = tbl.sheet;
  const cm = tbl.colMap;

  const nom = String((data && data.nom) || '').trim();
  const cognoms = String((data && data.cognoms) || '').trim();
  const correu = String((data && data.correu) || '').trim();
  const telefon = String((data && data.telefon) || '').trim();
  const isEmpty = !nom && !cognoms && !correu && !telefon;

  const existing = tbl.rows.find(r => r.pis.toLowerCase() === cleanPis.toLowerCase());
  if (isEmpty) {
    if (existing) {
      sheet.deleteRow(existing.rowNumber);
    }
    SpreadsheetApp.flush();
    return { ok: true, cleared: true };
  }

  const targetRow = existing ? existing.rowNumber : (tbl.lastNonEmptyRow + 1);
  const maxCol = Math.max(cm.pis, cm.nom, cm.cognoms, cm.correu, cm.telefon) + 1;
  const rowVals = sheet.getRange(targetRow, 1, 1, maxCol).getValues()[0];
  rowVals[cm.pis] = cleanPis;
  rowVals[cm.nom] = nom;
  rowVals[cm.cognoms] = cognoms;
  rowVals[cm.correu] = correu;
  rowVals[cm.telefon] = telefon;
  sheet.getRange(targetRow, cm.pis + 1).setNumberFormat('@');
  sheet.getRange(targetRow, 1, 1, maxCol).setValues([rowVals]);
  SpreadsheetApp.flush();
  return { ok: true };
}

function getMyProfile(token, ctx) {
  const session = getSession_(token);
  const table = getOwnerTable_(ctx);
  const me = table.rows.find(r => r.rowNumber === session.rowNumber);
  if (!me) throw new Error('Propietari no trobat.');

  const resMap = getResidentsMap_(ctx);
  const resident = (me.pis && resMap[me.pis.toLowerCase()]) || { nom: '', cognoms: '', correu: '', telefon: '' };

  return {
    ok: true,
    owner: {
      pis: me.pis,
      nom: me.nom,
      cognoms: me.cognoms,
      correu: me.correu,
      telefon: me.telefon,
      rol: me.rol || CONFIG.ROLES.VEI,
      idioma: me.idioma || 'ca'
    },
    resident
  };
}

function saveMyResident(token, payload) {
  const session = getSession_(token);
  return withScriptLock_(() => upsertResidentByPis_(session.pis, payload || {}));
}

function updateMyProfile(token, payload) {
  const session = getSession_(token);
  if (payload.newPin !== undefined && String(payload.newPin).trim() !== '') {
    const pin = String(payload.newPin).trim();
    if (pin.length < 4 || pin.length > 12) {
      throw new Error('PIN_LENGTH_INVALID');
    }
  }
  return withScriptLock_(() => {
    const table = getOwnerTable_();
    const row = session.rowNumber;

    if (table.colMap['Nom'] !== undefined && payload.nom !== undefined) {
      table.sheet.getRange(row, table.colMap['Nom'] + 1).setValue(String(payload.nom).trim());
    }
    if (table.colMap['Cognoms'] !== undefined && payload.cognoms !== undefined) {
      table.sheet.getRange(row, table.colMap['Cognoms'] + 1).setValue(String(payload.cognoms).trim());
    }
    if (table.colMap['Telèfon'] !== undefined && payload.telefon !== undefined) {
      table.sheet.getRange(row, table.colMap['Telèfon'] + 1).setValue(String(payload.telefon).trim());
    }
    if (table.colMap['PIN_Hash'] !== undefined && payload.newPin !== undefined && String(payload.newPin).trim() !== '') {
      const pin = String(payload.newPin).trim();
      table.sheet.getRange(row, table.colMap['PIN_Hash'] + 1).setValue(createSaltedPinHash_(pin));
    }

    return { ok: true };
  });
}

// ---------- MÒDUL 3: TRESORERIA ----------

function getTreasuryData(token, yearSuffix, ctx) {
  const session = getSession_(token);
  const curYr = getCurrentYearSuffix_();
  const yr = String(yearSuffix || curYr).trim();

  // Moviments bancaris (ordenats cronològicament de més recent a més antic)
  const movVals = getBankMovementsRaw_(ctx);
  const movements = movVals
    .filter(r => r[0])
    .map((r, idx) => ({
      _idx: idx,
      _ms: parseBankDateMs_(r[1]),
      idHash: String(r[0]),
      data: formatSheetDate_(r[1]),
      concepte: String(r[2]),
      import: Number(r[3]) || 0,
      saldo: Number(r[4]) || 0,
      tipus: String(r[5]),
      categoria: String(r[6]),
      estat: String(r[7]),
      referencia: String(r[8] || '')
    }))
    .sort((a, b) => (b._ms - a._ms) || (b._idx - a._idx))
    .map(({ _idx, _ms, ...rest }) => rest);

  // Quotes (Ingresos XX): si es demana l'any natural actual i encara no existeix la pestanya, es crea automàticament
  let ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
  if (!ingSheet && yr === curYr) {
    try {
      ensureQuotaYearSheetInternal_(yr, ctx);
      ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
    } catch (e) {}
  }

  const ss = getMasterSpreadsheet();
  const availableQuotaYears = ss.getSheets()
    .map(s => s.getName().trim())
    .filter(n => /^Ingresos\s+\d{2}$/i.test(n))
    .map(n => n.replace(/^Ingresos\s+/i, '').trim())
    .sort((a, b) => b.localeCompare(a));
  let quotas = [];
  if (ingSheet && ingSheet.getLastRow() >= 3) {
    const ingLastRow = Math.min(ingSheet.getLastRow(), 150);
    const lastCol = Math.min(ingSheet.getLastColumn(), 17);
    const headers = ingSheet.getRange(2, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const rows = ingSheet.getRange(3, 1, ingLastRow - 2, lastCol).getValues();
    rows.forEach((r, idx) => {
      const pis = formatPisCell_(r[1]);
      if (!pis || pis.toLowerCase().includes('total')) return;
      quotas.push({
        rowNumber: idx + 3,
        pis,
        nom: String(r[2] || '').trim(),
        months: headers.slice(3, 15).map((m, mIdx) => ({
          label: m,
          colIndex: mIdx + 4,
          val: r[mIdx + 3] !== undefined && r[mIdx + 3] !== null ? String(r[mIdx + 3]).trim() : ''
        })),
        total: r[16] !== undefined && r[16] !== null ? String(r[16]).trim() : ''
      });
    });
  }

  const qCheckIndices = [0, 3, 6, 9];
  let totalCollected = 0, paidFlats = 0, pendingQuotas = 0;
  quotas.forEach(q => {
    totalCollected += Number(String(q.total || '0').replace(',', '.')) || 0;
    let paidCount = 0;
    qCheckIndices.forEach(idx => {
      const m = q.months[idx];
      if (m && m.val !== '') paidCount++;
      else pendingQuotas++;
    });
    if (paidCount === 4) paidFlats++;
  });
  const quotasSummary = {
    totalCollected: Math.round(totalCollected * 100) / 100,
    paidFlats,
    totalFlats: quotas.length,
    pendingQuotas
  };

  const myPisNorm = formatPisCell_(session.pis).toLowerCase();
  const visibleQuotas = session.isBoard
    ? quotas
    : quotas.filter(q => formatPisCell_(q.pis).toLowerCase() === myPisNorm);

  const allDerrames = getDerramesDataInternal_(ctx);
  const visibleDerrames = session.isBoard
    ? allDerrames
    : allDerrames.map(d => Object.assign({}, d, {
        pagaments: (d.pagaments || []).filter(p => formatPisCell_(p.pis).toLowerCase() === myPisNorm)
      }));

  const bancoFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.BANCO, 0);
  const taxesFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.TAXES, 0);

  return {
    ok: true,
    isBoard: session.isBoard,
    bank: getLatestBankBalance_(ctx),
    movements,
    quotaYear: yr,
    availableQuotaYears,
    quotas: visibleQuotas,
    quotasSummary,
    derrames: visibleDerrames,
    bancoFiles,
    taxesFiles
  };
}

function updateQuotaCell(token, yearSuffix, rowNumber, colIndex, value) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const yr = String(yearSuffix || getCurrentYearSuffix_()).trim();
    const ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
    if (!ingSheet) throw new Error('No existeix la pestanya Ingresos ' + yr);
    const row = Number(rowNumber);
    const col = Number(colIndex);
    const raw = String(value === undefined || value === null ? '' : value).trim();
    const num = Number(raw.replace(',', '.'));
    const cellVal = (raw !== '' && !isNaN(num)) ? num : raw;
    ingSheet.getRange(row, col).setValue(cellVal);
    ingSheet.getRange(row, 17).setFormula(`=SUM(D${row}:O${row})`);
    SpreadsheetApp.flush();
    return { ok: true, total: ingSheet.getRange(row, 17).getValue() };
  });
}

function updateQuotaColumnBatch(token, yearSuffix, colIndex, entries) {
  requireBoard_(token);
  const col = Number(colIndex);
  if (!col || col < 4 || col > 15) throw new Error('Columna de mes invàlida.');

  return withScriptLock_(() => {
    const yr = String(yearSuffix || getCurrentYearSuffix_()).trim();
    const ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
    if (!ingSheet) throw new Error('No existeix la pestanya Ingresos ' + yr);

    const lastRow = ingSheet.getLastRow();
    if (lastRow < 3) return { ok: true, updated: 0 };

    const numRows = lastRow - 2;
    const colVals = ingSheet.getRange(3, col, numRows, 1).getValues();
    const sumFormulas = ingSheet.getRange(3, 17, numRows, 1).getFormulas();

    let updated = 0;
    (entries || []).forEach(ent => {
      const row = Number(ent && ent.rowNumber);
      if (!row || row < 3 || row > lastRow) return;
      const idx = row - 3;
      const raw = String(ent.value === undefined || ent.value === null ? '' : ent.value).trim();
      const num = Number(raw.replace(',', '.'));
      colVals[idx][0] = (raw !== '' && !isNaN(num)) ? num : raw;
      sumFormulas[idx][0] = `=SUM(D${row}:O${row})`;
      updated++;
    });

    if (updated > 0) {
      ingSheet.getRange(3, col, numRows, 1).setValues(colVals);
      ingSheet.getRange(3, 17, numRows, 1).setFormulas(sumFormulas);
      SpreadsheetApp.flush();
    }
    return { ok: true, updated };
  });
}

function ensureQuotaYearSheetInternal_(yearSuffix, ctx) {
  const yr = String(yearSuffix || getCurrentYearSuffix_()).trim();
  if (!/^\d{2}$/.test(yr)) throw new Error('Format d\'any invàlid (ex: 26).');

  return withScriptLock_(() => {
    const existing = getSheetByTrimmedName('Ingresos ' + yr);
    if (existing) return { ok: true, alreadyExists: true };

    const ss = getMasterSpreadsheet();
    const sheet = ss.insertSheet('Ingresos ' + yr);
    sheet.getRange('C1').setValue('Ingresos 20' + yr).setFontWeight('bold');
    const headers = ['Pis', 'Nom', 'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre', '', 'Total'];
    sheet.getRange(2, 2, 1, headers.length).setValues([headers]).setFontWeight('bold');

    const owners = getOwnerTable_(ctx).rows.filter(r => r.pis);
    if (owners.length > 0) {
      const rowsData = owners.map(o => [String(o.pis), `${o.nom} ${o.cognoms}`.trim()]);
      const formulas = owners.map((_, i) => [`=SUM(D${i + 3}:O${i + 3})`]);
      sheet.getRange(3, 2, owners.length, 1).setNumberFormat('@');
      sheet.getRange(3, 2, owners.length, 2).setValues(rowsData);
      sheet.getRange(3, 17, owners.length, 1).setFormulas(formulas);
    }
    sheet.setFrozenRows(2);
    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function createQuotaYearSheet(token, yearSuffix) {
  requireBoard_(token);
  return ensureQuotaYearSheetInternal_(yearSuffix);
}

function updateBankMovement(token, idHash, categoria, estat, referencia, linkDerrama) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.MOVIMENTS_BANC);
    if (!sheet || sheet.getLastRow() < 2) throw new Error('Sense moviments.');
    const hashes = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    const idx = hashes.findIndex(r => String(r[0]) === String(idHash));
    if (idx === -1) throw new Error('Moviment no trobat.');
    const row = idx + 2;
    sheet.getRange(row, 7, 1, 3).setValues([[categoria, estat, referencia]]);

    if (linkDerrama && linkDerrama.idDerrama && linkDerrama.pis && categoria === 'Derrama') {
      const movRow = sheet.getRange(row, 1, 1, 5).getValues()[0];
      const movDate = formatSheetDate_(movRow[1]) || Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
      const movAmt = Math.abs(Number(movRow[3]) || 0);
      reconcileDerramaPaymentInternal_(linkDerrama.idDerrama, linkDerrama.pis, movAmt, movDate, idHash);
    }

    SpreadsheetApp.flush();
    return { ok: true };
  });
}

// ---------- MÒDUL 3B: DERRAMES ----------

function computeDerramaPaymentStatus_(assignat, pagat, currentStatus) {
  if (String(currentStatus || '').trim() === 'Exempt') return 'Exempt';
  const a = Number(assignat) || 0;
  const p = Number(pagat) || 0;
  if (a > 0 && p >= a - 0.005) return 'Pagat';
  if (p > 0) return 'Parcial';
  return 'Pendent';
}

function getDerramesDataInternal_(ctx) {
  if (ctx && ctx.derrames) return ctx.derrames;
  const dSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES);
  const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES_PAGAMENTS);

  const pagamentsByDerrama = {};
  if (pSheet && pSheet.getLastRow() >= 2) {
    const pVals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 9).getValues();
    pVals.forEach((r, idx) => {
      const idDer = String(r[0] || '').trim();
      const pis = formatPisCell_(r[1]);
      if (!idDer || !pis) return;
      if (!pagamentsByDerrama[idDer]) pagamentsByDerrama[idDer] = [];
      const assignat = Number(r[3]) || 0;
      const pagat = Number(r[4]) || 0;
      const estat = computeDerramaPaymentStatus_(assignat, pagat, r[6]);
      pagamentsByDerrama[idDer].push({
        rowNumber: idx + 2,
        idDerrama: idDer,
        pis,
        nom: String(r[2] || '').trim(),
        importAssignat: assignat,
        importPagat: pagat,
        dataPagament: formatSheetDate_(r[5]),
        estat,
        idMovimentBanc: String(r[7] || '').trim(),
        notes: String(r[8] || '').trim()
      });
    });
  }

  let list = [];
  if (dSheet && dSheet.getLastRow() >= 2) {
    const dVals = dSheet.getRange(2, 1, dSheet.getLastRow() - 1, 11).getValues();
    list = dVals
      .filter(r => r[0] && r[1])
      .map((r, idx) => {
        const id = String(r[0]).trim();
        const pagaments = pagamentsByDerrama[id] || [];
        let totalAssignat = 0;
        let totalPagat = 0;
        let pisosPagats = 0;
        let pisosPendents = 0;
        let pisosExempts = 0;
        pagaments.forEach(p => {
          if (p.estat === 'Exempt') {
            pisosExempts++;
            return;
          }
          totalAssignat += p.importAssignat;
          totalPagat += p.importPagat;
          if (p.estat === 'Pagat') pisosPagats++;
          else pisosPendents++;
        });
        return {
          rowNumber: idx + 2,
          idDerrama: id,
          titol: String(r[1] || '').trim(),
          descripcio: String(r[2] || '').trim(),
          any: String(r[3] || '').trim(),
          importTotal: Number(r[4]) || totalAssignat,
          importPerPis: Number(r[5]) || 0,
          dataLimit: formatSheetDate_(r[6]),
          estat: String(r[7] || 'Planificada').trim(),
          idObra: String(r[8] || '').trim(),
          idPuntActa: String(r[9] || '').trim(),
          dataCreacio: formatSheetDate_(r[10]),
          stats: {
            totalAssignat: Math.round(totalAssignat * 100) / 100,
            totalPagat: Math.round(totalPagat * 100) / 100,
            totalPendent: Math.max(0, Math.round((totalAssignat - totalPagat) * 100) / 100),
            pisosTotal: pagaments.length - pisosExempts,
            pisosPagats,
            pisosPendents
          },
          pagaments
        };
      });
  }

  const orderRank = { Activa: 0, Planificada: 1, Tancada: 2 };
  list.sort((a, b) => {
    const ra = orderRank[a.estat] !== undefined ? orderRank[a.estat] : 9;
    const rb = orderRank[b.estat] !== undefined ? orderRank[b.estat] : 9;
    if (ra !== rb) return ra - rb;
    return String(b.dataLimit || b.dataCreacio || '').localeCompare(String(a.dataLimit || a.dataCreacio || ''));
  });

  if (ctx) ctx.derrames = list;
  return list;
}

function saveDerrama(token, payload) {
  requireBoard_(token);
  const titol = String((payload && payload.titol) || '').trim();
  if (!titol) throw new Error('Cal indicar un títol per a la derrama.');

  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const dSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.DERRAMES, [
      'ID_Derrama', 'Titol', 'Descripcio', 'Any', 'Import_Total', 'Import_Per_Pis',
      'Data_Limit', 'Estat', 'ID_Obra', 'ID_Punt_Acta', 'Data_Creacio'
    ]);
    const pSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.DERRAMES_PAGAMENTS, [
      'ID_Derrama', 'Pis', 'Nom', 'Import_Assignat', 'Import_Pagat',
      'Data_Pagament', 'Estat', 'ID_Moviment_Banc', 'Notes'
    ]);

    const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    const anyStr = String(payload.any || nowStr.slice(0, 4)).trim();
    const importPerPis = Number(payload.importPerPis) || 0;
    const importTotal = Number(payload.importTotal) || 0;
    const dataLimit = String(payload.dataLimit || '').trim();
    const estat = String(payload.estat || 'Planificada').trim();
    const idObra = String(payload.idObra || '').trim();
    const idPuntActa = String(payload.idPuntActa || '').trim();
    const descripcio = String(payload.descripcio || '').trim();

    let idDerrama = String(payload.idDerrama || '').trim();

    if (idDerrama) {
      if (dSheet.getLastRow() < 2) throw new Error('Derrama no trobada.');
      const ids = dSheet.getRange(2, 1, dSheet.getLastRow() - 1, 1).getValues();
      const idx = ids.findIndex(r => String(r[0]).trim() === idDerrama);
      if (idx === -1) throw new Error('Derrama no trobada.');
      const row = idx + 2;
      dSheet.getRange(row, 2, 1, 9).setValues([[
        titol, descripcio, anyStr, importTotal, importPerPis, dataLimit, estat, idObra, idPuntActa
      ]]);

      if (payload.updatePendingAmounts && importPerPis >= 0 && pSheet.getLastRow() >= 2) {
        const pRows = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 9).getValues();
        for (let i = 0; i < pRows.length; i++) {
          if (String(pRows[i][0]).trim() === idDerrama && String(pRows[i][6]).trim() === 'Pendent') {
            pSheet.getRange(i + 2, 4).setValue(importPerPis);
          }
        }
      }
    } else {
      idDerrama = generateShortId_('DER');
      const owners = getOwnerTable_().rows.filter(r => r.pis && (!r.actiu || r.actiu.toLowerCase() !== 'no'));
      const customMap = payload.customAmounts || {};
      const perPisDefault = importPerPis > 0
        ? importPerPis
        : (owners.length > 0 && importTotal > 0 ? Math.round((importTotal / owners.length) * 100) / 100 : 0);
      const calcTotal = importTotal > 0 ? importTotal : Math.round((perPisDefault * owners.length) * 100) / 100;

      dSheet.appendRow([
        idDerrama, titol, descripcio, anyStr, calcTotal, perPisDefault,
        dataLimit, estat, idObra, idPuntActa, nowStr
      ]);

      if (owners.length > 0) {
        const rowsToInsert = owners.map(o => {
          const customVal = customMap[o.pis] !== undefined ? Number(customMap[o.pis]) : perPisDefault;
          const assignat = isNaN(customVal) ? perPisDefault : customVal;
          const rowStatus = assignat <= 0 ? 'Exempt' : 'Pendent';
          return [
            idDerrama,
            String(o.pis),
            `${o.nom} ${o.cognoms}`.trim(),
            assignat,
            0,
            '',
            rowStatus,
            '',
            ''
          ];
        });
        const startRow = pSheet.getLastRow() + 1;
        pSheet.getRange(startRow, 2, rowsToInsert.length, 1).setNumberFormat('@');
        pSheet.getRange(startRow, 1, rowsToInsert.length, 9).setValues(rowsToInsert);
      }
    }

    SpreadsheetApp.flush();
    return { ok: true, idDerrama };
  });
}

function deleteDerrama(token, idDerrama) {
  requireBoard_(token);
  const id = String(idDerrama || '').trim();
  if (!id) throw new Error('Falta ID_Derrama.');

  return withScriptLock_(() => {
    const dSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES);
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES_PAGAMENTS);

    if (dSheet && dSheet.getLastRow() >= 2) {
      const dVals = dSheet.getRange(2, 1, dSheet.getLastRow() - 1, 1).getValues();
      for (let i = dVals.length - 1; i >= 0; i--) {
        if (String(dVals[i][0]).trim() === id) {
          dSheet.deleteRow(i + 2);
        }
      }
    }

    if (pSheet && pSheet.getLastRow() >= 2) {
      const pVals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 1).getValues();
      for (let i = pVals.length - 1; i >= 0; i--) {
        if (String(pVals[i][0]).trim() === id) {
          pSheet.deleteRow(i + 2);
        }
      }
    }

    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function updateDerramaPayment(token, payload) {
  requireBoard_(token);
  const idDerrama = String((payload && payload.idDerrama) || '').trim();
  const pis = formatPisCell_(payload && payload.pis);
  if (!idDerrama || !pis) throw new Error('Falten dades del pagament.');

  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES_PAGAMENTS);
    if (!pSheet || pSheet.getLastRow() < 2) throw new Error('No s\'ha trobat el registre.');

    const vals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 9).getValues();
    const idx = vals.findIndex(r => String(r[0]).trim() === idDerrama && formatPisCell_(r[1]) === pis);
    if (idx === -1) throw new Error('No s\'ha trobat el pis dins aquesta derrama.');

    const row = idx + 2;
    const cur = vals[idx];
    const assignat = payload.importAssignat !== undefined ? (Number(payload.importAssignat) || 0) : (Number(cur[3]) || 0);
    const pagat = payload.importPagat !== undefined ? (Number(payload.importPagat) || 0) : (Number(cur[4]) || 0);
    const explicitStatus = payload.estat === 'Exempt' ? 'Exempt' : '';
    const estat = explicitStatus || computeDerramaPaymentStatus_(assignat, pagat, '');
    const dataPag = payload.dataPagament !== undefined
      ? String(payload.dataPagament || '').trim()
      : (pagat > 0 && !cur[5] ? Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd') : formatSheetDate_(cur[5]));
    const idMov = payload.idMovimentBanc !== undefined ? String(payload.idMovimentBanc || '').trim() : String(cur[7] || '');
    const notes = payload.notes !== undefined ? String(payload.notes || '').trim() : String(cur[8] || '');

    pSheet.getRange(row, 4, 1, 6).setValues([[assignat, pagat, dataPag, estat, idMov, notes]]);
    SpreadsheetApp.flush();
    return { ok: true, estat };
  });
}

function updateDerramaPaymentsBatch(token, idDerrama, entries) {
  requireBoard_(token);
  const id = String(idDerrama || '').trim();
  if (!id) throw new Error('Falta ID_Derrama.');

  return withScriptLock_(() => {
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES_PAGAMENTS);
    if (!pSheet || pSheet.getLastRow() < 2) throw new Error('No hi ha registres de pagament.');

    const numRows = pSheet.getLastRow() - 1;
    const vals = pSheet.getRange(2, 1, numRows, 9).getValues();
    const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
    const byPis = {};
    (entries || []).forEach(ent => {
      const p = formatPisCell_(ent && ent.pis);
      if (p) byPis[p] = ent;
    });

    let updated = 0;
    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0]).trim() !== id) continue;
      const pis = formatPisCell_(vals[i][1]);
      const ent = byPis[pis];
      if (!ent) continue;

      const assignat = ent.importAssignat !== undefined ? (Number(ent.importAssignat) || 0) : (Number(vals[i][3]) || 0);
      const pagat = ent.importPagat !== undefined ? (Number(ent.importPagat) || 0) : (Number(vals[i][4]) || 0);
      const explicitExempt = ent.estat === 'Exempt' ? 'Exempt' : '';
      const estat = explicitExempt || computeDerramaPaymentStatus_(assignat, pagat, '');
      const dataPag = ent.dataPagament !== undefined
        ? String(ent.dataPagament || '').trim()
        : (pagat > 0 ? (formatSheetDate_(vals[i][5]) || today) : '');

      vals[i][3] = assignat;
      vals[i][4] = pagat;
      vals[i][5] = dataPag;
      vals[i][6] = estat;
      if (ent.notes !== undefined) vals[i][8] = String(ent.notes || '').trim();
      updated++;
    }

    if (updated > 0) {
      pSheet.getRange(2, 1, numRows, 9).setValues(vals);
      SpreadsheetApp.flush();
    }
    return { ok: true, updated };
  });
}

function reconcileDerramaPaymentInternal_(idDerrama, pis, amountPaid, movDate, idHash) {
  const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.DERRAMES_PAGAMENTS);
  if (!pSheet || pSheet.getLastRow() < 2) return false;
  const vals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 9).getValues();
  const targetPis = formatPisCell_(pis);
  const idx = vals.findIndex(r => String(r[0]).trim() === String(idDerrama).trim() && formatPisCell_(r[1]) === targetPis);
  if (idx === -1) return false;

  const row = idx + 2;
  const assignat = Number(vals[idx][3]) || 0;
  const prevPagat = Number(vals[idx][4]) || 0;
  const alreadyLinked = String(vals[idx][7] || '').trim() === String(idHash).trim();
  const newPagat = alreadyLinked ? prevPagat : Math.round((prevPagat + (Number(amountPaid) || 0)) * 100) / 100;
  const estat = computeDerramaPaymentStatus_(assignat, newPagat, '');
  pSheet.getRange(row, 5, 1, 4).setValues([[newPagat, movDate, estat, idHash]]);
  return true;
}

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
  try {
    const raw = PropertiesService.getScriptProperties().getProperty('REUNIONS_ORDER');
    if (raw) customOrder = JSON.parse(raw);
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

function getMeetingsData(token, ctx) {
  const session = getSession_(token);
  const convFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, 0)
    .filter(f => !f.isFolder && f.name !== '_Plantilles');
  const comunicats = listFolderFiles_(CONFIG.DRIVE_FOLDERS.COMUNICATS, 0);
  const topics = getPendingTopicsList_(ctx);
  const reunions = getStructuredReunions_(ctx);
  const documents = getEntityDocumentsList_(ctx);

  let works = [];
  const wSheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);
  if (wSheet && wSheet.getLastRow() >= 2) {
    works = wSheet.getRange(2, 1, wSheet.getLastRow() - 1, 4).getValues()
      .filter(r => r[0] && r[2])
      .map(r => ({ id: String(r[0]), any: String(r[1]), titol: String(r[2]) }))
      .reverse();
  }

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

  const hasCustomOrder = Boolean(PropertiesService.getScriptProperties().getProperty('REUNIONS_ORDER'));
  const sortDescByName = (a, b) => String(b.name || '').localeCompare(String(a.name || ''));

  return {
    ok: true,
    isBoard: session.isBoard,
    hasCustomOrder,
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

function markTopicStatusById_(topicId, newStatus) {
  const tSheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  if (!tSheet || tSheet.getLastRow() < 2) return;
  const ids = tSheet.getRange(2, 1, tSheet.getLastRow() - 1, 1).getValues();
  const idx = ids.findIndex(r => String(r[0]) === String(topicId));
  if (idx !== -1) {
    tSheet.getRange(idx + 2, 6).setValue(newStatus);
  }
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
    const rows = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 2).getValues();
    const idx = rows.findIndex(r => String(r[0]) === String(idPunt));
    if (idx !== -1) {
      assertMeetingEditable_(String(rows[idx][1] || ''));
      pSheet.deleteRow(idx + 2);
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
    meeting.punts.forEach(pt => {
      if (pt.decisio === 'No aprovat' || pt.decisio === 'Ajornat' || !pt.requereixActuacio) {
        pSheet.getRange(pt.rowNumber, 10).setValue('N/A');
      }
      if (pt.origenTemaId && pt.decisio === 'Aprovat') {
        markTopicStatusById_(pt.origenTemaId, 'Resolt');
      } else if (pt.origenTemaId && pt.decisio === 'Ajornat') {
        markTopicStatusById_(pt.origenTemaId, 'Obert');
      }
    });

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
    meeting.punts.forEach(pt => {
      if (pt.decisio === 'Aprovat' && pt.requereixActuacio) {
        if (!pt.estatExecucio || pt.estatExecucio === 'N/A') {
          pSheet.getRange(pt.rowNumber, 10).setValue('No fet');
        }
      } else {
        pSheet.getRange(pt.rowNumber, 10).setValue('N/A');
      }
    });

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
    const pSheet = getSheetByTrimmedName(CONFIG.SHEETS.PUNTS_REUNIO);
    if (pSheet && pSheet.getLastRow() >= 2) {
      const pIds = pSheet.getRange(2, 2, pSheet.getLastRow() - 1, 1).getValues();
      for (let i = pIds.length - 1; i >= 0; i--) {
        if (String(pIds[i][0]) === String(idReunio)) {
          pSheet.deleteRow(i + 2);
        }
      }
    }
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

// ---------- MÒDUL 5: OBRES I ITE ----------

function getWorksData(token, ctx) {
  const session = getSession_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);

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

  let works = [];
  if (sheet && sheet.getLastRow() >= 2) {
    const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
    works = vals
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
  }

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
  const vals = pSheet.getRange(2, 1, pSheet.getLastRow() - 1, 15).getValues();
  const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
  let synced = 0;
  vals.forEach((r, i) => {
    const rawIds = String(r[13] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!rawIds.includes(String(workId))) return;
    const decisio = String(r[6] || '');
    const req = String(r[8] || 'Sí') !== 'No';
    const estat = String(r[9] || '');
    if (decisio === 'Aprovat' && req && estat !== 'Fet') {
      const row = i + 2;
      pSheet.getRange(row, 10).setValue('Fet');
      pSheet.getRange(row, 13).setValue(today);
      synced++;
    }
  });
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
      sheet.deleteRow(rn);
      SpreadsheetApp.flush();
    }
    return { ok: true };
  });
}

// ---------- MÒDUL 6: SERVEIS ----------

function detectProviderLayout_(allVals) {
  let startIdx = 1;
  let serveiCol = 1;
  let nomCol = 2;
  let telCol = 3;
  let notesCol = 4;
  for (let i = 0; i < Math.min(allVals.length, 6); i++) {
    const cells = allVals[i].map(c => String(c || '').trim().toLowerCase());
    const sIdx = cells.findIndex(c => c.includes('servicio') || c.includes('servei'));
    if (sIdx !== -1) {
      startIdx = i + 1;
      serveiCol = sIdx;
      const nIdx = cells.findIndex((c, idx) => idx !== sIdx && (c.includes('empresa') || c.includes('nom') || c.includes('prove')));
      const tIdx = cells.findIndex((c, idx) => idx !== sIdx && (c.includes('tel') || c.includes('mòbil') || c.includes('movil') || c.includes('contact')));
      const oIdx = cells.findIndex((c, idx) => idx !== sIdx && (c.includes('not') || c.includes('obs') || c.includes('coment') || c.includes('desc')));
      nomCol = nIdx !== -1 ? nIdx : sIdx + 1;
      telCol = tIdx !== -1 ? tIdx : sIdx + 2;
      notesCol = oIdx !== -1 ? oIdx : sIdx + 3;
      break;
    }
  }
  return { startIdx, serveiCol, nomCol, telCol, notesCol };
}

function migrateProvidersToServicesConfig_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SERVEIS_MIGRATED_V1') === '1') return;

  const ss = getMasterSpreadsheet();
  const servSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.SERVEIS_CONFIG, [
    'Seccio', 'Clau', 'Valor', 'Notes'
  ]);
  const existingSecs = new Set();
  if (servSheet.getLastRow() >= 2) {
    const vals = servSheet.getRange(2, 1, servSheet.getLastRow() - 1, 2).getValues();
    vals.forEach(r => {
      const s = String(r[0] || '').trim().toLowerCase();
      if (s) existingSecs.add(s);
    });
  }

  const provSheet = getSheetByTrimmedName(CONFIG.SHEETS.PROVEIDORS);
  if (provSheet && provSheet.getLastRow() >= 2) {
    const provLastRow = Math.min(provSheet.getLastRow(), 60);
    const provLastCol = Math.max(6, Math.min(provSheet.getLastColumn(), 10));
    const allVals = provSheet.getRange(1, 1, provLastRow, provLastCol).getValues();
    const layout = detectProviderLayout_(allVals);
    const toAppend = [];

    allVals.slice(layout.startIdx).forEach(r => {
      const servei = String(r[layout.serveiCol] || '').trim();
      const nom = String(r[layout.nomCol] || '').trim();
      const telefon = String(r[layout.telCol] || '').trim();
      const notes = String(r[layout.notesCol] || '').trim();
      if (!servei && !nom) return;
      const secName = servei || nom;
      const low = secName.toLowerCase();
      if (/^(neteja|limpieza|asseguran[cç]a|seguro)\b/i.test(low)) return;
      if (existingSecs.has(low)) return;
      existingSecs.add(low);

      toAppend.push([secName, 'Empresa_Persona', nom, '']);
      if (telefon) toAppend.push([secName, 'Telefon', telefon, '']);
      if (notes) toAppend.push([secName, 'Notes', notes, '']);
    });

    if (toAppend.length > 0) {
      servSheet.getRange(servSheet.getLastRow() + 1, 1, toAppend.length, 4).setValues(toAppend);
    }
  }

  try {
    const rawOrder = props.getProperty('SERVEIS_ORDER');
    syncServicesSheetsOrder_(rawOrder ? JSON.parse(rawOrder) : []);
  } catch (e) {}

  props.setProperty('SERVEIS_MIGRATED_V1', '1');
}

function getServicesData(token) {
  const session = getSession_(token);
  migrateProvidersToServicesConfig_();

  const servSheet = getSheetByTrimmedName(CONFIG.SHEETS.SERVEIS_CONFIG);
  let configItems = [];
  if (servSheet && servSheet.getLastRow() >= 2) {
    const vals = servSheet.getRange(2, 1, servSheet.getLastRow() - 1, 4).getValues();
    configItems = vals
      .map((r, i) => ({
        rowNumber: i + 2,
        seccio: String(r[0] || '').trim(),
        clau: String(r[1] || '').trim(),
        valor: String(r[2] || ''),
        notes: String(r[3] || '')
      }))
      .filter(c => c.seccio || c.clau);
  }

  const assegurancaFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.ASSEGURANCA, 1);
  let order = [];
  try {
    const rawOrder = PropertiesService.getScriptProperties().getProperty('SERVEIS_ORDER');
    if (rawOrder) order = JSON.parse(rawOrder);
  } catch (e) {}

  return { ok: true, isBoard: session.isBoard, proveidors: [], configItems, assegurancaFiles, order };
}

function saveServicesOrder(token, order) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const clean = Array.isArray(order) ? order.map(x => String(x || '')).filter(Boolean) : [];
    PropertiesService.getScriptProperties().setProperty('SERVEIS_ORDER', JSON.stringify(clean));
    syncServicesSheetsOrder_(clean);
    return { ok: true };
  });
}

function syncServicesSheetsOrder_(order) {
  const clean = Array.isArray(order) ? order : [];

  const servSheet = getSheetByTrimmedName(CONFIG.SHEETS.SERVEIS_CONFIG);
  if (servSheet && servSheet.getLastRow() >= 2) {
    const numRows = servSheet.getLastRow() - 1;
    const vals = servSheet.getRange(2, 1, numRows, 4).getValues()
      .filter(r => String(r[0] || '').trim() || String(r[1] || '').trim());
    if (vals.length > 0) {
      const secOrder = [];
      vals.forEach(r => {
        const s = String(r[0] || '').trim();
        if (s && !secOrder.includes(s)) secOrder.push(s);
      });
      secOrder.sort((a, b) => {
        const ia = clean.indexOf('sec:' + a);
        const ib = clean.indexOf('sec:' + b);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
      vals.sort((a, b) => {
        const sa = String(a[0] || '').trim();
        const sb = String(b[0] || '').trim();
        if (sa !== sb) return secOrder.indexOf(sa) - secOrder.indexOf(sb);
        const ka = 'field:' + sa + ':' + String(a[1] || '').trim();
        const kb = 'field:' + sb + ':' + String(b[1] || '').trim();
        const ia = clean.indexOf(ka);
        const ib = clean.indexOf(kb);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
      servSheet.getRange(2, 1, numRows, 4).clearContent();
      servSheet.getRange(2, 1, vals.length, 4).setValues(vals);
    }
  }
  SpreadsheetApp.flush();
}

function updateServiceConfigRow(token, rowNumber, valor, notes, seccio, clau, deleteRow, origSeccio, origClau) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const sheet = getSheetByTrimmedName(CONFIG.SHEETS.SERVEIS_CONFIG);
    let rn = Number(rowNumber) || 0;
    if (origSeccio && origClau && sheet && sheet.getLastRow() >= 2) {
      const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
      const idx = vals.findIndex(r => String(r[0] || '').trim() === String(origSeccio).trim() && String(r[1] || '').trim() === String(origClau).trim());
      if (idx !== -1) rn = idx + 2;
    }
    if (deleteRow && rn >= 2) {
      sheet.deleteRow(rn);
      return { ok: true };
    }
    if (rn >= 2) {
      if (seccio !== undefined && clau !== undefined) {
        sheet.getRange(rn, 1, 1, 4).setValues([[String(seccio || '').trim(), String(clau || '').trim(), String(valor || ''), String(notes || '')]]);
      } else {
        sheet.getRange(rn, 3, 1, 2).setValues([[String(valor || ''), String(notes || '')]]);
      }
    } else {
      sheet.appendRow([String(seccio || 'Neteja').trim(), String(clau || '').trim(), String(valor || ''), String(notes || '')]);
    }
    try {
      const rawOrder = PropertiesService.getScriptProperties().getProperty('SERVEIS_ORDER');
      syncServicesSheetsOrder_(rawOrder ? JSON.parse(rawOrder) : []);
    } catch (e) {}
    return { ok: true };
  });
}

function saveProviderRow(token, data) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const ss = getMasterSpreadsheet();
    const sheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.SERVEIS_CONFIG, [
      'Seccio', 'Clau', 'Valor', 'Notes'
    ]);

    if (data && data.deleteSection && data.seccio) {
      const targetSec = String(data.seccio).trim();
      if (sheet.getLastRow() >= 2) {
        const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
        for (let i = vals.length - 1; i >= 0; i--) {
          if (String(vals[i][0] || '').trim() === targetSec) {
            sheet.deleteRow(i + 2);
          }
        }
      }
      SpreadsheetApp.flush();
      return { ok: true };
    }

    const servei = String((data && data.servei) || '').trim();
    const nom = String((data && data.nom) || '').trim();
    const telefon = String((data && data.telefon) || '').trim();
    const notes = String((data && data.notes) || '').trim();
    if (!servei) throw new Error('Falta el nom del servei.');

    const rows = [[servei, 'Empresa_Persona', nom, '']];
    if (telefon) rows.push([servei, 'Telefon', telefon, '']);
    if (notes) rows.push([servei, 'Notes', notes, '']);
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 4).setValues(rows);

    try {
      const rawOrder = PropertiesService.getScriptProperties().getProperty('SERVEIS_ORDER');
      syncServicesSheetsOrder_(rawOrder ? JSON.parse(rawOrder) : []);
    } catch (e) {}
    return { ok: true };
  });
}

// ---------- MÒDUL 7: ADMINISTRACIÓ (NOMÉS JUNTA) ----------

function getAdminData(token, ctx) {
  requireBoard_(token);
  const table = getOwnerTable_(ctx);
  const resMap = getResidentsMap_(ctx);
  const ss = getMasterSpreadsheet();
  return {
    ok: true,
    owners: table.rows.map(r => ({
      rowNumber: r.rowNumber,
      pis: r.pis,
      nom: r.nom,
      cognoms: r.cognoms,
      correu: r.correu,
      telefon: r.telefon,
      rol: r.rol || CONFIG.ROLES.VEI,
      hasPin: Boolean(r.pinHash),
      actiu: r.actiu || 'Sí',
      resident: (r.pis && resMap[r.pis.toLowerCase()]) || { nom: '', cognoms: '', correu: '', telefon: '' }
    })),
    sheetUrl: ss.getUrl(),
    driveUrl: 'https://drive.google.com/drive/folders/' + CONFIG.DRIVE_FOLDERS.ROOT
  };
}

function saveAdminOwner(token, payload) {
  requireBoard_(token);
  if (!payload || (!payload.pis && !Number(payload.rowNumber))) {
    throw new Error('Fila no vàlida.');
  }

  return withScriptLock_(() => {
    const table = getOwnerTable_();
    let row = Number(payload.rowNumber) || 0;
    if (payload.pis) {
      const targetPis = formatPisCell_(payload.pis).toLowerCase();
      const matched = table.rows.find(r => r.pis && r.pis.toLowerCase() === targetPis);
      if (matched) row = matched.rowNumber;
    }
    if (!row) throw new Error('Propietari no trobat.');

    if (table.colMap['Rol'] !== undefined && payload.rol !== undefined) {
      table.sheet.getRange(row, table.colMap['Rol'] + 1).setValue(payload.rol);
    }
    if (table.colMap['Actiu'] !== undefined && payload.actiu !== undefined) {
      table.sheet.getRange(row, table.colMap['Actiu'] + 1).setValue(payload.actiu);
    }
    if (table.colMap['Correu'] !== undefined && payload.correu !== undefined) {
      table.sheet.getRange(row, table.colMap['Correu'] + 1).setValue(String(payload.correu).trim());
    }
    if (table.colMap['Telèfon'] !== undefined && payload.telefon !== undefined) {
      table.sheet.getRange(row, table.colMap['Telèfon'] + 1).setValue(String(payload.telefon).trim());
    }
    if (table.colMap['PIN_Hash'] !== undefined && payload.resetPin) {
      table.sheet.getRange(row, table.colMap['PIN_Hash'] + 1).setValue(createSaltedPinHash_(String(payload.resetPin).trim()));
    }
    if (payload.resident !== undefined) {
      const ownerRow = table.rows.find(r => r.rowNumber === row);
      const pis = (ownerRow && ownerRow.pis) || payload.pis;
      if (pis) upsertResidentByPis_(pis, payload.resident);
    }
    return { ok: true };
  });
}

/**
 * Càrrega única de tots els mòduls en un sol viatge al servidor.
 */
function bootstrapAll(token) {
  const session = getSession_(token);
  const ctx = {};
  return {
    ok: true,
    dashboard: getDashboardData(token, ctx),
    myflat: getMyProfile(token, ctx),
    treasury: getTreasuryData(token, getCurrentYearSuffix_(), ctx),
    meetings: getMeetingsData(token, ctx),
    works: getWorksData(token, ctx),
    services: getServicesData(token),
    admin: session.isBoard ? getAdminData(token, ctx) : null
  };
}

