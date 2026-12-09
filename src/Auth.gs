/**
 * Autenticació per correu + PIN (Opció A) i control de rols.
 * - Veí: lectura general + edició exclusiva de les seves dades personals.
 * - President / Secretari: edició total.
 */

const SESSION_TTL_SECONDS = 6 * 60 * 60; // 6 hores
const OTP_TTL_SECONDS = 15 * 60; // 15 minuts
const OTP_COOLDOWN_SECONDS = 60; // 1 minut entre enviaments per correu

function hashText_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return raw.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function createSaltedPinHash_(pin) {
  const salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  return `${salt}:${hashText_(salt + ':' + String(pin || '').trim())}`;
}

function verifyPinHash_(pin, storedHash) {
  const cleanPin = String(pin || '').trim();
  const stored = String(storedHash || '').trim();
  if (!cleanPin || !stored) return false;
  if (stored.includes(':')) {
    const parts = stored.split(':');
    const salt = parts[0];
    const expected = parts.slice(1).join(':');
    return hashText_(salt + ':' + cleanPin) === expected;
  }
  return hashText_(cleanPin) === stored;
}

function getOwnerTable_(ctx) {
  if (ctx && ctx.ownerTable) return ctx.ownerTable;
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.PROPIETARIS);
  if (!sheet) throw new Error('No s\'ha trobat la pestanya Propietaris.');

  const lastRow = sheet.getLastRow();
  const lastCol = Math.min(sheet.getLastColumn(), 20);
  if (lastRow < 2) {
    const empty = { sheet, colMap: {}, rows: [] };
    if (ctx) ctx.ownerTable = empty;
    return empty;
  }

  const maxScan = Math.min(lastRow, 10);
  let headerRow = 2;
  for (let r = 1; r <= maxScan; r++) {
    const vals = sheet.getRange(r, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    if (vals.includes('Pis') && vals.includes('Correu')) {
      headerRow = r;
      break;
    }
  }

  const headers = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
  const colMap = {};
  headers.forEach((h, idx) => {
    if (h) colMap[h] = idx; // 0-based index
  });

  const dataStart = headerRow + 1;
  const data = lastRow >= dataStart ? sheet.getRange(dataStart, 1, lastRow - headerRow, lastCol).getValues() : [];
  const rows = data
    .map((r, i) => ({
      rowNumber: i + dataStart,
      pis: colMap['Pis'] !== undefined ? formatPisCell_(r[colMap['Pis']]) : '',
      nom: colMap['Nom'] !== undefined ? String(r[colMap['Nom']] || '').trim() : '',
      cognoms: colMap['Cognoms'] !== undefined ? String(r[colMap['Cognoms']] || '').trim() : '',
      correu: colMap['Correu'] !== undefined ? String(r[colMap['Correu']] || '').trim().toLowerCase() : '',
      telefon: colMap['Telèfon'] !== undefined ? String(r[colMap['Telèfon']] || '').trim() : '',
      rol: colMap['Rol'] !== undefined ? String(r[colMap['Rol']] || '').trim() : '',
      pinHash: colMap['PIN_Hash'] !== undefined ? String(r[colMap['PIN_Hash']] || '').trim() : '',
      idioma: colMap['Idioma'] !== undefined ? String(r[colMap['Idioma']] || '').trim().toLowerCase() : '',
      actiu: colMap['Actiu'] !== undefined ? String(r[colMap['Actiu']] || '').trim() : ''
    }))
    .filter(row => row.pis || row.correu || row.nom);

  const res = { sheet, colMap, rows, lastCol };
  if (ctx) ctx.ownerTable = res;
  return res;
}

function updateOwnerRowFields_(table, rowNumber, fieldsByColName) {
  if (!table || !table.sheet || !rowNumber) return;
  const colIndices = Object.keys(fieldsByColName)
    .map(k => ({ key: k, idx: table.colMap[k], val: fieldsByColName[k] }))
    .filter(x => x.idx !== undefined && x.val !== undefined);
  if (colIndices.length === 0) return;

  if (colIndices.length === 1) {
    table.sheet.getRange(rowNumber, colIndices[0].idx + 1).setValue(colIndices[0].val);
    return;
  }

  const width = Math.max(table.lastCol || 1, ...colIndices.map(x => x.idx + 1));
  const rowVals = table.sheet.getRange(rowNumber, 1, 1, width).getValues()[0];
  colIndices.forEach(x => { rowVals[x.idx] = x.val; });
  table.sheet.getRange(rowNumber, 1, 1, width).setValues([rowVals]);
}

function isBoardRole_(rol) {
  const r = String(rol || '').trim().toLowerCase();
  return ['president', 'presidente', 'presidenta', 'secretari', 'secretario', 'secretaria', 'secretària'].includes(r);
}

function findOwnerByEmail_(email, ctx) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  const table = getOwnerTable_(ctx);
  // Un propietari pot tenir més d'un email separat per coma o espai
  const found = table.rows.find(row => {
    if (!row.correu) return false;
    const emails = row.correu.split(/[,;\s]+/).map(e => e.trim()).filter(Boolean);
    return emails.includes(target);
  });
  return found ? { ...found, matchedEmail: target, table } : null;
}

