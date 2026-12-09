/**
 * Generador de documents Google Docs / PDF per a Convocatòries, Actes i Certificats.
 */

function ensureMeetingTemplates_() {
  const templatesFolder = ensureDriveSubfolder_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES, '_Plantilles');
  const convName = 'Plantilla_Convocatoria';
  const actaName = 'Plantilla_Acta';

  let convFile = findFileByNameInFolder_(templatesFolder, convName);
  if (!convFile) {
    const doc = DocumentApp.create(convName);
    const body = doc.getBody();
    body.appendParagraph('{{COMUNITAT}} · {{ADRECA}}').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendParagraph('CONVOCATÒRIA DE REUNIÓ {{TIPUS}}').setHeading(DocumentApp.ParagraphHeading.HEADING1);
    body.appendParagraph('Data: {{DATA}}   |   Hora: {{HORA}}   |   Lloc: {{LLOC}}');
    body.appendParagraph('');
    body.appendParagraph('Ordre del dia:').setHeading(DocumentApp.ParagraphHeading.HEADING3);
    body.appendParagraph('{{ORDRE_DEL_DIA}}');
    body.appendParagraph('');
    body.appendParagraph('Preguem la vostra assistència o delegació de vot.');
    doc.saveAndClose();
    convFile = DriveApp.getFileById(doc.getId());
    convFile.moveTo(templatesFolder);
  }

  let actaFile = findFileByNameInFolder_(templatesFolder, actaName);
  if (!actaFile) {
    const doc = DocumentApp.create(actaName);
    const body = doc.getBody();
    body.appendParagraph('{{COMUNITAT}} · {{ADRECA}}').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendParagraph('ACTA DE REUNIÓ {{TIPUS}}').setHeading(DocumentApp.ParagraphHeading.HEADING1);
    body.appendParagraph('Data: {{DATA}}   |   Hora: {{HORA}}   |   Lloc: {{LLOC}}');
    body.appendParagraph('Assistents: {{ASSISTENTS}}');
    body.appendParagraph('');
    body.appendParagraph('1. Punts i acords aprovats').setHeading(DocumentApp.ParagraphHeading.HEADING3);
    body.appendParagraph('{{PUNTS_APROVATS}}');
    body.appendParagraph('');
    body.appendParagraph('2. Punts no aprovats o ajornats').setHeading(DocumentApp.ParagraphHeading.HEADING3);
    body.appendParagraph('{{PUNTS_NO_APROVATS}}');
    body.appendParagraph('');
    body.appendParagraph('Signat: President / Secretari');
    doc.saveAndClose();
    actaFile = DriveApp.getFileById(doc.getId());
    actaFile.moveTo(templatesFolder);
  }

  return {
    folderId: templatesFolder.getId(),
    convTemplateId: convFile.getId(),
    actaTemplateId: actaFile.getId()
  };
}

function findFileByNameInFolder_(folder, name) {
  const it = folder.getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}

function replacePlaceholderWithList_(body, placeholder, items, emptyText) {
  const found = body.findText(placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!found) return;
  const el = found.getElement();
  const para = el.getParent().asParagraph();
  const idx = body.getChildIndex(para);
  para.removeFromParent();

  if (!items || items.length === 0) {
    body.insertParagraph(idx, emptyText || 'Cap.');
    return;
  }

  items.forEach((text, i) => {
    const p = body.insertParagraph(idx + i, text);
    p.setIndentStart(18);
  });
}

function generateConvocatoriaFromMeeting_(meeting, punts) {
  const templates = ensureMeetingTemplates_();
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  const tipusLower = String(meeting.tipus || '').toLowerCase().includes('extra') ? 'extraordinària' : 'ordinària';
  const fileName = `${meeting.data}-Convocatòria ${tipusLower} reunió de veïns`;

  const copy = DriveApp.getFileById(templates.convTemplateId).makeCopy(fileName, folder);
  const doc = DocumentApp.openById(copy.getId());
  const body = doc.getBody();

  body.replaceText('\\{\\{COMUNITAT\\}\\}', CONFIG.COMMUNITY_NAME);
  body.replaceText('\\{\\{ADRECA\\}\\}', CONFIG.ADDRESS);
  body.replaceText('\\{\\{TIPUS\\}\\}', tipusLower.toUpperCase());
  body.replaceText('\\{\\{DATA\\}\\}', meeting.data || '');
  body.replaceText('\\{\\{HORA\\}\\}', meeting.hora || '19:00h');
  body.replaceText('\\{\\{LLOC\\}\\}', meeting.lloc || 'Vestíbul / Escala');

  const lines = (punts || []).map((p, i) => {
    const num = p.ordre || (i + 1);
    const desc = p.descripcio ? ` — ${p.descripcio}` : '';
    return `${num}. ${p.titol}${desc}`;
  });
  replacePlaceholderWithList_(body, '{{ORDRE_DEL_DIA}}', lines, 'Sense punts definits.');

  doc.saveAndClose();
  clearFolderCache_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  return { ok: true, id: copy.getId(), name: copy.getName(), url: copy.getUrl() };
}

