/**
 * Autenticació per correu + PIN (Opció A) i control de rols.
 * - Veí: lectura general + edició exclusiva de les seves dades personals.
 * - President / Secretari: edició total.
 */

const SESSION_TTL_SECONDS = 6 * 60 * 60; // 6 hores
const OTP_TTL_SECONDS = 15 * 60; // 15 minuts

function hashText_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return raw.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function getOwnerTable_() {
  const sheet = getSheetByTrimmedName(CONFIG.SHEETS.PROPIETARIS);
  if (!sheet) throw new Error('No s\'ha trobat la pestanya Propietaris.');

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2) return { sheet, colMap: {}, rows: [] };

  const headers = sheet.getRange(2, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
  const colMap = {};
  headers.forEach((h, idx) => {
    if (h) colMap[h] = idx; // 0-based index
  });

  const data = lastRow >= 3 ? sheet.getRange(3, 1, lastRow - 2, lastCol).getValues() : [];
  const rows = data.map((r, i) => ({
    rowNumber: i + 3,
    pis: colMap['Pis'] !== undefined ? String(r[colMap['Pis']] || '').trim() : '',
    nom: colMap['Nom'] !== undefined ? String(r[colMap['Nom']] || '').trim() : '',
    cognoms: colMap['Cognoms'] !== undefined ? String(r[colMap['Cognoms']] || '').trim() : '',
    correu: colMap['Correu'] !== undefined ? String(r[colMap['Correu']] || '').trim().toLowerCase() : '',
    telefon: colMap['Telèfon'] !== undefined ? String(r[colMap['Telèfon']] || '').trim() : '',
    rol: colMap['Rol'] !== undefined ? String(r[colMap['Rol']] || '').trim() : '',
    pinHash: colMap['PIN_Hash'] !== undefined ? String(r[colMap['PIN_Hash']] || '').trim() : '',
    idioma: colMap['Idioma'] !== undefined ? String(r[colMap['Idioma']] || '').trim().toLowerCase() : '',
    actiu: colMap['Actiu'] !== undefined ? String(r[colMap['Actiu']] || '').trim() : ''
  }));

  return { sheet, colMap, rows };
}

function isBoardRole_(rol) {
  const r = String(rol || '').trim().toLowerCase();
  return r === 'president' || r === 'presidente' || r === 'secretari' || r === 'secretario';
}

function findOwnerByEmail_(email) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  const table = getOwnerTable_();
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

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const cache = CacheService.getScriptCache();
  cache.put('otp_' + owner.matchedEmail, hashText_(code), OTP_TTL_SECONDS);

  const isEs = lang === 'es';
  const subject = isEs
    ? 'Comunitat Saturno — Código de acceso'
    : 'Comunitat Saturno — Codi d\'accés';
  const body = isEs
    ? `Hola ${owner.nom},\n\nTu código temporal de acceso al portal de Comunitat Saturno es: ${code}\nCaduca en 15 minutos.\n\nUna vez dentro, puedes fijar tu PIN personal en "Mi piso".`
    : `Hola ${owner.nom},\n\nEl teu codi temporal d'accés al portal de Comunitat Saturno és: ${code}\nCaduca en 15 minuts.\n\nUn cop dins, pots fixar el teu PIN personal a "El meu pis".`;

  MailApp.sendEmail(owner.matchedEmail, subject, body);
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

  const candidateHash = hashText_(String(pinOrCode || '').trim());
  const cache = CacheService.getScriptCache();
  const otpHash = cache.get('otp_' + owner.matchedEmail);

  const validPermanent = owner.pinHash && owner.pinHash === candidateHash;
  const validOtp = otpHash && otpHash === candidateHash;

  if (!validPermanent && !validOtp) {
    return { ok: false, error: 'INVALID_PIN' };
  }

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
    idioma: owner.idioma === 'es' ? 'es' : 'ca'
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
  const table = getOwnerTable_();
  if (table.colMap['Idioma'] !== undefined) {
    table.sheet.getRange(session.rowNumber, table.colMap['Idioma'] + 1).setValue(cleanLang);
  }
  session.idioma = cleanLang;
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(session), SESSION_TTL_SECONDS);
  return { ok: true, idioma: cleanLang };
}
