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

function createMockSpreadsheet(initialSheets) {
  const sheets = new Map();
  function makeSheet(name, rows) {
    const data = rows.map(r => r.slice());
    const padRow = (rIdx, minCols) => {
      while (data.length <= rIdx) data.push([]);
      while (data[rIdx].length < minCols) data[rIdx].push('');
    };
    return {
      getName: () => name,
      getLastRow: () => data.length,
      getLastColumn: () => data.reduce((m, r) => Math.max(m, r.length), 0),
      setFrozenRows: () => {},
      appendRow: (row) => { data.push(row.slice()); },
      deleteRow: (r1) => { data.splice(r1 - 1, 1); },
      getRange: (r1, c1, numRows = 1, numCols = 1) => ({
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const row = data[r1 - 1 + r] || [];
            const slice = [];
            for (let c = 0; c < numCols; c++) {
              slice.push(row[c1 - 1 + c] !== undefined ? row[c1 - 1 + c] : '');
            }
            out.push(slice);
          }
          return out;
        },
        getValue: () => {
          const row = data[r1 - 1] || [];
          return row[c1 - 1] !== undefined ? row[c1 - 1] : '';
        },
        getFormulas: () => Array.from({ length: numRows }, () => Array(numCols).fill('')),
        setValues: (vals) => {
          for (let r = 0; r < numRows; r++) {
            padRow(r1 - 1 + r, c1 - 1 + numCols);
            for (let c = 0; c < numCols; c++) {
              data[r1 - 1 + r][c1 - 1 + c] = vals[r][c];
            }
          }
        },
        setValue: (val) => {
          padRow(r1 - 1, c1);
          data[r1 - 1][c1 - 1] = val;
        },
        setFormulas: () => {},
        setNumberFormat: () => { return this; },
        setFontWeight: () => { return this; }
      }),
      _data: data
    };
  }
  Object.entries(initialSheets).forEach(([k, v]) => sheets.set(k, makeSheet(k, v)));
  return {
    getSheetByName: (n) => sheets.get(n) || null,
    getSheets: () => Array.from(sheets.values()),
    insertSheet: (n) => {
      const s = makeSheet(n, []);
      sheets.set(n, s);
      return s;
    }
  };
}

test('formatSheetDate_ normalizes dd/MM/yyyy and Date values to yyyy-MM-dd', () => {
  assert.equal(gas.formatSheetDate_('15/03/2026'), '2026-03-15');
  assert.equal(gas.formatSheetDate_('5-4-2026'), '2026-04-05');
  assert.equal(gas.formatSheetDate_('2026-06-01'), '2026-06-01');
  assert.equal(gas.formatSheetDate_(new Date(2026, 10, 9)), '2026-11-09');
});

test('updateMyProfile resolves owner by pis even if rowNumber shifted (mocked Sheet)', () => {
  const mockSs = createMockSpreadsheet({
    Propietaris: [
      ['Pis', 'Nom', 'Cognoms', 'Correu', 'Telèfon', 'Rol', 'PIN_Hash', 'Idioma', 'Actiu'],
      ['1-1', 'Anna', 'Puig', 'anna@test.com', '600111222', 'Veí', '', 'ca', 'Sí'],
      ['2-1', 'Marc', 'Soler', 'marc@test.com', '600333444', 'President', '', 'ca', 'Sí']
    ]
  });
  gas.SpreadsheetApp = {
    getActiveSpreadsheet: () => mockSs,
    flush: () => {}
  };
  gas.LockService = {
    getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} })
  };

  const cache = gas.CacheService.getScriptCache();
  cache.put('sess_tok_shift', JSON.stringify({ rowNumber: 99, pis: '2-1', rol: 'President', isBoard: true }));

  gas.updateMyProfile('tok_shift', { telefon: '699888777' });
  const rowMarc = mockSs.getSheetByName('Propietaris')._data[2];
  assert.equal(rowMarc[4], '699888777');
});