function generateActaFromMeeting_(meeting, punts) {
  const templates = ensureMeetingTemplates_();
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  const tipusLower = String(meeting.tipus || '').toLowerCase().includes('extra') ? 'extraordinària' : 'ordinària';
  const fileName = `${meeting.data}-Acta reunió ${tipusLower} Comunitat Saturno`;

  const copy = DriveApp.getFileById(templates.actaTemplateId).makeCopy(fileName, folder);
  const doc = DocumentApp.openById(copy.getId());
  const body = doc.getBody();

  body.replaceText('\\{\\{COMUNITAT\\}\\}', CONFIG.COMMUNITY_NAME);
  body.replaceText('\\{\\{ADRECA\\}\\}', CONFIG.ADDRESS);
  body.replaceText('\\{\\{TIPUS\\}\\}', tipusLower.toUpperCase());
  body.replaceText('\\{\\{DATA\\}\\}', meeting.data || '');
  body.replaceText('\\{\\{HORA\\}\\}', meeting.hora || '19:00h');
  body.replaceText('\\{\\{LLOC\\}\\}', meeting.lloc || 'Vestíbul / Escala');
  body.replaceText('\\{\\{ASSISTENTS\\}\\}', meeting.assistents || 'Segons full d\'assistència.');

  const approved = (punts || []).filter(p => p.decisio === 'Aprovat');
  const notApproved = (punts || []).filter(p => p.decisio === 'No aprovat' || p.decisio === 'Ajornat');

  const approvedLines = approved.map((p, i) => {
    const acord = p.detallAcord ? `\n   Acord: ${p.detallAcord}` : '';
    const resp = p.responsable ? ` [Resp: ${p.responsable}]` : '';
    return `${p.ordre || (i + 1)}. ${p.titol}${resp}${acord}`;
  });

  const notApprovedLines = notApproved.map((p, i) => {
    const tag = p.decisio === 'Ajornat' ? '[AJORNAT]' : '[NO APROVAT]';
    const acord = p.detallAcord ? ` — ${p.detallAcord}` : '';
    return `${p.ordre || (i + 1)}. ${tag} ${p.titol}${acord}`;
  });

  replacePlaceholderWithList_(body, '{{PUNTS_APROVATS}}', approvedLines, 'Cap punt aprovat.');
  replacePlaceholderWithList_(body, '{{PUNTS_NO_APROVATS}}', notApprovedLines, 'Cap punt no aprovat ni ajornat.');

  doc.saveAndClose();
  clearFolderCache_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  return { ok: true, id: copy.getId(), name: copy.getName(), url: copy.getUrl() };
}

function createConvocatoriaDoc(token, payload) {
  requireBoard_(token);
  const punts = String(payload.ordreDelDia || '').split('\n').filter(l => l.trim()).map((l, idx) => ({
    ordre: idx + 1,
    titol: l.trim(),
    descripcio: ''
  }));
  return generateConvocatoriaFromMeeting_({
    data: payload.data,
    tipus: payload.tipus,
    hora: payload.hora,
    lloc: payload.lloc
  }, punts);
}

