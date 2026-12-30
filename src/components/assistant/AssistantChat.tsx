"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Bot, LoaderCircle, MessageCircle, Plus, Send, ShieldCheck, Globe2, FolderOpen, Scale } from "lucide-react";

type Conversation = { id: string; title: string; updated_at: string };
type CaseOption = { id: string; title: string; case_number: string | null; archive_number: string | null; status: string };
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; created_at: string };
type SlackChannel = { id: string; name: string; isPrivate: boolean; isMember: boolean; memberCount: number | null };
type AssistantStatus = { provider: string | null; model: string | null; providerConfigured: boolean; configuredProviders: Array<{ provider: string; model: string; label: string }>; checkedAt: string };

function renderMessageText(content: string) {
  return content.split(/(https?:\/\/[^\s]+)/g).map((part, index) =>
    /^https?:\/\//i.test(part)
      ? <a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
      : part
  );
}

export default function AssistantChat() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [slackChannels, setSlackChannels] = useState<SlackChannel[]>([]);
  const [slackLoaded, setSlackLoaded] = useState(false);
  const [assistantStatus, setAssistantStatus] = useState<AssistantStatus | null>(null);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [slackChannelId, setSlackChannelId] = useState("");
  const [useSlackContext, setUseSlackContext] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [caseId, setCaseId] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const transcriptRef = useRef<HTMLElement>(null);

  const loadIndex = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/assistant/chat", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "دریافت اطلاعات گفتگو ممکن نشد.");
      setConversations(data.conversations ?? []);
      setCases(data.cases ?? []);
      setAssistantStatus(data.assistantStatus ?? null);
      if (data.conversations?.length) {
        const first = data.conversations[0];
        setConversationId(first.id);
        setMessages(data.messages ?? []);
      } else {
        setConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadConversation = async (id: string) => {
    setError("");
    try {
      const response = await fetch(`/api/assistant/chat?conversationId=${encodeURIComponent(id)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "گفتگو بارگذاری نشد.");
      setConversationId(id);
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    }
  };

  useEffect(() => { void loadIndex(); }, [loadIndex]);
  useEffect(() => {
    if (!useSlackContext || slackLoaded) return;
    let active = true;
    setSlackLoaded(true);
    void fetch("/api/integrations/slack/channels", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active) setSlackChannels(data?.channels ?? []); })
      .catch(() => { if (active) setSlackChannels([]); });
    return () => { active = false; };
  }, [useSlackContext, slackLoaded]);
  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    transcript.scrollTo({ top: transcript.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const newConversation = () => {
    setConversationId(null);
    setMessages([]);
    setDraft("");
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setDraft("");
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      role: "user",
      content: message,
      created_at: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversationId,
          caseId: caseId || null,
          useWebSearch,
          useSlackContext,
          slackChannelId: useSlackContext ? slackChannelId : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "پاسخ دریافت نشد.");
      setConversationId(data.conversationId);
      setMessages((current) => [
        ...current.filter((item) => item.id !== optimistic.id),
        optimistic,
        data.message,
      ]);
      setConversations((current) => {
        const known = current.find((item) => item.id === data.conversationId);
        const updated: Conversation = {
          id: data.conversationId,
          title: known?.title ?? message.replace(/\s+/g, " ").slice(0, 72),
          updated_at: new Date().toISOString(),
        };
        return [updated, ...current.filter((item) => item.id !== data.conversationId)];
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارتباط برقرار نشد.");
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setDraft(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="assistant-layout">
      <aside className={`assistant-history ${historyExpanded ? "expanded" : ""}`}>
        <div className="assistant-history-brand">
          <Link href="/dashboard" className="assistant-brand-lockup" aria-label="بازگشت به داشبورد دفتر">
            <span className="assistant-brand-mark"><Scale size={21} /></span>
            <span><b>دستیار دانیال</b><small>سامانه اختصاصی و هوشمند دستیار وکالت</small></span>
          </Link>
          <button
            className="assistant-history-mobile-toggle"
            type="button"
            onClick={() => setHistoryExpanded((value) => !value)}
            aria-expanded={historyExpanded}
            aria-label={historyExpanded ? "بستن تاریخچه گفتگوها" : "نمایش تاریخچه گفتگوها"}
          >
            <MessageCircle size={14} /> تاریخچه <span>{conversations.length}</span>
          </button>
        </div>
        <div className="assistant-history-head">
          <Link href="/dashboard" className="assistant-back"><ArrowRight size={15} /> بازگشت به فضای دفتر</Link>
          <button className="btn" type="button" onClick={newConversation}><Plus size={16} /> گفتگوی جدید</button>
        </div>
        <div className="assistant-history-title"><MessageCircle size={14} /> گفتگوهای اخیر</div>
        <div className="assistant-history-list">
          {conversations.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`assistant-history-item ${conversationId === item.id ? "selected" : ""}`}
              onClick={() => { void loadConversation(item.id); setHistoryExpanded(false); }}
            >
              <MessageCircle size={15} />
              <span>{item.title}</span>
            </button>
          ))}
          {!loading && conversations.length === 0 && <p className="assistant-empty-small">هنوز گفتگویی ثبت نشده است.</p>}
        </div>
        <div className="assistant-security-note"><ShieldCheck size={16} /> تاریخچه این حساب در فضای خصوصی دفتر نگهداری می‌شود.</div>
      </aside>

      <main className="assistant-main">
        <header className="assistant-header">
          <div className="assistant-header-icon"><Bot size={23} /></div>
          <div>
            <div className="eyebrow">فضای هوشمند کار حقوقی</div>
            <h1>دستیار جامع دانیال</h1>
            <p>پژوهش حقوقی، تحلیل پرونده و نگارش حرفه‌ای در یک فضای کاری</p>
          </div>
        </header>

        <div className="assistant-provider-note" aria-live="polite">
          <span className="assistant-provider-dot" />
          {assistantStatus
            ? assistantStatus.providerConfigured
              ? <><strong>موتور فعال در پیکربندی:</strong> {assistantStatus.configuredProviders.find((item) => item.provider === assistantStatus.provider)?.label ?? assistantStatus.provider} <span>·</span> {assistantStatus.model} <span>· کلید شناسایی شده؛ پاسخ واقعی با اجرای درخواست سنجیده می‌شود.</span></>
              : "موتور هوش مصنوعی در تنظیمات سرور شناسایی نشد."
            : "در حال بررسی وضعیت موتور دستیار..."}
          <Link href="/dashboard/system">وضعیت سامانه</Link>
        </div>

        <div className="assistant-controls">
          <label className="assistant-control">
            <FolderOpen size={16} />
            <span>زمینه پرونده</span>
            <select className="field-input" value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              <option value="">بدون اتصال به پرونده</option>
              {cases.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}{item.case_number ? ` · ${item.case_number}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="assistant-control">
            <input type="checkbox" checked={useSlackContext} onChange={(e) => setUseSlackContext(e.target.checked)} />
            <span>استفاده از Slack در پاسخ</span>
            {useSlackContext && (
              <select className="field-input" value={slackChannelId} onChange={(e) => setSlackChannelId(e.target.value)} disabled={!slackLoaded || slackChannels.length === 0}>
                <option value="">{!slackLoaded ? "در حال دریافت کانال‌ها..." : slackChannels.length ? "انتخاب کانال" : "کانال متصل در دسترس نیست"}</option>
                {slackChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}{channel.isPrivate ? " · خصوصی" : ""}{!channel.isMember ? " · بدون عضویت برنامه" : ""}</option>)}
              </select>
            )}
          </label>
          <label className="assistant-toggle">
            <input type="checkbox" checked={useWebSearch} onChange={(e) => setUseWebSearch(e.target.checked)} />
            <Globe2 size={16} /> پژوهش اینترنتی
          </label>
        </div>

        {caseId && (
          <div className="assistant-privacy-banner">
            اطلاعات پرونده و متن استخراج‌شده اسناد متصل به آن، در صورت وجود، برای پردازش به سرویس هوش مصنوعی پیکربندی‌شده ارسال می‌شود. فقط پرونده‌ای را انتخاب کنید که پردازش آن مجاز است.
          </div>
        )}
        {useSlackContext && (
          <div className="assistant-privacy-banner">
            پیام‌های قابل بازیابی هفت روز اخیر از کانال انتخابی Slack همراه پرسش شما برای پردازش به مدل هوش مصنوعی ارسال می‌شود. فقط کانالی را انتخاب کنید که مجاز به پردازش محتوای آن هستید.
          </div>
        )}
        {useWebSearch && (
          <div className="assistant-privacy-banner">
            با فعال بودن این گزینه، متن پرسش جاری (پس از حذف الگوهای شماره‌ای طولانی) به موتور جست‌وجوی پیکربندی‌شده ارسال می‌شود؛ متن پرونده و اسناد آن برای جست‌وجو ارسال نمی‌شود. نتایج فقط سرنخ پژوهشی‌اند و باید متن منبع اولیه بررسی شود. استفاده از Firecrawl ممکن است اعتبار API مصرف کند.
          </div>
        )}

        <section ref={transcriptRef} className="assistant-transcript" aria-live="polite">
          {loading ? (
            <div className="assistant-welcome"><LoaderCircle className="animate-spin" size={24} /> در حال بارگذاری گفتگوها...</div>
          ) : messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-welcome-icon"><Bot size={30} /></div>
              <h2>از کجا شروع کنیم؟</h2>
              <p>موضوع را مطرح کنید یا یکی از مسیرهای زیر را انتخاب کنید. برای تحلیل اختصاصی، پرونده مربوط را از بخش زمینه پرونده متصل کنید.</p>
              <div className="assistant-suggestions">
                <button type="button" onClick={() => setDraft("این مسئله را از نظر حقوق ایران تحلیل کن و ادله موافق و مخالف را جداگانه بررسی کن.")}>تحلیل حقوقی</button>
                <button type="button" onClick={() => setDraft("برای این موضوع یک لایحه رسمی و مستند تنظیم کن.")}>تنظیم لایحه</button>
                <button type="button" onClick={() => setDraft("این موضوع را مرحله‌به‌مرحله بررسی و اقدام بعدی را مشخص کن.")}>برنامه اقدام</button>
              </div>
            </div>
          ) : (
            <div className="assistant-message-list">
              {messages.map((item) => (
                <article key={item.id} className={`assistant-message ${item.role}`}>
                  <div className="assistant-message-avatar">{item.role === "assistant" ? <Bot size={17} /> : "شما"}</div>
                  <div className="assistant-message-content">
                    <div className="assistant-message-label">{item.role === "assistant" ? "دستیار دانیال" : "شما"}</div>
                    <div className="assistant-message-text">{renderMessageText(item.content)}</div>
                  </div>
                </article>
              ))}
              {sending && <div className="assistant-thinking"><LoaderCircle size={17} className="animate-spin" /> در حال دریافت پاسخ...</div>}
            </div>
          )}
        </section>

        {error && <div className="assistant-error" role="alert">{error}</div>}

        <form onSubmit={submit} className="assistant-composer">
          <textarea
            className="field-input assistant-textarea"
            placeholder="پیام خود را بنویسید..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={12000}
            disabled={sending || loading}
          />
          <div className="assistant-composer-foot">
            <span>حداکثر ۱۲٬۰۰۰ نویسه · پاسخ‌ها ممکن است نیازمند بررسی وکیل باشند.</span>
            <button className="btn" type="submit" disabled={!draft.trim() || sending || loading || (useSlackContext && !slackChannelId)}>
              {sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
              ارسال پیام
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
