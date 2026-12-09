/**
 * Mòdul 3: Tresoreria, Quotes i Derrames.
 */

function computeQuartersStatus_(monthsOrVals, curQuarterIdx) {
  const getVal = (idx) => {
    const item = Array.isArray(monthsOrVals) ? monthsOrVals[idx] : null;
    const raw = (item && typeof item === 'object') ? item.val : item;
    return String(raw !== undefined && raw !== null ? raw : '').trim();
  };
  const maxQ = curQuarterIdx !== undefined
    ? Math.max(0, Math.min(3, Number(curQuarterIdx) || 0))
    : Math.floor(((new Date()).getMonth()) / 3);
  const quarters = [];
  let paidCount = 0;
  let unpaidToDate = 0;
  for (let q = 0; q < 4; q++) {
    const vals = [0, 1, 2].map(off => getVal(q * 3 + off));
    const firstNonEmpty = vals.find(v => v !== '') || '';
    const paid = firstNonEmpty !== '';
    if (paid) paidCount++;
    else if (q <= maxQ) unpaidToDate++;
    quarters.push({ label: 'T' + (q + 1), paid, val: firstNonEmpty });
  }
  return { quarters, paidCount, unpaidToDate };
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
  let curMonthNum = new Date().getMonth() + 1;
  if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    const mStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'M');
    if (Number(mStr)) curMonthNum = Number(mStr);
  }
  const curQuarterIdx = Math.floor((curMonthNum - 1) / 3);

  let quotas = [];
  if (ingSheet && ingSheet.getLastRow() >= 3) {
    const ingLastRow = ingSheet.getLastRow();
    const lastCol = Math.min(ingSheet.getLastColumn(), 17);
    const headers = ingSheet.getRange(2, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const rows = ingSheet.getRange(3, 1, ingLastRow - 2, lastCol).getValues();
    rows.forEach((r, idx) => {
      const pis = formatPisCell_(r[1]);
      if (!pis || pis.toLowerCase().includes('total')) return;
      const months = headers.slice(3, 15).map((m, mIdx) => ({
        label: m,
        colIndex: mIdx + 4,
        val: r[mIdx + 3] !== undefined && r[mIdx + 3] !== null ? String(r[mIdx + 3]).trim() : ''
      }));
      const qStats = computeQuartersStatus_(months, curQuarterIdx);
      quotas.push({
        rowNumber: idx + 3,
        pis,
        nom: String(r[2] || '').trim(),
        months,
        quarters: qStats.quarters,
        paidCount: qStats.paidCount,
        unpaidToDate: qStats.unpaidToDate,
        total: r[16] !== undefined && r[16] !== null ? String(r[16]).trim() : ''
      });
    });
  }

  let totalCollected = 0, paidFlats = 0, pendingQuotas = 0;
  quotas.forEach(q => {
    totalCollected += Number(String(q.total || '0').replace(',', '.')) || 0;
    if (q.paidCount === 4) paidFlats++;
    pendingQuotas += (4 - q.paidCount);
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

function resolveQuotaRowByPis_(ingSheet, pis, fallbackRow) {
  const target = formatPisCell_(pis).toLowerCase();
  if (target && ingSheet.getLastRow() >= 3) {
    const numRows = ingSheet.getLastRow() - 2;
    const pisVals = ingSheet.getRange(3, 2, numRows, 1).getValues();
    const idx = pisVals.findIndex(r => formatPisCell_(r[0]).toLowerCase() === target);
    if (idx !== -1) return idx + 3;
  }
  return Number(fallbackRow);
}

function updateQuotaCell(token, yearSuffix, rowNumber, colIndex, value, pis) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const yr = String(yearSuffix || getCurrentYearSuffix_()).trim();
    const ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
    if (!ingSheet) throw new Error('No existeix la pestanya Ingresos ' + yr);
    const row = resolveQuotaRowByPis_(ingSheet, pis, rowNumber);
    const col = Number(colIndex);
    if (!row || row < 3 || row > ingSheet.getLastRow()) throw new Error('Fila de quota no trobada.');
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
    const pisVals = ingSheet.getRange(3, 2, numRows, 1).getValues();
    const rowByPis = {};
    pisVals.forEach((r, idx) => {
      const p = formatPisCell_(r[0]).toLowerCase();
      if (p) rowByPis[p] = idx + 3;
    });
    const colVals = ingSheet.getRange(3, col, numRows, 1).getValues();
    const sumFormulas = ingSheet.getRange(3, 17, numRows, 1).getFormulas();

    let updated = 0;
    (entries || []).forEach(ent => {
      const pisKey = ent && ent.pis ? formatPisCell_(ent.pis).toLowerCase() : '';
      const row = (pisKey && rowByPis[pisKey]) ? rowByPis[pisKey] : Number(ent && ent.rowNumber);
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
      const rawAmt = Number(movRow[3]) || 0;
      if (rawAmt > 0) {
        const movDate = formatSheetDate_(movRow[1]) || Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd');
        reconcileDerramaPaymentInternal_(linkDerrama.idDerrama, linkDerrama.pis, rawAmt, movDate, idHash);
      }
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
        importPendent: Math.max(0, Math.round((assignat - pagat) * 100) / 100),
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
        const numPRows = pSheet.getLastRow() - 1;
        const pRows = pSheet.getRange(2, 1, numPRows, 9).getValues();
        let changed = false;
        for (let i = 0; i < pRows.length; i++) {
          if (String(pRows[i][0]).trim() === idDerrama && String(pRows[i][6]).trim() === 'Pendent') {
            pRows[i][3] = importPerPis;
            changed = true;
          }
        }
        if (changed) {
          pSheet.getRange(2, 1, numPRows, 9).setValues(pRows);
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

