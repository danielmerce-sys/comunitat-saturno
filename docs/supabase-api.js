/**
 * Adaptador Supabase per a Comunitat Saturno (Opció A: 100% GitHub + Supabase, Drive només per a consulta final).
 * Substitueix el backend d'Apps Script mantenint exactament la mateixa interfície callApi(action, ...args).
 */

const SUPABASE_URL = 'https://iapyvnmtuozorceouiyf.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_JB6ZCzeeThGpr2MXBw82jw_9QxRVidZ';

let _sbClient = null;
let _driveDocsCache = null;
let _driveDocsPromise = null;

async function fetchDriveDocs() {
  if (_driveDocsCache && (Date.now() - _driveDocsCache.ts) < 60000) {
    return _driveDocsCache.data;
  }
  if (_driveDocsPromise) return _driveDocsPromise;

  _driveDocsPromise = (async () => {
    try {
      const sb = getSupabase();
      const { data } = await sb.auth.getSession();
      const accessToken = data && data.session && data.session.access_token;
      if (!accessToken) return { convFiles: [], comunicats: [], reglamentFiles: [] };

      const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-drive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ action: 'list' })
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload || !payload.ok) {
        return { convFiles: [], comunicats: [], reglamentFiles: [] };
      }
      const docs = {
        convFiles: Array.isArray(payload.convFiles) ? payload.convFiles : [],
        comunicats: Array.isArray(payload.comunicats) ? payload.comunicats : [],
        reglamentFiles: Array.isArray(payload.reglamentFiles) ? payload.reglamentFiles : []
      };
      _driveDocsCache = { ts: Date.now(), data: docs };
      return docs;
    } catch (err) {
      console.warn('[DriveDocs]', err);
      return { convFiles: [], comunicats: [], reglamentFiles: [] };
    } finally {
      _driveDocsPromise = null;
    }
  })();

  return _driveDocsPromise;
}
function getSupabase() {
  if (_sbClient) return _sbClient;
  if (!window.supabase || !window.supabase.createClient) {
    throw new Error('SUPABASE_SDK_NOT_LOADED');
  }
  _sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return _sbClient;
}

function genShortId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return prefix ? `${prefix}-${hex}` : hex;
}

function isBoardRole(rol) {
  const r = String(rol || '').trim().toLowerCase();
  return ['president', 'presidente', 'presidenta', 'secretari', 'secretario', 'secretaria', 'secretària'].includes(r);
}

async function getCurrentSessionProfile() {
  const sb = getSupabase();
  const { data: authData, error: authErr } = await sb.auth.getUser();
  if (authErr || !authData || !authData.user) throw new Error('SESSION_EXPIRED');
  const user = authData.user;
  const email = String(user.email || '').trim().toLowerCase();

  const { data: owners, error } = await sb
    .from('propietaris')
    .select('*')
    .eq('actiu', true);
  if (error) throw new Error(error.message);

  let owner = (owners || []).find(o => o.auth_user_id === user.id)
    || (owners || []).find(o => Array.isArray(o.emails) && o.emails.includes(email));

  if (!owner) throw new Error('OWNER_NOT_FOUND');

  // Vincular auth_user_id en el primer inici de sessió si encara és nul
  if (!owner.auth_user_id) {
    await sb.from('propietaris').update({ auth_user_id: user.id }).eq('pis', owner.pis);
  }

  return {
    user,
    email,
    pis: owner.pis,
    nom: owner.nom || '',
    cognoms: owner.cognoms || '',
    telefon: owner.telefon || '',
    rol: owner.rol || 'Veí',
    idioma: owner.idioma || 'ca',
    hasPassword: Boolean(owner.has_password),
    isBoard: isBoardRole(owner.rol)
  };
}

function computeQuartersStatus(monthsOrVals) {
  const maxQ = Math.floor((new Date()).getMonth() / 3);
  const quarters = [];
  let paidCount = 0;
  let unpaidToDate = 0;
  for (let q = 0; q < 4; q++) {
    const vals = [0, 1, 2].map(off => {
      const item = Array.isArray(monthsOrVals) ? monthsOrVals[q * 3 + off] : null;
      const raw = (item && typeof item === 'object') ? item.val : item;
      return String(raw !== undefined && raw !== null ? raw : '').trim();
    });
    const firstNonEmpty = vals.find(v => v !== '') || '';
    const paid = firstNonEmpty !== '';
    if (paid) paidCount++;
    else if (q <= maxQ) unpaidToDate++;
    quarters.push({ label: 'T' + (q + 1), paid, val: firstNonEmpty });
  }
  return { quarters, paidCount, unpaidToDate };
}

