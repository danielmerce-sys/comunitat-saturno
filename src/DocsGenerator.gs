/**
 * Generador de documents Google Docs / PDF per a Convocatòries, Actes i Certificats.
 */

function createConvocatoriaDoc(token, payload) {
  requireBoard_(token);
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  const tipus = payload.tipus === 'Extraordinària' ? 'extraordinària' : 'ordinària';
  const fileName = `${payload.data}-Convocatòria ${tipus} reunió de veïns`;

  const doc = DocumentApp.create(fileName);
  const body = doc.getBody();
  body.appendParagraph(`${CONFIG.COMMUNITY_NAME} · ${CONFIG.ADDRESS}`).setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph(`CONVOCATÒRIA DE REUNIÓ ${tipus.toUpperCase()}`).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph(`Data: ${payload.data}   |   Hora: ${payload.hora || '19:00h'}   |   Lloc: ${payload.lloc || 'Vestíbul / Escala'}`);
  body.appendParagraph('');
  body.appendParagraph('Ordre del dia:').setHeading(DocumentApp.ParagraphHeading.HEADING3);

  const punts = String(payload.ordreDelDia || '').split('\n').filter(l => l.trim());
  punts.forEach((p, idx) => {
    body.appendListItem(`${idx + 1}. ${p.trim()}`);
  });

  body.appendParagraph('');
  body.appendParagraph('Preguem la vostra assistència o delegació de vot.');
  doc.saveAndClose();

  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(folder);

  return { ok: true, id: file.getId(), name: file.getName(), url: file.getUrl() };
}

function createActaDoc(token, payload) {
  requireBoard_(token);
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDERS.CONVOCATORIES_ACTES);
  const fileName = `${payload.data}-Acta reunió Comunitat Saturno`;

  const doc = DocumentApp.create(fileName);
  const body = doc.getBody();
  body.appendParagraph(`${CONFIG.COMMUNITY_NAME} · ${CONFIG.ADDRESS}`).setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph('ACTA DE REUNIÓ DE VEÏNS').setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph(`Data: ${payload.data}   |   Assistents: ${payload.assistents || ''}`);
  body.appendParagraph('');
  body.appendParagraph('Acords i desenvolupament:').setHeading(DocumentApp.ParagraphHeading.HEADING3);
  body.appendParagraph(payload.contingut || '');
  doc.saveAndClose();

  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(folder);

  return { ok: true, id: file.getId(), name: file.getName(), url: file.getUrl() };
}

function createCorrentPagamentCertificat(token, pisInput, nomInput) {
  const session = getSession_(token);
  const pis = session.isBoard && pisInput ? pisInput : session.pis;
  const nom = session.isBoard && nomInput ? nomInput : `${session.nom} ${session.cognoms}`.trim();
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
