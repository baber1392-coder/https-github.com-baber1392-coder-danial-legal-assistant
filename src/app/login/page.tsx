"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Scale, ShieldCheck, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const rawIdentifier = identifier.normalize("NFC").trim();
      let loginEmail = rawIdentifier;
      if (!rawIdentifier.includes("@")) {
        const canonical = rawIdentifier.replace(/[\\s\\u200c\\u200d]+/g, "");
        const bytes = new TextEncoder().encode(canonical);
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        loginEmail = `u-${hex}@members.danial-legal.app`;
      }
      const { error: signInError } = await createClient().auth.signInWithPassword({ email: loginEmail, password });
      if (signInError) throw new Error("ورود انجام نشد. ایمیل و گذرواژه را بررسی کنید.");
      router.replace("/dashboard");
      router.refresh();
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
            نظم در پرونده‌ها،<br />
            دقت در پژوهش،<br />
            امنیت در اطلاعات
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
        <form onSubmit={submit} className="w-full max-w-md">
          <div className="mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-[#fbf4e5] text-[#a87922] shadow-sm ring-1 ring-[#e8d8b5]">
            <Scale size={31} strokeWidth={2.2} />
          </div>
          <p className="text-sm font-extrabold tracking-wide text-[#a87922]">ورود امن</p>
          <h2 className="mt-2 text-2xl sm:text-[1.8rem] font-black leading-relaxed text-[#0b1d38]">به فضای کاری دانیال خوش آمدید</h2>
          <p className="mb-8 mt-2 text-sm leading-7 text-slate-600">برای ادامه، اطلاعات حساب کاربری خود را وارد کنید.</p>

          <label htmlFor="login-identifier" className="mb-2 block text-sm font-bold text-[#172b45]">نام کاربری یا ایمیل</label>
          <input id="login-identifier" type="text" required autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} className="mb-5 w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 text-base text-[#10243a] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#b88a35] focus:ring-4 focus:ring-[#d6ad55]/20" dir="auto" />

          <label htmlFor="login-password" className="mb-2 block text-sm font-bold text-[#172b45]">گذرواژه</label>
          <input id="login-password" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mb-3 w-full rounded-xl border-2 border-slate-200 bg-white p-3.5 text-base text-[#10243a] outline-none transition hover:border-slate-300 focus:border-[#b88a35] focus:ring-4 focus:ring-[#d6ad55]/20" dir="ltr" />
          <div className="mb-5 flex justify-start">
            <Link href="/reset-password" className="text-sm font-semibold text-[#946b20] underline decoration-[#c79b48] underline-offset-4 hover:text-[#634612]">گذرواژه را فراموش کرده‌ام</Link>
          </div>

          {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
          <button disabled={loading} className="w-full rounded-xl bg-[#071b36] p-3.5 font-bold text-white shadow-md shadow-[#071b36]/15 transition hover:bg-[#102d53] focus:outline-none focus:ring-4 focus:ring-[#d6ad55]/30 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? "در حال ورود..." : "ورود به سامانه"}
          </button>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-xs font-medium text-slate-600">
            <ShieldCheck size={17} className="text-[#987020]" />
            <span>کنترل دسترسی بر اساس حساب و عضویت دفتر</span>
            <span className="mx-1 text-slate-300">•</span>
            <LockKeyhole size={14} className="text-[#987020]" />
            <span>ورود محافظت‌شده</span>
          </div>
        </form>
      </section>
    </main>
  );
}