function openPrintableDocument_(title, htmlBody) {
  const win = window.open('', '_blank', 'width=850,height=950');
  if (!win) {
    showToast('Permet les finestres emergents per generar el PDF.', 'error');
    return false;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="ca">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1f1f1f; max-width: 740px; margin: 40px auto; padding: 0 24px; line-height: 1.55; }
    h1 { font-size: 20px; margin: 16px 0 8px; color: #0b57d0; }
    h2 { font-size: 14px; color: #444746; margin: 0 0 4px; font-weight: 600; }
    h3 { font-size: 15px; margin: 20px 0 8px; border-bottom: 1px solid #e0e2e0; padding-bottom: 4px; }
    .meta { background: #f8fafd; border: 1px solid #e0e2e0; border-radius: 8px; padding: 12px 16px; margin: 14px 0; font-size: 14px; }
    .point { margin: 10px 0; padding-left: 12px; border-left: 3px solid #0b57d0; }
    .no-print { margin-bottom: 20px; padding: 10px 14px; background: #eef4ff; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
    .btn { background: #0b57d0; color: #fff; border: none; padding: 8px 16px; border-radius: 999px; cursor: pointer; font-weight: 500; }
    @media print { .no-print { display: none; } body { margin: 16px auto; } }
  </style>
</head>
<body>
  <div class="no-print">
    <span><strong>Comunitat Saturno</strong> · Document llest per desar en PDF i pujar a Google Drive</span>
    <button class="btn" onclick="window.print()">Imprimir / Desar PDF</button>
  </div>
  ${htmlBody}
</body>
</html>`);
  win.document.close();
  return true;
}

function autoCategorizeMovement(concepto, importe) {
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

function parseEuropeanNumber(raw) {
  if (raw === null || raw === undefined) return 0;
  let s = String(raw).replace(/EUR/gi, '').replace(/\s+/g, '').trim();
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(String(text));
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function computeDerramaPaymentStatus(assignat, pagat, explicit) {
  if (explicit === 'Exempt') return 'Exempt';
  const a = Number(assignat) || 0;
  const p = Number(pagat) || 0;
  if (a <= 0) return 'Exempt';
  if (p >= a) return 'Pagat';
  if (p > 0) return 'Parcial';
  return 'Pendent';
}

const SUPABASE_ACTIONS = {
  async requestPinCode(email) {
    const sb = getSupabase();
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) throw new Error('EMAIL_REQUIRED');
    const { data: allowed, error: rpcErr } = await sb.rpc('check_allowed_email', { target_email: clean });
    if (rpcErr) throw new Error(rpcErr.message);
    if (!allowed) throw new Error('EMAIL_NOT_FOUND');
    const { error } = await sb.auth.signInWithOtp({ email: clean });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async loginWithPin(email, pin, viaOtp) {
    const sb = getSupabase();
    const clean = String(email || '').trim().toLowerCase();
    const code = String(pin || '').trim();
    let data = null;
    let usedOtp = Boolean(viaOtp);

    if (usedOtp) {
      const res = await sb.auth.verifyOtp({ email: clean, token: code, type: 'email' });
      if (res.error) throw new Error(res.error.message);
      data = res.data;
    } else {
      const pwRes = await sb.auth.signInWithPassword({ email: clean, password: code });
      if (pwRes.error) {
        if (/^\d{6}$/.test(code)) {
          const otpRes = await sb.auth.verifyOtp({ email: clean, token: code, type: 'email' });
          if (otpRes.error) throw new Error(otpRes.error.message);
          data = otpRes.data;
          usedOtp = true;
        } else {
          throw new Error(pwRes.error.message);
        }
      } else {
        data = pwRes.data;
      }
    }

    const prof = await getCurrentSessionProfile();
    return { ok: true, token: data.session.access_token, session: prof, loggedInViaOtp: usedOtp };
  },

  async setMyPassword(_token, newPassword) {
    const pw = String(newPassword || '');
    if (pw.length < 6) throw new Error('PASSWORD_TOO_SHORT');
    const sb = getSupabase();
    const prof = await getCurrentSessionProfile();
    const { error: authErr } = await sb.auth.updateUser({ password: pw });
    if (authErr) throw new Error(authErr.message);
    const { error: dbErr } = await sb.from('propietaris').update({ has_password: true }).eq('pis', prof.pis);
    if (dbErr) throw new Error(dbErr.message);
    return { ok: true };
  },

  async logoutSession() {
    await getSupabase().auth.signOut();
    return { ok: true };
  },

  async setUserLanguage(_token, lang) {
    const prof = await getCurrentSessionProfile();
    const clean = lang === 'es' ? 'es' : 'ca';
    const { error } = await getSupabase().from('propietaris').update({ idioma: clean }).eq('pis', prof.pis);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async bootstrapAll(token) {
    const [dashboard, myflat, treasury, meetings, works, services, admin] = await Promise.all([
      SUPABASE_ACTIONS.getDashboardData(token),
      SUPABASE_ACTIONS.getMyProfile(token),
      SUPABASE_ACTIONS.getTreasuryData(token),
      SUPABASE_ACTIONS.getMeetingsData(token),
      SUPABASE_ACTIONS.getWorksData(token),
      SUPABASE_ACTIONS.getServicesData(token),
      SUPABASE_ACTIONS.getAdminData(token).catch(() => null)
    ]);
    return { ok: true, dashboard, myflat, treasury, meetings, works, services, admin };
  },

  async getDashboardData() {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const [{ data: cfgRows }, { data: movs }, { data: temas }, { data: reuns }, { data: servs }, { data: quotes }, { data: derPags }, driveDocs] = await Promise.all([
      sb.from('comunitat_config').select('*'),
      sb.from('moviments_banc').select('*').order('data', { ascending: false }),
      sb.from('temes_pendents').select('*').order('data_alta', { ascending: false }),
      sb.from('reunions').select('*').order('data', { ascending: false }),
      sb.from('serveis_config').select('*'),
      sb.from('quotes_anuals').select('*').eq('any_suffix', String(new Date().getFullYear()).slice(-2)).eq('pis', prof.pis),
      sb.from('derrames_pagaments').select('*').eq('pis', prof.pis),
      fetchDriveDocs()
    ]);

    const cfg = {};
    (cfgRows || []).forEach(r => { cfg[r.key] = r.value; });
    const latestSaldo = (movs && movs[0]) ? Number(movs[0].saldo) : (cfg.saldo_inicial ? Number(cfg.saldo_inicial.amount) : 0);
    let latestYear = '';
    (movs || []).forEach(m => {
      const y = String(m.data || '').slice(0, 4);
      if (y && (!latestYear || y > latestYear)) latestYear = y;
    });
    let yIn = 0; let yOut = 0;
    (movs || []).forEach(m => {
      if (!latestYear || String(m.data || '').startsWith(latestYear)) {
        const v = Number(m.import) || 0;
        if (v >= 0) yIn += v; else yOut += Math.abs(v);
      }
    });

    const months = Array(12).fill(null);
    (quotes || []).forEach(q => { months[q.mes - 1] = { val: q.valor_text || (q.import_eur != null ? String(q.import_eur) : '') }; });
    const qStatus = computeQuartersStatus(months);

    const folders = cfg.drive_folders || {};
    const folderUrl = id => id ? `https://drive.google.com/drive/folders/${id}` : '#';
    const openTopics = (temas || []).filter(t => t.estat === 'Obert');
    const latestReu = (reuns || [])[0] || null;

    const pendingReview = (movs || []).filter(m => String(m.estat_conciliacio || '').toLowerCase().includes('pendent')).length;

    return {
      ok: true,
      community: cfg.community_info || { name: 'Comunitat Saturno' },
      bank: {
        saldo: latestSaldo,
        lastDate: (movs && movs[0]) ? movs[0].data : '',
        pendingReview,
        balance: latestSaldo,
        lastUpdate: (movs && movs[0]) ? movs[0].data : '',
        latestMovements: (movs || []).slice(0, 5).map(m => ({ idHash: m.id_hash, data: m.data, concepte: m.concepte, import: Number(m.import), saldo: Number(m.saldo), categoria: m.categoria }))
      },
      yearSummary: { year: latestYear, incomes: yIn, expenses: yOut, surplus: yIn - yOut },
      saldo: latestSaldo,
      latestMovements: (movs || []).slice(0, 5).map(m => ({ idHash: m.id_hash, data: m.data, concepte: m.concepte, import: Number(m.import), saldo: Number(m.saldo), categoria: m.categoria })),
      openTopicsCount: openTopics.length,
      pendingTopicsCount: openTopics.length,
      topics: (temas || []).map(t => ({ id: t.id, dataAlta: t.data_alta, titol: t.titol, detall: t.detall, proposatPer: t.proposat_per, estat: t.estat, prioritat: t.prioritat })),
      nextMeeting: latestReu,
      latestActa: (reuns || []).find(r => r.estat === 'Acta_Aprovada') || latestReu,
      latestActaDoc: latestReu && latestReu.doc_acta_url ? { name: `${latestReu.data}-Acta`, url: latestReu.doc_acta_url } : null,
      latestConvDoc: latestReu && latestReu.doc_convocatoria_url ? { name: `${latestReu.data}-Convocatòria`, url: latestReu.doc_convocatoria_url } : null,
      comunicats: (driveDocs.comunicats || []).slice(0, 5),
      reglament: (driveDocs.reglamentFiles || [])[0] || null,
      myQuarters: qStatus,
      myPendingDerrames: (derPags || []).filter(d => d.estat !== 'Pagat').length,
      servicesSummary: servs || [],
      driveFolders: {
        root: folderUrl(folders.ROOT),
        banco: folderUrl(folders.BANCO),
        actes: folderUrl(folders.CONVOCATORIES_ACTES),
        certificats: folderUrl(folders.CERTIFICATS),
        comunicats: folderUrl(folders.COMUNICATS),
        reglament: folderUrl(folders.REGLAMENT),
        reformes: folderUrl(folders.REFORMES),
        asseguranca: folderUrl(folders.ASSEGURANCA),
        neteja: folderUrl(folders.NETEJA),
        taxes: folderUrl(folders.TAXES)
      }
    };
  },

  async getMyProfile() {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const [{ data: owner }, { data: resList }, { data: quotes }, { data: derPags }, { data: derrames }] = await Promise.all([
      sb.from('propietaris').select('*').eq('pis', prof.pis).single(),
      sb.from('residents').select('*').eq('pis', prof.pis).order('id'),
      sb.from('quotes_anuals').select('*').eq('pis', prof.pis).eq('any_suffix', String(new Date().getFullYear()).slice(-2)),
      sb.from('derrames_pagaments').select('*').eq('pis', prof.pis),
      sb.from('derrames').select('*')
    ]);
    const months = Array(12).fill('');
    (quotes || []).forEach(q => { months[q.mes - 1] = q.valor_text || (q.import_eur != null ? String(q.import_eur) : ''); });
    const dMap = {};
    (derrames || []).forEach(d => { dMap[d.id_derrama] = d; });

    const mappedRes = (resList || []).map(r => ({ id: r.id, rowNumber: r.id, pis: r.pis, nom: r.nom, cognoms: r.cognoms, correu: r.correu, telefon: r.telefon }));
    return {
      ok: true,
      owner: { pis: owner.pis, nom: owner.nom, cognoms: owner.cognoms, correu: owner.correu, telefon: owner.telefon, rol: owner.rol, idioma: owner.idioma },
      resident: mappedRes[0] || null,
      residents: mappedRes,
      quarters: computeQuartersStatus(months),
      derrames: (derPags || []).map(p => ({ ...p, titol: dMap[p.id_derrama]?.titol || p.id_derrama, dataLimit: dMap[p.id_derrama]?.data_limit || '' }))
    };
  },

  async updateMyProfile(_token, payload) {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const cleanEmail = String(payload.correu || '').trim().toLowerCase();
    const emails = cleanEmail ? cleanEmail.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean) : [];
    const { error } = await sb.from('propietaris').update({
      nom: payload.nom ?? prof.nom,
      cognoms: payload.cognoms ?? prof.cognoms,
      correu: cleanEmail,
      emails,
      telefon: payload.telefon ?? prof.telefon
    }).eq('pis', prof.pis);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async saveMyResident(_token, payload) {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const id = payload.id || payload.rowNumber;
    if (payload.delete && id) {
      const { error } = await sb.from('residents').delete().eq('id', id).eq('pis', prof.pis);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    if (id) {
      const { error } = await sb.from('residents').update({
        nom: payload.nom || '',
        cognoms: payload.cognoms || '',
        correu: String(payload.correu || '').trim().toLowerCase(),
        telefon: payload.telefon || ''
      }).eq('id', id).eq('pis', prof.pis);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from('residents').insert({
        pis: prof.pis,
        nom: payload.nom || '',
        cognoms: payload.cognoms || '',
        correu: String(payload.correu || '').trim().toLowerCase(),
        telefon: payload.telefon || ''
      });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  },

  async createCorrentPagamentCertificat() {
    const data = await SUPABASE_ACTIONS.getMyProfile();
    const today = new Date().toLocaleDateString('ca-ES');
    const fullName = `${data.owner.nom} ${data.owner.cognoms}`.trim();
    const alCorrent = data.quarters.unpaidToDate === 0 && data.derrames.every(d => d.estat === 'Pagat');
    openPrintableDocument_(`Certificat_${data.owner.pis}`, `
      <h2>Comunitat Saturno · Camí Nou, 14 · Caldes d'Estrac · CIF H59118687</h2>
      <h1>CERTIFICAT D'ESTAT DE PAGAMENTS</h1>
      <div class="meta">
        <strong>Propietari/ària:</strong> ${escapeHtml(fullName)}<br>
        <strong>Habitatge / Pis:</strong> ${escapeHtml(data.owner.pis)}<br>
        <strong>Data d'emissió:</strong> ${escapeHtml(today)}
      </div>
      <p>La Junta de Propietaris de la Comunitat Saturno certifica que, segons les dades registrades al portal comunitari a data ${escapeHtml(today)}, el pis <strong>${escapeHtml(data.owner.pis)}</strong> es troba <strong>${alCorrent ? 'AL CORRENT DE PAGAMENT' : 'AMB QUOTES O DERRAMES PENDENTS'}</strong>.</p>
      <p>Quotes pagades aquest any: ${data.quarters.paidCount} / 4 trimestres.</p>
      <p style="margin-top:40px;">Signat: Presidència / Secretaria de la Comunitat Saturno</p>
    `);
    return { ok: true, printable: true };
  },

  async getTreasuryData(_token, yearSuffix) {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const curYr = String(new Date().getFullYear()).slice(-2);
    const yr = String(yearSuffix || curYr).trim();

    const [{ data: movs }, { data: owners }, { data: quotes }, { data: ders }, { data: derPags }, { data: allYears }] = await Promise.all([
      sb.from('moviments_banc').select('*').order('data', { ascending: false }),
      sb.from('propietaris').select('pis,nom,cognoms').order('id'),
      sb.from('quotes_anuals').select('*').eq('any_suffix', yr),
      sb.from('derrames').select('*').order('data_creacio', { ascending: false }),
      sb.from('derrames_pagaments').select('*'),
      sb.from('quotes_anuals').select('any_suffix')
    ]);

    const availableYears = Array.from(new Set([curYr, ...(allYears || []).map(x => x.any_suffix)])).sort((a, b) => b.localeCompare(a));
    const qByPis = {};
    (quotes || []).forEach(q => {
      if (!qByPis[q.pis]) qByPis[q.pis] = {};
      qByPis[q.pis][q.mes] = q;
    });

    const quotas = (owners || []).map((o, idx) => {
      const mMap = qByPis[o.pis] || {};
      const months = [];
      let total = 0;
      for (let m = 1; m <= 12; m++) {
        const cell = mMap[m];
        const val = cell ? (cell.valor_text || (cell.import_eur != null ? String(cell.import_eur) : '')) : '';
        if (cell && cell.import_eur != null) total += Number(cell.import_eur);
        months.push({ colIndex: m + 3, val });
      }
      const qStats = computeQuartersStatus(months);
      return {
        rowNumber: idx + 1,
        pis: o.pis,
        nom: `${o.nom} ${o.cognoms}`.trim(),
        months,
        total,
        quarters: qStats.quarters,
        paidCount: qStats.paidCount,
        unpaidToDate: qStats.unpaidToDate
      };
    });

    let totalCollected = 0; let paidFlats = 0; let pendingQuotas = 0;
    quotas.forEach(q => {
      totalCollected += Number(q.total) || 0;
      if (q.paidCount === 4) paidFlats++;
      pendingQuotas += (4 - q.paidCount);
    });
    const quotasSummary = {
      totalCollected: Math.round(totalCollected * 100) / 100,
      paidFlats,
      totalFlats: quotas.length,
      pendingQuotas
    };

    const pagByDer = {};
    (derPags || []).forEach(p => {
      if (!pagByDer[p.id_derrama]) pagByDer[p.id_derrama] = [];
      const assignat = Number(p.import_assignat) || 0;
      const pagat = Number(p.import_pagat) || 0;
      pagByDer[p.id_derrama].push({
        idDerrama: p.id_derrama,
        pis: p.pis,
        nom: p.nom,
        importAssignat: assignat,
        importPagat: pagat,
        importPendent: Math.max(0, Math.round((assignat - pagat) * 100) / 100),
        dataPagament: p.data_pagament || '',
        estat: computeDerramaPaymentStatus(assignat, pagat, p.estat),
        idMovimentBanc: p.id_moviment_banc || '',
        notes: p.notes || ''
      });
    });

    const derramesList = (ders || []).map(d => {
      const pagaments = pagByDer[d.id_derrama] || [];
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
        idDerrama: d.id_derrama,
        titol: d.titol,
        descripcio: d.descripcio,
        any: d.any_num,
        importTotal: Number(d.import_total) || Math.round(totalAssignat * 100) / 100,
        importPerPis: Number(d.import_per_pis) || 0,
        dataLimit: d.data_limit || '',
        estat: d.estat,
        idObra: d.id_obra || '',
        idPuntActa: d.id_punt_acta || '',
        dataCreacio: d.data_creacio || '',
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

    const orderRank = { Activa: 0, Planificada: 1, Tancada: 2 };
    derramesList.sort((a, b) => {
      const ra = orderRank[a.estat] !== undefined ? orderRank[a.estat] : 9;
      const rb = orderRank[b.estat] !== undefined ? orderRank[b.estat] : 9;
      if (ra !== rb) return ra - rb;
      return String(b.dataLimit || b.dataCreacio || '').localeCompare(String(a.dataLimit || a.dataCreacio || ''));
    });

    const pendingReview = (movs || []).filter(m => String(m.estat_conciliacio || '').toLowerCase().includes('pendent')).length;
    const latestMov = (movs && movs[0]) ? movs[0] : null;

    return {
      ok: true,
      isBoard: prof.isBoard,
      bank: {
        saldo: latestMov ? Number(latestMov.saldo) || 0 : 0,
        lastDate: latestMov ? latestMov.data : '',
        pendingReview
      },
      quotaYear: yr,
      yearSuffix: yr,
      availableQuotaYears: availableYears,
      availableYears,
      movements: (movs || []).map(m => ({
        idHash: m.id_hash,
        data: m.data,
        concepte: m.concepte,
        import: Number(m.import),
        saldo: Number(m.saldo),
        tipus: m.tipus,
        categoria: m.categoria,
        estat: m.estat_conciliacio,
        referencia: m.referencia_pis_factura || ''
      })),
      quotas,
      quotasSummary,
      bancoFiles: [],
      taxesFiles: [],
      derrames: derramesList
    };
  },

  async updateQuotaCell(_token, yr, _rowNumber, colIndex, val, pis) {
    const sb = getSupabase();
    const mes = Number(colIndex) - 3;
    const raw = String(val ?? '').trim();
    if (!raw) {
      await sb.from('quotes_anuals').delete().eq('any_suffix', yr).eq('pis', pis).eq('mes', mes);
      return { ok: true };
    }
    const num = parseFloat(raw.replace(',', '.'));
    const { error } = await sb.from('quotes_anuals').upsert({
      any_suffix: String(yr),
      pis,
      mes,
      import_eur: isNaN(num) ? null : num,
      valor_text: raw
    }, { onConflict: 'any_suffix,pis,mes' });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async updateQuotaColumnBatch(_token, yr, colIndex, entries) {
    for (const e of (entries || [])) {
      await SUPABASE_ACTIONS.updateQuotaCell(_token, yr, e.rowNumber, colIndex, e.val, e.pis);
    }
    return { ok: true };
  },

  async createQuotaYearSheet() {
    return { ok: true }; // En Supabase les anualitats són dinàmiques sense crear pestanyes
  },

  async importCaixaBankCsvText(_token, csvText) {
    const sb = getSupabase();
    const clean = String(csvText || '').replace(/^\uFEFF/, '');
    const lines = clean.split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 4) throw new Error('El fitxer CSV no té prou files o no té el format de CaixaBankNow.');
    let startIdx = 2;
    for (let i = 0; i < Math.min(lines.length, 6); i++) {
      const low = lines[i].toLowerCase();
      if (low.includes('concepto') && low.includes('fecha') && low.includes('importe')) {
        startIdx = i + 1;
        break;
      }
    }
    const rows = [];
    for (let i = startIdx; i < lines.length; i++) {
      const cols = lines[i].split(';');
      if (cols.length < 4) continue;
      const concepte = (cols[0] || '').trim();
      const fechaRaw = (cols[1] || '').trim();
      const dmy = fechaRaw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      const dataIso = dmy ? `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}` : fechaRaw;
      const imp = parseEuropeanNumber(cols[2]);
      const sal = parseEuropeanNumber(cols[3]);
      if (!concepte || !dataIso) continue;
      const idHash = await sha256Hex(`${dataIso}|${concepte}|${imp}|${sal}`);
      rows.push({
        id_hash: idHash,
        data: dataIso,
        concepte,
        import: imp,
        saldo: sal,
        tipus: imp >= 0 ? 'Ingrés' : 'Despesa',
        categoria: autoCategorizeMovement(concepte, imp),
        estat_conciliacio: 'Pendent de revisar',
        referencia_pis_factura: ''
      });
    }
    if (rows.length === 0) return { ok: true, inserted: 0 };
    const { data, error } = await sb.from('moviments_banc').upsert(rows, { onConflict: 'id_hash', ignoreDuplicates: true }).select('id_hash');
    if (error) throw new Error(error.message);
    return { ok: true, inserted: (data || []).length };
  },

  async processPendingBankFolder() {
    throw new Error('En la versió Supabase, puja el fitxer CSV directament amb el botó "Importar CSV".');
  },

  async updateBankMovement(_token, idHash, categoria, estat, referencia, linkDerrama) {
    const sb = getSupabase();
    const { error } = await sb.from('moviments_banc').update({
      categoria,
      estat_conciliacio: estat,
      referencia_pis_factura: referencia || ''
    }).eq('id_hash', idHash);
    if (error) throw new Error(error.message);

    if (linkDerrama && linkDerrama.idDerrama && linkDerrama.pis) {
      const [{ data: mov }, { data: cur }] = await Promise.all([
        sb.from('moviments_banc').select('import,data').eq('id_hash', idHash).maybeSingle(),
        sb.from('derrames_pagaments').select('import_assignat,import_pagat,id_moviment_banc').eq('id_derrama', linkDerrama.idDerrama).eq('pis', linkDerrama.pis).maybeSingle()
      ]);
      if (mov && cur && cur.id_moviment_banc !== idHash) {
        const assignat = Number(cur.import_assignat) || 0;
        const prevPagat = Number(cur.import_pagat) || 0;
        const addAmt = Math.max(0, Number(mov.import) || 0);
        const newPagat = Math.round((prevPagat + addAmt) * 100) / 100;
        const newEstat = computeDerramaPaymentStatus(assignat, newPagat, '');
        const { error: dErr } = await sb.from('derrames_pagaments').update({
          import_pagat: newPagat,
          data_pagament: mov.data || new Date().toISOString().slice(0, 10),
          estat: newEstat,
          id_moviment_banc: idHash
        }).eq('id_derrama', linkDerrama.idDerrama).eq('pis', linkDerrama.pis);
        if (dErr) throw new Error(dErr.message);
      }
    }
    return { ok: true };
  },

  async saveDerrama(_token, payload) {
    const sb = getSupabase();
    const id = payload.idDerrama || genShortId('DER');
    const isNew = !payload.idDerrama;
    const perPis = Number(payload.importPerPis) || 0;
    const { error } = await sb.from('derrames').upsert({
      id_derrama: id,
      titol: payload.titol,
      descripcio: payload.descripcio || '',
      any_num: Number(payload.any) || new Date().getFullYear(),
      import_total: Number(payload.importTotal) || 0,
      import_per_pis: perPis,
      data_limit: payload.dataLimit || null,
      estat: payload.estat || 'Planificada',
      id_obra: payload.idObra || '',
      id_punt_acta: payload.idPuntActa || ''
    }, { onConflict: 'id_derrama' });
    if (error) throw new Error(error.message);

    if (isNew) {
      const { data: owners, error: oErr } = await sb.from('propietaris').select('pis,nom,cognoms').eq('actiu', true).order('id');
      if (oErr) throw new Error(oErr.message);
      const pags = (owners || []).map(o => ({
        id_derrama: id,
        pis: o.pis,
        nom: `${o.nom} ${o.cognoms}`.trim(),
        import_assignat: perPis,
        import_pagat: 0,
        estat: perPis <= 0 ? 'Exempt' : 'Pendent'
      }));
      if (pags.length > 0) {
        const { error: pErr } = await sb.from('derrames_pagaments').insert(pags);
        if (pErr) throw new Error(pErr.message);
      }
    } else if (payload.updatePendingAmounts && perPis >= 0) {
      const { error: uErr } = await sb.from('derrames_pagaments')
        .update({ import_assignat: perPis })
        .eq('id_derrama', id)
        .eq('estat', 'Pendent');
      if (uErr) throw new Error(uErr.message);
    }
    return { ok: true, idDerrama: id };
  },

  async deleteDerrama(_token, idDerrama) {
    const { error } = await getSupabase().from('derrames').delete().eq('id_derrama', idDerrama);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async updateDerramaPayment(_token, payload) {
    const sb = getSupabase();
    const { data: cur, error: fetchErr } = await sb.from('derrames_pagaments')
      .select('import_assignat,import_pagat,data_pagament,id_moviment_banc,notes')
      .eq('id_derrama', payload.idDerrama)
      .eq('pis', payload.pis)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);

    const assignat = payload.importAssignat !== undefined ? (Number(payload.importAssignat) || 0) : (Number(cur?.import_assignat) || 0);
    const pagat = payload.importPagat !== undefined ? (Number(payload.importPagat) || 0) : (Number(cur?.import_pagat) || 0);
    const estat = computeDerramaPaymentStatus(assignat, pagat, payload.estat === 'Exempt' ? 'Exempt' : '');
    const dataPag = payload.dataPagament !== undefined
      ? (payload.dataPagament || null)
      : (pagat > 0 ? (cur?.data_pagament || new Date().toISOString().slice(0, 10)) : null);
    const idMov = payload.idMovimentBanc !== undefined ? (payload.idMovimentBanc || null) : (cur?.id_moviment_banc || null);
    const notes = payload.notes !== undefined ? (payload.notes || '') : (cur?.notes || '');

    const { error } = await sb.from('derrames_pagaments').update({
      import_assignat: assignat,
      import_pagat: pagat,
      data_pagament: dataPag,
      estat,
      id_moviment_banc: idMov,
      notes
    }).eq('id_derrama', payload.idDerrama).eq('pis', payload.pis);
    if (error) throw new Error(error.message);
    return { ok: true, estat };
  },

  async updateDerramaPaymentsBatch(_token, idDerrama, entries) {
    for (const e of (entries || [])) {
      await SUPABASE_ACTIONS.updateDerramaPayment(_token, { ...e, idDerrama });
    }
    return { ok: true };
  },

  async getMeetingsData() {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const [{ data: reuns }, { data: punts }, { data: temas }, { data: docs }, driveDocs] = await Promise.all([
      sb.from('reunions').select('*').order('ordre', { ascending: true }).order('data', { ascending: false }),
      sb.from('punts_reunio').select('*').order('ordre', { ascending: true }),
      sb.from('temes_pendents').select('*').order('data_alta', { ascending: false }),
      sb.from('actuacions_documents').select('*').order('data_alta', { ascending: false }),
      fetchDriveDocs()
    ]);

    const puntsByReu = {};
    (punts || []).forEach(p => {
      if (!puntsByReu[p.id_reunio]) puntsByReu[p.id_reunio] = [];
      puntsByReu[p.id_reunio].push({
        idPunt: p.id_punt,
        idReunio: p.id_reunio,
        ordre: p.ordre,
        titol: p.titol,
        descripcio: p.descripcio,
        origenTemaId: p.origen_tema_id,
        decisio: p.decisio_junta,
        detallAcord: p.detall_acord,
        requereixActuacio: p.requereix_actuacio,
        estatExecucio: p.estat_execucio,
        responsable: p.responsable,
        dataLimit: p.data_limit || '',
        dataCompliment: p.data_compliment || '',
        idActuacioObra: p.id_actuacio_obra,
        notesSeguiment: p.notes_seguiment
      });
    });

    const totalAct = (punts || []).filter(p => p.requereix_actuacio).length;
    const doneAct = (punts || []).filter(p => p.requereix_actuacio && p.estat_execucio === 'Fet').length;

    const sortDescByName = (a, b) => String(b.name || '').localeCompare(String(a.name || ''));
    const convFiles = driveDocs.convFiles || [];
    const convocatories = convFiles.filter(f => String(f.name || '').toLowerCase().includes('convocat')).sort(sortDescByName);
    const actes = convFiles.filter(f => String(f.name || '').toLowerCase().includes('acta')).sort(sortDescByName);
    const altresDocs = convFiles
      .filter(f => !String(f.name || '').toLowerCase().includes('convocat') && !String(f.name || '').toLowerCase().includes('acta'))
      .concat(driveDocs.reglamentFiles || []);

    (reuns || []).forEach(r => {
      if (r.doc_convocatoria_url && !convocatories.some(f => (r.doc_convocatoria_id && f.id === r.doc_convocatoria_id) || f.url === r.doc_convocatoria_url)) {
        convocatories.push({
          id: r.doc_convocatoria_id || `conv_${r.id_reunio}`,
          name: `${r.data}-Convocatòria (${r.tipus || 'Ordinària'})`,
          url: r.doc_convocatoria_url
        });
      }
      if (r.doc_acta_url && !actes.some(f => (r.doc_acta_id && f.id === r.doc_acta_id) || f.url === r.doc_acta_url)) {
        actes.push({
          id: r.doc_acta_id || `acta_${r.id_reunio}`,
          name: `${r.data}-Acta (${r.tipus || 'Ordinària'})`,
          url: r.doc_acta_url
        });
      }
    });

    return {
      ok: true,
      isBoard: prof.isBoard,
      reunions: (reuns || []).map(r => ({
        idReunio: r.id_reunio,
        tipus: r.tipus,
        data: r.data,
        hora: r.hora,
        lloc: r.lloc,
        estat: r.estat,
        assistents: r.assistents,
        docConvocatoriaId: r.doc_convocatoria_id,
        docConvocatoriaUrl: r.doc_convocatoria_url,
        docActaId: r.doc_acta_id,
        docActaUrl: r.doc_acta_url,
        observacions: r.observacions,
        punts: puntsByReu[r.id_reunio] || []
      })),
      topics: (temas || []).map(t => ({
        id: t.id,
        dataAlta: t.data_alta,
        titol: t.titol,
        detall: t.detall,
        proposatPer: t.proposat_per,
        estat: t.estat,
        prioritat: t.prioritat
      })),
      globalCompliance: {
        total: totalAct,
        done: doneAct,
        pending: totalAct - doneAct,
        pct: totalAct > 0 ? Math.round((doneAct / totalAct) * 100) : 100
      },
      actes,
      convocatories,
      altresDocs,
      comunicats: driveDocs.comunicats || [],
      documents: (docs || []).map(d => ({
        idRelacio: d.id_relacio,
        tipusEntitat: d.tipus_entitat,
        idEntitat: d.id_entitat,
        tipusDoc: d.tipus_doc,
        nomDoc: d.nom_doc,
        driveFileId: d.drive_file_id,
        url: d.url,
        idMovimentBanc: d.id_moviment_banc,
        dataAlta: d.data_alta,
        pujatPer: d.pujat_per
      }))
    };
  },

  async saveMeeting(_token, payload) {
    const id = payload.idReunio || `REU-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const { error } = await getSupabase().from('reunions').upsert({
      id_reunio: id,
      tipus: payload.tipus || 'Ordinària',
      data: payload.data,
      hora: payload.hora || '',
      lloc: payload.lloc || 'Comunitat Saturno',
      estat: payload.estat || 'Esborrany',
      assistents: payload.assistents || '',
      doc_convocatoria_url: payload.docConvocatoriaUrl || '',
      doc_acta_url: payload.docActaUrl || '',
      observacions: payload.observacions || ''
    }, { onConflict: 'id_reunio' });
    if (error) throw new Error(error.message);
    return { ok: true, idReunio: id };
  },

  async saveMeetingPoint(_token, payload) {
    const id = payload.idPunt || genShortId('P');
    const { error } = await getSupabase().from('punts_reunio').upsert({
      id_punt: id,
      id_reunio: payload.idReunio,
      ordre: Number(payload.ordre) || 1,
      titol: payload.titol,
      descripcio: payload.descripcio || '',
      origen_tema_id: payload.origenTemaId || '',
      decisio_junta: payload.decisio || 'Pendent',
      detall_acord: payload.detallAcord || '',
      requereix_actuacio: Boolean(payload.requereixActuacio),
      estat_execucio: payload.estatExecucio || 'N/A',
      responsable: payload.responsable || '',
      data_limit: payload.dataLimit || null,
      data_compliment: payload.dataCompliment || null,
      id_actuacio_obra: payload.idActuacioObra || '',
      notes_seguiment: payload.notesSeguiment || ''
    }, { onConflict: 'id_punt' });
    if (error) throw new Error(error.message);
    return { ok: true, idPunt: id };
  },

  async deleteMeetingPoint(_token, idPunt) {
    const { error } = await getSupabase().from('punts_reunio').delete().eq('id_punt', idPunt);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async updatePointDecisionsBatch(_token, decisions) {
    for (const d of (decisions || [])) {
      await getSupabase().from('punts_reunio').update({
        decisio_junta: d.decisio,
        detall_acord: d.detallAcord || '',
        requereix_actuacio: Boolean(d.requereixActuacio),
        estat_execucio: d.estatExecucio || 'No fet'
      }).eq('id_punt', d.idPunt);
    }
    return { ok: true };
  },

  async generateConvocatoriaFromMeeting(_token, idReunio) {
    const data = await SUPABASE_ACTIONS.getMeetingsData();
    const m = data.reunions.find(r => r.idReunio === idReunio);
    if (!m) throw new Error('Reunió no trobada.');
    const puntsHtml = (m.punts || []).map((p, i) => `<div class="point"><strong>${p.ordre || (i + 1)}. ${escapeHtml(p.titol)}</strong>${p.descripcio ? `<p>${escapeHtml(p.descripcio)}</p>` : ''}</div>`).join('');
    openPrintableDocument_(`${m.data}-Convocatoria`, `
      <h2>Comunitat Saturno · Camí Nou, 14 · Caldes d'Estrac</h2>
      <h1>CONVOCATÒRIA DE REUNIÓ ${escapeHtml((m.tipus || 'ORDINÀRIA').toUpperCase())}</h1>
      <div class="meta">Data: <strong>${escapeHtml(m.data)}</strong> · Hora: <strong>${escapeHtml(m.hora || '19:00h')}</strong> · Lloc: <strong>${escapeHtml(m.lloc)}</strong></div>
      <h3>Ordre del dia</h3>
      ${puntsHtml || '<p>Sense punts definits.</p>'}
    `);
    await getSupabase().from('reunions').update({ estat: 'Convocada' }).eq('id_reunio', idReunio);
    return { ok: true, printable: true };
  },

  async transferConvocatoriaToActa(_token, payload) {
    const { error } = await getSupabase().from('reunions').update({
      estat: 'Acta_Esborrany',
      assistents: payload.assistents || ''
    }).eq('id_reunio', payload.idReunio);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async approveActa(_token, idReunio) {
    const data = await SUPABASE_ACTIONS.getMeetingsData();
    const m = data.reunions.find(r => r.idReunio === idReunio);
    if (m) {
      const puntsHtml = (m.punts || []).map((p, i) => `<div class="point"><strong>${p.ordre || (i + 1)}. ${escapeHtml(p.titol)}</strong> [${escapeHtml(p.decisio)}]<p>${escapeHtml(p.descripcio)}</p>${p.detallAcord ? `<p><em>Acord: ${escapeHtml(p.detallAcord)}</em></p>` : ''}</div>`).join('');
      openPrintableDocument_(`${m.data}-Acta`, `
        <h2>Comunitat Saturno · Camí Nou, 14 · Caldes d'Estrac</h2>
        <h1>ACTA DE REUNIÓ ${escapeHtml((m.tipus || 'ORDINÀRIA').toUpperCase())}</h1>
        <div class="meta">Data: <strong>${escapeHtml(m.data)}</strong> · Assistents: <strong>${escapeHtml(m.assistents || '—')}</strong></div>
        <h3>Punts i acords</h3>
        ${puntsHtml}
      `);
    }
    const { error } = await getSupabase().from('reunions').update({ estat: 'Acta_Aprovada' }).eq('id_reunio', idReunio);
    if (error) throw new Error(error.message);
    return { ok: true, printable: true };
  },

  async updatePointExecution(_token, payload) {
    const update = { estat_execucio: payload.estatExecucio };
    if (payload.estatExecucio === 'Fet') update.data_compliment = new Date().toISOString().slice(0, 10);
    const { error } = await getSupabase().from('punts_reunio').update(update).eq('id_punt', payload.idPunt);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async linkDocumentToEntity(_token, payload) {
    const prof = await getCurrentSessionProfile();
    const id = genShortId('DOC');
    const { error } = await getSupabase().from('actuacions_documents').insert({
      id_relacio: id,
      tipus_entitat: payload.tipusEntitat,
      id_entitat: payload.idEntitat,
      tipus_doc: payload.tipusDoc || 'Altre',
      nom_doc: payload.nomDoc,
      drive_file_id: payload.driveFileId || '',
      url: payload.url || '',
      id_moviment_banc: payload.idMovimentBanc || null,
      pujat_per: `${prof.pis} (${prof.nom})`
    });
    if (error) throw new Error(error.message);
    return { ok: true, idRelacio: id };
  },

  async deleteEntityDocument(_token, idRelacio) {
    const { error } = await getSupabase().from('actuacions_documents').delete().eq('id_relacio', idRelacio);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async importActaFromDriveDoc() {
    throw new Error('En la versió Supabase, crea la reunió directament al portal i enllaça el document final de Drive.');
  },

  async deleteMeeting(_token, idReunio) {
    const { error } = await getSupabase().from('reunions').delete().eq('id_reunio', idReunio);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async saveMeetingsOrder(_token, order) {
    for (let i = 0; i < (order || []).length; i++) {
      await getSupabase().from('reunions').update({ ordre: i + 1 }).eq('id_reunio', order[i]);
    }
    return { ok: true };
  },

  async savePendingTopic(_token, payload) {
    const prof = await getCurrentSessionProfile();
    const id = payload.id || genShortId('T');
    const { error } = await getSupabase().from('temes_pendents').upsert({
      id,
      titol: payload.titol,
      detall: payload.detall || '',
      proposat_per: payload.proposatPer || `${prof.pis} (${prof.nom})`,
      estat: payload.estat || 'Obert',
      prioritat: payload.prioritat || 'Mitjana'
    }, { onConflict: 'id' });
    if (error) throw new Error(error.message);
    return { ok: true, id };
  },

  async deletePendingTopic(_token, id) {
    const { error } = await getSupabase().from('temes_pendents').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async createConvocatoriaDoc(_token, payload) {
    openPrintableDocument_('Convocatòria', `<h1>CONVOCATÒRIA</h1><pre>${escapeHtml(JSON.stringify(payload, null, 2))}</pre>`);
    return { ok: true, printable: true };
  },

  async createActaDoc(_token, payload) {
    openPrintableDocument_('Acta', `<h1>ACTA</h1><pre>${escapeHtml(JSON.stringify(payload, null, 2))}</pre>`);
    return { ok: true, printable: true };
  },

  async getWorksData() {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const [{ data, error }, { data: docs }, { data: reuns }] = await Promise.all([
      sb.from('reformes_incidencies').select('*').order('data_actualitzacio', { ascending: false }),
      sb.from('actuacions_documents').select('*').eq('tipus_entitat', 'Obra_Reforma'),
      sb.from('reunions').select('*').order('data', { ascending: false }).limit(1)
    ]);
    if (error) throw new Error(error.message);
    return {
      ok: true,
      isBoard: prof.isBoard,
      documents: (docs || []).map(d => ({ idRelacio: d.id_relacio, tipusEntitat: d.tipus_entitat, idEntitat: d.id_entitat, tipusDoc: d.tipus_doc, nomDoc: d.nom_doc, url: d.url })),
      currentActa: (reuns && reuns[0]) ? { idReunio: reuns[0].id_reunio, tipus: reuns[0].tipus, data: reuns[0].data, docActaUrl: reuns[0].doc_acta_url, punts: [] } : null,
      works: (data || []).map(w => ({
        id: w.id,
        any: w.any_num,
        titol: w.titol,
        descripcio: w.descripcio,
        proveidor: w.proveidor,
        pressupost: Number(w.pressupost_eur),
        importFinal: Number(w.import_final_eur),
        estat: w.estat,
        enllacDrive: w.enllac_drive,
        dataActualitzacio: w.data_actualitzacio
      }))
    };
  },

  async saveWorkItem(_token, payload) {
    const id = payload.id || genShortId('OBR');
    const { error } = await getSupabase().from('reformes_incidencies').upsert({
      id,
      any_num: Number(payload.any) || new Date().getFullYear(),
      titol: payload.titol,
      descripcio: payload.descripcio || '',
      proveidor: payload.proveidor || '',
      pressupost_eur: Number(payload.pressupost) || 0,
      import_final_eur: Number(payload.importFinal) || 0,
      estat: payload.estat || 'Pendent',
      enllac_drive: payload.enllacDrive || '',
      data_actualitzacio: new Date().toISOString().slice(0, 10)
    }, { onConflict: 'id' });
    if (error) throw new Error(error.message);
    return { ok: true, id };
  },

  async deleteWorkItem(_token, id) {
    const { error } = await getSupabase().from('reformes_incidencies').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async createWorkFromPoint(_token, { idPunt }) {
    const { data: p, error } = await getSupabase().from('punts_reunio').select('*').eq('id_punt', idPunt).single();
    if (error || !p) throw new Error('Punt no trobat.');
    const res = await SUPABASE_ACTIONS.saveWorkItem(_token, {
      titol: p.titol,
      descripcio: p.detall_acord || p.descripcio || '',
      estat: 'Aprovat'
    });
    await getSupabase().from('punts_reunio').update({ id_actuacio_obra: res.id }).eq('id_punt', idPunt);
    return res;
  },

  async getServicesData() {
    const prof = await getCurrentSessionProfile();
    const sb = getSupabase();
    const [{ data: cfg }, { data: provs }, { data: dashCfg }] = await Promise.all([
      sb.from('serveis_config').select('*').order('ordre'),
      sb.from('proveidors').select('*').order('ordre'),
      sb.from('comunitat_config').select('value').eq('key', 'services_dashboard').maybeSingle()
    ]);
    return {
      ok: true,
      isBoard: prof.isBoard,
      configItems: (cfg || []).map(r => ({ rowNumber: r.id, seccio: r.seccio, clau: r.clau, valor: r.valor, notes: r.notes })),
      dashboardSections: (dashCfg && Array.isArray(dashCfg.value)) ? dashCfg.value : [],
      hasCustomOrder: true,
      assegurancaFiles: [],
      providers: provs || []
    };
  },

  async updateServiceConfigRow(_token, rowNumber, valor, notes, seccio, clau, isDelete) {
    const sb = getSupabase();
    if (isDelete && rowNumber) {
      const { error } = await sb.from('serveis_config').delete().eq('id', rowNumber);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const { error } = await sb.from('serveis_config').upsert({
      ...(rowNumber ? { id: rowNumber } : {}),
      seccio,
      clau,
      valor: valor || '',
      notes: notes || ''
    }, { onConflict: 'seccio,clau' });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async saveProviderRow(_token, data) {
    const sb = getSupabase();
    if (data.deleteSection && data.seccio) {
      const { error } = await sb.from('serveis_config').delete().eq('seccio', data.seccio);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const { error } = await sb.from('proveidors').insert({
      servei: data.servei || data.seccio || 'Servei',
      nom: data.nom || '',
      telefon: data.telefon || '',
      notes: data.notes || ''
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async saveServicesOrder(_token, order) {
    for (let i = 0; i < (order || []).length; i++) {
      await getSupabase().from('serveis_config').update({ ordre: (i + 1) * 10 }).eq('seccio', order[i]);
    }
    return { ok: true };
  },

  async saveServicesDashboard(_token, next) {
    const { error } = await getSupabase().from('comunitat_config').upsert({
      key: 'services_dashboard',
      value: next
    }, { onConflict: 'key' });
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async getAdminData() {
    const prof = await getCurrentSessionProfile();
    if (!prof.isBoard) throw new Error('FORBIDDEN');
    const { data, error } = await getSupabase().from('propietaris').select('*').order('id');
    if (error) throw new Error(error.message);
    return {
      ok: true,
      isBoard: prof.isBoard,
      driveUrl: 'https://drive.google.com/drive/folders/1aNbIq5J6AhPfRn5BVHL7ybrXSU9m5heF',
      owners: (data || []).map(o => ({
        rowNumber: o.id,
        pis: o.pis,
        nom: o.nom,
        cognoms: o.cognoms,
        correu: o.correu,
        telefon: o.telefon,
        rol: o.rol,
        idioma: o.idioma,
        hasPassword: Boolean(o.has_password),
        actiu: o.actiu
      }))
    };
  },

  async saveAdminOwner(_token, payload) {
    const prof = await getCurrentSessionProfile();
    if (!prof.isBoard) throw new Error('FORBIDDEN');
    const update = {};
    if (payload.rol !== undefined) update.rol = payload.rol;
    if (payload.nom !== undefined) update.nom = payload.nom;
    if (payload.cognoms !== undefined) update.cognoms = payload.cognoms;
    if (payload.telefon !== undefined) update.telefon = payload.telefon;
    if (payload.actiu !== undefined) update.actiu = Boolean(payload.actiu);
    if (payload.resetPassword !== undefined) update.has_password = Boolean(payload.resetPassword);
    if (payload.correu !== undefined) {
      const clean = String(payload.correu || '').trim().toLowerCase();
      update.correu = clean;
      update.emails = clean ? clean.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean) : [];
    }
    const { error } = await getSupabase().from('propietaris').update(update).eq('pis', payload.pis);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async syncDriveAll() {
    const prof = await getCurrentSessionProfile();
    if (!prof.isBoard) throw new Error('FORBIDDEN');
    return await triggerDriveSync(['all'], { background: false });
  }
};

const ACTION_DRIVE_SCOPES = {
  setUserLanguage: ['propietaris'],
  updateMyProfile: ['propietaris'],
  saveMyResident: ['propietaris'],
  saveAdminOwner: ['propietaris'],
  updateQuotaCell: ['tresoreria'],
  updateQuotaColumnBatch: ['tresoreria'],
  importCaixaBankCsvText: ['tresoreria'],
  updateBankMovement: ['tresoreria'],
  saveDerrama: ['tresoreria'],
  deleteDerrama: ['tresoreria'],
  updateDerramaPayment: ['tresoreria'],
  updateDerramaPaymentsBatch: ['tresoreria'],
  saveMeeting: ['reunions'],
  saveMeetingPoint: ['reunions'],
  deleteMeetingPoint: ['reunions'],
  updatePointDecisionsBatch: ['reunions'],
  generateConvocatoriaFromMeeting: ['reunions'],
  transferConvocatoriaToActa: ['reunions'],
  approveActa: ['reunions'],
  updatePointExecution: ['reunions'],
  deleteMeeting: ['reunions'],
  saveMeetingsOrder: ['reunions'],
  savePendingTopic: ['obres'],
  deletePendingTopic: ['obres'],
  saveWorkItem: ['obres'],
  deleteWorkItem: ['obres'],
  createWorkFromPoint: ['obres'],
  updateServiceConfigRow: ['serveis'],
  saveProviderRow: ['serveis'],
  saveServicesOrder: ['serveis'],
  saveServicesDashboard: ['serveis']
};

async function triggerDriveSync(scopes, opts = {}) {
  const isBackground = opts.background !== false;
  const run = async () => {
    const sb = getSupabase();
    const { data } = await sb.auth.getSession();
    const accessToken = data && data.session && data.session.access_token;
    if (!accessToken) return { ok: false, skipped: true };

    const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-drive`, {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify({ scopes })
    });
    const payload = await res.json().catch(() => ({ ok: false }));
    if (!res.ok || !payload.ok) {
      throw new Error(payload.error || `DRIVE_SYNC_${res.status}`);
    }
    return payload;
  };

  if (isBackground) {
    run().catch(err => console.warn('[DriveSync]', err));
    return { ok: true, queued: true };
  }
  return await run();
}

window.callSupabaseApi = async function (action, ...args) {
  const fn = SUPABASE_ACTIONS[action];
  if (!fn) throw new Error(`UNKNOWN_ACTION: ${action}`);
  const result = await fn(...args);
  const scopes = ACTION_DRIVE_SCOPES[action];
  if (scopes && result && result.ok !== false) {
    triggerDriveSync(scopes);
  }
  return result;
};
