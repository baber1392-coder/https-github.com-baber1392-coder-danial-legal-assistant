import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export async function getDropboxAdminContext() {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return { error: "برای مدیریت اتصال Dropbox ابتدا وارد سامانه شوید.", status: 401 as const };
  const { data: membership, error } = await supabase
    .from("office_memberships").select("office_id,role").eq("user_id", auth.user.id)
    .eq("status", "active").in("role", ["owner", "admin"]).limit(1).maybeSingle();
  if (error) return { error: "بررسی دسترسی دفتر انجام نشد.", status: 500 as const };
  if (!membership) return { error: "فقط مالک یا مدیر دفتر مجاز به مدیریت اتصال Dropbox است.", status: 403 as const };
  return { supabase, user: auth.user, officeId: membership.office_id };
}

function encryptionKey() {
  const secret = process.env.DROPBOX_TOKEN_ENCRYPTION_KEY || process.env.SLACK_TOKEN_ENCRYPTION_KEY;
  if (!secret) throw new Error("DROPBOX_TOKEN_ENCRYPTION_KEY is not configured");
  return createHash("sha256").update(secret, "utf8").digest();
}

export function encryptDropboxToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decryptDropboxToken(payload: string) {
  const [ivText, tagText, encryptedText] = payload.split(".");
  if (!ivText || !tagText || !encryptedText) throw new Error("Stored Dropbox token has an invalid format");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64url")), decipher.final()]).toString("utf8");
}

// Dropbox tokens are obtained with PKCE in connect/route.ts. PKCE refresh requests
// use client_id without an app secret; requiring DROPBOX_APP_SECRET breaks the
// server-side refresh even though the original authorization was valid.
export async function refreshDropboxAccessToken(refreshToken: string) {
  const appKey = process.env.DROPBOX_APP_KEY;
  if (!appKey) throw new Error("DROPBOX_APP_KEY is not configured");
  const response = await fetch("https://api.dropbox.com/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: appKey,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error("Dropbox access-token refresh failed (HTTP " + response.status + ")");
  }
  return String(result.access_token);
}

export async function dropboxApi<T = any>(accessToken: string, endpoint: string, body: Record<string, unknown> = {}) {
  const response = await fetch("https://api.dropboxapi.com/2/" + endpoint, {
    method: "POST",
    headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error("Dropbox API " + endpoint + " failed (HTTP " + response.status + ")");
  return data as T;
}

export async function downloadDropboxFile(accessToken: string, path: string) {
  const response = await fetch("https://content.dropboxapi.com/2/files/download", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + accessToken,
      "Dropbox-API-Arg": JSON.stringify({ path }),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error("Dropbox file download failed (HTTP " + response.status + ")");
  return Buffer.from(await response.arrayBuffer());
}
