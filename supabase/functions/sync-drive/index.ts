import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://danielmerce-sys.github.io",
]);

function getCorsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get("origin") || "";
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowOrigin = ALLOWED_ORIGINS.has(origin) || isLocal ? origin : "https://danielmerce-sys.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_UPLOAD_MIMES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

const DRIVE_FOLDERS = {
  PROPIETARIS: "1kXhnyafqe_sauNzORr_-roPz3cr_WObO",
  TRESORERIA: "1pkBoNmoxm9lADtRjxSCcXx3GohL8uDl1",
  REUNIONS: "1QbDVbkNW-1kJe9_7qcK25ri71kjGbDkB",
  REUNIONS_DOCS: "19DwrPCqcMGqfhRW94vk2iuGhxzP0bxlE",
  OBRES: "1GEW8w-1Af2J-SNl_1FtQGrJJ-p_DueKh",
  SERVEIS: "1vm5zIVtgDvCqZ783fun5f_gomhAx-DSz",
  JSON_BACKUP: "15wG2YZEoABAsWXJBrs8U1fJqwdDZiP10",
} as const;

const VALID_SCOPES = new Set<SyncScope>([
  "propietaris",
  "tresoreria",
  "reunions",
  "obres",
  "serveis",
  "backup",
  "all",
]);

const BOARD_ROLES = new Set(["president", "presidente", "presidenta", "secretari", "secretario", "secretaria", "secretària"]);
const FETCH_TIMEOUT_MS = 15000;

type SyncScope = "propietaris" | "tresoreria" | "reunions" | "obres" | "serveis" | "backup" | "all";
type SyncedFile = { id: string; name: string; updated: boolean };
type DriveDocItem = { id: string; name: string; url: string; updated: string; mimeType: string };

function jsonRes(body: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
}

async function fetchWithTimeout(input: string, init: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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

let _cachedGoogleToken: { value: string; expiresAt: number } | null = null;

async function getGoogleAccessTokenCached(): Promise<string> {
  if (_cachedGoogleToken && _cachedGoogleToken.expiresAt > Date.now() + 60_000) {
    return _cachedGoogleToken.value;
  }
  const value = await getGoogleAccessToken();
  _cachedGoogleToken = { value, expiresAt: Date.now() + 55 * 60_000 };
  return value;
}

async function getGoogleAccessToken(): Promise<string> {
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  const refreshToken = Deno.env.get("GOOGLE_REFRESH_TOKEN");
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("MISSING_GOOGLE_OAUTH_SECRETS");
  }

  const res = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(`GOOGLE_TOKEN_ERROR: ${data.error_description || data.error || res.status}`);
  }
  return data.access_token;
}

async function findDriveFile(accessToken: string, folderId: string, fileName: string): Promise<string | null> {
  const safeName = fileName.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${folderId}' in parents and name='${safeName}' and trashed=false`);
  const res = await fetchWithTimeout(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`DRIVE_SEARCH_ERROR: ${res.status}`);
  }
  const data = await res.json();
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function listDriveFolder(accessToken: string, folderId: string): Promise<DriveDocItem[]> {
  if (!folderId) return [];
  const q = encodeURIComponent(
    `'${folderId}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`
  );
  const items: DriveDocItem[] = [];
  let pageToken = "";
  let pages = 0;

  do {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
    const res = await fetchWithTimeout(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,webViewLink,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=100${tokenParam}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      throw new Error(`DRIVE_LIST_ERROR: ${res.status}`);
    }
    const data = await res.json();
    for (const f of data.files || []) {
      if (f.name && f.name !== "_Plantilles") {
        items.push({
          id: f.id,
          name: f.name,
          url: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
          updated: f.modifiedTime || "",
          mimeType: f.mimeType || "",
        });
      }
    }
    pageToken = data.nextPageToken || "";
    pages++;
  } while (pageToken && pages < 5);

  return items;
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

  const res = await fetchWithTimeout(url, {
    method: existingId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  }, 25000);

  if (!res.ok) {
    throw new Error(`DRIVE_UPLOAD_ERROR (${fileName}): ${res.status}`);
  }
  const file = await res.json();
  return { id: file.id, name: file.name, updated: Boolean(existingId) };
}

