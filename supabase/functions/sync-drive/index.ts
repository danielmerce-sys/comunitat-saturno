import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const DRIVE_FOLDERS = {
  PROPIETARIS: "1kXhnyafqe_sauNzORr_-roPz3cr_WObO",
  TRESORERIA: "1pkBoNmoxm9lADtRjxSCcXx3GohL8uDl1",
  REUNIONS: "1QbDVbkNW-1kJe9_7qcK25ri71kjGbDkB",
  REUNIONS_DOCS: "19DwrPCqcMGqfhRW94vk2iuGhxzP0bxlE",
  OBRES: "1GEW8w-1Af2J-SNl_1FtQGrJJ-p_DueKh",
  SERVEIS: "1vm5zIVtgDvCqZ783fun5f_gomhAx-DSz",
  JSON_BACKUP: "15wG2YZEoABAsWXJBrs8U1fJqwdDZiP10",
} as const;

type SyncScope = "propietaris" | "tresoreria" | "reunions" | "obres" | "serveis" | "backup" | "all";
type SyncedFile = { id: string; name: string; updated: boolean };

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = Array.isArray(val) ? val.join(", ") : String(val);
  if (str.includes(";") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Record<string, unknown>[], keys: string[]): string {
  const lines = [headers.map(escapeCsvCell).join(";")];
  for (const row of rows) {
    lines.push(keys.map((k) => escapeCsvCell(row[k])).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n");
}

async function getGoogleAccessToken(): Promise<string> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  const refreshToken = Deno.env.get("GOOGLE_REFRESH_TOKEN");
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("MISSING_GOOGLE_OAUTH_SECRETS");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(`GOOGLE_TOKEN_ERROR: ${data.error_description || data.error || res.status}`);
  }
  return data.access_token;
}

async function findDriveFile(accessToken: string, folderId: string, fileName: string): Promise<string | null> {
  const safeName = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${folderId}' in parents and name='${safeName}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`DRIVE_SEARCH_ERROR: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function upsertDriveFile(
  accessToken: string,
  folderId: string,
  fileName: string,
  content: string,
  mimeType: string
): Promise<SyncedFile> {
  const existingId = await findDriveFile(accessToken, folderId, fileName);
  const boundary = `saturno_${crypto.randomUUID().replace(/-/g, "")}`;
  const metadata = existingId
    ? { name: fileName, mimeType }
    : { name: fileName, parents: [folderId], mimeType };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id,name`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name`;

  const res = await fetch(url, {
    method: existingId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!res.ok) {
    throw new Error(`DRIVE_UPLOAD_ERROR (${fileName}): ${res.status} ${await res.text()}`);
  }
  const file = await res.json();
  return { id: file.id, name: file.name, updated: Boolean(existingId) };
}

function buildMeetingMarkdown(reunio: Record<string, unknown>, punts: Record<string, unknown>[]): string {
  const tipus = String(reunio.tipus || "Ordinària");
  const data = String(reunio.data || "");
  const hora = String(reunio.hora || "");
  const lloc = String(reunio.lloc || "Comunitat Saturno");
  const estat = String(reunio.estat || "");
  const assistents = String(reunio.assistents || "");
  const obs = String(reunio.observacions || "");

  const lines: string[] = [
    `# Reunió ${tipus} — ${data}`,
    "",
    `- **ID:** ${reunio.id_reunio || ""}`,
    `- **Data i hora:** ${data} ${hora ? `a les ${hora}` : ""}`.trim(),
    `- **Lloc:** ${lloc}`,
    `- **Estat:** ${estat}`,
    assistents ? `- **Assistents:** ${assistents}` : "",
    obs ? `- **Observacions:** ${obs}` : "",
    "",
    "## Ordre del dia i Acords",
    "",
  ].filter((l) => l !== undefined);

  if (punts.length === 0) {
    lines.push("_Sense punts registrats._");
  } else {
    punts.forEach((p, idx) => {
      lines.push(`### ${p.ordre ?? idx + 1}. ${p.titol || "Sense títol"}`);
      if (p.descripcio) lines.push("", String(p.descripcio));
      lines.push("");
      lines.push(`- **Decisió de junta:** ${p.decisio_junta || "Pendent"}`);
      if (p.detall_acord) lines.push(`- **Detall de l'acord:** ${p.detall_acord}`);
      if (p.requereix_actuacio) {
        lines.push(`- **Actuació / Seguiment:** ${p.estat_execucio || "Pendent"}`);
        if (p.responsable) lines.push(`- **Responsable:** ${p.responsable}`);
        if (p.data_limit) lines.push(`- **Data límit:** ${p.data_limit}`);
        if (p.data_compliment) lines.push(`- **Data compliment:** ${p.data_compliment}`);
        if (p.notes_seguiment) lines.push(`- **Notes:** ${p.notes_seguiment}`);
      }
      lines.push("");
    });
  }

  return lines.join("\n");
}

