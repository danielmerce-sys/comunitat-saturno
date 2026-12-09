/**
 * Configuració global i inicialització del llibre mestre de Comunitat Saturno.
 */

const CONFIG = {
  COMMUNITY_NAME: 'Comunitat Saturno',
  ADDRESS: 'Camí Nou, 14 · Caldes d\'Estrac',
  CIF: 'H59118687',
  IBAN: 'ES47 2100 0543 7902 0011 8898',

  // IDs de les carpetes actuals de Google Drive
  DRIVE_FOLDERS: {
    ROOT: '1aNbIq5J6AhPfRn5BVHL7ybrXSU9m5heF',
    ASSEGURANCA: '1MuG7HVht0Qp8kBQeCAAQmTA8Pdv5s1_W',
    BANCO: '1p8HriSOQE0YnuhsqH3jwRzWJbQNQINaF',
    CERTIFICATS: '1riEqvFRdXjtv9Fs_0-S-3KbmE0DGLrYm',
    COMUNICATS: '1qpmBlu8d-xaTc1h-tYySx2o1eRwvGOKK',
    CONVOCATORIES_ACTES: '1xwkmxagi5cx6GPHt6ZbvyitkE5GZGX7q',
    NETEJA: '1faeZbs9OA9r_D-Uy2_WirqF7dx_OOVQG',
    REFORMES: '1-1sezIzolsKZlQeM6KshJExmMDXRLbk1',
    REGLAMENT: '1h8euiHq9wBvKnzmIqv41dnCwh5BqHRI_',
    TAXES: '1BjvzGzaZZoKJJaWfdCyQwYilDIECfhVW'
  },

  SHEETS: {
    PROPIETARIS: 'Propietaris',
    RESIDENTS: 'Resients',
    PROVEIDORS: 'Proveïdors',
    MOVIMENTS_BANC: 'Moviments_Banc',
    REFORMES: 'Reformes_Incidencies',
    SERVEIS_CONFIG: 'Asseguranca_Neteja',
    TEMES_PENDENTS: 'Temes_Pendents',
    REUNIONS: 'Reunions',
    PUNTS_REUNIO: 'Punts_Reunio',
    ACTUACIONS_DOCS: 'Actuacions_Documents',
    DERRAMES: 'Derrames',
    DERRAMES_PAGAMENTS: 'Derrames_Pagaments'
  },

  ROLES: {
    VEI: 'Veí',
    PRESIDENT: 'President',
    SECRETARI: 'Secretari'
  }
};

/**
 * Retorna el Google Sheet actiu (vinculat al script).
 */
function getMasterSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Cerca una pestanya pel nom (tolerant espais inicials/finals com ' Ingresos 20').
 */
function getSheetByTrimmedName(name) {
  const ss = getMasterSpreadsheet();
  const exact = ss.getSheetByName(name);
  if (exact) return exact;
  const target = name.trim().toLowerCase();
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === target) {
      return sheets[i];
    }
  }
  return null;
}

/**
 * Converteix dates accidentals de Google Sheets (ex: '1-1' -> Date) a text '1-1'.
 */
function formatPisCell_(val) {
  if (val instanceof Date) {
    return `${val.getDate()}-${val.getMonth() + 1}`;
  }
  return String(val || '').trim();
}

/**
 * Genera un identificador curt i únic per a nous registres.
 */
function generateShortId_(prefix) {
  const uid = Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase();
  return prefix ? `${prefix}-${uid}` : uid;
}

/**
 * Retorna els 2 últims dígits de l'any actual en zona horària Europe/Madrid (ex: '26', '27').
 */
function getCurrentYearSuffix_(date) {
  const d = date instanceof Date ? date : new Date();
  if (typeof Utilities !== 'undefined' && Utilities.formatDate) {
    const formatted = Utilities.formatDate(d, 'Europe/Madrid', 'yyyy');
    if (/^\d{4}$/.test(formatted)) return formatted.slice(-2);
  }
  return String(d.getFullYear()).slice(-2);
}

/**
 * Serialitza operacions d'escriptura sobre el Google Sheet amb LockService.
 */
function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('SERVER_BUSY');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Funció d'inicialització segura: no esborra cap dada existent.
 * Afegeix les columnes de control a Propietaris i crea les noves pestanyes.
 */
