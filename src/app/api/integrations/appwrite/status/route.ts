import { NextResponse } from "next/server";
import { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID } from "@/lib/appwrite";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const apiKey = process.env.APPWRITE_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { status: "not_configured", message: "کلید اتصال Appwrite در سرور تنظیم نشده است." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    // This server-side request validates the actual project and API key.
    // Keeping it on the server avoids browser CORS restrictions and never exposes the key.
    const response = await fetch(`${APPWRITE_ENDPOINT}/databases?limit=1`, {
      method: "GET",
      headers: {
        "X-Appwrite-Project": APPWRITE_PROJECT_ID,
        "X-Appwrite-Key": apiKey,
        "Accept": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 401 || response.status === 403) {
      return NextResponse.json(
        { status: "auth_error", message: "Appwrite در دسترس است، اما کلید سرور معتبر نیست یا مجوز databases.read ندارد." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        { status: "upstream_error", message: `پاسخ Appwrite ناموفق بود (HTTP ${response.status}).` },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = await response.json() as { total?: number };
    return NextResponse.json(
      {
        status: "connected",
        message: "اتصال سرور به پروژه Appwrite تأیید شد.",
        databaseCount: typeof data.total === "number" ? data.total : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { status: "unreachable", message: "سرور دانیال نتوانست به Appwrite متصل شود." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