function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, "_");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonRes({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonRes({ ok: false, error: "UNAUTHORIZED" }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !authData?.user) {
      return jsonRes({ ok: false, error: "INVALID_SESSION" }, 401);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const userEmail = String(authData.user.email || "").trim().toLowerCase();
    const { data: owners } = await admin
      .from("propietaris")
      .select("pis, rol, auth_user_id, emails, actiu")
      .eq("actiu", true);

    const isMember = (owners || []).some(
      (o) =>
        o.auth_user_id === authData.user.id ||
        (Array.isArray(o.emails) && o.emails.includes(userEmail))
    );
    if (!isMember) {
      return jsonRes({ ok: false, error: "FORBIDDEN" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const rawScopes: unknown[] = Array.isArray(body.scopes)
      ? body.scopes
      : [body.scope || "all"];
    const scopes = new Set<SyncScope>(
      rawScopes.map((s) => String(s) as SyncScope)
    );
    const syncAll = scopes.has("all");

    const accessToken = await getGoogleAccessToken();
    const tasks: Array<Promise<SyncedFile[]>> = [];

    if (syncAll || scopes.has("propietaris")) {
      tasks.push((async () => {
        const [{ data: prop }, { data: res }] = await Promise.all([
          admin.from("propietaris").select("*").order("id"),
          admin.from("residents").select("*").order("pis").order("id"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.PROPIETARIS,
            "propietaris.csv",
            toCsv(
              ["Pis", "Nom", "Cognoms", "Correu", "Emails", "Telèfon", "Rol", "Idioma", "Actiu", "Actualitzat"],
              prop || [],
              ["pis", "nom", "cognoms", "correu", "emails", "telefon", "rol", "idioma", "actiu", "updated_at"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.PROPIETARIS,
            "residents.csv",
            toCsv(
              ["Pis", "Nom", "Cognoms", "Correu", "Telèfon", "Actualitzat"],
              res || [],
              ["pis", "nom", "cognoms", "correu", "telefon", "updated_at"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("tresoreria")) {
      tasks.push((async () => {
        const [
          { data: movs },
          { data: quotes },
          { data: derrames },
          { data: derrPag },
          { data: pressup },
        ] = await Promise.all([
          admin.from("moviments_banc").select("*").order("data", { ascending: false }),
          admin.from("quotes_anuals").select("*").order("any_suffix", { ascending: false }).order("pis").order("mes"),
          admin.from("derrames").select("*").order("any_num", { ascending: false }),
          admin.from("derrames_pagaments").select("*").order("id_derrama").order("pis"),
          admin.from("pressupostos_anuals").select("*").order("any_suffix", { ascending: false }).order("categoria").order("mes"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "moviments_banc.csv",
            toCsv(
              ["ID_Hash", "Data", "Concepte", "Import", "Saldo", "Tipus", "Categoria", "Estat_Conciliacio", "Referencia"],
              movs || [],
              ["id_hash", "data", "concepte", "import", "saldo", "tipus", "categoria", "estat_conciliacio", "referencia_pis_factura"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "quotes_anuals.csv",
            toCsv(
              ["Any", "Pis", "Nom", "Mes", "Import_EUR", "Valor_Text"],
              quotes || [],
              ["any_suffix", "pis", "nom", "mes", "import_eur", "valor_text"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "derrames.csv",
            toCsv(
              ["ID_Derrama", "Títol", "Descripció", "Any", "Import_Total", "Import_Per_Pis", "Data_Límit", "Estat", "ID_Obra", "ID_Punt_Acta"],
              derrames || [],
              ["id_derrama", "titol", "descripcio", "any_num", "import_total", "import_per_pis", "data_limit", "estat", "id_obra", "id_punt_acta"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "derrames_pagaments.csv",
            toCsv(
              ["ID_Derrama", "Pis", "Nom", "Import_Assignat", "Import_Pagat", "Data_Pagament", "Estat", "Notes"],
              derrPag || [],
              ["id_derrama", "pis", "nom", "import_assignat", "import_pagat", "data_pagament", "estat", "notes"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "pressupostos_anuals.csv",
            toCsv(
              ["Any", "Categoria", "Mes", "Estimat_EUR", "Real_EUR"],
              pressup || [],
              ["any_suffix", "categoria", "mes", "estimat_eur", "real_eur"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("reunions")) {
      tasks.push((async () => {
        const [{ data: reunions }, { data: punts }] = await Promise.all([
          admin.from("reunions").select("*").order("data", { ascending: false }),
          admin.from("punts_reunio").select("*").order("id_reunio").order("ordre"),
        ]);
        const puntsByReunio = new Map<string, Record<string, unknown>[]>();
        for (const p of punts || []) {
          const list = puntsByReunio.get(p.id_reunio) || [];
          list.push(p);
          puntsByReunio.set(p.id_reunio, list);
        }
        const uploads: Promise<SyncedFile>[] = [
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.REUNIONS,
            "reunions.csv",
            toCsv(
              ["ID_Reunió", "Tipus", "Data", "Hora", "Lloc", "Estat", "Assistents", "Observacions"],
              reunions || [],
              ["id_reunio", "tipus", "data", "hora", "lloc", "estat", "assistents", "observacions"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.REUNIONS,
            "punts_reunio.csv",
            toCsv(
              ["ID_Punt", "ID_Reunió", "Ordre", "Títol", "Descripció", "Decisió", "Detall_Acord", "Requereix_Actuació", "Estat_Execució", "Responsable", "Data_Límit", "Notes"],
              punts || [],
              ["id_punt", "id_reunio", "ordre", "titol", "descripcio", "decisio_junta", "detall_acord", "requereix_actuacio", "estat_execucio", "responsable", "data_limit", "notes_seguiment"]
            ),
            "text/csv"
          ),
          ...(reunions || []).map((r) => {
            const md = buildMeetingMarkdown(r, puntsByReunio.get(r.id_reunio) || []);
            const fname = sanitizeFileName(`${r.data || "sense-data"}_${r.tipus || "Reunio"}_${r.id_reunio}.md`);
            return upsertDriveFile(accessToken, DRIVE_FOLDERS.REUNIONS_DOCS, fname, md, "text/markdown");
          }),
        ];
        return await Promise.all(uploads);
      })());
    }

    if (syncAll || scopes.has("obres")) {
      tasks.push((async () => {
        const [{ data: obres }, { data: temes }] = await Promise.all([
          admin.from("reformes_incidencies").select("*").order("any_num", { ascending: false }).order("data_actualitzacio", { ascending: false }),
          admin.from("temes_pendents").select("*").order("data_alta", { ascending: false }),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.OBRES,
            "obres_reformes.csv",
            toCsv(
              ["ID", "Any", "Títol", "Descripció", "Proveïdor", "Pressupost_EUR", "Import_Final_EUR", "Estat", "Enllaç_Drive", "Data_Actualització"],
              obres || [],
              ["id", "any_num", "titol", "descripcio", "proveidor", "pressupost_eur", "import_final_eur", "estat", "enllac_drive", "data_actualitzacio"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.OBRES,
            "temes_pendents.csv",
            toCsv(
              ["ID", "Data_Alta", "Títol", "Detall", "Proposat_Per", "Estat", "Prioritat"],
              temes || [],
              ["id", "data_alta", "titol", "detall", "proposat_per", "estat", "prioritat"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("serveis")) {
      tasks.push((async () => {
        const [{ data: config }, { data: provs }] = await Promise.all([
          admin.from("serveis_config").select("*").order("ordre").order("id"),
          admin.from("proveidors").select("*").order("ordre").order("id"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.SERVEIS,
            "serveis_config.csv",
            toCsv(
              ["Secció", "Clau", "Valor", "Notes", "Ordre"],
              config || [],
              ["seccio", "clau", "valor", "notes", "ordre"]
            ),
            "text/csv"
          ),
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.SERVEIS,
            "proveidors.csv",
            toCsv(
              ["Servei", "Nom", "Telèfon", "Notes", "Ordre"],
              provs || [],
              ["servei", "nom", "telefon", "notes", "ordre"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("backup")) {
      tasks.push((async () => {
        const tables = [
          "comunitat_config",
          "propietaris",
          "residents",
          "proveidors",
          "serveis_config",
          "moviments_banc",
          "quotes_anuals",
          "derrames",
          "derrames_pagaments",
          "reformes_incidencies",
          "temes_pendents",
          "reunions",
          "punts_reunio",
          "actuacions_documents",
          "pressupostos_anuals",
        ];
        const results = await Promise.all(tables.map((t) => admin.from(t).select("*")));
        const snapshot: Record<string, unknown> = {
          exported_at: new Date().toISOString(),
          community: "Comunitat Saturno",
          tables: {},
        };
        tables.forEach((t, i) => {
          (snapshot.tables as Record<string, unknown>)[t] = results[i].data || [];
        });
        return [
          await upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.JSON_BACKUP,
            "comunitat_saturno_backup.json",
            JSON.stringify(snapshot, null, 2),
            "application/json"
          ),
        ];
      })());
    }

    const synced = (await Promise.all(tasks)).flat();
    return jsonRes({ ok: true, syncedCount: synced.length, synced });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("sync-drive error:", msg);
    return jsonRes({ ok: false, error: msg }, 500);
  }
});