function setupMasterWorkbook() {
  const ss = getMasterSpreadsheet();

  // 1. Afegir columnes de control a Propietaris (cercant la fila real de capçaleres 'Pis' + 'Correu')
  const propSheet = getSheetByTrimmedName(CONFIG.SHEETS.PROPIETARIS);
  if (propSheet) {
    const maxScan = Math.min(propSheet.getLastRow(), 10);
    const lastCol = Math.max(propSheet.getLastColumn(), 8);
    let headerRow = 4;
    for (let r = 1; r <= maxScan; r++) {
      const rowVals = propSheet.getRange(r, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
      if (rowVals.includes('Pis') && rowVals.includes('Correu')) {
        headerRow = r;
        break;
      }
    }
    const headers = propSheet.getRange(headerRow, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    const needed = ['Rol', 'PIN_Hash', 'Idioma', 'Actiu'];
    let nextCol = lastCol + 1;
    needed.forEach(colName => {
      if (!headers.includes(colName)) {
        propSheet.getRange(headerRow, nextCol).setValue(colName).setFontWeight('bold');
        nextCol++;
      }
    });
  }

  // 2. Crear Moviments_Banc
  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.MOVIMENTS_BANC, [
    'ID_Hash', 'Data', 'Concepte', 'Import', 'Saldo', 'Tipus', 'Categoria', 'Estat_Conciliacio', 'Referencia_Pis_Factura', 'Data_Importacio'
  ]);

  // 3. Crear Reformes_Incidencies
  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REFORMES, [
    'ID', 'Any', 'Titol', 'Descripcio', 'Proveidor', 'Pressupost_EUR', 'Import_Final_EUR', 'Estat', 'Enllac_Drive', 'Data_Actualitzacio'
  ]);

  // 4. Crear Asseguranca_Neteja (fitxa clau-valor editable)
  const servSheet = ensureSheetWithHeaders_(ss, CONFIG.SHEETS.SERVEIS_CONFIG, [
    'Seccio', 'Clau', 'Valor', 'Notes'
  ]);
  if (servSheet.getLastRow() <= 1) {
    servSheet.getRange(2, 1, 6, 4).setValues([
      ['Assegurança', 'Companyia', 'Catalana Occident', 'Pòlissa edifici Saturno'],
      ['Assegurança', 'Data_Renovacio', '', 'Actualitzar amb la data de renovació anual'],
      ['Assegurança', 'Telefon_Sinistres', '', 'Afegir telèfon d\'assistència'],
      ['Neteja', 'Empresa_Persona', 'Limpiezas Tria', 'Veure carpeta Neteja/'],
      ['Neteja', 'Frequencia', 'Cada dues setmanes, normalment els dimarts', 'Horari habitual de neteja'],
      ['Neteja', 'Telefon', '', 'Contacte del servei de neteja']
    ]);
  }

  // 5. Crear Temes_Pendents
  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.TEMES_PENDENTS, [
    'ID', 'Data_Alta', 'Titol', 'Detall', 'Proposat_Per', 'Estat', 'Prioritat'
  ]);

  // 6. Crear Reunions, Punts_Reunio i Actuacions_Documents
  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.REUNIONS, [
    'ID_Reunio', 'Tipus', 'Data', 'Hora', 'Lloc', 'Estat', 'Assistents',
    'Doc_Convocatoria_ID', 'Doc_Convocatoria_URL', 'Doc_Acta_ID', 'Doc_Acta_URL', 'Observacions'
  ]);

  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.PUNTS_REUNIO, [
    'ID_Punt', 'ID_Reunio', 'Ordre', 'Titol', 'Descripcio', 'Origen_Tema_ID',
    'Decisio_Junta', 'Detall_Acord', 'Requereix_Actuacio', 'Estat_Execucio',
    'Responsable', 'Data_Limit', 'Data_Compliment', 'ID_Actuacio_Obra', 'Notes_Seguiment'
  ]);

  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.ACTUACIONS_DOCS, [
    'ID_Relacio', 'Tipus_Entitat', 'ID_Entitat', 'Tipus_Doc', 'Nom_Doc',
    'Drive_File_ID', 'URL', 'ID_Moviment_Banc', 'Data_Alta', 'Pujat_Per'
  ]);

  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.DERRAMES, [
    'ID_Derrama', 'Titol', 'Descripcio', 'Any', 'Import_Total', 'Import_Per_Pis',
    'Data_Limit', 'Estat', 'ID_Obra', 'ID_Punt_Acta', 'Data_Creacio'
  ]);

  ensureSheetWithHeaders_(ss, CONFIG.SHEETS.DERRAMES_PAGAMENTS, [
    'ID_Derrama', 'Pis', 'Nom', 'Import_Assignat', 'Import_Pagat',
    'Data_Pagament', 'Estat', 'ID_Moviment_Banc', 'Notes'
  ]);

  // 7. Assegurar subcarpetes per a importació bancària i plantilles de reunions
  ensureDriveSubfolder_(CONFIG.DRIVE_FOLDERS.BANCO, 'Pendents');
  ensureDriveSubfolder_(CONFIG.DRIVE_FOLDERS.BANCO, 'Processats');
  ensureMeetingTemplates_();

  try {
    SpreadsheetApp.getUi().alert('✅ Inicialització completada!\n\nS\'han preparat les pestanyes (incloses Reunions, Punts_Reunio i Actuacions_Documents), les plantilles i les subcarpetes sense modificar les dades existents.');
  } catch (e) {
    Logger.log('Setup completat correctament.');
  }
}

function ensureSheetWithHeaders_(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureDriveSubfolder_(parentId, folderName) {
  const parent = DriveApp.getFolderById(parentId);
  const it = parent.getFoldersByName(folderName);
  if (it.hasNext()) return it.next();
  return parent.createFolder(folderName);
}
