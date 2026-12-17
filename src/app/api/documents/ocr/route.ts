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

export async function POST(request: Request) {
  let context: Awaited<ReturnType<typeof requireOffice>>;
  try {
    context = await requireOffice();
  } catch {
    return NextResponse.json({ error: "احراز هویت یا دسترسی دفتر معتبر نیست." }, { status: 401 });
  }
  const { supabase, office, role } = context;
  if (!["owner", "admin", "lawyer"].includes(String(role))) {
    return NextResponse.json({ error: "برای اجرای OCR این سند، نقش ویرایش اسناد لازم است." }, { status: 403 });
  }

  const workerUrl = process.env.OCR_WORKER_URL;
  const workerToken = process.env.OCR_WORKER_TOKEN;
  if (!workerUrl || !workerToken) {
    return NextResponse.json({ error: "سرویس OCR به وب‌اپ متصل نشده است." }, { status: 503 });
  }

  let body: { document_id?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 }); }
  const documentId = String(body.document_id ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(documentId)) {
    return NextResponse.json({ error: "شناسه سند معتبر نیست." }, { status: 400 });
  }

  const { data: document, error: readError } = await supabase
    .from("case_documents")
    .select("id,office_id,case_id,storage_path,original_filename,content_type,size_bytes,checksum_sha256,extraction_status")
    .eq("id", documentId)
    .eq("office_id", office.id)
    .maybeSingle();
  if (readError || !document) {
    return NextResponse.json({ error: "سند در محدوده دسترسی این دفتر پیدا نشد." }, { status: 404 });
  }
  if (!document.case_id || !document.storage_path) {
    return NextResponse.json({ error: "سند فاقد پرونده یا مسیر ذخیره‌سازی معتبر است." }, { status: 422 });
  }
  if (String(document.storage_path).startsWith("Dropbox:")) {
    return NextResponse.json(
      { error: "این سند فعلاً فقط با شناسه Dropbox ثبت شده و در مخزن خصوصی وب‌اپ ذخیره نشده است. ابتدا باید از مسیر مجاز Dropbox به فضای ذخیره‌سازی خصوصی پرونده منتقل شود." },
      { status: 409 }
    );
  }
  if (!/^application\/pdf$|^image\//i.test(String(document.content_type))) {
    return NextResponse.json({ error: "قالب فعلاً برای OCR تصویر یا PDF نیست؛ سند دست‌نخورده باقی ماند." }, { status: 415 });
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from("case-documents").download(document.storage_path);
  if (downloadError || !blob) {
    return NextResponse.json({ error: "دریافت باینری سند از مخزن خصوصی ناموفق بود." }, { status: 502 });
  }
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (!bytes.length || bytes.length > 50 * 1024 * 1024) {
    return NextResponse.json({ error: "اندازه باینری سند خارج از محدوده مجاز است." }, { status: 413 });
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (document.extraction_status === "completed" && document.checksum_sha256 === sha256) {
    return NextResponse.json({ status: "completed", unchanged: true, document_id: documentId });
  }

  const { error: processingError } = await supabase.from("case_documents")
    .update({ extraction_status: "processing" })
    .eq("id", documentId).eq("office_id", office.id);
  if (processingError) {
    return NextResponse.json({ error: "ثبت وضعیت پردازش مجاز نبود: " + processingError.message }, { status: 403 });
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
    if (!response.ok) throw new Error("OCR worker HTTP " + response.status);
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
      return NextResponse.json({ status: "failed", reason: "OCR متن قابل اتکایی استخراج نکرد؛ کنترل دستی لازم است." }, { status: 422 });
    }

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

    // Mark the document completed only after both extracted text and searchable chunks are persisted.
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
    return NextResponse.json({
      status: "completed", document_id: documentId, pages: result.pages ?? null,
      characters: normalized.length, chunks: chunks.length, confidence: result.confidence ?? null,
    });
  } catch (error) {
    await supabase.from("case_documents").update({ extraction_status: "failed" })
      .eq("id", documentId).eq("office_id", office.id);
    return NextResponse.json({ error: error instanceof Error ? error.message : "پردازش OCR ناموفق بود." }, { status: 502 });
  }
}