test('updateQuotaColumnBatch resolves rows by pis and updates totals (mocked Sheet)', () => {
  const mockSs = createMockSpreadsheet({
    'Ingresos 26': [
      ['', '', 'Ingresos 2026'],
      ['', 'Pis', 'Nom', 'Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre', '', 'Total'],
      ['', '1-1', 'Anna Puig', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
      ['', '2-1', 'Marc Soler', '', '', '', '', '', '', '', '', '', '', '', '', '', '']
    ]
  });
  gas.SpreadsheetApp = {
    getActiveSpreadsheet: () => mockSs,
    flush: () => {}
  };
  gas.LockService = {
    getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} })
  };

  const cache = gas.CacheService.getScriptCache();
  cache.put('sess_tok_board', JSON.stringify({ pis: '2-1', rol: 'President', isBoard: true }));

  const res = gas.updateQuotaColumnBatch('tok_board', '26', 4, [
    { rowNumber: 999, pis: '1-1', value: '180' },
    { rowNumber: 998, pis: '2-1', value: '180,50' }
  ]);
  assert.equal(res.updated, 2);
  const sheetData = mockSs.getSheetByName('Ingresos 26')._data;
  assert.equal(sheetData[2][3], 180);
  assert.equal(sheetData[3][3], 180.5);
});

test('getLatestBankBalance_ picks latest movement chronologically and counts pending', () => {
  const mockSs = createMockSpreadsheet({
    Moviments_Banc: [
      ['ID_Hash', 'Data', 'Concepte', 'Import', 'Saldo', 'Tipus', 'Categoria', 'Estat_Conciliacio', 'Referencia_Pis_Factura', 'Data_Importacio'],
      ['H1', '01/03/2026', 'MOV 1', 100, 1000, 'Ingrés', 'Altres', 'Conciliat', '', ''],
      ['H2', '05/03/2026', 'MOV 2', -50, 950, 'Despesa', 'Altres', 'Pendent de revisar', '', ''],
      ['H3', '02/03/2026', 'MOV 3', 200, 1150, 'Ingrés', 'Altres', 'Pendent de revisar', '', '']
    ]
  });
  gas.SpreadsheetApp = {
    getActiveSpreadsheet: () => mockSs,
    flush: () => {}
  };
  const bal = gas.getLatestBankBalance_({});
  assert.equal(bal.saldo, 950);
  assert.equal(bal.lastDate, '05/03/2026');
  assert.equal(bal.pendingReview, 2);
});

test('saveDerrama updates pending amounts in batch when updatePendingAmounts is true', () => {
  const mockSs = createMockSpreadsheet({
    Derrames: [
      ['ID_Derrama', 'Titol', 'Descripcio', 'Any', 'Import_Total', 'Import_Per_Pis', 'Data_Limit', 'Estat', 'ID_Obra', 'ID_Punt_Acta', 'Data_Creacio'],
      ['DER-1', 'Test', '', '2026', 600, 300, '2026-07-31', 'Activa', '', '', '2026-06-01']
    ],
    Derrames_Pagaments: [
      ['ID_Derrama', 'Pis', 'Nom', 'Import_Assignat', 'Import_Pagat', 'Data_Pagament', 'Estat', 'ID_Moviment_Banc', 'Notes'],
      ['DER-1', '1-1', 'Anna', 300, 0, '', 'Pendent', '', ''],
      ['DER-1', '2-1', 'Marc', 300, 300, '2026-06-02', 'Pagat', '', '']
    ]
  });
  gas.SpreadsheetApp = {
    getActiveSpreadsheet: () => mockSs,
    flush: () => {}
  };
  gas.LockService = {
    getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} })
  };
  const cache = gas.CacheService.getScriptCache();
  cache.put('sess_tok_board2', JSON.stringify({ pis: '2-1', rol: 'President', isBoard: true }));

  gas.saveDerrama('tok_board2', {
    idDerrama: 'DER-1',
    titol: 'Test Updated',
    importPerPis: 350,
    importTotal: 700,
    estat: 'Activa',
    updatePendingAmounts: true
  });

  const pData = mockSs.getSheetByName('Derrames_Pagaments')._data;
  assert.equal(pData[1][3], 350); // Pendent updated
  assert.equal(pData[2][3], 300); // Pagat unchanged
});

test('computeQuartersStatus_ handles payments in any month of a quarter', () => {
  const months = [
    { val: '180' }, { val: '' }, { val: '' }, // Q1 paid in Jan
    { val: '' }, { val: '180' }, { val: '' }, // Q2 paid in May (2nd month)
    { val: '' }, { val: '' }, { val: '' },    // Q3 unpaid
    { val: '' }, { val: '' }, { val: '' }     // Q4 unpaid
  ];
  const resQ2 = gas.computeQuartersStatus_(months, 1);
  assert.equal(resQ2.paidCount, 2);
  assert.equal(resQ2.unpaidToDate, 0);
  assert.equal(resQ2.quarters[1].paid, true);
  assert.equal(resQ2.quarters[1].val, '180');

  const resQ3 = gas.computeQuartersStatus_(months, 2);
  assert.equal(resQ3.unpaidToDate, 1);
});

