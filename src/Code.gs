/**
 * Punt d'entrada de la Web App i API JSON per a GitHub Pages.
 */

function doGet() {
  const url = 'https://danielmerce-sys.github.io/comunitat-saturno/';
  return HtmlService.createHtmlOutput(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Comunitat Saturno — Portal</title></head>' +
    '<body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafd;color:#1f1f1f;">' +
    '<div style="background:#fff;padding:28px;border-radius:16px;border:1px solid #c4c7c5;text-align:center;max-width:400px;">' +
    '<h2 style="margin-top:0;">🏢 Comunitat Saturno</h2>' +
    '<p style="color:#444746;font-size:14px;">El portal web està disponible a GitHub Pages:</p>' +
    '<a href="' + url + '" target="_top" style="display:inline-block;background:#0b57d0;color:#fff;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:500;">Obrir el Portal</a>' +
    '</div></body></html>'
  )
    .setTitle('Comunitat Saturno — Portal')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏢 Comunitat Saturno')
    .addItem('Inicialitzar pestanyes del Dashboard', 'setupMasterWorkbook')
    .addToUi();
}

/**
 * API JSON per a GitHub Pages (crides fetch POST amb text/plain per evitar CORS preflight).
 */
function doPost(e) {
  const ALLOWED = {
    requestPinCode: requestPinCode,
    loginWithPin: loginWithPin,
    logoutSession: logoutSession,
    setUserLanguage: setUserLanguage,
    bootstrapAll: bootstrapAll,
    clearDriveCache: clearDriveCache,
    getDashboardData: getDashboardData,
    getMyProfile: getMyProfile,
    updateMyProfile: updateMyProfile,
    saveMyResident: saveMyResident,
    createCorrentPagamentCertificat: createCorrentPagamentCertificat,
    getTreasuryData: getTreasuryData,
    updateQuotaCell: updateQuotaCell,
    updateQuotaColumnBatch: updateQuotaColumnBatch,
    createQuotaYearSheet: createQuotaYearSheet,
    importCaixaBankCsvText: importCaixaBankCsvText,
    processPendingBankFolder: processPendingBankFolder,
    updateBankMovement: updateBankMovement,
    saveDerrama: saveDerrama,
    deleteDerrama: deleteDerrama,
    updateDerramaPayment: updateDerramaPayment,
    updateDerramaPaymentsBatch: updateDerramaPaymentsBatch,
    getMeetingsData: getMeetingsData,
    saveMeeting: saveMeeting,
    saveMeetingPoint: saveMeetingPoint,
    deleteMeetingPoint: deleteMeetingPoint,
    updatePointDecisionsBatch: updatePointDecisionsBatch,
    generateConvocatoriaFromMeeting: generateConvocatoriaFromMeeting,
    transferConvocatoriaToActa: transferConvocatoriaToActa,
    approveActa: approveActa,
    updatePointExecution: updatePointExecution,
    linkDocumentToEntity: linkDocumentToEntity,
    deleteEntityDocument: deleteEntityDocument,
    importActaFromDriveDoc: importActaFromDriveDoc,
    deleteMeeting: deleteMeeting,
    saveMeetingsOrder: saveMeetingsOrder,
    savePendingTopic: savePendingTopic,
    deletePendingTopic: deletePendingTopic,
    createConvocatoriaDoc: createConvocatoriaDoc,
    createActaDoc: createActaDoc,
    getWorksData: getWorksData,
    saveWorkItem: saveWorkItem,
    deleteWorkItem: deleteWorkItem,
    createWorkFromPoint: createWorkFromPoint,
    getServicesData: getServicesData,
    updateServiceConfigRow: updateServiceConfigRow,
    saveProviderRow: saveProviderRow,
    saveServicesOrder: saveServicesOrder,
    saveServicesDashboard: saveServicesDashboard,
    getAdminData: getAdminData,
    saveAdminOwner: saveAdminOwner
  };

  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const fn = ALLOWED[body.action];
    if (!fn) {
      return jsonResponse_({ ok: false, error: 'UNKNOWN_ACTION' });
    }
    const args = Array.isArray(body.args) ? body.args : [];
    const result = fn.apply(null, args);
    return jsonResponse_(result);
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
