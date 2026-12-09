const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

function loadGasContext() {
  const ctx = {
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    RegExp,
    Error,
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA-256' },
      Charset: { UTF_8: 'UTF-8' },
      computeDigest(_alg, text) {
        const buf = crypto.createHash('sha256').update(String(text), 'utf8').digest();
        return Array.from(buf).map(b => (b > 127 ? b - 256 : b));
      },
      getUuid() {
        return crypto.randomUUID();
      },
      formatDate(d, _tz, fmt) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        if (fmt === 'yyyy-MM-dd') return `${yyyy}-${mm}-${dd}`;
        return `${dd}/${mm}/${yyyy}`;
      }
    },
    CacheService: (() => {
      const store = new Map();
      const scriptCache = {
        get: (k) => (store.has(k) ? store.get(k) : null),
        put: (k, v) => { store.set(k, String(v)); },
        remove: (k) => { store.delete(k); },
        removeAll: (keys) => { (keys || []).forEach(k => store.delete(k)); }
      };
      return { getScriptCache: () => scriptCache };
    })()
  };
  vm.createContext(ctx);
  const gasFiles = [
    'Config.gs', 'Auth.gs', 'BankImport.gs',
    'DataService.gs', 'TreasuryService.gs', 'MeetingsService.gs', 'WorksService.gs', 'ServicesAdmin.gs',
    'DocsGenerator.gs'
  ];
  for (const file of gasFiles) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8');
    vm.runInContext(code, ctx, { filename: file });
  }
  return ctx;
}

const gas = loadGasContext();

test('formatPisCell_ restores Google Sheets Date conversion (1-1 -> Thu Jan 01)', () => {
  const jan1 = new Date(2026, 0, 1);
  assert.equal(gas.formatPisCell_(jan1), '1-1');
  const mar2 = new Date(2026, 2, 2);
  assert.equal(gas.formatPisCell_(mar2), '2-3');
  assert.equal(gas.formatPisCell_('  4-1  '), '4-1');
  assert.equal(gas.formatPisCell_('Baixos'), 'Baixos');
});

test('createSaltedPinHash_ and verifyPinHash_ support salted and legacy unsalted hashes', () => {
  const salted1 = gas.createSaltedPinHash_('1234');
  const salted2 = gas.createSaltedPinHash_('1234');
  assert.notEqual(salted1, salted2, 'Salted hashes for the same PIN must differ');
  assert.equal(gas.verifyPinHash_('1234', salted1), true);
  assert.equal(gas.verifyPinHash_('9999', salted1), false);

  // Legacy unsalted SHA-256
  const legacy = gas.hashText_('4321');
  assert.equal(gas.verifyPinHash_('4321', legacy), true);
  assert.equal(gas.verifyPinHash_('1234', legacy), false);
});

test('generateShortId_ creates unique prefixed IDs', () => {
  const a = gas.generateShortId_('OBR');
  const b = gas.generateShortId_('OBR');
  assert.match(a, /^OBR-[A-F0-9]{8}$/);
  assert.notEqual(a, b);
});

test('parseEuropeanOrDotNumber_ parses Spanish/CaixaBank amounts', () => {
  assert.equal(gas.parseEuropeanOrDotNumber_('8.571,07 EUR'), 8571.07);
  assert.equal(gas.parseEuropeanOrDotNumber_('-120,50'), -120.5);
  assert.equal(gas.parseEuropeanOrDotNumber_('180.00'), 180);
  assert.equal(gas.parseEuropeanOrDotNumber_(''), 0);
});

test('parseCaixaBankCsv_ extracts balance, movements, and categories', () => {
  const csv = [
    'Titular;IBAN;Periodo;Saldo disponible',
    'Comunitat Saturno;ES47...;2026;8.571,07 EUR',
    'Concepto;Fecha;Importe;Saldo',
    'ENERGIA XXI RECIBO;05/03/2026;-120,50;8.571,07',
    'TRANSF. PIS 2-1;01/03/2026;180,00;8.691,57'
  ].join('\n');

  const res = gas.parseCaixaBankCsv_(csv);
  assert.equal(res.saldoDisponible, 8571.07);
  assert.equal(res.movements.length, 2);
  assert.equal(res.movements[0].categoria, 'Subministraments · Llum');
  assert.equal(res.movements[0].tipus, 'Despesa');
  assert.equal(res.movements[1].categoria, 'Quota / Ingrés');
  assert.equal(res.movements[1].tipus, 'Ingrés');
});