test('computeLatestYearSummary_ and computeGlobalCompliance_ compute expected totals', () => {
  const mockSs = createMockSpreadsheet({
    Moviments_Banc: [
      ['ID_Hash', 'Data', 'Concepte', 'Import', 'Saldo'],
      ['H1', '10/12/2025', 'Old', 500, 500],
      ['H2', '01/02/2026', 'Quota', 360, 860],
      ['H3', '05/03/2026', 'Llum', -120.5, 739.5]
    ]
  });
  gas.SpreadsheetApp = { getActiveSpreadsheet: () => mockSs, flush: () => {} };
  const sum = gas.computeLatestYearSummary_({});
  assert.equal(sum.year, '2026');
  assert.equal(sum.incomes, 360);
  assert.equal(sum.expenses, 120.5);
  assert.equal(sum.surplus, 239.5);

  const comp = gas.computeGlobalCompliance_([
    {
      estat: 'Acta_Aprovada',
      punts: [
        { decisio: 'Aprovat', requereixActuacio: true, estatExecucio: 'Fet' },
        { decisio: 'Aprovat', requereixActuacio: true, estatExecucio: 'No fet' },
        { decisio: 'No aprovat', requereixActuacio: true, estatExecucio: 'No fet' }
      ]
    },
    {
      estat: 'Acta_Esborrany',
      punts: [{ decisio: 'Aprovat', requereixActuacio: true, estatExecucio: 'No fet' }]
    }
  ]);
  assert.equal(comp.total, 2);
  assert.equal(comp.done, 1);
  assert.equal(comp.pct, 50);
});