function createActaDoc(token, payload) {
  requireBoard_(token);
  const templates = ensureMeetingTemplates_();
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  const fileName = `${payload.data}-Acta reunió Comunitat Saturno`;
  const copy = DriveApp.getFileById(templates.actaTemplateId).makeCopy(fileName, folder);
  const doc = DocumentApp.openById(copy.getId());
  const body = doc.getBody();
  body.replaceText('\\{\\{COMUNITAT\\}\\}', CONFIG.COMMUNITY_NAME);
  body.replaceText('\\{\\{ADRECA\\}\\}', CONFIG.ADDRESS);
  body.replaceText('\\{\\{TIPUS\\}\\}', '');
  body.replaceText('\\{\\{DATA\\}\\}', payload.data || '');
  body.replaceText('\\{\\{HORA\\}\\}', '');
  body.replaceText('\\{\\{LLOC\\}\\}', '');
  body.replaceText('\\{\\{ASSISTENTS\\}\\}', payload.assistents || '');
  replacePlaceholderWithList_(body, '{{PUNTS_APROVATS}}', [payload.contingut || ''], '');
  replacePlaceholderWithList_(body, '{{PUNTS_NO_APROVATS}}', [], 'Cap.');
  doc.saveAndClose();
  clearFolderCache_(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  return { ok: true, id: copy.getId(), name: copy.getName(), url: copy.getUrl() };
}

function evaluatePisDebt_(quotaRowMonths, derramesList, pis, curQuarterIdx) {
  const targetPis = formatPisCell_(pis).toLowerCase();
  let pendingQuarters = 0;
  if (Array.isArray(quotaRowMonths)) {
    const maxQ = Math.max(0, Math.min(3, Number(curQuarterIdx) || 0));
    for (let q = 0; q <= maxQ; q++) {
      const m0 = String(quotaRowMonths[q * 3] !== undefined && quotaRowMonths[q * 3] !== null ? quotaRowMonths[q * 3] : '').trim();
      const m1 = String(quotaRowMonths[q * 3 + 1] !== undefined && quotaRowMonths[q * 3 + 1] !== null ? quotaRowMonths[q * 3 + 1] : '').trim();
      const m2 = String(quotaRowMonths[q * 3 + 2] !== undefined && quotaRowMonths[q * 3 + 2] !== null ? quotaRowMonths[q * 3 + 2] : '').trim();
      if (!m0 && !m1 && !m2) pendingQuarters++;
    }
  }

  let pendingDerrames = 0;
  (derramesList || []).forEach(d => {
    if (d.estat === 'Planificada') return;
    const pay = (d.pagaments || []).find(p => formatPisCell_(p.pis).toLowerCase() === targetPis);
    if (pay && (pay.estat === 'Pendent' || pay.estat === 'Parcial')) {
      pendingDerrames++;
    }
  });

  return {
    hasDebt: pendingQuarters > 0 || pendingDerrames > 0,
    pendingQuarters,
    pendingDerrames
  };
}

function checkPisHasPendingDebt_(pis) {
  const targetPis = formatPisCell_(pis).toLowerCase();
  if (!targetPis) return { hasDebt: false, pendingQuarters: 0, pendingDerrames: 0 };

  const yr = getCurrentYearSuffix_();
  const ingSheet = getSheetByTrimmedName('Ingresos ' + yr);
  let quotaRowMonths = null;
  if (ingSheet && ingSheet.getLastRow() >= 3) {
    const ingLastRow = Math.min(ingSheet.getLastRow(), 150);
    const rows = ingSheet.getRange(3, 1, ingLastRow - 2, 17).getValues();
    const match = rows.find(r => formatPisCell_(r[1]).toLowerCase() === targetPis);
    if (match) {
      quotaRowMonths = match.slice(3, 15);
    }
  }

  const derrames = getDerramesDataInternal_();
  const nowMadrid = Utilities.formatDate(new Date(), 'Europe/Madrid', 'M');
  const curQuarterIdx = Math.floor((Math.max(1, Number(nowMadrid) || 1) - 1) / 3);
  return evaluatePisDebt_(quotaRowMonths, derrames, pis, curQuarterIdx);
}

function createCorrentPagamentCertificat(token, pisInput, nomInput) {
  const session = getSession_(token);
  const pis = session.isBoard && pisInput ? pisInput : session.pis;
  const nom = session.isBoard && nomInput ? nomInput : `${session.nom} ${session.cognoms}`.trim();

  const debt = checkPisHasPendingDebt_(pis);
  if (debt.hasDebt) {
    throw new Error('PENDING_DEBT');
  }

  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CERTIFICATS);
  const today = Utilities.formatDate(new Date(), 'Europe/Madrid', 'dd/MM/yyyy');

  const doc = DocumentApp.create(`Certificat corrent pagament - ${pis} - ${nom}`);
  const body = doc.getBody();
  body.appendParagraph(`${CONFIG.COMMUNITY_NAME} (${CONFIG.CIF})`).setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph('CERTIFICAT D\'ESTAR AL CORRENT DE PAGAMENT').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph('');
  body.appendParagraph(
    `Es certifica que el/la propietari/ària ${nom}, corresponent al pis ${pis} de l'edifici situat a ${CONFIG.ADDRESS}, es troba al corrent de pagament de totes les quotes ordinàries i extraordinàries de la comunitat a data ${today}.`
  );
  body.appendParagraph('');
  body.appendParagraph(`Caldes d'Estrac, ${today}`);
  doc.saveAndClose();

  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(folder);

  return { ok: true, id: file.getId(), name: file.getName(), url: file.getUrl() };
}
