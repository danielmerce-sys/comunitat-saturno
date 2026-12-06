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

function clearDriveCache(token) {
  getSession_(token);
  const cache = CacheService.getScriptCache();
  const keys = [
    `drv_${CONFIG.DRIVE_FOLDERS.COMUNICATS}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.BANCO}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.TAXES}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES}_0`,
    `drv_${CONFIG.DRIVE_FOLDERS.REFORMES}_2`,
    `drv_${CONFIG.DRIVE_FOLDERS.ASSEGURANCA}_1`
  ];
  cache.removeAll(keys);
  return { ok: true };
}

function getLatestBankBalance_() {
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.MOVIMENTS_BANC);
  if (sheet && sheet.getLastRow() >= 2) {
    const lastRow = sheet.getLastRow();
    const vals = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
    const last = vals[vals.length - 1];
    const pendingCount = vals.filter(r => r[0] && String(r[7] || '').toLowerCase().includes('pendent')).length;
    return {
      saldo: Number(last[4]) || 0,
      lastDate: String(last[1] || ''),
      pendingReview: pendingCount
    };
  }
  // Fallback a Despeses 26 cel·la B2
  const d26 = getSheetByTrimmedName('Despeses 26');
  if (d26) {
    return { saldo: Number(d26.getRange('B2').getValue()) || 0, lastDate: '2026', pendingReview: 0 };
  }
  return { saldo: 0, lastDate: '', pendingReview: 0 };
}

function getPendingTopicsList_() {
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  return data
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
}

function getDashboardData(token) {
  const session = getSession_(token);
  const bank = getLatestBankBalance_();
  const topics = getPendingTopicsList_().filter(t => t.estat !== 'Resolt');
  const comunicats = listFolderFiles_(CONFIG.DRIVE_FOLDERS.COMUNICATS, 0);

  return {
    ok: true,
    session,
    bank,
    openTopicsCount: topics.length,
    topics: topics.slice(0, 5),
    comunicats: comunicats.slice(0, 5)
  };
}

// ---------- MÒDUL 2: EL MEU PIS ----------

function getMyProfile(token) {
  const session = getSession_(token);
  const table = getOwnerTable_();
  const me = table.rows.find(r => r.rowNumber === session.rowNumber);
  if (!me) throw new Error('Propietari no trobat.');

  // Buscar resident associat al mateix pis
  let resident = { nom: '', cognoms: '', correu: '', telefon: '' };
  const resSheet = getSheetByTrimmedName(CONFIG.SHEETS.RESIDENTS);
  if (resSheet && resSheet.getLastRow() >= 3 && me.pis) {
    const resLastRow = Math.min(resSheet.getLastRow(), 80);
    const resData = resSheet.getRange(3, 1, resLastRow - 2, 7).getValues();
    const match = resData.find(r => String(r[1] || '').trim().toLowerCase() === me.pis.toLowerCase());
    if (match) {
      resident = {
        nom: String(match[2] || ''),
        cognoms: String(match[3] || ''),
        correu: String(match[4] || ''),
        telefon: String(match[5] || '')
      };
    }
  }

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

function updateMyProfile(token, payload) {
  const session = getSession_(token);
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
    if (pin.length < 4 || pin.length > 12) {
      throw new Error('PIN_LENGTH_INVALID');
    }
    table.sheet.getRange(row, table.colMap['PIN_Hash'] + 1).setValue(hashText_(pin));
  }

  return { ok: true };
}

// ---------- MÒDUL 3: TRESORERIA ----------

