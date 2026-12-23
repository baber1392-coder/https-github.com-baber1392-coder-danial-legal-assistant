import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { requireOffice } from "@/lib/supabase/office";

export const runtime = "nodejs";
export const maxDuration = 120;

function splitText(text: string, limit = 10000) {
  const chunks: string[] = [];
  let current = "";
  for (const paragraph of text.split(/\n{2,}/)) {
    const piece = paragraph.trim();
    if (!piece) continue;
    if (piece.length > limit) {
      if (current) { chunks.push(current); current = ""; }
      for (let i = 0; i < piece.length; i += limit) chunks.push(piece.slice(i, i + limit));
      continue;
    }
    if (current && current.length + piece.length + 2 > limit) {
      chunks.push(current);
      current = piece;
    } else {
      current = current ? current + "\n\n" + piece : piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function jsonError(status: number, code: string, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, code, error, ...extra }, { status });
}

export async function POST(request: Request) {
  let context: Awaited<ReturnType<typeof requireOffice>>;
  try {
    context = await requireOffice();
  } catch {
    return jsonError(401, "unauthorized", "احراز هویت یا دسترسی دفتر معتبر نیست.");
  }
  const { supabase, office, role } = context;
  if (!["owner", "admin", "lawyer"].includes(String(role))) {
    return jsonError(403, "forbidden_role", "برای اجرای OCR این سند، نقش ویرایش اسناد لازم است.");
  }

  const workerUrl = process.env.OCR_WORKER_URL;
  const workerToken = process.env.OCR_WORKER_TOKEN;
  if (!workerUrl || !workerToken) {
    return jsonError(503, "ocr_not_configured", "سرویس OCR به وب‌اپ متصل نشده است. متغیرهای OCR_WORKER_URL و OCR_WORKER_TOKEN را در Render تنظیم کنید.");
  }

  let body: { document_id?: string };
  try { body = await request.json(); }
  catch { return jsonError(400, "invalid_json", "درخواست نامعتبر است."); }
  const documentId = String(body.document_id ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(documentId)) {
    return jsonError(400, "invalid_document_id", "شناسه سند معتبر نیست.");
  }

  const { data: document, error: readError } = await supabase
    .from("case_documents")
    .select("id,office_id,case_id,storage_path,original_filename,content_type,size_bytes,checksum_sha256,extraction_status")
    .eq("id", documentId)
    .eq("office_id", office.id)
    .maybeSingle();
  if (readError || !document) {
    return jsonError(404, "document_not_found", "سند در محدوده دسترسی این دفتر پیدا نشد.");
  }
  if (!document.case_id || !document.storage_path) {
    return jsonError(422, "document_incomplete", "سند فاقد پرونده یا مسیر ذخیره‌سازی معتبر است.");
  }
  if (!/^application\/pdf$|^image\//i.test(String(document.content_type))) {
    return jsonError(415, "unsupported_type", "قالب فعلاً برای OCR تصویر یا PDF نیست؛ سند دست‌نخورده باقی ماند.");
  }

  if (document.extraction_status === "processing") {
    return jsonError(409, "already_processing", "همین سند در حال پردازش OCR است. چند لحظه بعد دوباره تلاش کنید.");
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from("case-documents").download(document.storage_path);
  if (downloadError || !blob) {
    return jsonError(502, "storage_download_failed", "دریافت باینری سند از مخزن خصوصی ناموفق بود.");
  }
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (!bytes.length || bytes.length > 50 * 1024 * 1024) {
    return jsonError(413, "invalid_size", "اندازه باینری سند خارج از محدوده مجاز است.");
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (document.extraction_status === "completed" && document.checksum_sha256 === sha256) {
    return NextResponse.json({ ok: true, status: "completed", unchanged: true, document_id: documentId });
  }

  const { error: processingError } = await supabase.from("case_documents")
    .update({ extraction_status: "processing" })
    .eq("id", documentId).eq("office_id", office.id);
  if (processingError) {
    return jsonError(403, "status_update_denied", "ثبت وضعیت پردازش مجاز نبود: " + processingError.message);
  }

  try {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: String(document.content_type || "application/octet-stream") }), String(document.original_filename || "document"));
    const endpoint = workerUrl.replace(/\/$/, "") + "/v1/ocr";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: "Bearer " + workerToken },
      body: form,
      signal: AbortSignal.timeout(110000),
      cache: "no-store",
    });
    if (!response.ok) {
      let detail = "OCR worker HTTP " + response.status;
      try {
        const errBody = await response.json() as { detail?: string; error?: string };
        detail = String(errBody.detail ?? errBody.error ?? detail);
      } catch {
        // ignore non-json error body
      }
      throw new Error(detail);
    }
    const result = await response.json() as {
      status?: string; raw_text?: string; normalized_text?: string;
      pages?: number; confidence?: number | null; engine?: string;
    };
    const raw = String(result.raw_text ?? "");
    const normalized = String(result.normalized_text ?? "");
    if (result.status !== "completed" || !raw.trim() || !normalized.trim()) {
      await supabase.from("case_documents").update({
        extraction_status: "failed", checksum_sha256: sha256,
        extraction_engine: String(result.engine ?? "tesseract+ocrmypdf"),
      }).eq("id", documentId).eq("office_id", office.id);
      return NextResponse.json({
        ok: false,
        code: "empty_ocr_text",
        status: "failed",
        reason: "OCR متن قابل اتکایی استخراج نکرد؛ کنترل دستی لازم است.",
        document_id: documentId,
      }, { status: 422 });
    }

    const { error: saveError } = await supabase.from("case_documents").update({
      extracted_text: normalized,
      raw_extracted_text: raw,
      normalized_extracted_text: normalized,
      extraction_status: "completed",
      extracted_at: new Date().toISOString(),
      page_count: Number(result.pages ?? 0) || null,
      checksum_sha256: sha256,
      ocr_confidence: typeof result.confidence === "number" ? result.confidence : null,
      extraction_engine: String(result.engine ?? "tesseract+ocrmypdf (fas+eng)"),
    }).eq("id", documentId).eq("office_id", office.id);
    if (saveError) throw new Error("ذخیره متن OCR در پایگاه داده ناموفق بود.");

    const chunks = splitText(normalized).map((content, chunk_index) => ({
      office_id: office.id, case_id: document.case_id, document_id: documentId,
      chunk_index, content,
    }));
    if (chunks.length) {
      const { error: clearError } = await supabase.from("case_document_chunks")
        .delete().eq("document_id", documentId).eq("office_id", office.id);
      if (clearError) throw new Error("پاک‌سازی قطعه‌های قدیمی مجاز نبود.");
      const { error: chunkError } = await supabase.from("case_document_chunks").insert(chunks);
      if (chunkError) throw new Error("ثبت قطعه‌های متن OCR ناموفق بود.");
    }
    return NextResponse.json({
      ok: true,
      status: "completed",
      document_id: documentId,
      pages: result.pages ?? null,
      characters: normalized.length,
      chunks: chunks.length,
      confidence: result.confidence ?? null,
    });
  } catch (error) {
    await supabase.from("case_documents").update({ extraction_status: "failed" })
      .eq("id", documentId).eq("office_id", office.id);
    const message = error instanceof Error ? error.message : "پردازش OCR ناموفق بود.";
    return jsonError(502, "ocr_failed", message, { document_id: documentId, status: "failed" });
  }
}
