import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { encryptDropboxToken, getDropboxAdminContext } from "@/lib/dropbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function finish(request: NextRequest, status: string) {
  const response = NextResponse.redirect(new URL("/dashboard/integrations/dropbox?status=" + encodeURIComponent(status), request.url));
  response.cookies.delete("danial_dropbox_oauth_state");
  response.cookies.delete("danial_dropbox_pkce_verifier");
  return response;
}

export async function GET(request: NextRequest) {
  const context = await getDropboxAdminContext();
  if ("error" in context) return finish(request, "access_denied");
  const expected = request.cookies.get("danial_dropbox_oauth_state")?.value ?? "";
  const received = request.nextUrl.searchParams.get("state") ?? "";
  const verifier = request.cookies.get("danial_dropbox_pkce_verifier")?.value ?? "";
  if (!expected || !received || expected.length !== received.length || !verifier ||
      !timingSafeEqual(Buffer.from(expected), Buffer.from(received))) return finish(request, "invalid_state");
  if (request.nextUrl.searchParams.get("error")) return finish(request, "cancelled");
  const code = request.nextUrl.searchParams.get("code");
  const appKey = process.env.DROPBOX_APP_KEY;
  const redirectUri = process.env.DROPBOX_REDIRECT_URI || new URL("/api/integrations/dropbox/callback", request.url).toString();
  if (!code || !appKey || !(process.env.DROPBOX_TOKEN_ENCRYPTION_KEY || process.env.SLACK_TOKEN_ENCRYPTION_KEY)) return finish(request, "configuration_error");

  try {
    const response = await fetch("https://api.dropboxapi.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, grant_type: "authorization_code", redirect_uri: redirectUri,
        client_id: appKey, code_verifier: verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json();
    if (!response.ok || !result.access_token || !result.refresh_token) {
      console.error("Dropbox OAuth PKCE exchange failed", { status: response.status, error: result.error ?? "invalid_oauth_response" });
      return finish(request, "oauth_failed");
    }
    const accountResponse = await fetch("https://api.dropboxapi.com/2/users/get_current_account", {
      method: "POST", headers: { Authorization: "Bearer " + result.access_token },
      cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (!accountResponse.ok) return finish(request, "account_check_failed");
    const account = await accountResponse.json();
    const rootPath = process.env.DROPBOX_ROOT_PATH || "/بایگانی خصوصی دانیال/دانیال";
    const { error } = await context.supabase.from("dropbox_integrations").upsert({
      office_id: context.officeId,
      connected_by: context.user.id,
      account_id: account.account_id ?? null,
      account_name: account.name?.display_name ?? "Dropbox account",
      refresh_token_encrypted: encryptDropboxToken(result.refresh_token),
      granted_scopes: typeof result.scope === "string" ? result.scope.split(" ").filter(Boolean) : ["files.metadata.read", "files.content.read", "account_info.read"],
      root_path: rootPath,
      sync_cursor: null,
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "office_id" });
    if (error) {
      console.error("Dropbox integration save failed", error.message);
      return finish(request, "save_failed");
    }
    return finish(request, "connected");
  } catch (error) {
    console.error("Dropbox OAuth PKCE callback failed", error);
    return finish(request, "callback_failed");
  }
}
