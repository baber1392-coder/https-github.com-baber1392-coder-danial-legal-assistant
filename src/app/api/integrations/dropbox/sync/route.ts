import { NextResponse } from "next/server";
import { getDropboxAdminContext, decryptDropboxToken, refreshDropboxAccessToken, dropboxApi, downloadDropboxFile } from "@/lib/dropbox";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

type DropboxEntry = { ".tag"?: string; id?: string; name?: string; path_lower?: string; path_display?: string; rev?: string; content_hash?: string; size?: number; server_modified?: string };
type ListResult = { entries?: DropboxEntry[]; cursor?: string; has_more?: boolean };

export async function POST() {
  const context = await getDropboxAdminContext();
  if ("error" in context) return NextResponse.json({ error: context.error }, { status: context.status });
  const { data: integration, error: integrationError } = await context.supabase.from("dropbox_integrations")
    .select("refresh_token_encrypted,root_path,sync_cursor").eq("office_id", context.officeId).maybeSingle();
  if (integrationError || !integration) return NextResponse.json({ error: "اتصال Dropbox برای این دفتر برقرار نیست." }, { status: 409 });
  const workerUrl = process.env.OCR_WORKER_URL;
  const workerToken = process.env.OCR_WORKER_TOKEN;
  if (!workerUrl || !workerToken) return NextResponse.json({ error: "سرویس OCR در Render پیکربندی نشده است." }, { status: 503 });

  try {
    const refreshToken = decryptDropboxToken(integration.refresh_token_encrypted);
    const accessToken = await refreshDropboxAccessToken(refreshToken);
    let listing: ListResult;
    if (integration.sync_cursor) {
      listing = await dropboxApi<ListResult>(accessToken, "files/list_folder/continue", { cursor: integration.sync_cursor });
    } else {
      listing = await dropboxApi<ListResult>(accessToken, "files/list_folder", {
        path: integration.root_path || "",
        recursive: true,
        include_deleted: false,
        include_non_downloadable_files: false,
        limit: 5,
      });
    }

    let processed = 0, skipped = 0, failed = 0;
    const entries = listing.entries ?? [];
    for (const entry of entries) {
      if (entry[".tag"] !== "file" || !entry.id || !entry.path_lower) { skipped++; continue; }
      const path = entry.path_lower;
      const name = entry.name ?? path.split("/").pop() ?? "document";
      const ext = name.toLowerCase().split(".").pop() ?? "";
      const supported = ["pdf", "jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp"].includes(ext);
      if (!supported || Number(entry.size ?? 0) > 50 * 1024 * 1024) { skipped++; continue; }

      const { data: previous } = await context.supabase.from("dropbox_documents")
        .select("id,rev,extraction_status").eq("office_id", context.officeId)
        .eq("dropbox_file_id", entry.id).maybeSingle();
      if (previous?.rev && previous.rev === entry.rev && previous.extraction_status === "completed") { skipped++; continue; }

      try {
        const bytes = await downloadDropboxFile(accessToken, path);
        if (!bytes.length || bytes.length > 50 * 1024 * 1024) { skipped++; continue; }
        const mime = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" :
          ext === "webp" ? "image/webp" : ext === "tif" || ext === "tiff" ? "image/tiff" :
          ext === "bmp" ? "image/bmp" : "image/jpeg";
        const form = new FormData();
        form.append("file", new Blob([new Uint8Array(bytes)], { type: mime }), name);
        const ocrResponse = await fetch(workerUrl.replace(/\/$/, "") + "/v1/ocr", {
          method: "POST", headers: { Authorization: "Bearer " + workerToken },
          body: form, cache: "no-store", signal: AbortSignal.timeout(105000),
        });
        if (!ocrResponse.ok) throw new Error("OCR worker HTTP " + ocrResponse.status);
        const ocr = await ocrResponse.json() as { status?: string; raw_text?: string; normalized_text?: string; confidence?: number | null; pages?: number };
        const status = ocr.status === "completed" && String(ocr.normalized_text ?? "").trim() ? "completed" : "needs_review";
        const { error: saveError } = await context.supabase.from("dropbox_documents").upsert({
          office_id: context.officeId, dropbox_file_id: entry.id, dropbox_path: entry.path_display ?? path,
          filename: name, mime_type: mime, file_size: bytes.length, rev: entry.rev ?? null,
          content_hash: entry.content_hash ?? null, modified_at: entry.server_modified ?? null,
          extraction_status: status, raw_extracted_text: ocr.raw_text ?? "",
          normalized_extracted_text: ocr.normalized_text ?? "", ocr_confidence: ocr.confidence ?? null,
          extraction_engine: "tesseract+ocrmypdf (fas+eng)", page_count: ocr.pages ?? null,
          synced_at: new Date().toISOString(), error_message: status === "completed" ? null : "متن قابل اتکا استخراج نشد؛ بازبینی دستی لازم است.",
        }, { onConflict: "office_id,dropbox_file_id" });
        if (saveError) throw new Error("ذخیره نتیجه OCR در پایگاه داده ناموفق بود.");
        processed++;
      } catch (error) {
        failed++;
        await context.supabase.from("dropbox_documents").upsert({
          office_id: context.officeId, dropbox_file_id: entry.id, dropbox_path: entry.path_display ?? path,
          filename: name, mime_type: ext === "pdf" ? "application/pdf" : "image/" + ext,
          file_size: entry.size ?? null, rev: entry.rev ?? null, content_hash: entry.content_hash ?? null,
          modified_at: entry.server_modified ?? null, extraction_status: "failed",
          synced_at: new Date().toISOString(),
          error_message: error instanceof Error ? error.message.slice(0, 300) : "خطای نامشخص OCR",
        }, { onConflict: "office_id,dropbox_file_id" });
      }
    }

    // Persist the returned cursor even when has_more is false; Dropbox uses it to detect later changes.
    const nextCursor = listing.cursor ?? integration.sync_cursor ?? null;
    const { error: cursorError } = await context.supabase.from("dropbox_integrations")
      .update({ sync_cursor: nextCursor, updated_at: new Date().toISOString() })
      .eq("office_id", context.officeId);
    if (cursorError) throw new Error("ثبت نشانگر ادامه همگام‌سازی ناموفق بود.");
    return NextResponse.json({
      status: listing.has_more ? "more_available" : "page_complete",
      processed, skipped, failed, scanned: entries.length, hasMore: Boolean(listing.has_more),
      message: listing.has_more ? "این بخش پردازش شد؛ برای ادامه، همگام‌سازی را دوباره اجرا کنید." : "بررسی این نوبت از پوشه Dropbox به پایان رسید.",
    });
  } catch (error) {
    console.error("Dropbox sync failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "همگام‌سازی Dropbox ناموفق بود." }, { status: 502 });
  }
}
