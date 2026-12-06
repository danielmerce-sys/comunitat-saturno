/**
 * Punt d'entrada de la Web App i API JSON per a GitHub Pages.
 */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Comunitat Saturno — Portal')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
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
    createCorrentPagamentCertificat: createCorrentPagamentCertificat,
    getTreasuryData: getTreasuryData,
    updateQuotaCell: updateQuotaCell,
    createQuotaYearSheet: createQuotaYearSheet,
    importCaixaBankCsvText: importCaixaBankCsvText,
    processPendingBankFolder: processPendingBankFolder,
    updateBankMovement: updateBankMovement,
    getMeetingsData: getMeetingsData,
    savePendingTopic: savePendingTopic,
    createConvocatoriaDoc: createConvocatoriaDoc,
    createActaDoc: createActaDoc,
    getWorksData: getWorksData,
    saveWorkItem: saveWorkItem,
    getServicesData: getServicesData,
    updateServiceConfigRow: updateServiceConfigRow,
    saveProviderRow: saveProviderRow,
    saveServicesOrder: saveServicesOrder,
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
