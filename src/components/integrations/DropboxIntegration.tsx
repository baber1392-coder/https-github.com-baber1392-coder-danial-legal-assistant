"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert, RefreshCw, Link2, FolderSync, LoaderCircle, ShieldCheck } from "lucide-react";

type Status = { connected: boolean; accountName: string | null; rootPath: string; connectedAt: string | null; scopes: string[]; documents: number; appConfigured: boolean };
type SyncResult = { status: string; processed: number; skipped: number; failed: number; scanned: number; hasMore: boolean; message: string };
const statusText: Record<string, string> = {
  connected: "اتصال Dropbox با موفقیت برقرار شد.",
  cancelled: "فرایند اتصال لغو شد.",
  invalid_state: "اعتبارسنجی امنیتی OAuth ناموفق بود؛ دوباره تلاش کنید.",
  access_denied: "حساب شما مجوز مدیریت اتصال را ندارد.",
  configuration_error: "تنظیمات OAuth ناقص است.",
  oauth_failed: "Dropbox صدور مجوز را تأیید نکرد.",
  save_failed: "توکن دریافت شد، اما ذخیره امن آن در سامانه ناموفق بود.",
  callback_failed: "خطا در تکمیل اتصال Dropbox."
};

export default function DropboxIntegration() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sync, setSync] = useState<SyncResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch("/api/integrations/dropbox/status", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "وضعیت اتصال دریافت نشد.");
      setStatus(d);
    } catch (e) { setError(e instanceof Error ? e.message : "خطای نامشخص"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void load();
    const code = new URLSearchParams(window.location.search).get("status");
    if (code && statusText[code]) setNotice(statusText[code]);
  }, [load]);

  const runSync = async () => {
    setWorking(true); setError("");
    try {
      const r = await fetch("/api/integrations/dropbox/sync", { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "همگام‌سازی انجام نشد.");
      setSync(d); setNotice(d.message || "پردازش انجام شد."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "خطای نامشخص"); }
    finally { setWorking(false); }
  };

  return (
    <main className="main max-w-5xl mx-auto">
      <header className="topbar">
        <div>
          <Link href="/dashboard" className="text-sm text-slate-500 inline-flex items-center gap-2 mb-3"><ArrowRight size={16}/> بازگشت به داشبورد</Link>
          <div className="eyebrow">بایگانی خصوصی و پردازش اسناد</div>
          <h1>اتصال Dropbox به دستیار دانیال</h1>
          <p className="muted text-sm mt-2">دریافت فقط‌خواندنی فایل‌ها، OCR فارسی و انگلیسی و نگهداری متن در پایگاه داده دفتر</p>
        </div>
      </header>

      {notice && <div className="card mb-4 text-sm flex items-center gap-2"><CheckCircle2 size={17} className="text-emerald-600"/>{notice}</div>}
      {error && <div className="card mb-4 border-amber-300 text-amber-900 text-sm flex gap-2"><CircleAlert size={17}/>{error}</div>}

      <section className="card mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="feature-icon"><Link2 size={20}/></div>
            <div>
              <h2 className="font-bold">وضعیت اتصال</h2>
              <p className="text-xs text-slate-500 mt-1">{loading ? "در حال بررسی..." : status?.connected ? "متصل به " + status.accountName : "حساب Dropbox هنوز به دفتر متصل نشده است."}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn secondary" onClick={() => void load()} disabled={loading || working}><RefreshCw size={16}/> بررسی مجدد</button>
            {status?.connected
              ? <button className="btn" onClick={() => void runSync()} disabled={working}><FolderSync size={16}/>{working ? "در حال دریافت و OCR..." : "شروع / ادامه همگام‌سازی"}</button>
              : <a className="btn" href="/api/integrations/dropbox/connect"><Link2 size={16}/> اتصال به Dropbox</a>}
          </div>
        </div>
        {!loading && !status?.appConfigured && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
            برای فعال‌سازی، در <a className="underline font-semibold" href="https://www.dropbox.com/developers/apps" target="_blank" rel="noreferrer">Dropbox App Console</a> یک برنامه بسازید؛ نوع دسترسی Scoped access و دسترسی Full Dropbox یا App folder متناسب با محل بایگانی انتخاب شود. مجوزهای لازم: <b>files.metadata.read</b>، <b>files.content.read</b> و <b>account_info.read</b>. نشانی OAuth Redirect را دقیقاً این مقدار ثبت کنید:
            <code className="block mt-2 p-2 rounded bg-white text-left break-all" dir="ltr">https://danial-legal-assistant.onrender.com/api/integrations/dropbox/callback</code>
            سپس فقط App key و App secret را در Environment سرویس اصلی Render با نام‌های <b>DROPBOX_APP_KEY</b> و <b>DROPBOX_APP_SECRET</b> وارد کنید. این دو مقدار را در چت یا کد عمومی نفرستید.
          </div>
        )}
        {status?.connected && <div className="mt-4 space-y-2 text-sm">
          <p><b>مسیر ریشه:</b> <span dir="auto">{status.rootPath}</span></p>
          <p><b>اسناد واردشده:</b> {status.documents}</p>
          <p className="text-xs text-slate-500">مجوزها: {status.scopes.join("، ") || "ثبت نشده"}</p>
        </div>}
      </section>

      {sync && <section className="card mb-5">
        <h2 className="font-bold mb-3">گزارش آخرین نوبت پردازش</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xl font-bold">{sync.scanned}</div><div className="text-xs text-slate-500">بررسی‌شده</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xl font-bold">{sync.processed}</div><div className="text-xs text-slate-500">OCR موفق</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xl font-bold">{sync.skipped}</div><div className="text-xs text-slate-500">رد / تکراری</div></div>
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xl font-bold">{sync.failed}</div><div className="text-xs text-slate-500">ناموفق</div></div>
        </div>
        {sync.hasMore && <p className="text-sm text-amber-800 mt-3">فایل‌های بیشتری باقی مانده است؛ اجرای دوباره همگام‌سازی صفحه بعدی را ادامه می‌دهد.</p>}
      </section>}

      <section className="card">
        <div className="flex items-center gap-3 mb-2"><ShieldCheck size={19}/><h2 className="font-bold">حفاظت از اسناد دفتر</h2></div>
        <ul className="text-sm text-slate-600 leading-8 list-disc pr-5">
          <li>اتصال با OAuth و مجوزهای خواندن metadata و محتوای فایل انجام می‌شود.</li>
          <li>Refresh token به‌صورت AES-256-GCM رمزگذاری‌شده در پایگاه داده خصوصی دفتر نگهداری می‌شود.</li>
          <li>فایل اصلی Dropbox تغییر نمی‌کند؛ فقط متن OCR و فراداده لازم در پایگاه داده ثبت می‌شود.</li>
          <li>PDF و تصاویر تا سقف ۵۰ مگابایت برای OCR فارسی و انگلیسی پشتیبانی می‌شوند.</li>
          <li>اسناد واردشده ابتدا در مخزن Dropbox اسناد قرار می‌گیرند و به پرونده قضایی منتسب نمی‌شوند تا از انتساب اشتباه جلوگیری شود.</li>
        </ul>
      </section>
      {working && <p className="text-xs text-slate-500 mt-4 flex items-center gap-2"><LoaderCircle size={15} className="animate-spin"/> پردازش ممکن است بسته به تعداد صفحات چند لحظه طول بکشد.</p>}
    </main>
  );
}
