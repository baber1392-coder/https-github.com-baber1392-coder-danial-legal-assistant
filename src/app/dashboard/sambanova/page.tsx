"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

export default function SambaNovaAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"checking" | "ready" | "missing" | "error">("checking");
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/assistant/sambanova", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "بررسی اتصال ناموفق بود.");
        if (active) setStatus(data.configured ? "ready" : "missing");
      })
      .catch((reason) => {
        if (active) {
          setStatus("error");
          setError(reason instanceof Error ? reason.message : "بررسی اتصال ناموفق بود.");
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || status !== "ready") return;

    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/assistant/sambanova", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "پاسخ‌گویی دستیار ناموفق بود.");
      setMessages([...next, { role: "assistant", content: data.answer }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ارتباط با دستیار برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="mx-auto flex min-h-[calc(100vh-7rem)] w-full max-w-5xl flex-col gap-5 p-4 md:p-8">
      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-sky-700 dark:text-sky-300">دستیار مستقل، جدا از موتور اصلی</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">هوش مصنوعی اختصاصی دانیال</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">اتصال مستقیم و مستقل به مدل SambaNova؛ کلید فقط روی سرور نگهداری می‌شود.</p>
          </div>
          <div className="rounded-full border px-3 py-1.5 text-sm" aria-live="polite">
            {status === "checking" && "در حال بررسی اتصال…"}
            {status === "ready" && <span className="text-green-700 dark:text-green-400">کلید سرور شناسایی شد</span>}
            {status === "missing" && <span className="text-red-700 dark:text-red-400">کلید سرور موجود نیست</span>}
            {status === "error" && <span className="text-amber-700 dark:text-amber-400">اتصال نیازمند بررسی است</span>}
          </div>
        </div>
      </header>

      <section className="flex min-h-[48vh] flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6" aria-live="polite">
          {messages.length === 0 && (
            <div className="mx-auto mt-12 max-w-xl text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-2xl text-sky-800 dark:bg-sky-950 dark:text-sky-200">د</div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">گفتگو با دستیار مستقل</h2>
              <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">این صفحه مستقیماً از SambaNova پاسخ می‌گیرد و به انتخاب خودکار ارائه‌دهنده در دستیار اصلی وابسته نیست.</p>
            </div>
          )}
          {messages.map((message, index) => (
            <div key={index} className={message.role === "user" ? "flex justify-start" : "flex justify-end"}>
              <article className={message.role === "user"
                ? "max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-sky-100 px-4 py-3 text-slate-900 dark:bg-sky-950 dark:text-sky-50"
                : "max-w-[95%] whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3 leading-8 text-slate-900 dark:bg-slate-800 dark:text-slate-100"}>
                <p className="mb-1 text-xs font-semibold opacity-60">{message.role === "user" ? "شما" : "دستیار دانیال · SambaNova"}</p>
                {message.content}
              </article>
            </div>
          ))}
          {busy && <div className="text-sm text-slate-500">دستیار در حال آماده‌سازی پاسخ است…</div>}
          <div ref={bottomRef} />
        </div>

        {error && <div role="alert" className="mx-4 mb-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div>}
        <form onSubmit={sendMessage} className="border-t border-slate-200 p-3 dark:border-slate-800 md:p-4">
          <label htmlFor="sambanova-message" className="sr-only">پیام شما</label>
          <div className="flex items-end gap-2">
            <textarea
              id="sambanova-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={2}
              maxLength={12000}
              placeholder="پیام خود را بنویسید… (Enter برای ارسال، Shift+Enter برای خط جدید)"
              disabled={busy || status !== "ready"}
              className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-right text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={busy || status !== "ready" || !draft.trim()}
              className="rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ارسال
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">گفتگو در این صفحه تا زمان تازه‌سازی مرورگر نگهداری می‌شود؛ کلید API به مرورگر ارسال نمی‌شود.</p>
        </form>
      </section>
    </main>
  );
}
