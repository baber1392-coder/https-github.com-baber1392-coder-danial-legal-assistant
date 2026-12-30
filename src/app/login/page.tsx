"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Scale, ShieldCheck, LockKeyhole, ArrowLeft, Sparkles } from "lucide-react";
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
        const canonical = rawIdentifier.replace(/[\s\u200c\u200d]+/g, "");
        const bytes = new TextEncoder().encode(canonical);
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
        loginEmail = \`u-\${hex}@members.danial-legal.app\`;
      }
      const { error: signInError } = await createClient().auth.signInWithPassword({ email: loginEmail, password });
      if (signInError) throw new Error("ورود انجام نشد. نام کاربری و گذرواژه را بررسی کنید.");
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-experience" dir="rtl">
      <section className="login-showcase">
        <div className="login-ornament" aria-hidden="true" />
        <div className="login-brand">
          <div className="login-brand-mark">د</div>
          <div>
            <div className="login-brand-name">دستیار جامع اختصاصی دانیال</div>
            <div className="login-brand-sub">سامانه اختصاصی و هوشمند دستیار وکالت</div>
          </div>
        </div>

        <div className="login-hero">
          <div className="login-kicker"><Sparkles size={14} /> فضای کاری هوشمند و یکپارچه وکالت</div>
          <h1>نظم در پرونده‌ها،<br /><span>دقت در پژوهش،</span><br />امنیت در اطلاعات.</h1>
          <p className="login-hero-copy">
            محیطی حرفه‌ای برای سامان‌دهی پرونده‌ها، مدیریت اسناد و مواعد،
            پژوهش حقوقی و همراهی هوشمند در کار روزانه دفتر وکالت.
          </p>
          <div className="login-promise-grid">
            <div className="login-promise"><strong>مدیریت پرونده</strong><span>اطلاعات منظم و دسترسی ساختاریافته</span></div>
            <div className="login-promise"><strong>پژوهش حقوقی</strong><span>تمرکز بر منبع و استدلال قابل بررسی</span></div>
            <div className="login-promise"><strong>حریم خصوصی</strong><span>کنترل دسترسی در فضای کاری دفتر</span></div>
          </div>
        </div>

        <div className="login-showcase-foot">سامانه اختصاصی دفتر وکالت · دسترسی کاربران مجاز</div>
      </section>

      <section className="login-form-side">
        <form onSubmit={submit} className="login-form-card">
          <div className="login-form-emblem"><Scale size={29} strokeWidth={1.9} /></div>
          <div className="login-form-eyebrow">ورود به حساب کاربری</div>
          <h2 className="login-form-title">به فضای کاری دانیال خوش آمدید</h2>
          <p className="login-form-description">برای ورود امن، اطلاعات حساب کاربری خود را وارد کنید.</p>

          <label htmlFor="login-identifier" className="login-field-label">نام کاربری یا ایمیل</label>
          <input
            id="login-identifier" type="text" required autoComplete="username"
            value={identifier} onChange={(event) => setIdentifier(event.target.value)}
            className="login-field" placeholder="نام کاربری یا ایمیل" dir="auto"
          />

          <label htmlFor="login-password" className="login-field-label">گذرواژه</label>
          <input
            id="login-password" type="password" required autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)}
            className="login-field" placeholder="گذرواژه حساب" dir="ltr"
          />
          <div className="flex justify-start">
            <Link href="/reset-password" className="login-forgot">گذرواژه را فراموش کرده‌ام</Link>
          </div>

          {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-7 text-red-700">{error}</p>}

          <button type="submit" disabled={loading} className="login-submit">
            {loading ? "در حال بررسی اطلاعات..." : <>ورود به سامانه <ArrowLeft size={17} /></>}
          </button>

          <div className="login-security">
            <ShieldCheck size={18} className="shrink-0 text-[#a47e43]" />
            <span>ورود و مشاهده اطلاعات بر اساس حساب کاربری و عضویت مجاز دفتر کنترل می‌شود. از اشتراک‌گذاری اطلاعات ورود خودداری کنید.</span>
          </div>
          <div className="login-bottom">
            دستیار جامع اختصاصی دانیال<br />
            نظم در پرونده‌ها، دقت در پژوهش، امنیت در اطلاعات
          </div>
        </form>
      </section>
    </main>
  );
}
