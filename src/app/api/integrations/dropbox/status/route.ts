import { NextResponse } from "next/server";
import { getDropboxAdminContext } from "@/lib/dropbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const context = await getDropboxAdminContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const { data, error } = await context.supabase.from("dropbox_integrations")
    .select("account_name,root_path,connected_at,granted_scopes,sync_cursor")
    .eq("office_id", context.officeId).maybeSingle();
  if (error) return NextResponse.json({ error: "وضعیت اتصال Dropbox خوانده نشد." }, { status: 500 });
  const { count } = await context.supabase.from("dropbox_documents")
    .select("id", { count: "exact", head: true }).eq("office_id", context.officeId);
  return NextResponse.json({
    connected: Boolean(data),
    accountName: data?.account_name ?? null,
    rootPath: data?.root_path ?? process.env.DROPBOX_ROOT_PATH ?? "/بایگانی خصوصی دانیال/دانیال",
    connectedAt: data?.connected_at ?? null,
    scopes: data?.granted_scopes ?? [],
    documents: count ?? 0,
    appConfigured: Boolean(process.env.DROPBOX_APP_KEY && process.env.DROPBOX_APP_SECRET && (process.env.DROPBOX_TOKEN_ENCRYPTION_KEY || process.env.SLACK_TOKEN_ENCRYPTION_KEY)),
  }, { headers: { "Cache-Control": "no-store" } });
}
