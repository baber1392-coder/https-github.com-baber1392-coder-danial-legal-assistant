"use client";

import { useState } from "react";
import { FileUp, ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";

type IntakeResult = {
  status?: string;
  documentId?: string;
  extractionStatus?: string;
  extractionMessage?: string;
  matchedCase?: { id: string; title: string } | null;
  matchReason?: string;
  fields?: {
    caseNumber?: string | null;
    archiveNumber?: string | null;
    branch?: string | null;
    noticeDate?: string | null;
    issueDate?: string | null;
    noticeType?: string | null;
    subject?: string | null;
  };
  eventSaved?: boolean;
  chunksSaved?: boolean;
  message?: string;
  error?: string;
};

const labels: Record<string, string> = {
  caseNumber: "شماره پرونده",
  archiveNumber: "شماره بایگانی",
  branch: "شعبه",
  noticeDate: "تاریخ ابلاغ درج‌شده",
  issueDate: "تاریخ صدور درج‌شده",
  noticeType: "نوع ابلاغ",
  subject: "موضوع",
};

export default function SanaIntakeClient() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IntakeResult | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/sana/intake", { method: "POST", body, cache: "no-store" });
      const data = await response.json().catch(() => ({})) as IntakeResult;
      if (!response.ok) throw new Error(data.error || "ثبت ابلاغیه انجام نشد.");
      setResult(data);
      setFile(null);
      const input = document.getElementById("sana-notice-file") as HTMLInputElement | null;
      if (input) input.value = "";
    } catch (error) {
      setResult({ error: error instanceof Error ? error.message : "خطای نامشخص" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="card">
        <div className="flex items-center gap-3 mb-3">
          <div className="feature-icon"><ShieldCheck size={19} /></div>
          <div>
            <h2 className="font-bold text-sm">ثبت هوشمند فایل ابلاغیه</h2>
            <p className="text-xs text-slate-500 mt-1">PDF یا تصویر، حداکثر ۴۰ مگابایت</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block rounded-xl border-2 border-dashed border-slate-300 p-5 text-center cursor-pointer hover:border-amber-500">
            <FileUp className="mx-auto mb-2 text-slate-500" size={26} />
            <span className="block text-sm font-semibold">{file ? file.name : "انتخاب فایل ابلاغیه"}</span>
            <span className="block text-xs text-slate-500 mt-2">فایل را از خروجی مجاز سامانه ثنا انتخاب کنید.</span>
            <input id="sana-notice-file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/tiff" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <button disabled={!file || busy} className="btn primary w-full disabled:opacity-50">
            {busy ? "در حال استخراج، تطبیق و ثبت..." : "پردازش و ثبت ابلاغیه"}
          </button>
        </form>
      </section>

      {result && (
        <section className="card" aria-live="polite">
          {result.error ? (
            <div className="flex items-start gap-2 text-rose-700"><AlertTriangle size={18} /><p className="text-sm">{result.error}</p></div>
          ) : (
            <>
              <div className="flex items-start gap-2">
                <CheckCircle2 size={19} className="text-emerald-600 shrink-0" />
                <div><h2 className="font-bold text-sm">نتیجه پردازش</h2><p className="text-sm leading-7 mt-2">{result.message}</p></div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 mt-4 text-sm">
                {Object.entries(result.fields ?? {}).map(([key, value]) => (
                  <div key={key} className="rounded-lg bg-slate-50 p-3">
                    <div className="text-xs text-slate-500 mb-1">{labels[key] ?? key}</div>
                    <div className="font-medium break-words">{value || "در متن OCR شناسایی نشد"}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg border p-3 text-sm space-y-2">
                <p>وضعیت OCR: <b>{result.extractionStatus === "completed" ? "استخراج انجام شد" : result.extractionStatus === "pending" ? "در انتظار استخراج" : "نیازمند بازبینی"}</b></p>
                <p className="text-slate-600">{result.extractionMessage}</p>
                <p>تطبیق پرونده: <b>{result.matchedCase?.title ?? "تطبیق قطعی انجام نشد"}</b></p>
                <p className="text-slate-600">{result.matchReason}</p>
                {result.matchedCase && <><p>ثبت رویداد در پرونده: <b>{result.eventSaved ? "انجام شد" : "انجام نشد، نیازمند بررسی"}</b></p><p>نمایه‌سازی متن برای جست‌وجوی پرونده: <b>{result.chunksSaved ? "انجام شد" : "انجام نشد یا متن استخراج نشد"}</b></p></>}
                {result.documentId && <p className="text-xs text-slate-500">شناسه سند: {result.documentId}</p>}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
