# Comunitat Saturno — Portal de Gestió

Portal web per a la comunitat de veïns **Comunitat Saturno** (Camí Nou, 14 · Caldes d'Estrac), construït sobre **GitHub + Supabase**, amb **Google Drive** reservat únicament per a la consulta de fitxers finals:

- **GitHub Pages (`docs/`)**: Interfície web bilingüe (**CA / ES**) sense servidor intermediari.
- **Supabase (`supabase/migrations/`)**: Base de dades PostgreSQL amb Row Level Security (RLS) i autenticació per correu electrònic (OTP).
- **Google Drive**: Repositori de consulta dels documents finals (actes, convocatòries, certificats, pòlisses, factures i extractes).
- **GitHub Actions (`.github/workflows/supabase-keepalive.yml`)**: Ping automàtic cada 3 dies per evitar la pausa per inactivitat del pla gratuït de Supabase.

## Estructura del codi

- [supabase/migrations/20261211000001_initial_schema.sql](supabase/migrations/20261211000001_initial_schema.sql) — Esquema PostgreSQL complet, funcions d'autorització i polítiques RLS.
- [docs/supabase-api.js](docs/supabase-api.js) — Adaptador de dades, autenticació OTP, importació de CSV bancari i generació de documents imprimibles (PDF).
- [docs/index.html](docs/index.html), [docs/styles.css](docs/styles.css), [docs/i18n.js](docs/i18n.js), [docs/app.js](docs/app.js) — Interfície web publicada a GitHub Pages.
- [docs/modules/](docs/modules/) — Mòduls del Dashboard, El meu pis, Tresoreria, Reunions, Obres, Serveis i Administració.
- [src/](src/) — Codi històric de Google Apps Script (conservat com a referència durant la transició).