function getTreasuryData(token, yearSuffix) {
  const session = getSession_(token);
  const yr = String(yearSuffix || '26');

  // Moviments bancaris
  const movSheet = getSheetByTrimmedName(CONFIG.SHEETS.MOVIMENTS_BANC);
  let movements = [];
  if (movSheet && movSheet.getLastRow() >= 2) {
    const vals = movSheet.getRange(2, 1, movSheet.getLastRow() - 1, 10).getValues();
    movements = vals
      .filter(r => r[0])
      .map(r => ({
        idHash: String(r[0]),
        data: String(r[1]),
        concepte: String(r[2]),
        import: Number(r[3]) || 0,
        saldo: Number(r[4]) || 0,
        tipus: String(r[5]),
        categoria: String(r[6]),
        estat: String(r[7]),
        referencia: String(r[8] || '')
      }))
      .reverse();
  }

  // Quotes (Ingresos XX)
  const ss = getMasterSpreadsheet();
  const availableQuotaYears = ss.getSheets()
    .map(s => s.getName().trim())
    .filter(n => /^Ingresos\s+\d{2}$/i.test(n))
    .map(n => n.replace(/^Ingresos\s+/i, '').trim())
    .sort((a, b) => b.localeCompare(a));

  const ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
  let quotas = [];
  if (ingSheet && ingSheet.getLastRow() >= 3) {
    const ingLastRow = Math.min(ingSheet.getLastRow(), 60);
    const lastCol = Math.min(ingSheet.getLastColumn(), 17);
    const headers = ingSheet.getRange(2, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const rows = ingSheet.getRange(3, 1, ingLastRow - 2, lastCol).getValues();
    rows.forEach((r, idx) => {
      const pis = String(r[1] || '').trim();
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

  const bancoFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.BANCO, 0);
  const taxesFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.TAXES, 0);

  return {
    ok: true,
    isBoard: session.isBoard,
    bank: getLatestBankBalance_(),
    movements,
    quotaYear: yr,
    availableQuotaYears,
    quotas,
    bancoFiles,
    taxesFiles
  };
}

function updateQuotaCell(token, yearSuffix, rowNumber, colIndex, value) {
  requireBoard_(token);
  const yr = String(yearSuffix || '26');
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
}

function createQuotaYearSheet(token, yearSuffix) {
  requireBoard_(token);
  const yr = String(yearSuffix || '26').trim();
  if (!/^\d{2}$/.test(yr)) throw new Error('Format d\'any invàlid (ex: 26).');
  const existing = getSheetByTrimmedName('Ingresos ' + yr);
  if (existing) return { ok: true, alreadyExists: true };

  const ss = getMasterSpreadsheet();
  const sheet = ss.insertSheet('Ingresos ' + yr);
  sheet.getRange('C1').setValue('Ingresos 20' + yr).setFontWeight('bold');
  const headers = ['Pis', 'Nom', 'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre', '', 'Total'];
  sheet.getRange(2, 2, 1, headers.length).setValues([headers]).setFontWeight('bold');

  const owners = getOwnerTable_().rows.filter(r => r.pis);
  owners.forEach((o, i) => {
    const row = i + 3;
    sheet.getRange(row, 2, 1, 2).setValues([[o.pis, `${o.nom} ${o.cognoms}`.trim()]]);
    sheet.getRange(row, 17).setFormula(`=SUM(D${row}:O${row})`);
  });
  sheet.setFrozenRows(2);
  SpreadsheetApp.flush();
  return { ok: true };
}

function updateBankMovement(token, idHash, categoria, estat, referencia) {
  requireBoard_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.MOVIMENTS_BANC);
  if (!sheet || sheet.getLastRow() < 2) throw new Error('Sense moviments.');
  const hashes = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  const idx = hashes.findIndex(r => String(r[0]) === String(idHash));
  if (idx === -1) throw new Error('Moviment no trobat.');
  const row = idx + 2;
  sheet.getRange(row, 7, 1, 3).setValues([[categoria, estat, referencia]]);
  SpreadsheetApp.flush();
  return { ok: true };
}

// ---------- MÒDUL 4: REUNIONS I ACTES ----------

function getMeetingsData(token) {
  const session = getSession_(token);
  const convFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, 0);
  const comunicats = listFolderFiles_(CONFIG.DRIVE_FOLDERS.COMUNICATS, 0);
  const topics = getPendingTopicsList_();

  return {
    ok: true,
    isBoard: session.isBoard,
    convocatories: convFiles.filter(f => f.name.toLowerCase().includes('convocat')),
    actes: convFiles.filter(f => f.name.toLowerCase().includes('acta')),
    altresDocs: convFiles.filter(f => !f.name.toLowerCase().includes('convocat') && !f.name.toLowerCase().includes('acta')),
    comunicats,
    topics
  };
}

