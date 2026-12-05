/**
 * Punt d'entrada de la Web App (per incrustar a Google Sites) i menú del Sheet.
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
