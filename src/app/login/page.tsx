"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Scale, ShieldCheck, LockKeyhole, ArrowRight, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "phone" | "legacy";

function toAsciiDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizePhone(value: string) {
  let phone = toAsciiDigits(value).replace(/[\s\-()]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (phone.startsWith("09") && phone.length === 11) phone = `+98${phone.slice(1)}`;
  if (phone.startsWith("9") && phone.length === 10) phone = `+98${phone}`;
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new Error("شماره موبایل را با پیش‌شماره کشور وارد کنید؛ برای ایران مانند ۰۹۱۲۱۲۳۴۵۶۷.");
  }
  return phone;
}

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("phone");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  function goToWorkspace() {
    const next = searchParams.get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    router.replace(safeNext);
    router.refresh();
  }

  async function sendCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const normalizedPhone = normalizePhone(phone);
      const { error: otpError } = await createClient().auth.signInWithOtp({
        phone: normalizedPhone,
        options: {
          shouldCreateUser: true,
          ...(fullName.trim() ? { data: { full_name: fullName.trim() } } : {}),
        },
      });
      if (otpError) throw new Error("ارسال کد انجام نشد. تنظیمات احراز هویت پیامکی سامانه را بررسی کنید.");
      setPhone(normalizedPhone);
      setStep("code");
      setNotice("کد یک‌بارمصرف ارسال شد. کد را فقط در همین صفحه وارد کنید.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال کد انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const token = toAsciiDigits(code).replace(/\s/g, "");
      if (!/^\d{6}$/.test(token)) throw new Error("کد پیامک باید ۶ رقم باشد.");
      const { error: verifyError } = await createClient().auth.verifyOtp({
        phone: normalizePhone(phone),
        token,
        type: "sms",
      });
      if (verifyError) throw new Error("کد معتبر نیست یا مهلت آن پایان یافته است. دوباره کد درخواست کنید.");
      goToWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تأیید کد انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const normalizedPhone = normalizePhone(phone);
      const { error: otpError } = await createClient().auth.signInWithOtp({
        phone: normalizedPhone,
        options: { shouldCreateUser: true },
      });
      if (otpError) throw new Error("ارسال مجدد کد ممکن نشد. کمی بعد دوباره تلاش کنید.");
      setNotice("کد جدید درخواست شد.");
      setCode("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال مجدد کد انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  async function legacySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const rawIdentifier = identifier.normalize("NFC").trim();
      let loginEmail = rawIdentifier;
      if (!rawIdentifier.includes("@")) {
        const canonical = rawIdentifier.replace(/[\s\u200c\u200d]+/g, "");
        const bytes = new TextEncoder().encode(canonical);
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        loginEmail = `u-${hex}@members.danial-legal.app`;
      }
      const { error: signInError } = await createClient().auth.signInWithPassword({ email: loginEmail, password });
      if (signInError) throw new Error("ورود انجام نشد. اطلاعات حساب قبلی را بررسی کنید.");
      goToWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-2 bg-[#f8fafc] text-[#10243a]" dir="rtl">
      <section className="relative flex min-h-[300px] lg:min-h-screen overflow-hidden bg-[#071b36] text-white px-7 py-9 sm:px-12 lg:px-16 lg:py-14 flex-col justify-between">
        <div className="absolute -top-28 -left-20 h-80 w-80 rounded-full border border-[#d6ad55]/20" />
        <div className="absolute -bottom-36 -right-20 h-96 w-96 rounded-full border border-[#d6ad55]/15" />
        <div className="relative flex items-center gap-3">
          <div className="brand-mark !bg-gradient-to-br !from-[#f6df9c] !to-[#bd8b2f] !text-[#071b36] shadow-lg">د</div>
          <b className="text-lg sm:text-xl font-extrabold tracking-tight">دستیار جامع اختصاصی دانیال</b>
        </div>
        <div className="relative my-10 lg:my-0 max-w-2xl">
          <p className="text-[#f0c66b] mb-4 text-base sm:text-lg font-extrabold">سامانه مدیریت دفتر وکالت</p>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] leading-[1.65] font-black tracking-tight">
            سامانه‌ی اختصاصی و<br />هوشمند دستیار وکالت
          </h1>
          <p className="mt-4 text-base sm:text-lg lg:text-xl leading-9 font-bold text-[#f3d17e]">
            نظم در پرونده‌ها،<br />دقت در پژوهش،<br />امنیت در اطلاعات
          </p>
          <div className="mt-5 h-1 w-28 rounded-full bg-gradient-to-l from-[#f3d17e] to-[#b88427]" />
          <p className="text-slate-100 mt-5 leading-8 text-base sm:text-lg font-medium">محیط کاری خصوصی برای مدیریت پرونده‌ها و گردش کار حقوقی.</p>
        </div>
        <div className="relative flex items-center gap-3 text-sm text-slate-200">
          <span className="h-px w-10 bg-[#d6ad55]" />
          <span>مدیریت حرفه‌ای، کاربری مجاز دفتر</span>
          <span className="h-px w-10 bg-[#d6ad55]" />
        </div>
      </section>

      <section className="flex items-center justify-center bg-white px-5 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-[#fbf4e5] text-[#a87922] shadow-sm ring-1 ring-[#e8d8b5]">
            <Scale size={31} strokeWidth={2.2} />
          </div>
          <p className="text-sm font-extrabold tracking-wide text-[#a87922]">ورود و ثبت‌نام با موبایل</p>
          <h2 className="mt-2 text-2xl sm:text-[1.8rem] font-black leading-relaxed text-[#0b1d38]">ورود امن به فضای کاری دانیال</h2>
          <p className="mb-6 mt-2 text-sm leading-7 text-slate-600">هر شماره موبایل فقط یک حساب کاربری دارد. در نخستین تأیید شماره، حساب ساخته می‌شود و دفعات بعد با کد پیامکی وارد همان حساب خواهید شد.</p>

          <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button type="button" onClick={() => { setMode("phone"); setError(""); setNotice(""); }} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === "phone" ? "bg-[#071b36] text-white shadow" : "text-slate-600"}`}>شماره موبایل و کد</button>
            <button type="button" onClick={() => { setMode("legacy"); setError(""); setNotice(""); }} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === "legacy" ? "bg-[#071b36] text-white shadow" : "text-slate-600"}`}>حساب‌های قبلی</button>
          </div>

          {mode === "phone" ? (
            step === "phone" ? (
              <form onSubmit={sendCode}>
                <label htmlFor="phone" className="mb-2 block text-sm font-bold text-[#172b45]">شماره موبایل</label>
                <div className="relative mb-4">
                  <Smartphone size={19} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input id="phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="۰۹۱۲۱۲۳۴۵۶۷" className="w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 pr-11 text-base text-[#10243a] outline-none transition placeholder:text-slate-400 focus:border-[#b88a35] focus:ring-4 focus:ring-[#d6ad55]/20" dir="ltr" />
                </div>
                <label htmlFor="full-name" className="mb-2 block text-sm font-bold text-[#172b45]">نام و نام خانوادگی (برای ثبت‌نام، اختیاری)</label>
                <input id="full-name" type="text" autoComplete="name" maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mb-5 w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 text-base text-[#10243a] outline-none transition focus:border-[#b88a35] focus:ring-4 focus:ring-[#d6ad55]/20" />
                <button disabled={loading} className="w-full rounded-xl bg-[#071b36] p-3.5 font-bold text-white shadow-md transition hover:bg-[#102d53] disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? "در حال ارسال کد..." : "ارسال کد یک‌بارمصرف"}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyCode}>
                <p className="mb-4 rounded-xl bg-[#f8fafc] p-3 text-sm leading-7 text-slate-700">کد ارسال‌شده به <b dir="ltr">{phone}</b> را وارد کنید.</p>
                <label htmlFor="otp-code" className="mb-2 block text-sm font-bold text-[#172b45]">کد تأیید ۶ رقمی</label>
                <input id="otp-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9۰-۹٠-٩]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value)} className="mb-5 w-full rounded-xl border-2 border-slate-200 bg-white p-4 text-center text-2xl font-black tracking-[0.5em] text-[#10243a] outline-none focus:border-[#b88a35] focus:ring-4 focus:ring-[#d6ad55]/20" dir="ltr" />
                <button disabled={loading} className="w-full rounded-xl bg-[#071b36] p-3.5 font-bold text-white shadow-md transition hover:bg-[#102d53] disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? "در حال بررسی..." : "تأیید کد و ورود"}
                </button>
                <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                  <button type="button" disabled={loading} onClick={resendCode} className="font-semibold text-[#946b20] underline underline-offset-4 disabled:opacity-50">ارسال مجدد کد</button>
                  <button type="button" disabled={loading} onClick={() => { setStep("phone"); setCode(""); setError(""); setNotice(""); }} className="flex items-center gap-1 text-slate-600"><ArrowRight size={15} /> اصلاح شماره</button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={legacySubmit}>
              <label htmlFor="login-identifier" className="mb-2 block text-sm font-bold text-[#172b45]">نام کاربری یا ایمیل</label>
              <input id="login-identifier" type="text" required autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="mb-5 w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 text-base text-[#10243a] outline-none focus:border-[#b88a35]" dir="auto" />
              <label htmlFor="login-password" className="mb-2 block text-sm font-bold text-[#172b45]">گذرواژه</label>
              <input id="login-password" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mb-3 w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 text-base text-[#10243a] outline-none focus:border-[#b88a35]" dir="ltr" />
              <div className="mb-5 flex justify-start"><Link href="/reset-password" className="text-sm font-semibold text-[#946b20] underline underline-offset-4">بازیابی گذرواژه</Link></div>
              <button disabled={loading} className="w-full rounded-xl bg-[#071b36] p-3.5 font-bold text-white disabled:opacity-60">{loading ? "در حال ورود..." : "ورود به حساب قبلی"}</button>
            </form>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">{notice}</p>}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-xs font-medium text-slate-600">
            <ShieldCheck size={17} className="text-[#987020]" />
            <span>دسترسی بر اساس حساب و عضویت دفتر</span>
            <span className="mx-1 text-slate-300">•</span>
            <LockKeyhole size={14} className="text-[#987020]" />
            <span>کد یک‌بارمصرف، بدون گذرواژه</span>
          </div>
        </div>
      </section>
    </main>
  );
}