test('parseActaLines_ parses numbered points, subpoints, and decisions', () => {
  const lines = [
    'Asistentes: 1-1, 2-1, 3-2',
    '1. Lectura del acta anterior',
    'Se lee y aprueba.',
    '2. Pintura de la fachada',
    'Acuerdo: Se aprueba el presupuesto.',
    '3. Cambio de puerta',
    'No aprobado por mayoría.',
    'Cierre de la reunión'
  ];
  const parsed = gas.parseActaLines_(lines, '2026-03-15-Acta reunió ordinària.docx');
  assert.equal(parsed.data, '2026-03-15');
  assert.equal(parsed.tipus, 'Ordinària');
  assert.equal(parsed.assistents, '1-1, 2-1, 3-2');
  assert.equal(parsed.punts.length, 3);
  assert.equal(parsed.punts[0].requereixActuacio, false); // Lectura
  assert.equal(parsed.punts[1].decisio, 'Aprovat');
  assert.equal(parsed.punts[1].requereixActuacio, true);
  assert.equal(parsed.punts[2].decisio, 'No aprovat');
  assert.equal(parsed.punts[2].requereixActuacio, false);
});

test('detectProviderLayout_ locates columns dynamically', () => {
  const sheetVals = [
    ['Proveïdors Comunitat'],
    ['ID', 'Servei', 'Empresa', 'Telèfon', 'Notes'],
    ['1', 'Ascensor', 'Otis', '900111222', '24h']
  ];
  const layout = gas.detectProviderLayout_(sheetVals);
  assert.equal(layout.startIdx, 2);
  assert.equal(layout.serveiCol, 1);
  assert.equal(layout.nomCol, 2);
  assert.equal(layout.telCol, 3);
  assert.equal(layout.notesCol, 4);
});

test('getCurrentYearSuffix_ returns 2-digit year dynamically', () => {
  assert.equal(gas.getCurrentYearSuffix_(new Date(2026, 11, 8)), '26');
  assert.equal(gas.getCurrentYearSuffix_(new Date(2027, 0, 1)), '27');
  assert.equal(gas.getCurrentYearSuffix_(new Date(2030, 5, 15)), '30');
});

test('computeDerramaPaymentStatus_ computes Pagat, Parcial, Pendent, and Exempt', () => {
  assert.equal(gas.computeDerramaPaymentStatus_(300, 300, ''), 'Pagat');
  assert.equal(gas.computeDerramaPaymentStatus_(300, 150, ''), 'Parcial');
  assert.equal(gas.computeDerramaPaymentStatus_(300, 0, ''), 'Pendent');
  assert.equal(gas.computeDerramaPaymentStatus_(300, 0, 'Exempt'), 'Exempt');
});

test('autoCategorizeMovement_ detects incoming DERRAMA transfers', () => {
  assert.equal(gas.autoCategorizeMovement_('TRANSFERENCIA DERRAMA JULIOL 2-1', 300), 'Derrama');
  assert.equal(gas.autoCategorizeMovement_('PAGO DERRAMA', -300), 'Altres');
});

