"use client";

import { useMemo, useState } from "react";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\u0600-\u06FF\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "danial-custom-skill";
}

export default function SkillStudioPage() {
  const [title, setTitle] = useState("مهارت جدید دانیال");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [notice, setNotice] = useState("");

  const slug = useMemo(() => slugify(title), [title]);
  const markdown = useMemo(() => {
    const safe = description.replace(/\r?\n/g, " ").replace(/"/g, "\\\"");
    return [
      "---",
      `name: ${slug}`,
      `description: "${safe}"`,
      "---",
      "",
      `# ${title.trim() || "مهارت جدید"}`,
      "",
      instructions.trim(),
      "",
    ].join("\n");
  }, [description, instructions, slug, title]);

  const errors = [
    !title.trim() ? "نام مهارت را وارد کنید." : "",
    !description.trim() ? "شرح کوتاه مهارت را وارد کنید." : "",
    !instructions.trim() ? "دستورالعمل مهارت را بنویسید." : "",
    description.length > 240 ? "شرح مهارت باید حداکثر ۲۴۰ نویسه باشد." : "",
  ].filter(Boolean);

  function downloadSkill() {
    if (errors.length) {
      setNotice(errors.join(" "));
      return;
    }
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "SKILL.md";
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("فایل SKILL.md ساخته و برای دانلود آماده شد. برای فعال‌شدن در نسخه اصلی، باید در مخزن مهارت‌ها ادغام و منتشر شود.");
  }

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 text-right">
      <header className="mb-8">
        <p className="mb-2 text-sm font-medium text-indigo-600">دستیار جامع اختصاصی دانیال</p>
        <h1 className="text-3xl font-bold">کارگاه ساخت مهارت</h1>
        <p className="mt-3 max-w-3xl leading-8 text-gray-600">
          قابلیت موردنظرت را به فارسی توضیح بده. این کارگاه فایل استاندارد مهارت را می‌سازد تا بتوانی آن را بررسی و به بسته مهارت‌های دانیال اضافه کنی.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm">
          <div>
            <label htmlFor="skill-title" className="mb-2 block font-semibold">نام مهارت</label>
            <input id="skill-title" value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border px-3 py-3 outline-none focus:border-indigo-500"
              placeholder="مثلاً تحلیل آرای مشابه قضایی" />
            <p className="mt-1 text-xs text-gray-500">شناسه فنی: {slug}</p>
          </div>
          <div>
            <label htmlFor="skill-description" className="mb-2 block font-semibold">شرح کوتاه</label>
            <input id="skill-description" value={description} onChange={(e) => setDescription(e.target.value)}
              maxLength={240} className="w-full rounded-xl border px-3 py-3 outline-none focus:border-indigo-500"
              placeholder="این مهارت چه کاری انجام می‌دهد؟" />
            <p className="mt-1 text-xs text-gray-500">{description.length} از ۲۴۰ نویسه</p>
          </div>
          <div>
            <label htmlFor="skill-instructions" className="mb-2 block font-semibold">دستورالعمل و مراحل اجرا</label>
            <textarea id="skill-instructions" value={instructions} onChange={(e) => setInstructions(e.target.value)}
              rows={12} className="w-full rounded-xl border px-3 py-3 leading-7 outline-none focus:border-indigo-500"
              placeholder={"هدف مهارت را بنویسید...\n\n۱. موضوع را بررسی کن.\n۲. منابع معتبر را جستجو کن.\n۳. نتیجه را مستند ارائه بده."} />
          </div>
          <button type="button" onClick={downloadSkill}
            className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700">
            ساخت و دانلود فایل مهارت
          </button>
          {notice && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm leading-7 text-indigo-900">{notice}</p>}
          {errors.length > 0 && <p className="text-sm leading-7 text-amber-700">برای ساخت فایل: {errors.join(" ")}</p>}
        </section>

        <section className="rounded-2xl border bg-slate-950 p-5 text-slate-100 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">پیش‌نمایش فایل SKILL.md</h2>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs">پیش‌نمایش زنده</span>
          </div>
          <pre className="max-h-[680px] overflow-auto whitespace-pre-wrap break-words text-sm leading-7" dir="auto">{markdown}</pre>
        </section>
      </div>

      <aside className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-8 text-amber-950">
        <strong>نکته مهم:</strong> این نسخه فایل مهارت را در مرورگر می‌سازد و دانلود می‌کند؛ هنوز آن را در پایگاه داده یا افزونه نصب‌شده ذخیره و فعال نمی‌کند. قبل از افزودن به نسخه اصلی، متن را از نظر صحت حقوقی، محرمانگی و ایمنی بررسی کنید. کلیدهای API و اطلاعات محرمانه موکلان را در دستورالعمل مهارت ننویسید.
      </aside>
    </main>
  );
}
