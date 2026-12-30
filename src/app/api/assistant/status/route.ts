import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assistantProviderLabel, getAssistantRuntimeConfig } from "@/lib/assistant/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "برای مشاهده وضعیت دستیار ابتدا وارد سامانه شوید." }, { status: 401 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("office_memberships")
    .select("office_id,role")
    .eq("user_id", authData.user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    return NextResponse.json({ error: "بررسی دسترسی دفتر انجام نشد." }, { status: 500 });
  }
  if (!membership || !["owner", "admin", "lawyer", "staff"].includes(membership.role)) {
    return NextResponse.json({ error: "حساب شما به دستیار دفتر دسترسی ندارد." }, { status: 403 });
  }

  const config = getAssistantRuntimeConfig();
  return NextResponse.json({
    status: config.provider ? "configured" : "not_configured",
    databaseMembership: "verified",
    provider: config.provider,
    providerLabel: assistantProviderLabel(config.provider),
    model: config.model,
    providerConfigured: Boolean(config.provider),
    configuredProviders: config.configuredProviders,
    checkedAt: new Date().toISOString(),
    note: "این بررسی وجود تنظیمات و عضویت دفتر را تأیید می‌کند؛ اعتبار کلید، سهمیه و پاسخ مدل با آن آزموده نمی‌شود.",
  }, { headers: { "Cache-Control": "no-store" } });
}
