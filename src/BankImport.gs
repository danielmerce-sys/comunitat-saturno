/**
 * Importador de fitxers CSV exportats de CaixaBankNow.
 * Detecta duplicats per ID_Hash (Data + Concepte + Import + Saldo)
 * i auto-classifica els moviments nous.
 */

function parseEuropeanOrDotNumber_(raw) {
  if (raw === null || raw === undefined) return 0;
  let s = String(raw).replace(/EUR/gi, '').replace(/\s+/g, '').trim();
  if (!s) return 0;
  // Format europeu: 8.571,07 -> te coma i punt
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  }
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

function autoCategorizeMovement_(concepto, importe) {
  const c = String(concepto || '').toUpperCase();
  if (c.includes('ENERGIA XXI') || c.includes('ENDESA')) return 'Subministraments · Llum';
  if (c.includes('SOREA') || c.includes('AIGÜES') || c.includes('AIGUES')) return 'Subministraments · Aigua';
  if (c.includes('VERONICA ANGEL') || c.includes('TRIA') || c.includes('NETEJA')) return 'Neteja';
  if (c.includes('CATALANA') || c.includes('SEGUR') || c.includes('ASSEGURAN')) return 'Assegurança';
  if (c.includes('COMISI') || c.includes('COMISSI') || c.includes('MANTENIM') || c.includes('CAIXA') || c.includes('SERVEIS BANC')) return 'Manteniment bancari';
  if (c.includes('DIPUTACI') || c.includes('TAXA') || c.includes('AJUNTAMENT') || c.includes('EMBARG')) return 'Taxes i Administració';
  if (c.includes('SERVILLAR') || c.includes('PINTURA') || c.includes('OBRA') || c.includes('REPAR')) return 'Reformes i Reparacions';
  if (importe > 0 && c.includes('DERRAMA')) return 'Derrama';
  if (importe > 0) return 'Quota / Ingrés';
  return 'Altres';
}

function parseCaixaBankCsv_(csvText) {
  const clean = String(csvText || '').replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 4) {
    throw new Error('El fitxer CSV no té prou files o no té el format de CaixaBankNow.');
  }

  // Fila 2: Titular;IBAN;Periodo;Saldo disponible
  let saldoDisponible = null;
  const metaHeader = lines[0].split(';').map(s => s.trim().toLowerCase());
  const metaVals = lines[1].split(';');
  const saldoIdx = metaHeader.findIndex(h => h.includes('saldo'));
  if (saldoIdx !== -1 && metaVals[saldoIdx] !== undefined) {
    saldoDisponible = parseEuropeanOrDotNumber_(metaVals[saldoIdx]);
  }

  // Cercar la fila de capçalera de moviments (Concepto;Fecha;Importe;Saldo)
  let startIdx = 2;
  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const low = lines[i].toLowerCase();
    if (low.includes('concepto') && low.includes('fecha') && low.includes('importe')) {
      startIdx = i + 1;
      break;
    }
  }

  const movements = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(';');
    if (cols.length < 4) continue;
    const concepto = String(cols[0] || '').trim();
    const fecha = String(cols[1] || '').trim();
    const importe = parseEuropeanOrDotNumber_(cols[2]);
    const saldo = parseEuropeanOrDotNumber_(cols[3]);

    if (!fecha || !concepto) continue;

    const hash = hashText_(`${fecha}|${concepto}|${importe.toFixed(2)}|${saldo.toFixed(2)}`);
    movements.push({
      idHash: hash,
      fecha,
      concepto,
      importe,
      saldo,
      tipus: importe >= 0 ? 'Ingrés' : 'Despesa',
      categoria: autoCategorizeMovement_(concepto, importe)
    });
  }

  return { saldoDisponible, movements };
}

function appendNewBankMovements_(parsed) {
  const ss = getMasterSpreadsheet();
  const sheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.MOVIMENTS_BANC, [
    'ID_Hash', 'Data', 'Concepte', 'Import', 'Saldo', 'Tipus', 'Categoria', 'Estat_Conciliacio', 'Referencia_Pis_Factura', 'Data_Importacio'
  ]);

  const lastRow = sheet.getLastRow();
  const existingHashes = new Set();
  if (lastRow >= 2) {
    const hashCol = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    hashCol.forEach(r => {
      if (r[0]) existingHashes.add(String(r[0]).trim());
    });
  }

  const nowStr = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm');
  const toInsert = [];
  let duplicates = 0;

  // Inserim de més antic a més recent si venen invertits
  const ordered = parsed.movements.slice().reverse();
  ordered.forEach(m => {
    if (existingHashes.has(m.idHash)) {
      duplicates++;
    } else {
      existingHashes.add(m.idHash);
      toInsert.push([
        m.idHash,
        m.fecha,
        m.concepto,
        m.importe,
        m.saldo,
        m.tipus,
        m.categoria,
        'Pendent de revisar',
        '',
        nowStr
      ]);
    }
  });

  if (toInsert.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toInsert.length, 10).setValues(toInsert);
  }

  return {
    inserted: toInsert.length,
    duplicates,
    saldoDisponible: parsed.saldoDisponible
  };
}

/**
 * Cridat des del Dashboard (pujada directa del CSV des del navegador).
 */
function importCaixaBankCsvText(token, csvText) {
  requireBoard_(token);
  const parsed = parseCaixaBankCsv_(csvText);
  return withScriptLock_(() => {
    const res = appendNewBankMovements_(parsed);
    return { ok: true, ...res };
  });
}

/**
 * Processa tots els CSV dins la carpeta Banco/Pendents i els mou a Banco/Processats.
 */
function processPendingBankFolder(token) {
  requireBoard_(token);
  return withScriptLock_(() => {
    const pendents = ensureDriveSubfolder_(CONFIG.DRIVE_FOLDERS.BANCO, 'Pendents');
    const processats = ensureDriveSubfolder_(CONFIG.DRIVE_FOLDERS.BANCO, 'Processats');

    const files = pendents.getFiles();
    let filesProcessed = 0;
    let totalInserted = 0;
    let totalDuplicates = 0;

    while (files.hasNext()) {
      const file = files.next();
      if (!file.getName().toLowerCase().endsWith('.csv')) continue;
      const text = file.getBlob().getDataAsString('UTF-8');
      const parsed = parseCaixaBankCsv_(text);
      const res = appendNewBankMovements_(parsed);
      totalInserted += res.inserted;
      totalDuplicates += res.duplicates;
      filesProcessed++;

      const stamp = Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyyMMdd_HHmmss');
      file.setName(`${stamp}_${file.getName()}`);
      file.moveTo(processats);
    }

    if (filesProcessed > 0) clearFolderCache_(CONFIG.DRIVE_FOLDERS.BANCO);
    return { ok: true, filesProcessed, totalInserted, totalDuplicates };
  });
}