function savePendingTopic(token, payload) {
  const session = getSession_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.TEMES_PENDENTS);
  const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');

  if (payload.rowNumber && session.isBoard) {
    sheet.getRange(Number(payload.rowNumber), 3, 1, 5).setValues([[
      payload.titol,
      payload.detall || '',
      payload.proposatPer || session.pis,
      payload.estat || 'Obert',
      payload.prioritat || 'Mitjana'
    ]]);
  } else {
    const id = 'T-' + Date.now().toString().slice(-5);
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
  return { ok: true };
}

// ---------- MÒDUL 5: OBRES I ITE ----------

function getWorksData(token) {
  const session = getSession_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);
  let works = [];
  if (sheet && sheet.getLastRow() >= 2) {
    const vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
    works = vals
      .filter(r => r[2])
      .map((r, i) => ({
        rowNumber: i + 2,
        id: String(r[0]),
        any: String(r[1]),
        titol: String(r[2]),
        descripcio: String(r[3]),
        proveidor: String(r[4]),
        pressupost: Number(r[5]) || 0,
        importFinal: Number(r[6]) || 0,
        estat: String(r[7] || 'Pressupost'),
        enllac: String(r[8] || ''),
        data: String(r[9] || '')
      }))
      .reverse();
  }

  const driveTree = listFolderFiles_(CONFIG.DRIVE_FOLDERS.REFORMES, 2);
  return { ok: true, isBoard: session.isBoard, works, driveTree };
}

function saveWorkItem(token, payload) {
  requireBoard_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.REFORMES);
  const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');

  if (payload.rowNumber) {
    sheet.getRange(Number(payload.rowNumber), 2, 1, 9).setValues([[
      payload.any,
      payload.titol,
      payload.descripcio || '',
      payload.proveidor || '',
      Number(payload.pressupost) || 0,
      Number(payload.importFinal) || 0,
      payload.estat || 'Pressupost',
      payload.enllac || '',
      nowStr
    ]]);
  } else {
    const id = 'OBR-' + Date.now().toString().slice(-5);
    sheet.appendRow([
      id,
      payload.any || '2026',
      payload.titol,
      payload.descripcio || '',
      payload.proveidor || '',
      Number(payload.pressupost) || 0,
      Number(payload.importFinal) || 0,
      payload.estat || 'Pressupost',
      payload.enllac || '',
      nowStr
    ]);
  }
  return { ok: true };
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

function getServicesData(token) {
  const session = getSession_(token);

  // Proveïdors
  const provSheet = getSheetByTrimmedName(CONFIG.SHEETS.PROVEIDORS);
  let proveidors = [];
  if (provSheet && provSheet.getLastRow() >= 2) {
    const provLastRow = Math.min(provSheet.getLastRow(), 60);
    const provLastCol = Math.max(6, Math.min(provSheet.getLastColumn(), 10));
    const allVals = provSheet.getRange(1, 1, provLastRow, provLastCol).getValues();
    const layout = detectProviderLayout_(allVals);
    proveidors = allVals
      .slice(layout.startIdx)
      .map((r, idx) => ({
        rowNumber: layout.startIdx + idx + 1,
        servei: String(r[layout.serveiCol] || '').trim(),
        nom: String(r[layout.nomCol] || '').trim(),
        telefon: String(r[layout.telCol] || '').trim(),
        notes: String(r[layout.notesCol] || '').trim()
      }))
      .filter(p => p.servei || p.nom);
  }

  // Config Assegurança i Neteja
  const servSheet = getSheetByTrimmedName(CONFIG.SHEETS.SERVEIS_CONFIG);
  let configItems = [];
  if (servSheet && servSheet.getLastRow() >= 2) {
    const vals = servSheet.getRange(2, 1, servSheet.getLastRow() - 1, 4).getValues();
    configItems = vals.map((r, i) => ({
      rowNumber: i + 2,
      seccio: String(r[0] || '').trim(),
      clau: String(r[1] || '').trim(),
      valor: String(r[2] || ''),
      notes: String(r[3] || '')
    }));
  }

  const assegurancaFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.ASSEGURANCA, 1);
  let order = [];
  try {
    const rawOrder = PropertiesService.getScriptProperties().getProperty('SERVEIS_ORDER');
    if (rawOrder) order = JSON.parse(rawOrder);
  } catch (e) {}

  return { ok: true, isBoard: session.isBoard, proveidors, configItems, assegurancaFiles, order };
}