test('evaluatePisDebt_ checks quarterly quotas and active/closed derramas', () => {
  const paidMonthsQ1Q2 = [180, '', '', '', 180, '', '', '', '', '', '', '']; // Q1 paid in Jan, Q2 paid in May
  const cleanDerrames = [
    { estat: 'Activa', pagaments: [{ pis: '2-1', estat: 'Pagat' }] },
    { estat: 'Planificada', pagaments: [{ pis: '2-1', estat: 'Pendent' }] },
    { estat: 'Tancada', pagaments: [{ pis: '2-1', estat: 'Exempt' }] }
  ];
  assert.equal(gas.evaluatePisDebt_(paidMonthsQ1Q2, cleanDerrames, '2-1', 1).hasDebt, false);

  // Q3 unpaid when curQuarterIdx is 2
  const resQ3 = gas.evaluatePisDebt_(paidMonthsQ1Q2, cleanDerrames, '2-1', 2);
  assert.equal(resQ3.hasDebt, true);
  assert.equal(resQ3.pendingQuarters, 1);

  // Active derrama with Parcial status
  const debtDerrames = [
    { estat: 'Activa', pagaments: [{ pis: '2-1', estat: 'Parcial' }] }
  ];
  const resDer = gas.evaluatePisDebt_(paidMonthsQ1Q2, debtDerrames, '2-1', 1);
  assert.equal(resDer.hasDebt, true);
  assert.equal(resDer.pendingDerrames, 1);
});

test('parseBankDateMs_ parses Spanish dd/MM/yyyy and ISO yyyy-MM-dd chronologically', () => {
  const d1 = gas.parseBankDateMs_('01/03/2026');
  const d2 = gas.parseBankDateMs_('2026-03-05');
  const d3 = gas.parseBankDateMs_('15/02/2026');
  assert.ok(d2 > d1 && d1 > d3);
  assert.equal(gas.parseBankDateMs_(''), 0);
});

test('removeWorkIdFromCsv_ removes target work ID cleanly', () => {
  assert.equal(gas.removeWorkIdFromCsv_('OBR-1, OBR-2, OBR-3', 'OBR-2'), 'OBR-1, OBR-3');
  assert.equal(gas.removeWorkIdFromCsv_('OBR-1', 'OBR-1'), '');
  assert.equal(gas.removeWorkIdFromCsv_('OBR-1, OBR-2', 'OBR-9'), 'OBR-1, OBR-2');
});

test('getSession_ and requireBoard_ enforce authentication and board-only roles', () => {
  assert.throws(() => gas.getSession_(''), /UNAUTHORIZED/);
  assert.throws(() => gas.getSession_('nonexistent-token'), /SESSION_EXPIRED/);

  const cache = gas.CacheService.getScriptCache();
  cache.put('sess_tok_vei', JSON.stringify({ pis: '1-1', rol: 'Veí', isBoard: false }));
  cache.put('sess_tok_pres', JSON.stringify({ pis: '2-1', rol: 'President', isBoard: true }));

  assert.equal(gas.getSession_('tok_vei').pis, '1-1');
  assert.throws(() => gas.requireBoard_('tok_vei'), /FORBIDDEN_BOARD_ONLY/);
  assert.equal(gas.requireBoard_('tok_pres').isBoard, true);

  assert.equal(gas.isBoardRole_('President'), true);
  assert.equal(gas.isBoardRole_('Secretari'), true);
  assert.equal(gas.isBoardRole_('Veí'), false);
});

test('i18n.js maintains 100% key parity between Catalan and Spanish', () => {
  const i18nCode = fs.readFileSync(path.join(__dirname, '..', 'docs', 'i18n.js'), 'utf8');
  const I18N = new Function(i18nCode + '; return I18N;')();
  const caKeys = Object.keys(I18N.ca).sort();
  const esKeys = Object.keys(I18N.es).sort();
  assert.deepEqual(caKeys, esKeys);
});

test('safeUrl_ blocks javascript: and data: URIs while allowing http(s)', () => {
  const appCode = fs.readFileSync(path.join(__dirname, '..', 'docs', 'app.js'), 'utf8');
  const match = appCode.match(/function safeUrl_\(url\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'safeUrl_ must exist in docs/app.js');
  const safeUrl = new Function(match[0] + '; return safeUrl_;')();
  assert.equal(safeUrl('https://drive.google.com/file/d/123/view'), 'https://drive.google.com/file/d/123/view');
  assert.equal(safeUrl('http://example.com'), 'http://example.com');
  assert.equal(safeUrl('javascript:alert(1)'), '#');
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(safeUrl(''), '#');
});
