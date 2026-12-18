import { NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { requireOffice } from "@/lib/supabase/office";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

type NoticeFields = {
  caseNumber: string | null;
  archiveNumber: string | null;
  branch: string | null;
  noticeDate: string | null;
  issueDate: string | null;
  noticeType: string | null;
  subject: string | null;
};

function normalizeDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function capture(text: string, pattern: RegExp) {
  const match = text.match(pattern);
  return match?.[1]?.replace(/[،,؛;:：]+$/, "").trim() || null;
}

function extractNoticeFields(raw: string): NoticeFields {
  const text = normalizeDigits(raw).replace(/\r/g, "");
  const date = "(\\d{4}[/-]\\d{1,2}[/-]\\d{1,2})";
  return {
    caseNumber: capture(text, /شماره\s*پرونده\s*[:：]?\s*([0-9]{8,30})/),
    archiveNumber: capture(text, /شماره\s*بایگانی\s*[:：]?\s*([0-9]{3,30})/),
    branch: capture(text, /(?:شعبه|شعبهٔ)\s*[:：]?\s*([^\n،,]{1,70})/),
    noticeDate: capture(text, new RegExp("تاریخ\\s*(?:ابلاغ|وصول)\\s*[:：]?\\s*" + date)),
    issueDate: capture(text, new RegExp("تاریخ\\s*(?:صدور|تنظیم)\\s*[:：]?\\s*" + date)),
    noticeType: capture(text, /(?:نوع\s*ابلاغ|عنوان\s*ابلاغیه)\s*[:：]?\s*([^\n]{2,100})/),
    subject: capture(text, /(?:موضوع\s*ابلاغیه|موضوع)\s*[:：]?\s*([^\n]{2,180})/),
  };
}


function splitText(text: string, limit = 10000) {
  const chunks: string[] = [];
  let current = "";
  for (const paragraph of text.split(/\\n{2,}/)) {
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
      current = current ? current + "\\n\\n" + piece : piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function matchCase(supabase: Awaited<ReturnType<typeof requireOffice>>["supabase"], officeId: string, fields: NoticeFields) {
  const [byNumber, byArchive] = await Promise.all([
    fields.caseNumber
      ? supabase.from("cases").select("id,title,case_number,archive_number").eq("office_id", officeId).eq("case_number", fields.caseNumber).limit(5)
      : Promise.resolve({ data: [], error: null }),
    fields.archiveNumber
      ? supabase.from("cases").select("id,title,case_number,archive_number").eq("office_id", officeId).eq("archive_number", fields.archiveNumber).limit(5)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (byNumber.error || byArchive.error) return { matched: null, reason: "خطا در تطبیق شناسه پرونده" };
  const numberRows = byNumber.data ?? [];
  const archiveRows = byArchive.data ?? [];
  if (!numberRows.length && !archiveRows.length) return { matched: null, reason: "شناسه دقیق و یکتایی برای تطبیق یافت نشد" };

  if (numberRows.length && archiveRows.length) {
    const archiveIds = new Set(archiveRows.map((row) => row.id));
    const intersection = numberRows.filter((row) => archiveIds.has(row.id));
    if (intersection.length === 1) return { matched: intersection[0], reason: "تطبیق هم‌زمان شماره پرونده و بایگانی" };
    return { matched: null, reason: "شناسه‌های استخراج‌شده با هم منطبق نیستند یا نتیجه مبهم است" };
  }

  const onlyRows = numberRows.length ? numberRows : archiveRows;
  if (onlyRows.length === 1) {
    return { matched: onlyRows[0], reason: numberRows.length ? "تطبیق دقیق شماره پرونده" : "تطبیق دقیق شماره بایگانی" };
  }
  return { matched: null, reason: "بیش از یک پرونده با شناسه استخراج‌شده تطبیق دارد" };
}

export async function POST(request: Request) {
  let context: Awaited<ReturnType<typeof requireOffice>>;
  try {
    context = await requireOffice();
  } catch {
    return NextResponse.json({ error: "احراز هویت یا دسترسی دفتر معتبر نیست." }, { status: 401 });
  }

  const { supabase, office, user, role } = context;
  if (!["owner", "admin", "lawyer"].includes(String(role))) {
    return NextResponse.json({ error: "برای ثبت ابلاغیه، نقش مجاز دفتر لازم است." }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return NextResponse.json({ error: "مبدأ درخواست معتبر نیست." }, { status: 403 });
    } catch {
      return NextResponse.json({ error: "مبدأ درخواست معتبر نیست." }, { status: 403 });
    }
  }

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "فرم بارگذاری معتبر نیست." }, { status: 400 }); }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "فایل PDF یا تصویر ابلاغیه انتخاب نشده است." }, { status: 400 });
  if (file.size <= 0 || file.size > 40 * 1024 * 1024) {
    return NextResponse.json({ error: "حجم فایل باید بیشتر از صفر و حداکثر ۴۰ مگابایت باشد." }, { status: 413 });
  }

  const filename = file.name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 180) || "sana-notice";
  const lower = filename.toLowerCase();
  const extension = lower.split(".").pop() ?? "";
  const inferredType = extension === "pdf" ? "application/pdf" :
    extension === "png" ? "image/png" : extension === "webp" ? "image/webp" :
    extension === "tif" || extension === "tiff" ? "image/tiff" :
    extension === "bmp" ? "image/bmp" : extension === "gif" ? "image/gif" :
    extension === "jpg" || extension === "jpeg" ? "image/jpeg" : "application/octet-stream";
  const contentType = file.type && file.type !== "application/octet-stream" ? file.type : inferredType;
  if (!(contentType === "application/pdf" || /^image\/(jpeg|png|webp|tiff|bmp|gif)$/i.test(contentType))) {
    return NextResponse.json({ error: "فقط PDF یا تصویر متعارف ابلاغیه پذیرفته می‌شود." }, { status: 415 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const { data: duplicate, error: duplicateError } = await supabase.from("case_documents")
    .select("id,case_id,original_filename,extraction_status")
    .eq("office_id", office.id).eq("checksum_sha256", checksum).limit(1).maybeSingle();
  if (duplicateError) return NextResponse.json({ error: "بررسی تکراری‌بودن سند انجام نشد." }, { status: 500 });
  if (duplicate) {
    return NextResponse.json({
      status: "duplicate", documentId: duplicate.id, extractionStatus: duplicate.extraction_status,
      message: "این فایل قبلاً در بایگانی دفتر ثبت شده است؛ رکورد تکراری ایجاد نشد.",
    });
  }

  let rawText = "";
  let normalizedText = "";
  let pages: number | null = null;
  let confidence: number | null = null;
  let engine = "";
  let extractionStatus: "completed" | "pending" | "failed" = "pending";
  let extractionMessage = "فایل ذخیره می‌شود؛ سرویس OCR در دسترس یا پیکربندی‌شده نیست.";

  const workerUrl = process.env.OCR_WORKER_URL;
  const workerToken = process.env.OCR_WORKER_TOKEN;
  if (workerUrl && workerToken) {
    try {
      const body = new FormData();
      body.append("file", new Blob([bytes], { type: contentType }), filename);
      body.append("local_only", "true");
      const response = await fetch(workerUrl.replace(/\/$/, "") + "/v1/ocr", {
        method: "POST",
        headers: { Authorization: "Bearer " + workerToken },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(105000),
      });
      if (!response.ok) throw new Error("OCR worker HTTP " + response.status);
      const result = await response.json() as {
        status?: string; raw_text?: string; normalized_text?: string;
        pages?: number; confidence?: number | null; engine?: string;
      };
      rawText = String(result.raw_text ?? "");
      normalizedText = String(result.normalized_text ?? "");
      pages = Number(result.pages ?? 0) || null;
      confidence = typeof result.confidence === "number" ? result.confidence : null;
      engine = String(result.engine ?? "unknown");
      if (result.status === "completed" && normalizedText.trim()) {
        extractionStatus = "completed";
        extractionMessage = "متن ابلاغیه با OCR استخراج شد.";
      } else {
        extractionStatus = "failed";
        extractionMessage = "فایل ذخیره می‌شود، اما OCR متن قابل اتکایی استخراج نکرد؛ بازبینی لازم است.";
      }
    } catch {
      extractionStatus = "pending";
      extractionMessage = "فایل ذخیره می‌شود؛ OCR به علت اختلال موقت تکمیل نشد و نیازمند تلاش مجدد است.";
    }
  }

  const fields = normalizedText ? extractNoticeFields(normalizedText) : {
    caseNumber: null, archiveNumber: null, branch: null, noticeDate: null,
    issueDate: null, noticeType: null, subject: null,
  };
  const match = normalizedText
    ? await matchCase(supabase, office.id, fields)
    : { matched: null, reason: "برای تطبیق خودکار، متن OCR لازم است" };

  const storagePath = office.id + "/sana-intake/" + randomUUID() + "/" + filename;
  const { error: uploadError } = await supabase.storage.from("case-documents")
    .upload(storagePath, new Blob([bytes], { type: contentType }), { upsert: false, contentType });
  if (uploadError) return NextResponse.json({ error: "ذخیره فایل در مخزن خصوصی دفتر ناموفق بود." }, { status: 502 });

  const notes = [
    "ورودی از ناظر ثنا؛ فایل توسط کاربر از مسیر مجاز ارائه شده است.",
    match.reason,
    fields.caseNumber ? "شماره پرونده استخراج‌شده: " + fields.caseNumber : null,
    fields.archiveNumber ? "شماره بایگانی استخراج‌شده: " + fields.archiveNumber : null,
    fields.noticeDate ? "تاریخ ابلاغ استخراج‌شده: " + fields.noticeDate : null,
    fields.issueDate ? "تاریخ صدور استخراج‌شده: " + fields.issueDate : null,
  ].filter(Boolean).join("\n");

  const { data: saved, error: saveError } = await supabase.from("case_documents").insert({
    office_id: office.id,
    case_id: match.matched?.id ?? null,
    original_filename: filename,
    content_type: contentType,
    size_bytes: bytes.length,
    storage_path: storagePath,
    document_type: "other",
    source_label: "ثنا",
    notes,
    uploaded_by: user.id,
    extracted_text: normalizedText || null,
    raw_extracted_text: rawText || null,
    normalized_extracted_text: normalizedText || null,
    extraction_status: extractionStatus,
    extracted_at: extractionStatus === "completed" ? new Date().toISOString() : null,
    page_count: pages,
    checksum_sha256: checksum,
    ocr_confidence: confidence,
    extraction_engine: engine || null,
  }).select("id").single();

  if (saveError || !saved) {
    await supabase.storage.from("case-documents").remove([storagePath]);
    return NextResponse.json({ error: "ثبت فراداده ابلاغیه در بایگانی دفتر ناموفق بود." }, { status: 500 });
  }

  let chunksSaved = false;
  if (match.matched?.id && normalizedText.trim()) {
    const chunks = splitText(normalizedText).map((content, chunk_index) => ({
      office_id: office.id, case_id: match.matched!.id, document_id: saved.id, chunk_index, content,
    }));
    const { error: chunkError } = await supabase.from("case_document_chunks").insert(chunks);
    chunksSaved = !chunkError;
  }

  let eventSaved = false;
  if (match.matched?.id) {
    const eventDescription = [
      "ثبت سند ابلاغیه از مسیر ناظر ثنا.",
      fields.caseNumber ? "شماره پرونده: " + fields.caseNumber : null,
      fields.archiveNumber ? "شماره بایگانی: " + fields.archiveNumber : null,
      fields.branch ? "شعبه: " + fields.branch : null,
      fields.noticeType ? "نوع ابلاغ: " + fields.noticeType : null,
      fields.subject ? "موضوع: " + fields.subject : null,
      fields.noticeDate ? "تاریخ ابلاغ درج‌شده: " + fields.noticeDate : null,
      fields.issueDate ? "تاریخ صدور درج‌شده: " + fields.issueDate : null,
    ].filter(Boolean).join("\n");
    const { error: eventError } = await supabase.from("case_events").insert({
      office_id: office.id,
      case_id: match.matched.id,
      event_type: "notification",
      title: "ثبت ابلاغیه ثنا",
      description: eventDescription,
      event_at: new Date().toISOString(),
      source: "ثنا - فایل ارائه‌شده توسط کاربر",
      created_by: user.id,
    });
    eventSaved = !eventError;
  }

  return NextResponse.json({
    status: "saved",
    documentId: saved.id,
    extractionStatus,
    extractionMessage,
    matchedCase: match.matched ? { id: match.matched.id, title: match.matched.title } : null,
    matchReason: match.reason,
    fields,
    eventSaved,
    chunksSaved,
    message: match.matched
      ? "ابلاغیه در بایگانی خصوصی ذخیره و به پرونده‌ای با شناسه دقیق و یکتا متصل شد."
      : "ابلاغیه در بایگانی خصوصی ذخیره شد، اما به دلیل نبود تطبیق قطعی به هیچ پرونده‌ای متصل نشد.",
  });
}
