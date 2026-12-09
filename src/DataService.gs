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
    let latestIdx = validRows.length - 1;
    let latestRow = validRows[latestIdx];
    let latestMs = parseBankDateMs_(latestRow[1]);
    validRows.forEach((r, idx) => {
      const ms = parseBankDateMs_(r[1]);
      if (ms > latestMs || (ms === latestMs && idx > latestIdx)) {
        latestMs = ms;
        latestIdx = idx;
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

function computeLatestYearSummary_(ctx) {
  const vals = getBankMovementsRaw_(ctx).filter(r => r[0]);
  let latestYear = '';
  const parsed = vals.map(r => {
    const ms = parseBankDateMs_(r[1]);
    const y = ms > 0 ? String(new Date(ms).getFullYear()) : '';
    if (y && (!latestYear || y > latestYear)) latestYear = y;
    return { y, amt: Number(r[3]) || 0 };
  });
  let incomes = 0;
  let expenses = 0;
  parsed.forEach(m => {
    if (!latestYear || m.y === latestYear) {
      if (m.amt >= 0) incomes += m.amt;
      else expenses += Math.abs(m.amt);
    }
  });
  incomes = Math.round(incomes * 100) / 100;
  expenses = Math.round(expenses * 100) / 100;
  return {
    year: latestYear,
    incomes,
    expenses,
    surplus: Math.round((incomes - expenses) * 100) / 100
  };
}

function getDashboardData(token, ctx) {
  const session = getSession_(token);
  const bank = getLatestBankBalance_(ctx);
  const yearSummary = computeLatestYearSummary_(ctx);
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
    yearSummary,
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
  let sheet = getSheetByTrimmedName(CONFIG.SHEETS.RESIDENTS) || getSheetByTrimmedName('Residents');
  if (!sheet) {
    sheet = ss.insertSheet('Residents');
    sheet.getRange(1, 1).setValue('Residents / Llogaters').setFontWeight('bold');
    sheet.getRange(2, 1, 1, 7).setValues([['ID', 'Pis', 'Nom', 'Cognoms', 'Correu', 'Telèfon', 'Notes']]).setFontWeight('bold');
  }

  const lastRow = Math.max(sheet.getLastRow(), 2);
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
    const data = sheet.getRange(dataStart, 1, sheet.getLastRow() - headerRow, lastCol).getValues();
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
  const pisNorm = session.pis ? formatPisCell_(session.pis).toLowerCase() : '';
  const me = (pisNorm && table.rows.find(r => r.pis && r.pis.toLowerCase() === pisNorm))
    || table.rows.find(r => r.rowNumber === session.rowNumber);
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
  payload = payload || {};
  if (payload.newPin !== undefined && String(payload.newPin).trim() !== '') {
    const pin = String(payload.newPin).trim();
    if (pin.length < 4 || pin.length > 12) {
      throw new Error('PIN_LENGTH_INVALID');
    }
  }
  return withScriptLock_(() => {
    const table = getOwnerTable_();
    const pisNorm = session.pis ? formatPisCell_(session.pis).toLowerCase() : '';
    const matched = pisNorm ? table.rows.find(r => r.pis && r.pis.toLowerCase() === pisNorm) : null;
    const row = matched ? matched.rowNumber : session.rowNumber;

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