test('all t() keys used in frontend JS exist in docs/i18n.js', () => {
  const i18nCode = fs.readFileSync(path.join(__dirname, '..', 'docs', 'i18n.js'), 'utf8');
  const I18N = new Function(i18nCode + '; return I18N;')();
  const docsDir = path.join(__dirname, '..', 'docs');
  const jsFiles = [
    path.join(docsDir, 'app.js'),
    ...fs.readdirSync(path.join(docsDir, 'modules')).map(f => path.join(docsDir, 'modules', f))
  ];
  const missing = [];
  for (const file of jsFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const re = /\bt\(\s*'([A-Za-z0-9_]+)'\s*\)/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const key = m[1];
      if (!(key in I18N.ca) || !(key in I18N.es)) {
        missing.push(`${path.basename(file)}:${key}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('saveAdminOwner updates multiple owner fields in a single row write', () => {
  const mockSs = createMockSpreadsheet({
    Propietaris: [
      ['Pis', 'Nom', 'Cognoms', 'Correu', 'Telèfon', 'Rol', 'PIN_Hash', 'Idioma', 'Actiu'],
      ['1-1', 'Anna', 'Puig', 'anna@test.com', '600111222', 'Veí', '', 'ca', 'Sí']
    ]
  });
  gas.SpreadsheetApp = { getActiveSpreadsheet: () => mockSs, flush: () => {} };
  gas.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) };
  const cache = gas.CacheService.getScriptCache();
  cache.put('sess_tok_adm', JSON.stringify({ pis: '2-1', rol: 'President', isBoard: true }));

  gas.saveAdminOwner('tok_adm', {
    pis: '1-1',
    rol: 'Secretari',
    actiu: 'No',
    correu: 'anna2@test.com',
    telefon: '600999888'
  });

  const row = mockSs.getSheetByName('Propietaris')._data[1];
  assert.equal(row[3], 'anna2@test.com');
  assert.equal(row[4], '600999888');
  assert.equal(row[5], 'Secretari');
  assert.equal(row[8], 'No');
});


function loadSupabaseApiContext(mockClient) {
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
    Promise,
    Uint8Array,
    TextEncoder,
    crypto: crypto.webcrypto,
    window: {
      supabase: {
        createClient: () => mockClient
      }
    }
  };
  ctx.module = { exports: {} };
  ctx.exports = ctx.module.exports;
  vm.createContext(ctx);
  const code = fs.readFileSync(path.join(__dirname, '..', 'docs', 'supabase-api.js'), 'utf8');
  vm.runInContext(code, ctx, { filename: 'supabase-api.js' });
  return ctx.module.exports;
}

test('supabase-api.js helpers handle quotas, numbers, derramas, and actiu booleans', () => {
  const sbApi = loadSupabaseApiContext({});
  assert.equal(sbApi.parseEuropeanNumber('1.234,56 EUR'), 1234.56);
  assert.equal(sbApi.parseEuropeanNumber('-85,20'), -85.2);
  assert.equal(sbApi.autoCategorizeMovement('ENERGIA XXI', -120), 'Subministraments · Llum');
  assert.equal(sbApi.autoCategorizeMovement('DERRAMA FACHADA', 300), 'Derrama');
  assert.equal(sbApi.computeDerramaPaymentStatus(300, 300, ''), 'Pagat');
  assert.equal(sbApi.computeDerramaPaymentStatus(300, 100, ''), 'Parcial');
  assert.equal(sbApi.computeDerramaPaymentStatus(300, 0, ''), 'Pendent');
  assert.equal(sbApi.computeDerramaPaymentStatus(300, 0, 'Exempt'), 'Exempt');
  assert.equal(sbApi.normalizeBooleanActiu_(false), false);
  assert.equal(sbApi.normalizeBooleanActiu_('No'), false);
  assert.equal(sbApi.normalizeBooleanActiu_('Sí'), true);
  assert.equal(sbApi.normalizeBooleanActiu_(true), true);
});

test('supabase-api.js updateQuotaColumnBatch accepts value and val without deleting rows', async () => {
  const upserted = [];
  const deleted = [];
  const mockClient = {
    from(table) {
      return {
        upsert(rows) { upserted.push({ table, rows }); return Promise.resolve({ error: null }); },
        delete() {
          return {
            eq() { return this; },
            in(col, vals) { deleted.push({ table, col, vals }); return Promise.resolve({ error: null }); }
          };
        }
      };
    }
  };
  const sbApi = loadSupabaseApiContext(mockClient);
  const res = await sbApi.SUPABASE_ACTIONS.updateQuotaColumnBatch('tok', '26', 4, [
    { pis: '1-1', value: '180' },
    { pis: '1-2', val: '180,50' },
    { pis: '2-1', value: '' }
  ]);
  assert.equal(res.ok, true);
  assert.equal(upserted.length, 1);
  assert.equal(upserted[0].rows.length, 2);
  assert.equal(upserted[0].rows[0].import_eur, 180);
  assert.equal(upserted[0].rows[1].import_eur, 180.5);
  assert.equal(deleted.length, 1);
  assert.deepEqual(Array.from(deleted[0].vals), ['2-1']);
});

test('supabase-api.js updateMyProfile preserves correu and emails when omitted', async () => {
  const updates = [];
  const mockClient = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'u-1', email: 'anna@test.com' } }, error: null })
    },
    from(table) {
      return {
        select() { return this; },
        eq() { return Promise.resolve({ data: [{ pis: '1-1', nom: 'Anna', cognoms: 'Puig', correu: 'anna@test.com', emails: ['anna@test.com'], telefon: '600', rol: 'Veí', idioma: 'ca', actiu: true, auth_user_id: 'u-1', has_password: true }], error: null }); },
        update(data) {
          updates.push({ table, data });
          return { eq: () => Promise.resolve({ error: null }) };
        }
      };
    }
  };
  const sbApi = loadSupabaseApiContext(mockClient);
  await sbApi.SUPABASE_ACTIONS.updateMyProfile('tok', { nom: 'Anna Maria', cognoms: 'Puig', telefon: '699' });
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data.nom, 'Anna Maria');
  assert.equal('correu' in updates[0].data, false);
  assert.equal('emails' in updates[0].data, false);
});

test('supabase-api.js importCaixaBankCsvText returns inserted and duplicates counts', async () => {
  const mockClient = {
    from() {
      return {
        upsert(rows) {
          return {
            select: async () => ({ data: rows.slice(0, 1).map(r => ({ id_hash: r.id_hash })), error: null })
          };
        }
      };
    }
  };
  const sbApi = loadSupabaseApiContext(mockClient);
  const csv = [
    'Titular;IBAN;Periodo;Saldo',
    'Comunitat;ES47;2026;1000',
    'Concepto;Fecha;Importe;Saldo',
    'ENERGIA XXI;05/03/2026;-120,50;879,50',
    'QUOTA 1-1;01/03/2026;180,00;1000,00'
  ].join('\n');
  const res = await sbApi.SUPABASE_ACTIONS.importCaixaBankCsvText('tok', csv);
  assert.equal(res.ok, true);
  assert.equal(res.inserted, 1);
  assert.equal(res.duplicates, 1);
});