/**
 * Envia un codi temporal de 6 dígits al correu registrat a Propietaris.
 */
function requestPinCode(email, lang) {
  const owner = findOwnerByEmail_(email);
  if (!owner) {
    return { ok: false, error: 'EMAIL_NOT_FOUND' };
  }
  if (owner.actiu && owner.actiu.toLowerCase() === 'no') {
    return { ok: false, error: 'USER_INACTIVE' };
  }

  const cache = CacheService.getScriptCache();
  const coolKey = 'otp_cool_' + owner.matchedEmail;
  if (cache.get(coolKey)) {
    return { ok: false, error: 'OTP_COOLDOWN' };
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const isEs = lang === 'es';
  const subject = isEs
    ? 'Comunitat Saturno — Código de acceso'
    : 'Comunitat Saturno — Codi d\'accés';
  const body = isEs
    ? `Hola ${owner.nom},\n\nTu código temporal de acceso al portal de Comunitat Saturno es: ${code}\nCaduca en 15 minutos.\n\nUna vez dentro, puedes fijar tu PIN personal en "Mi piso".`
    : `Hola ${owner.nom},\n\nEl teu codi temporal d'accés al portal de Comunitat Saturno és: ${code}\nCaduca en 15 minuts.\n\nUn cop dins, pots fixar el teu PIN personal a "El meu pis".`;

  MailApp.sendEmail(owner.matchedEmail, subject, body);
  cache.put('otp_' + owner.matchedEmail, hashText_(code), OTP_TTL_SECONDS);
  cache.put(coolKey, '1', OTP_COOLDOWN_SECONDS);
  return { ok: true };
}

/**
 * Inicia sessió amb correu + PIN personal (o codi temporal OTP).
 */
function loginWithPin(email, pinOrCode) {
  const owner = findOwnerByEmail_(email);
  if (!owner) {
    return { ok: false, error: 'EMAIL_NOT_FOUND' };
  }
  if (owner.actiu && owner.actiu.toLowerCase() === 'no') {
    return { ok: false, error: 'USER_INACTIVE' };
  }

  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + owner.matchedEmail;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) {
    return { ok: false, error: 'TOO_MANY_ATTEMPTS' };
  }

  const cleanInput = String(pinOrCode || '').trim();
  const otpHash = cache.get('otp_' + owner.matchedEmail);

  const validPermanent = verifyPinHash_(cleanInput, owner.pinHash);
  const validOtp = Boolean(otpHash && otpHash === hashText_(cleanInput));

  if (!validPermanent && !validOtp) {
    cache.put(failKey, String(fails + 1), 300); // 5 minuts de bloqueig al 5è intent
    return { ok: false, error: 'INVALID_PIN' };
  }

  cache.remove(failKey);
  if (validOtp) {
    cache.remove('otp_' + owner.matchedEmail);
  }

  const token = Utilities.getUuid();
  const session = {
    rowNumber: owner.rowNumber,
    pis: owner.pis,
    nom: owner.nom,
    cognoms: owner.cognoms,
    email: owner.matchedEmail,
    rol: owner.rol || CONFIG.ROLES.VEI,
    isBoard: isBoardRole_(owner.rol),
    idioma: owner.idioma === 'es' ? 'es' : 'ca',
    hasPin: Boolean(owner.pinHash)
  };

  cache.put('sess_' + token, JSON.stringify(session), SESSION_TTL_SECONDS);
  return { ok: true, token, session };
}

function getSession_(token) {
  if (!token) throw new Error('UNAUTHORIZED');
  const raw = CacheService.getScriptCache().get('sess_' + token);
  if (!raw) throw new Error('SESSION_EXPIRED');
  return JSON.parse(raw);
}

function requireBoard_(token) {
  const session = getSession_(token);
  if (!session.isBoard) throw new Error('FORBIDDEN_BOARD_ONLY');
  return session;
}

function logoutSession(token) {
  if (token) CacheService.getScriptCache().remove('sess_' + token);
  return { ok: true };
}

/**
 * Actualitza l'idioma preferit de l'usuari connectat.
 */
function setUserLanguage(token, lang) {
  const session = getSession_(token);
  const cleanLang = lang === 'es' ? 'es' : 'ca';
  withScriptLock_(() => {
    const table = getOwnerTable_();
    const pisNorm = session.pis ? formatPisCell_(session.pis).toLowerCase() : '';
    const matched = pisNorm ? table.rows.find(r => r.pis && r.pis.toLowerCase() === pisNorm) : null;
    const row = matched ? matched.rowNumber : session.rowNumber;
    if (table.colMap['Idioma'] !== undefined && row) {
      table.sheet.getRange(row, table.colMap['Idioma'] + 1).setValue(cleanLang);
    }
  });
  session.idioma = cleanLang;
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(session), SESSION_TTL_SECONDS);
  return { ok: true, idioma: cleanLang };
}
