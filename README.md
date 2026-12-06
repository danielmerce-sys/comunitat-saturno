# Comunitat Saturno — Portal de Gestió

Portal web per a la comunitat de veïns **Comunitat Saturno** (Camí Nou, 14 · Caldes d'Estrac), construït 100 % dins l'ecosistema Google:

- **Google Sites**: Portal públic/privat de la comunitat (cost 0 €).
- **Google Apps Script**: Motor web incrustat al Google Site.
- **Google Sheets**: Un únic llibre mestre (`Comunitat saturno veins i despeses`).
- **Google Drive & Docs**: Gestió documental d'actes, convocatòries, factures, certificats i extractes bancaris.

## Estructura del codi

- [appsscript.json](appsscript.json) — Configuració del projecte Apps Script (`Europe/Madrid`, V8, permisos WebApp).
- [src/Config.gs](src/Config.gs) — IDs de carpetes Drive i funció `setupMasterWorkbook()` per inicialitzar pestanyes sense esborrar dades.
- [src/Auth.gs](src/Auth.gs) — Autenticació per correu + PIN personal / codi temporal OTP i control de rols (`Veí`, `President`, `Secretari`).
- [src/BankImport.gs](src/BankImport.gs) — Importador de CSV de CaixaBankNow amb detecció de duplicats per `ID_Hash` i auto-classificació.
- [src/DataService.gs](src/DataService.gs) — API dels 7 mòduls del Dashboard.
- [src/DocsGenerator.gs](src/DocsGenerator.gs) — Generador automàtic de Convocatòries, Actes i Certificats a Google Docs.
- [src/Code.gs](src/Code.gs) — API JSON (`doPost()`) per a GitHub Pages i menú personalitzat al Google Sheet.
- [docs/index.html](docs/index.html), [docs/styles.css](docs/styles.css), [docs/i18n.js](docs/i18n.js), [docs/app.js](docs/app.js) — Interfície web bilingüe (**CA / ES**) publicada a GitHub Pages.
