"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Bot, CheckCircle2, CircleAlert, CircleX, Clock3, RefreshCw, ShieldCheck, Wifi } from "lucide-react";

type Provider = { id: string; label: string; configured: boolean; model: string };
type StatusData = {
  providers: Provider[];
  activeProvider: { id: string; label: string; model: string } | null;
  fallbackProviders: Array<{ id: string; label: string; model: string }>;
  selectionOrder: string[];
  localModel: { integrated: boolean; label: string; detail: string };
  webSearch: { configured: boolean };
};
type TestResult = {
  ok: boolean;
  status: string;
  provider?: string;
  model?: string;
  modelListed?: boolean;
  modelListCount?: number;
  httpStatus?: number;
  latencyMs?: number;
  message: string;
};

export default function AiCenterClient() {
  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState("");
  const [test, setTest] = useState<TestResult | null>(null);
  const [updatedAt, setUpdatedAt] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assistant/status", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "وضعیت مدل‌ها دریافت نشد.");
      setData(result);
      setUpdatedAt(new Date().toLocaleString("fa-IR"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    setError("");
    try {
      const response = await fetch("/api/assistant/status", { method: "POST", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "آزمون اتصال انجام نشد.");
      setTest(result);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "آزمون اتصال انجام نشد.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <main className="main max-w-6xl mx-auto">
      <section className="ai-center-hero card mb-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="feature-icon"><Bot size={23} /></div>
            <div>
              <div className="eyebrow">مدیریت زیرساخت هوشمند</div>
              <h1 className="text-xl font-extrabold mt-1">مرکز مدیریت هوش مصنوعی</h1>
              <p className="muted text-sm mt-2 leading-7">نمایش مسیر واقعی انتخاب مدل، وضعیت پیکربندی و آزمون امن اتصال API.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn secondary" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15} /> تازه‌سازی</button>
            <Link href="/dashboard" className="btn secondary"><ArrowRight size={15} /> بازگشت</Link>
          </div>
        </div>
      </section>

      {error && <div className="card mb-4 text-sm text-rose-700 border-rose-200" role="alert">{error}</div>}

      <section className="grid lg:grid-cols-2 gap-4 mb-5">
        <article className="card ai-center-active">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-sm">مدل فعال در مسیر پاسخ‌گویی</h2>
            <span className="pill">{data?.activeProvider ? "انتخاب‌شده از تنظیمات سرور" : "پیکربندی نشده"}</span>
          </div>
          {loading && !data ? <p className="muted text-sm mt-4">در حال خواندن تنظیمات امن سرور...</p> :
            data?.activeProvider ? (
              <div className="mt-4">
                <div className="text-2xl font-extrabold text-slate-800">{data.activeProvider.label}</div>
                <div className="font-mono text-sm text-amber-800 mt-2 break-all" dir="ltr">{data.activeProvider.model}</div>
                <p className="text-xs text-slate-500 mt-3 leading-6">ترتیب انتخاب در کد فعلی: {data.selectionOrder.join(" ← ")}. اولین ارائه‌دهنده دارای کلید در این ترتیب انتخاب می‌شود.</p>
              </div>
            ) : <p className="text-sm text-rose-700 mt-4">هیچ کلید ارائه‌دهنده‌ای در محیط سرور شناسایی نشد.</p>}
        </article>

        <article className="card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-bold text-sm">آزمون اتصال API</h2>
            <Wifi size={19} className="text-amber-700" />
          </div>
          <p className="text-sm text-slate-500 leading-7 mt-3">با اجرای آزمون، فقط درخواست فهرست مدل‌ها به ارائه‌دهنده فعال ارسال می‌شود؛ هیچ پرسش حقوقی یا سند موکل برای مدل ارسال نمی‌شود.</p>
          <button type="button" className="btn mt-4" onClick={() => void runTest()} disabled={testing || loading || !data?.activeProvider}>
            {testing ? <RefreshCw size={16} className="animate-spin" /> : <Activity size={16} />}
            {testing ? "در حال آزمون..." : "آزمون اتصال"}
          </button>
          {test && (
            <div className={`ai-center-test mt-4 ${test.ok ? "success" : "failure"}`} role="status">
              <div className="flex items-center gap-2 font-bold text-sm">
                {test.ok ? <CheckCircle2 size={17} /> : <CircleX size={17} />}
                {test.ok ? "پاسخ API دریافت شد" : "آزمون ناموفق"}
              </div>
              <p className="text-sm leading-7 mt-2">{test.message}</p>
              <div className="flex flex-wrap gap-3 text-xs mt-2 opacity-80">
                {test.httpStatus && <span>HTTP {test.httpStatus}</span>}
                {typeof test.latencyMs === "number" && <span><Clock3 size={12} className="inline" /> {test.latencyMs.toLocaleString("fa-IR")} میلی‌ثانیه</span>}
                {typeof test.modelListCount === "number" && <span>{test.modelListCount.toLocaleString("fa-IR")} مدل در فهرست</span>}
              </div>
            </div>
          )}
        </article>
      </section>

      <section className="card mb-5">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <div><h2 className="font-bold text-sm">ارائه‌دهندگان پیکربندی‌شده</h2><p className="text-xs text-slate-500 mt-1">فقط وضعیت وجود کلید و نام مدل نمایش داده می‌شود؛ هیچ مقدار محرمانه‌ای خوانده یا نمایش داده نمی‌شود.</p></div>
          {updatedAt && <span className="text-xs text-slate-400">آخرین بررسی: {updatedAt}</span>}
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {(data?.providers ?? []).map((provider) => (
            <article key={provider.id} className="ai-center-provider">
              <div className="flex items-center justify-between gap-2">
                <b>{provider.label}</b>
                {provider.configured ? <CheckCircle2 size={17} className="text-emerald-600" /> : <CircleAlert size={17} className="text-slate-300" />}
              </div>
              <div className="text-xs mt-2 text-slate-500">{provider.configured ? "کلید در محیط سرور موجود است" : "کلید پیکربندی نشده"}</div>
              <div className="font-mono text-xs mt-3 break-all text-slate-700" dir="ltr">{provider.model}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-4 mb-5">
        <article className="card">
          <h2 className="font-bold text-sm mb-3">مدل محلی Qwen / KoboldCpp</h2>
          <span className="pill">به مسیر زنده وب‌اپ متصل نیست</span>
          <p className="text-sm text-slate-500 leading-7 mt-3">{data?.localModel.detail ?? "وضعیت اتصال مدل محلی هنوز بررسی نشده است."}</p>
        </article>
        <article className="card">
          <h2 className="font-bold text-sm mb-3">پژوهش اینترنتی</h2>
          <span className="pill">{data?.webSearch.configured ? "کلید Firecrawl موجود است" : "کلید Firecrawl شناسایی نشد"}</span>
          <p className="text-sm text-slate-500 leading-7 mt-3">وجود کلید به‌تنهایی اعتبار، سهمیه یا موفقیت جست‌وجو را اثبات نمی‌کند.</p>
        </article>
      </section>

      <section className="card border-amber-200">
        <div className="flex items-center gap-2 text-amber-800"><ShieldCheck size={18} /><h2 className="font-bold text-sm">ملاحظات امنیتی و دقت آزمون</h2></div>
        <ul className="list-disc pr-5 mt-3 text-sm text-slate-600 leading-8">
          <li>مقدار کلیدها، توکن‌ها و اطلاعات محرمانه هرگز به مرورگر ارسال نمی‌شود.</li>
          <li>آزمون فعلی فقط دسترسی API و فهرست مدل‌ها را می‌سنجد؛ تولید پاسخ واقعی یا کیفیت حقوقی مدل را تأیید نمی‌کند.</li>
          <li>این صفحه فقط برای نقش مالک و مدیر دفتر قابل دسترسی است.</li>
          <li>اشتراک ChatGPT با اعتبار API وب‌اپ مستقل است و جایگزین کلید API نمی‌شود.</li>
        </ul>
      </section>
    </main>
  );
}