async function upsertDriveGoogleDoc(
  accessToken: string,
  folderId: string,
  fileName: string,
  htmlContent: string
): Promise<{ id: string; name: string; url: string; updated: boolean }> {
  const existingId = await findDriveFile(accessToken, folderId, fileName);
  const boundary = `saturno_doc_${crypto.randomUUID().replace(/-/g, "")}`;
  const metadata = existingId
    ? { name: fileName, mimeType: "application/vnd.google-apps.document" }
    : { name: fileName, parents: [folderId], mimeType: "application/vnd.google-apps.document" };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/html; charset=UTF-8\r\n\r\n` +
    `${htmlContent}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id,name,webViewLink`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink`;

  const res = await fetchWithTimeout(url, {
    method: existingId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body,
  }, 25000);

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`DRIVE_DOC_UPLOAD_ERROR (${fileName}): ${res.status} ${errText}`);
  }
  const file = await res.json();
  return {
    id: file.id,
    name: file.name,
    url: file.webViewLink || `https://docs.google.com/document/d/${file.id}/edit`,
    updated: Boolean(existingId),
  };
}

async function uploadDriveBinary(
  accessToken: string,
  folderId: string,
  fileName: string,
  base64Data: string,
  mimeType: string
): Promise<{ id: string; name: string; url: string }> {
  const boundary = `saturno_bin_${crypto.randomUUID().replace(/-/g, "")}`;
  const metadata = { name: fileName, parents: [folderId] };
  const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType || "application/octet-stream"}\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${cleanBase64}\r\n` +
    `--${boundary}--`;

  const res = await fetchWithTimeout(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    },
    30000
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`DRIVE_BINARY_UPLOAD_ERROR (${fileName}): ${res.status} ${errText}`);
  }
  const file = await res.json();
  return {
    id: file.id,
    name: file.name,
    url: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
  };
}

function toBase64UrlUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeRfc2047(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(bin)}?=`;
}

