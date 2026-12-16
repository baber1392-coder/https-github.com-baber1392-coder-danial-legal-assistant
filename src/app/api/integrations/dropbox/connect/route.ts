import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getDropboxAdminContext } from "@/lib/dropbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const context = await getDropboxAdminContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const appKey = process.env.DROPBOX_APP_KEY;
  if (!appKey || !(process.env.DROPBOX_TOKEN_ENCRYPTION_KEY || process.env.SLACK_TOKEN_ENCRYPTION_KEY)) {
    return NextResponse.json({ error: "تنظیمات برنامه Dropbox در Render کامل نیست. DROPBOX_APP_KEY و کلید رمزگذاری باید ثبت شوند." }, { status: 503 });
  }

  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const redirectUri = process.env.DROPBOX_REDIRECT_URI || new URL("/api/integrations/dropbox/callback", request.url).toString();
  const authorize = new URL("https://www.dropbox.com/oauth2/authorize");
  authorize.searchParams.set("client_id", appKey);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("token_access_type", "offline");
  authorize.searchParams.set("scope", "files.metadata.read files.content.read account_info.read");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("redirect_uri", redirectUri);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");

  const response = NextResponse.redirect(authorize);
  const cookieOptions = {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const,
    path: "/api/integrations/dropbox/callback", maxAge: 600,
  };
  response.cookies.set("danial_dropbox_oauth_state", state, cookieOptions);
  response.cookies.set("danial_dropbox_pkce_verifier", verifier, cookieOptions);
  return response;
}
