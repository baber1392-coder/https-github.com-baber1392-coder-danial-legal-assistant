import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireOffice } from "@/lib/supabase/office";
import SanaIntakeClient from "./sana-intake-client";

export const dynamic = "force-dynamic";

export default async function SanaNoticePage() {
  const { office, role } = await requireOffice();
  const allowed = ["owner", "admin", "lawyer"].includes(String(role));

  return (
    <main className="main max-w-5xl mx-auto">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-500 mb-6"><ArrowRight size={16} /> بازگشت به داشبورد</Link>
      <div className="card mb-5">
        <div className="eyebrow">دفتر: {office.name}</div>
        <h1 className="mt-2">ناظر هوشمند ابلاغیه ثنا</h1>
        <p className="muted text-sm leading-7 mt-3">
          فایل PDF یا تصویر ابلاغیه‌ای را که خودتان از درگاه رسمی دریافت کرده‌اید انتخاب کنید.
          سامانه دانیال متن را با OCR فارسی استخراج، شناسه‌ها را با پرونده‌های دفتر تطبیق و سند را در مخزن خصوصی ثبت می‌کند.
        </p>
      </div>
      {allowed ? <SanaIntakeClient /> : (
        <section className="card text-sm text-rose-700">نقش فعلی شما اجازه ثبت ابلاغیه را ندارد.</section>
      )}
      <section className="card mt-5">
        <h2 className="font-bold mb-2">مرز دسترسی و آثار قانونی</h2>
        <p className="text-sm text-slate-600 leading-7">
          این بخش به صفحه بازشده در Safari یا نشست ثنا دسترسی مستقیم ندارد و ابلاغیه را خودکار باز یا رؤیت نمی‌کند.
          فقط فایل انتخاب‌شده توسط شما پردازش می‌شود. ثبت سند در دانیال به معنی ثبت در سامانه قضایی نیست.
          تاریخ صدور، وصول و رؤیت از یکدیگر تفکیک می‌شوند و هیچ مهلت قانونی صرفاً بر اساس OCR قطعی اعلام نمی‌شود.
        </p>
      </section>
    </main>
  );
}
