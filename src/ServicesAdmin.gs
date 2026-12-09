/**
 * Mòduls 6 i 7: Serveis, Proveïdors i Administració.
 */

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
    const vals = servSheet.getRange(2, 1, servSheet.getLastRow() - 1, 4).getDisplayValues();
    configItems = vals
      .map((r, i) => ({
        rowNumber: i + 2,
        seccio: String(r[0] || '').trim(),
        clau: String(r[1] || '').trim(),
        valor: String(r[2] || '').trim(),
        notes: String(r[3] || '').trim()
      }))
      .filter(c => c.seccio || c.clau);
  }

  const assegurancaFiles = listFolderFiles_(CONFIG.DRIVE_FOLDERS.ASSEGURANCA, 1);
  let order = [];
  try {
    const rawOrder = PropertiesService.getScriptProperties().getProperty('SERVEIS_ORDER');
    if (rawOrder) order = JSON.parse(rawOrder);
  } catch (e) {}

  let dashboardSections = null;
  try {
    const rawDash = PropertiesService.getScriptProperties().getProperty('SERVEIS_DASHBOARD');
    if (rawDash !== null && rawDash !== '') dashboardSections = JSON.parse(rawDash);
  } catch (e) {}
  if (!Array.isArray(dashboardSections)) {
    dashboardSections = ['Assegurança', 'Neteja'];
  }

  return { ok: true, isBoard: session.isBoard, proveidors: [], configItems, assegurancaFiles, order, dashboardSections };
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

function saveServicesDashboard(token, sections) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const clean = Array.isArray(sections) ? sections.map(x => String(x || '').trim()).filter(Boolean) : [];
    PropertiesService.getScriptProperties().setProperty('SERVEIS_DASHBOARD', JSON.stringify(clean));
    return { ok: true, dashboardSections: clean };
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