function saveServicesOrder(token, order) {
  requireBoard_(token);
  const clean = Array.isArray(order) ? order.map(x => String(x || '')).filter(Boolean) : [];
  PropertiesService.getScriptProperties().setProperty('SERVEIS_ORDER', JSON.stringify(clean));
  return { ok: true };
}

function updateServiceConfigRow(token, rowNumber, valor, notes, seccio, clau, deleteRow) {
  requireBoard_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.SERVEIS_CONFIG);
  const rn = Number(rowNumber);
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
  return { ok: true };
}

function saveProviderRow(token, data) {
  requireBoard_(token);
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.PROVEIDORS);
  if (!sheet) throw new Error('SHEET_NOT_FOUND');
  const rn = Number(data && data.rowNumber);
  if (data && data.deleteRow && rn >= 2) {
    sheet.deleteRow(rn);
    return { ok: true };
  }

  const scanRows = Math.min(Math.max(sheet.getLastRow(), 1), 6);
  const scanCols = Math.max(6, Math.min(sheet.getLastColumn(), 10));
  const hdrVals = sheet.getRange(1, 1, scanRows, scanCols).getValues();
  const layout = detectProviderLayout_(hdrVals);

  const servei = String((data && data.servei) || '').trim();
  const nom = String((data && data.nom) || '').trim();
  const telefon = String((data && data.telefon) || '').trim();
  const notes = String((data && data.notes) || '').trim();

  if (rn >= 2) {
    sheet.getRange(rn, layout.serveiCol + 1).setValue(servei);
    sheet.getRange(rn, layout.nomCol + 1).setValue(nom);
    sheet.getRange(rn, layout.telCol + 1).setValue(telefon);
    sheet.getRange(rn, layout.notesCol + 1).setValue(notes);
  } else {
    const maxCol = Math.max(layout.serveiCol, layout.nomCol, layout.telCol, layout.notesCol) + 1;
    const newRow = new Array(maxCol).fill('');
    newRow[layout.serveiCol] = servei;
    newRow[layout.nomCol] = nom;
    newRow[layout.telCol] = telefon;
    newRow[layout.notesCol] = notes;
    sheet.appendRow(newRow);
  }
  return { ok: true };
}

// ---------- MÒDUL 7: ADMINISTRACIÓ (NOMÉS JUNTA) ----------

function getAdminData(token) {
  requireBoard_(token);
  const table = getOwnerTable_();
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
      actiu: r.actiu || 'Sí'
    })),
    sheetUrl: ss.getUrl(),
    driveUrl: 'https://drive.google.com/drive/folders/' + CONFIG.DRIVE_FOLDERS.ROOT
  };
}

function saveAdminOwner(token, payload) {
  requireBoard_(token);
  const table = getOwnerTable_();
  const row = Number(payload.rowNumber);
  if (!row) throw new Error('Fila no vàlida.');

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
    table.sheet.getRange(row, table.colMap['PIN_Hash'] + 1).setValue(hashText_(String(payload.resetPin).trim()));
  }
  return { ok: true };
}

/**
 * Càrrega única de tots els mòduls en un sol viatge al servidor.
 */
function bootstrapAll(token) {
  const session = getSession_(token);
  return {
    ok: true,
    dashboard: getDashboardData(token),
    myflat: getMyProfile(token),
    treasury: getTreasuryData(token, '26'),
    meetings: getMeetingsData(token),
    works: getWorksData(token),
    services: getServicesData(token),
    admin: session.isBoard ? getAdminData(token) : null
  };
}