async function sendGmailBcc(
  accessToken: string,
  bccList: string[],
  subject: string,
  htmlBody: string
): Promise<{ sent: boolean; recipientCount: number; error?: string }> {
  const uniqueRecipients = Array.from(
    new Set(bccList.map((e) => e.trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))
  );
  if (uniqueRecipients.length === 0) {
    return { sent: false, recipientCount: 0, error: "NO_RECIPIENTS" };
  }

  const rawLines = [
    `Subject: ${encodeRfc2047(subject)}`,
    `Bcc: ${uniqueRecipients.join(", ")}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "",
    htmlBody,
  ];
  const raw = toBase64UrlUtf8(rawLines.join("\r\n"));

  const res = await fetchWithTimeout(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    },
    20000
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403 || errText.includes("insufficientPermissions") || errText.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")) {
      return { sent: false, recipientCount: uniqueRecipients.length, error: "GMAIL_SCOPE_MISSING" };
    }
    return { sent: false, recipientCount: uniqueRecipients.length, error: `GMAIL_ERROR_${res.status}` };
  }
  return { sent: true, recipientCount: uniqueRecipients.length };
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
  ].filter((l) => l !== "");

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

async function queryTableChecked<T>(queryPromise: Promise<{ data: T[] | null; error: { message: string } | null }>, label: string): Promise<T[]> {
  const { data, error } = await queryPromise;
  if (error) throw new Error(`DB_QUERY_ERROR (${label}): ${error.message}`);
  return data || [];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return jsonRes({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405, req);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonRes({ ok: false, error: "SERVER_MISCONFIGURED" }, 500);
    }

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
    const { data: owners, error: ownersErr } = await admin
      .from("propietaris")
      .select("pis, rol, auth_user_id, emails, actiu")
      .eq("actiu", true);

    if (ownersErr) {
      throw new Error(`OWNER_LOOKUP_FAILED: ${ownersErr.message}`);
    }

    const memberRecord = (owners || []).find(
      (o) =>
        o.auth_user_id === authData.user.id ||
        (Array.isArray(o.emails) && o.emails.some((e: string) => String(e).trim().toLowerCase() === userEmail))
    );
    if (!memberRecord) {
      return jsonRes({ ok: false, error: "FORBIDDEN" }, 403);
    }

    const isBoard = BOARD_ROLES.has(String(memberRecord.rol || "").trim().toLowerCase());
    const body = await req.json().catch(() => ({}));

    if (body.action === "list") {
      const accessToken = await getGoogleAccessTokenCached();
      const { data: cfgRow, error: cfgErr } = await admin
        .from("comunitat_config")
        .select("value")
        .eq("key", "drive_folders")
        .maybeSingle();
      if (cfgErr) throw new Error(`CONFIG_LOOKUP_FAILED: ${cfgErr.message}`);
      const folders = (cfgRow?.value || {}) as Record<string, string>;
      const [convFiles, comunicats, reglamentFiles] = await Promise.all([
        listDriveFolder(accessToken, folders.CONVOCATORIES_ACTES || ""),
        listDriveFolder(accessToken, folders.COMUNICATS || ""),
        listDriveFolder(accessToken, folders.REGLAMENT || ""),
      ]);
      return jsonRes({ ok: true, convFiles, comunicats, reglamentFiles }, 200, req);
    }

    if (body.action === "read_reglament") {
      const fileId = String(body.fileId || "").trim();
      if (!fileId) {
        return jsonRes({ ok: false, error: "MISSING_FILE_ID" }, 400, req);
      }
      const accessToken = await getGoogleAccessTokenCached();
      const { data: cfgRow, error: cfgErr } = await admin
        .from("comunitat_config")
        .select("value")
        .eq("key", "drive_folders")
        .maybeSingle();
      if (cfgErr) throw new Error(`CONFIG_LOOKUP_FAILED: ${cfgErr.message}`);
      const folders = (cfgRow?.value || {}) as Record<string, string>;
      const reglamentFiles = await listDriveFolder(accessToken, folders.REGLAMENT || "");
      const target = reglamentFiles.find((f) => f.id === fileId);
      if (!target) {
        return jsonRes({ ok: false, error: "FILE_NOT_FOUND" }, 404, req);
      }

      if (target.mimeType === "application/vnd.google-apps.document") {
        const expRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=text%2Fplain`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!expRes.ok) {
          throw new Error(`DRIVE_EXPORT_ERROR: ${expRes.status}`);
        }
        const content = await expRes.text();
        return jsonRes({
          ok: true,
          kind: "text",
          id: target.id,
          name: target.name,
          mimeType: target.mimeType,
          url: target.url,
          content,
        }, 200, req);
      }

      if (target.mimeType === "text/plain" || target.mimeType === "text/markdown") {
        const mediaRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!mediaRes.ok) {
          throw new Error(`DRIVE_MEDIA_ERROR: ${mediaRes.status}`);
        }
        const content = await mediaRes.text();
        return jsonRes({
          ok: true,
          kind: "text",
          id: target.id,
          name: target.name,
          mimeType: target.mimeType,
          url: target.url,
          content,
        }, 200, req);
      }

      if (target.mimeType === "application/pdf") {
        const mediaRes = await fetchWithTimeout(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!mediaRes.ok) {
          throw new Error(`DRIVE_PDF_ERROR: ${mediaRes.status}`);
        }
        const buf = new Uint8Array(await mediaRes.arrayBuffer());
        if (buf.byteLength > MAX_UPLOAD_BYTES) {
          return jsonRes({
            ok: true,
            kind: "link",
            id: target.id,
            name: target.name,
            mimeType: target.mimeType,
            url: target.url,
          }, 200, req);
        }
        let binary = "";
        const chunkSize = 0x8000;
        for (let i = 0; i < buf.length; i += chunkSize) {
          binary += String.fromCharCode(...buf.subarray(i, i + chunkSize));
        }
        const base64 = btoa(binary);
        return jsonRes({
          ok: true,
          kind: "pdf",
          id: target.id,
          name: target.name,
          mimeType: target.mimeType,
          url: target.url,
          base64,
        }, 200, req);
      }

      return jsonRes({
        ok: true,
        kind: "link",
        id: target.id,
        name: target.name,
        mimeType: target.mimeType,
        url: target.url,
      }, 200, req);
    }

    if (body.action === "upload_attachment") {
      const rawFileName = String(body.fileName || "").trim();
      const base64Data = String(body.base64Data || "");
      const mimeType = String(body.mimeType || "").trim().toLowerCase();
      if (!rawFileName || !base64Data) {
        return jsonRes({ ok: false, error: "MISSING_FILE_DATA" }, 400, req);
      }
      if (!ALLOWED_UPLOAD_MIMES.has(mimeType)) {
        return jsonRes({ ok: false, error: "MIME_NOT_ALLOWED" }, 415, req);
      }
      const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
      if (Math.floor((cleanBase64.length * 3) / 4) > MAX_UPLOAD_BYTES) {
        return jsonRes({ ok: false, error: "FILE_TOO_LARGE" }, 413, req);
      }
      const pisPrefix = sanitizeFileName(String(memberRecord.pis || "veins"));
      const safeName = `${pisPrefix}_${Date.now()}_${sanitizeFileName(rawFileName).slice(0, 80)}`;
      const accessToken = await getGoogleAccessTokenCached();
      const { data: cfgRow } = await admin
        .from("comunitat_config")
        .select("value")
        .eq("key", "drive_folders")
        .maybeSingle();
      const folders = (cfgRow?.value || {}) as Record<string, string>;
      const targetFolder = folders.ACTUACIONS_ADJUNT || folders.CONVOCATORIES_ACTES || DRIVE_FOLDERS.REUNIONS_DOCS;
      const uploaded = await uploadDriveBinary(accessToken, targetFolder, safeName, cleanBase64, mimeType);
      return jsonRes({ ok: true, ...uploaded }, 200, req);
    }

    // Només la Junta pot executar sincronitzacions d'escriptura, publicació de reunions i backups a Google Drive
    if (!isBoard) {
      return jsonRes({ ok: false, error: "FORBIDDEN_BOARD_ONLY" }, 403);
    }

    if (body.action === "publish_meeting_doc") {
      const fileName = String(body.fileName || "").trim();
      const htmlContent = String(body.htmlContent || "");
      if (!fileName || !htmlContent) {
        return jsonRes({ ok: false, error: "MISSING_DOC_CONTENT" }, 400);
      }
      const accessToken = await getGoogleAccessTokenCached();
      const { data: cfgRow } = await admin
        .from("comunitat_config")
        .select("value")
        .eq("key", "drive_folders")
        .maybeSingle();
      const folders = (cfgRow?.value || {}) as Record<string, string>;
      const targetFolder = folders.CONVOCATORIES_ACTES || DRIVE_FOLDERS.REUNIONS_DOCS;

      const doc = await upsertDriveGoogleDoc(accessToken, targetFolder, fileName, htmlContent);

      let emailResult: { sent: boolean; recipientCount: number; error?: string } | null = null;
      if (body.sendEmail) {
        const recipients: string[] = [];
        for (const o of owners || []) {
          if (Array.isArray(o.emails)) {
            for (const em of o.emails) {
              if (em) recipients.push(String(em));
            }
          }
        }
        const subject = String(body.emailSubject || fileName);
        const rawEmailHtml = String(body.emailHtml || htmlContent);
        const emailHtml = rawEmailHtml.replace(/__DRIVE_DOC_URL__/g, doc.url);
        emailResult = await sendGmailBcc(accessToken, recipients, subject, emailHtml);
      }

      return jsonRes({
        ok: true,
        doc,
        email: emailResult,
      });
    }

    const rawScopes: unknown[] = Array.isArray(body.scopes)
      ? body.scopes
      : [body.scope || "all"];
    const scopes = new Set<SyncScope>();
    for (const s of rawScopes) {
      const val = String(s) as SyncScope;
      if (!VALID_SCOPES.has(val)) {
        return jsonRes({ ok: false, error: "INVALID_SCOPE" }, 400);
      }
      scopes.add(val);
    }
    const syncAll = scopes.has("all");

    const accessToken = await getGoogleAccessTokenCached();
    const tasks: Array<Promise<SyncedFile[]>> = [];

    if (syncAll || scopes.has("propietaris")) {
      tasks.push((async () => {
        const [prop, res] = await Promise.all([
          queryTableChecked(admin.from("propietaris").select("*").order("id"), "propietaris"),
          queryTableChecked(admin.from("residents").select("*").order("pis").order("id"), "residents"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.PROPIETARIS,
            "propietaris.csv",
            toCsv(
              ["Pis", "Nom", "Cognoms", "Correu", "Emails", "Telèfon", "Rol", "Idioma", "Actiu", "Actualitzat"],
              prop,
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
              res,
              ["pis", "nom", "cognoms", "correu", "telefon", "updated_at"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("tresoreria")) {
      tasks.push((async () => {
        const [movs, quotes, derrames, derrPag, pressup] = await Promise.all([
          queryTableChecked(admin.from("moviments_banc").select("*").order("data", { ascending: false }), "moviments_banc"),
          queryTableChecked(admin.from("quotes_anuals").select("*").order("any_suffix", { ascending: false }).order("pis").order("mes"), "quotes_anuals"),
          queryTableChecked(admin.from("derrames").select("*").order("any_num", { ascending: false }), "derrames"),
          queryTableChecked(admin.from("derrames_pagaments").select("*").order("id_derrama").order("pis"), "derrames_pagaments"),
          queryTableChecked(admin.from("pressupostos_anuals").select("*").order("any_suffix", { ascending: false }).order("categoria").order("mes"), "pressupostos_anuals"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.TRESORERIA,
            "moviments_banc.csv",
            toCsv(
              ["ID_Hash", "Data", "Concepte", "Import", "Saldo", "Tipus", "Categoria", "Estat_Conciliacio", "Referencia"],
              movs,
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
              quotes,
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
              derrames,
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
              derrPag,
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
              pressup,
              ["any_suffix", "categoria", "mes", "estimat_eur", "real_eur"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("reunions")) {
      tasks.push((async () => {
        const [reunions, punts] = await Promise.all([
          queryTableChecked(admin.from("reunions").select("*").order("data", { ascending: false }), "reunions"),
          queryTableChecked(admin.from("punts_reunio").select("*").order("id_reunio").order("ordre"), "punts_reunio"),
        ]);
        const puntsByReunio = new Map<string, Record<string, unknown>[]>();
        for (const p of punts) {
          const idReu = String(p.id_reunio || "");
          const list = puntsByReunio.get(idReu) || [];
          list.push(p);
          puntsByReunio.set(idReu, list);
        }
        const uploads: Promise<SyncedFile>[] = [
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.REUNIONS,
            "reunions.csv",
            toCsv(
              ["ID_Reunió", "Tipus", "Data", "Hora", "Lloc", "Estat", "Assistents", "Observacions"],
              reunions,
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
              punts,
              ["id_punt", "id_reunio", "ordre", "titol", "descripcio", "decisio_junta", "detall_acord", "requereix_actuacio", "estat_execucio", "responsable", "data_limit", "notes_seguiment"]
            ),
            "text/csv"
          ),
          ...reunions.map((r) => {
            const idReu = String(r.id_reunio || "");
            const md = buildMeetingMarkdown(r, puntsByReunio.get(idReu) || []);
            const fname = sanitizeFileName(`${r.data || "sense-data"}_${r.tipus || "Reunio"}_${idReu}.md`);
            return upsertDriveFile(accessToken, DRIVE_FOLDERS.REUNIONS_DOCS, fname, md, "text/markdown");
          }),
        ];
        return await Promise.all(uploads);
      })());
    }

    if (syncAll || scopes.has("obres")) {
      tasks.push((async () => {
        const [obres, temes] = await Promise.all([
          queryTableChecked(admin.from("reformes_incidencies").select("*").order("any_num", { ascending: false }).order("data_actualitzacio", { ascending: false }), "reformes_incidencies"),
          queryTableChecked(admin.from("temes_pendents").select("*").order("data_alta", { ascending: false }), "temes_pendents"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.OBRES,
            "obres_reformes.csv",
            toCsv(
              ["ID", "Any", "Títol", "Descripció", "Proveïdor", "Pressupost_EUR", "Import_Final_EUR", "Estat", "Enllaç_Drive", "Data_Actualització"],
              obres,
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
              temes,
              ["id", "data_alta", "titol", "detall", "proposat_per", "estat", "prioritat"]
            ),
            "text/csv"
          ),
        ]);
      })());
    }

    if (syncAll || scopes.has("serveis")) {
      tasks.push((async () => {
        const [config, provs] = await Promise.all([
          queryTableChecked(admin.from("serveis_config").select("*").order("ordre").order("id"), "serveis_config"),
          queryTableChecked(admin.from("proveidors").select("*").order("ordre").order("id"), "proveidors"),
        ]);
        return await Promise.all([
          upsertDriveFile(
            accessToken,
            DRIVE_FOLDERS.SERVEIS,
            "serveis_config.csv",
            toCsv(
              ["Secció", "Clau", "Valor", "Notes", "Ordre"],
              config,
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
              provs,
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
        const results = await Promise.all(
          tables.map((t) => queryTableChecked(admin.from(t).select("*"), t))
        );
        const snapshot: Record<string, unknown> = {
          exported_at: new Date().toISOString(),
          community: "Comunitat Saturno",
          tables: {},
        };
        tables.forEach((t, i) => {
          (snapshot.tables as Record<string, unknown>)[t] = results[i];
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
    return jsonRes({ ok: false, error: "SYNC_DRIVE_FAILED" }, 500);
  }
});
