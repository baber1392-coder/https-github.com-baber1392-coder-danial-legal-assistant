import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getSlackAdminContext } from "@/lib/slack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const context = await getSlackAdminContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });

  const required = ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET", "SLACK_TOKEN_ENCRYPTION_KEY"] as const;
  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    return NextResponse.json({
      error: "تنظیمات Slack ناقص است. متغیرهای زیر در محیط اجرایی خالی یا تنظیم‌نشده‌اند.",
      missing,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const state = randomBytes(32).toString("base64url");
  const redirectUri = process.env.SLACK_REDIRECT_URI || new URL("/api/integrations/slack/callback", request.url).toString();
  const authorize = new URL("https://slack.com/oauth/v2/authorize");
  authorize.searchParams.set("client_id", process.env.SLACK_CLIENT_ID!.trim());
  authorize.searchParams.set("scope", "channels:read,channels:history,groups:read,groups:history,users:read");
  authorize.searchParams.set("redirect_uri", redirectUri);
  authorize.searchParams.set("state", state);
  const response = NextResponse.redirect(authorize);
  response.cookies.set("danial_slack_oauth_state", state, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/api/integrations/slack/callback", maxAge: 600,
  });
  return response;
}
